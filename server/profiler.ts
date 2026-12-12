import crypto from 'node:crypto';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  CellPrimitive,
  ColumnDataType,
  ColumnProfile,
  CorrelationPair,
  DataQualityIssue,
  DataRow,
  DatasetProfile,
  FileFormat,
  HistogramBin,
  NumericStats,
  TopValueItem,
} from '../src/types/analytics.ts';

const MAX_EXACT_PROFILE_ROWS = 50000;
const REPRESENTATIVE_SAMPLE_SIZE = 16;

const MISSING_TOKENS = new Set([
  '',
  'null',
  'na',
  'n/a',
  'nan',
  'undefined',
  'nil',
  '?',
  '-',
  '--',
]);

function isMissingValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return Number.isNaN(val);
  if (val instanceof Date) return Number.isNaN(val.getTime());
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    return MISSING_TOKENS.has(trimmed);
  }
  return false;
}

function normalizeCell(val: unknown): CellPrimitive {
  if (isMissingValue(val)) return null;
  if (val instanceof Date) {
    return val.toISOString().split('T')[0];
  }
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const str = String(val).trim();
  return str.length === 0 ? null : str;
}

function tryParseStrictNumber(val: CellPrimitive): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  // Reject strings with letters other than scientific notation e/E
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function looksLikeFormattedNumber(val: string): boolean {
  const trimmed = val.trim();
  // Currency, percent, or comma-grouped numbers like $1,240.50 or 14.5% or 1,200
  return /^[$€£¥]?\s*[+-]?\d{1,3}(,\d{3})+(\.\d+)?%?$/.test(trimmed) ||
    /^[$€£¥]\s*[+-]?\d+(\.\d+)?$/.test(trimmed) ||
    /^[+-]?\d+(\.\d+)?\s*%$/.test(trimmed);
}

function tryParseDate(val: CellPrimitive): { timestamp: number; format: string } | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (trimmed.length < 6 || trimmed.length > 40) return null;

  // ISO YYYY-MM-DD or YYYY-MM-DDTHH:mm...
  if (/^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?Z?)?$/.test(trimmed)) {
    const ms = Date.parse(trimmed);
    if (!Number.isNaN(ms)) return { timestamp: ms, format: 'ISO (YYYY-MM-DD)' };
  }
  // Slash YYYY/MM/DD
  if (/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(trimmed)) {
    const ms = Date.parse(trimmed);
    if (!Number.isNaN(ms)) return { timestamp: ms, format: 'YYYY/MM/DD' };
  }
  // US or EU slash/dash MM/DD/YYYY or DD-MM-YYYY
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(trimmed)) {
    const ms = Date.parse(trimmed);
    if (!Number.isNaN(ms)) return { timestamp: ms, format: 'MM/DD/YYYY' };
  }
  if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(trimmed)) {
    const parts = trimmed.split('-');
    const ms = Date.parse(`${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`);
    if (!Number.isNaN(ms)) return { timestamp: ms, format: 'DD-MM-YYYY' };
  }
  // Month name formats like 12-Jan-2024 or Jan 12, 2024
  if (/^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}$/.test(trimmed) || /^\d{1,2}-[A-Za-z]{3}-\d{2,4}$/.test(trimmed)) {
    const ms = Date.parse(trimmed);
    if (!Number.isNaN(ms)) return { timestamp: ms, format: 'Named Month' };
  }
  return null;
}

function isBooleanToken(val: CellPrimitive): boolean {
  if (typeof val === 'boolean') return true;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    return ['true', 'false', 'yes', 'no', 'y', 'n'].includes(lower);
  }
  return false;
}

function roundTo(num: number, decimals = 4): number {
  if (!Number.isFinite(num)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1];
  return next !== undefined ? sorted[base] + rest * (next - sorted[base]) : sorted[base];
}

function buildHistogram(sorted: number[], binsCount = 10): HistogramBin[] {
  if (sorted.length === 0) return [];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  if (min === max) {
    return [{ bin: `${roundTo(min, 2)}`, count: sorted.length }];
  }
  const step = (max - min) / binsCount;
  const counts = new Array<number>(binsCount).fill(0);
  for (const val of sorted) {
    let idx = Math.floor((val - min) / step);
    if (idx >= binsCount) idx = binsCount - 1;
    if (idx < 0) idx = 0;
    counts[idx]++;
  }
  return counts.map((count, i) => {
    const start = min + i * step;
    const end = min + (i + 1) * step;
    const fmt = (n: number) =>
      Math.abs(n) >= 1000 ? n.toLocaleString('en-US', { maximumFractionDigits: 1 }) : String(roundTo(n, 2));
    return {
      bin: `${fmt(start)}–${fmt(end)}`,
      count,
    };
  });
}

function calculateNumericStats(values: number[], missingCount: number): NumericStats {
  const count = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[count - 1];

  let sum = 0;
  for (let i = 0; i < count; i++) sum += values[i];
  const mean = sum / count;

  const median = quantile(sorted, 0.5);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  // Mode calculation (rounded to 4 decimals to group floating point repeats)
  const freq = new Map<number, number>();
  let modeVal: number | null = null;
  let maxFreq = 1;
  for (const v of values) {
    const key = roundTo(v, 4);
    const next = (freq.get(key) ?? 0) + 1;
    freq.set(key, next);
    if (next > maxFreq) {
      maxFreq = next;
      modeVal = key;
    }
  }

  let sqDiffSum = 0;
  let cubeDiffSum = 0;
  for (let i = 0; i < count; i++) {
    const diff = values[i] - mean;
    sqDiffSum += diff * diff;
    cubeDiffSum += diff * diff * diff;
  }

  const variance = count > 1 ? sqDiffSum / (count - 1) : 0;
  const stdDev = Math.sqrt(variance);
  const skewness = count > 2 && stdDev > 0 ? cubeDiffSum / count / Math.pow(stdDev, 3) : 0;

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;

  let iqrOutlierCount = 0;
  let zScoreOutlierCount = 0;
  for (let i = 0; i < count; i++) {
    const v = values[i];
    if (iqr > 0 && (v < lowerFence || v > upperFence)) {
      iqrOutlierCount++;
    }
    if (stdDev > 0 && Math.abs((v - mean) / stdDev) > 3) {
      zScoreOutlierCount++;
    }
  }

  return {
    count,
    missing: missingCount,
    mean: roundTo(mean, 4),
    median: roundTo(median, 4),
    mode: modeVal,
    stdDev: roundTo(stdDev, 4),
    variance: roundTo(variance, 4),
    min: roundTo(min, 4),
    max: roundTo(max, 4),
    q1: roundTo(q1, 4),
    q3: roundTo(q3, 4),
    iqr: roundTo(iqr, 4),
    skewness: roundTo(skewness, 4),
    sum: roundTo(sum, 2),
    iqrOutlierCount,
    iqrOutlierPct: roundTo((iqrOutlierCount / count) * 100, 2),
    zScoreOutlierCount,
    lowerFence: roundTo(lowerFence, 4),
    upperFence: roundTo(upperFence, 4),
    histogram: buildHistogram(sorted, 10),
  };
}

function sanitizeHeaders(rawHeaders: string[]): string[] {
  const seen = new Map<string, number>();
  return rawHeaders.map((h, idx) => {
    const base = String(h ?? '').trim() || `column_${idx + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

export interface ParsedTabularData {
  headers: string[];
  rows: DataRow[];
  sheetName?: string;
  availableSheets?: string[];
}

export function parseUploadedFile(
  buffer: Buffer,
  filename: string,
  requestedSheetName?: string,
): { format: FileFormat; data: ParsedTabularData } {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (!ext || !['csv', 'xls', 'xlsx'].includes(ext)) {
    throw new Error('Unsupported file format. Please upload a .csv, .xls, or .xlsx dataset.');
  }
  if (buffer.length === 0) {
    throw new Error('The uploaded file is empty.');
  }

  if (ext === 'csv') {
    // Reject obvious binary files disguised as CSV
    const headSample = buffer.subarray(0, Math.min(4096, buffer.length));
    if (headSample.includes(0)) {
      throw new Error('Malformed CSV file: binary null bytes detected.');
    }

    const csvText = buffer.toString('utf8').replace(/^\uFEFF/, '');
    if (!csvText.trim()) {
      throw new Error('The CSV file contains no readable text.');
    }

    const parsed = Papa.parse<string[]>(csvText, {
      header: false,
      skipEmptyLines: 'greedy',
      dynamicTyping: false,
    });

    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      throw new Error(`Unable to parse CSV file: ${parsed.errors[0].message}`);
    }

    const rawMatrix = parsed.data;
    if (!rawMatrix || rawMatrix.length < 2) {
      throw new Error('Dataset must contain a header row and at least 1 data row.');
    }

    const headers = sanitizeHeaders(rawMatrix[0]);
    if (headers.length === 0) {
      throw new Error('No valid columns found in the CSV header row.');
    }

    const rows: DataRow[] = [];
    for (let r = 1; r < rawMatrix.length; r++) {
      const rawRow = rawMatrix[r];
      if (!rawRow || rawRow.every((cell) => isMissingValue(cell))) continue;
      const obj: DataRow = {};
      for (let c = 0; c < headers.length; c++) {
        obj[headers[c]] = normalizeCell(rawRow[c]);
      }
      rows.push(obj);
    }

    if (rows.length === 0) {
      throw new Error('The CSV file contains headers but zero non-empty data rows.');
    }

    return {
      format: 'csv',
      data: { headers, rows },
    };
  }

  // Excel (.xls / .xlsx) via SheetJS
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, {
      type: 'buffer',
      cellDates: true,
      raw: false,
    });
  } catch (err) {
    throw new Error(
      `Unable to read Excel workbook: ${err instanceof Error ? err.message : 'corrupted or unsupported Excel file.'}`,
    );
  }

  const availableSheets = workbook.SheetNames;
  if (!availableSheets || availableSheets.length === 0) {
    throw new Error('The Excel workbook contains no worksheets.');
  }

  const targetSheet =
    requestedSheetName && availableSheets.includes(requestedSheetName)
      ? requestedSheetName
      : availableSheets[0];

  const sheet = workbook.Sheets[targetSheet];
  if (!sheet) {
    throw new Error(`Worksheet "${targetSheet}" could not be read.`);
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: null,
    blankrows: false,
    raw: true,
  });

  if (!matrix || matrix.length < 2) {
    throw new Error(`Worksheet "${targetSheet}" must contain a header row and at least 1 data row.`);
  }

  // Find first non-empty header row
  const headerRowIdx = matrix.findIndex(
    (row) => Array.isArray(row) && row.some((cell) => !isMissingValue(cell)),
  );
  if (headerRowIdx === -1 || headerRowIdx >= matrix.length - 1) {
    throw new Error(`Worksheet "${targetSheet}" has no valid data rows.`);
  }

  const rawHeaderRow = matrix[headerRowIdx].map((c) => (c == null ? '' : String(c)));
  const headers = sanitizeHeaders(rawHeaderRow);

  const rows: DataRow[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const rawRow = matrix[r];
    if (!Array.isArray(rawRow) || rawRow.every((cell) => isMissingValue(cell))) continue;
    const obj: DataRow = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = normalizeCell(rawRow[c]);
    }
    rows.push(obj);
  }

  if (rows.length === 0) {
    throw new Error(`Worksheet "${targetSheet}" contains headers but zero non-empty data rows.`);
  }

  return {
    format: ext as FileFormat,
    data: {
      headers,
      rows,
      sheetName: targetSheet,
      availableSheets,
    },
  };
}

function buildUniformSample<T>(items: T[], targetSize: number): T[] {
  if (items.length <= targetSize) return items;
  const sampled: T[] = [];
  const step = items.length / targetSize;
  for (let i = 0; i < targetSize; i++) {
    const idx = Math.min(items.length - 1, Math.floor(i * step));
    sampled.push(items[idx]);
  }
  return sampled;
}

function pearsonCorrelation(x: (number | null)[], y: (number | null)[]): number | null {
  let n = 0;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2 = 0;
  let sumY2 = 0;

  for (let i = 0; i < x.length; i++) {
    const xi = x[i];
    const yi = y[i];
    if (xi === null || yi === null) continue;
    n++;
    sumX += xi;
    sumY += yi;
    sumXY += xi * yi;
    sumX2 += xi * xi;
    sumY2 += yi * yi;
  }

  if (n < 3) return null;
  const num = n * sumXY - sumX * sumY;
  const den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
  if (den === 0 || !Number.isFinite(den)) return null;
  return roundTo(num / den, 4);
}

export function profileDataset(
  parsed: ParsedTabularData,
  filename: string,
  fileSize: number,
  fileType: FileFormat,
): DatasetProfile {
  const { headers, rows, sheetName, availableSheets } = parsed;
  const totalRowCount = rows.length;
  const columnCount = headers.length;
  const isSampledForProfiling = totalRowCount > MAX_EXACT_PROFILE_ROWS;
  const workingRows = isSampledForProfiling
    ? buildUniformSample(rows, MAX_EXACT_PROFILE_ROWS)
    : rows;
  const sampledRowCount = workingRows.length;

  // Duplicate row detection over workingRows
  const rowHashes = new Set<string>();
  let duplicateRowCount = 0;
  for (let r = 0; r < workingRows.length; r++) {
    const row = workingRows[r];
    const keyParts = headers.map((h) => {
      const v = row[h];
      return v === null ? '\0' : String(v);
    });
    const hash = crypto.createHash('md5').update(keyParts.join('\x1f')).digest('hex');
    if (rowHashes.has(hash)) {
      duplicateRowCount++;
    } else {
      rowHashes.add(hash);
    }
  }
  const duplicateRowPct = roundTo((duplicateRowCount / sampledRowCount) * 100, 2);

  const columns: ColumnProfile[] = [];
  const qualityIssues: DataQualityIssue[] = [];
  const numericColumnVectors = new Map<string, (number | null)[]>();

  let totalMissingCells = 0;
  let constantColumnCount = 0;
  let numericColumnCount = 0;
  let categoricalColumnCount = 0;
  let datetimeColumnCount = 0;
  let textColumnCount = 0;
  let booleanColumnCount = 0;

  if (duplicateRowCount > 0) {
    qualityIssues.push({
      id: 'dup-rows',
      category: 'duplicate_records',
      severity: duplicateRowPct > 5 ? 'high' : 'medium',
      column: null,
      title: 'Duplicate Records Detected',
      metric: `${duplicateRowCount.toLocaleString()} duplicate rows (${duplicateRowPct}%)`,
      detail: `Exact row-level duplicates exist across all ${columnCount} columns, which can inflate target counts and cause train/test leakage.`,
      recommendedAction: 'Deduplicate exact rows prior to splitting or aggregating metrics.',
    });
  }

  for (let c = 0; c < headers.length; c++) {
    const colName = headers[c];
    let missingCount = 0;
    const rawNonNull: CellPrimitive[] = [];
    const valueCounts = new Map<string, number>();
    const lowerTrimMap = new Map<string, Set<string>>();
    const numericCandidateValues: number[] = [];
    const numericAlignedVector: (number | null)[] = new Array(sampledRowCount).fill(null);

    let numericCount = 0;
    let integerCount = 0;
    let formattedNumCount = 0;
    let booleanCount = 0;
    let dateCount = 0;
    const dateFormats = new Set<string>();
    let minDateMs = Infinity;
    let maxDateMs = -Infinity;
    let totalStrLength = 0;

    for (let r = 0; r < sampledRowCount; r++) {
      const val = workingRows[r][colName];
      if (val === null || val === undefined) {
        missingCount++;
        continue;
      }

      rawNonNull.push(val);
      const strVal = String(val);
      totalStrLength += strVal.length;
      valueCounts.set(strVal, (valueCounts.get(strVal) ?? 0) + 1);

      const normalizedTextKey = strVal.trim().toLowerCase();
      if (!lowerTrimMap.has(normalizedTextKey)) {
        lowerTrimMap.set(normalizedTextKey, new Set());
      }
      lowerTrimMap.get(normalizedTextKey)!.add(strVal);

      const num = tryParseStrictNumber(val);
      if (num !== null) {
        numericCount++;
        if (Number.isInteger(num)) integerCount++;
        numericCandidateValues.push(num);
        numericAlignedVector[r] = num;
      } else {
        if (typeof val === 'string' && looksLikeFormattedNumber(val)) {
          formattedNumCount++;
        }
        if (isBooleanToken(val)) {
          booleanCount++;
        }
        const dt = tryParseDate(val);
        if (dt !== null) {
          dateCount++;
          dateFormats.add(dt.format);
          if (dt.timestamp < minDateMs) minDateMs = dt.timestamp;
          if (dt.timestamp > maxDateMs) maxDateMs = dt.timestamp;
        }
      }
    }

    const nonNullCount = rawNonNull.length;
    totalMissingCells += missingCount;
    const missingPct = roundTo((missingCount / sampledRowCount) * 100, 2);
    const uniqueCount = valueCounts.size;
    const uniquePct = nonNullCount > 0 ? roundTo((uniqueCount / nonNullCount) * 100, 2) : 0;
    const duplicateValueCount = Math.max(0, nonNullCount - uniqueCount);
    const isConstant = nonNullCount > 0 && uniqueCount <= 1;

    const avgStrLen = nonNullCount > 0 ? totalStrLength / nonNullCount : 0;

    // Infer column type
    let inferredType: ColumnDataType = 'categorical';
    if (nonNullCount === 0) {
      inferredType = 'empty';
    } else if (isConstant) {
      inferredType = 'constant';
    } else if (numericCount / nonNullCount >= 0.85) {
      inferredType = integerCount === numericCount ? 'numeric_integer' : 'numeric_continuous';
    } else if (dateCount / nonNullCount >= 0.8) {
      inferredType = 'datetime';
    } else if (booleanCount / nonNullCount >= 0.9) {
      inferredType = 'boolean';
    } else if (uniqueCount > 50 && (uniquePct > 65 || avgStrLen > 40)) {
      inferredType = 'text';
    } else {
      inferredType = 'categorical';
    }

    const isPotentialId =
      nonNullCount >= 10 &&
      uniqueCount === nonNullCount &&
      (inferredType === 'numeric_integer' || inferredType === 'text' || inferredType === 'categorical') &&
      (/id$|_id$|^id_|uuid|code|key|sku|invoice|order_no/i.test(colName) ||
        inferredType === 'text');

    if (isConstant || inferredType === 'empty') constantColumnCount++;
    else if (inferredType === 'numeric_continuous' || inferredType === 'numeric_integer') {
      numericColumnCount++;
    } else if (inferredType === 'datetime') datetimeColumnCount++;
    else if (inferredType === 'boolean') booleanColumnCount++;
    else if (inferredType === 'text') textColumnCount++;
    else categoricalColumnCount++;

    const inconsistencyNotes: string[] = [];
    const columnQualityIssues: string[] = [];

    // Check missing values
    if (missingCount > 0) {
      columnQualityIssues.push(`${missingPct}% missing (${missingCount} rows)`);
      qualityIssues.push({
        id: `missing-${c}`,
        category: 'missing_values',
        severity: missingPct > 25 ? 'high' : missingPct > 5 ? 'medium' : 'low',
        column: colName,
        title: `Missing Values in "${colName}"`,
        metric: `${missingPct}% missing (${missingCount.toLocaleString()} rows)`,
        detail: `Column "${colName}" (${inferredType}) is missing ${missingCount.toLocaleString()} out of ${sampledRowCount.toLocaleString()} records.`,
        recommendedAction:
          missingPct > 45
            ? 'Consider dropping column or adding a missingness indicator flag if informative.'
            : inferredType.startsWith('numeric')
              ? 'Impute using median (or KNN/iterative imputation if correlated with other features).'
              : 'Impute using mode or an explicit "Unknown" category.',
      });
    }

    // Check constant/empty columns
    if (isConstant || inferredType === 'empty') {
      columnQualityIssues.push(inferredType === 'empty' ? '100% empty column' : 'Zero-variance constant column');
      qualityIssues.push({
        id: `const-${c}`,
        category: 'constant_column',
        severity: 'medium',
        column: colName,
        title: `${inferredType === 'empty' ? 'Empty' : 'Constant'} Column "${colName}"`,
        metric: `${uniqueCount} distinct value`,
        detail: `Column "${colName}" carries zero predictive variance across all observed records.`,
        recommendedAction: 'Remove from modeling feature matrices to prevent singular matrices and wasted dimensions.',
      });
    }

    // Check unsuitable types (e.g. formatted currency/percent strings stored as text/categorical)
    if (
      (inferredType === 'categorical' || inferredType === 'text') &&
      formattedNumCount / Math.max(1, nonNullCount) >= 0.7
    ) {
      const note = 'Numeric values formatted with currency/percentage/comma symbols stored as strings';
      inconsistencyNotes.push(note);
      columnQualityIssues.push('Unsuitable string type for formatted numeric data');
      qualityIssues.push({
        id: `type-fmt-${c}`,
        category: 'unsuitable_type',
        severity: 'high',
        column: colName,
        title: `Numeric Data Stored as String in "${colName}"`,
        metric: `${formattedNumCount.toLocaleString()} formatted string values`,
        detail: `Values appear to be numbers with currency, percent, or comma characters (e.g. "${rawNonNull[0]}"), preventing numerical computation.`,
        recommendedAction: 'Strip currency/percent symbols and thousand separators, then cast column to float.',
      });
    }

    // Check mixed data types in numeric-dominant columns
    if (
      (inferredType === 'numeric_continuous' || inferredType === 'numeric_integer') &&
      numericCount < nonNullCount
    ) {
      const nonNumericCount = nonNullCount - numericCount;
      const note = `${nonNumericCount} non-numeric string entries inside a numeric column`;
      inconsistencyNotes.push(note);
      columnQualityIssues.push('Mixed numeric & string entries');
      qualityIssues.push({
        id: `mixed-${c}`,
        category: 'inconsistent_values',
        severity: 'high',
        column: colName,
        title: `Mixed Data Types in "${colName}"`,
        metric: `${nonNumericCount} non-numeric anomalies`,
        detail: `Column is ${roundTo((numericCount / nonNullCount) * 100, 1)}% numeric, but contains ${nonNumericCount} non-numeric text entries.`,
        recommendedAction: 'Coerce non-numeric strings to NaN, inspect source entries, and apply numeric imputation.',
      });
    }

    // Check inconsistent casing / whitespace in categorical columns
    if (inferredType === 'categorical') {
      const caseCollisions = Array.from(lowerTrimMap.values()).filter((set) => set.size > 1);
      if (caseCollisions.length > 0) {
        const examples = caseCollisions
          .slice(0, 2)
          .map((s) => Array.from(s).join(' vs '))
          .join('; ');
        const note = `Inconsistent casing/spacing (${examples})`;
        inconsistencyNotes.push(note);
        columnQualityIssues.push('Inconsistent category casing');
        qualityIssues.push({
          id: `case-${c}`,
          category: 'inconsistent_values',
          severity: 'medium',
          column: colName,
          title: `Inconsistent Category Labels in "${colName}"`,
          metric: `${caseCollisions.length} label variant group(s)`,
          detail: `Detected equivalent categories differing only by case or whitespace: ${examples}.`,
          recommendedAction: 'Apply .trim() and canonical case normalization before encoding.',
        });
      }
    }

    // Check mixed date formats
    if (inferredType === 'datetime' && dateFormats.size > 1) {
      const formatsList = Array.from(dateFormats).join(', ');
      inconsistencyNotes.push(`Mixed date formats (${formatsList})`);
      columnQualityIssues.push('Mixed date formats');
      qualityIssues.push({
        id: `datefmt-${c}`,
        category: 'inconsistent_values',
        severity: 'medium',
        column: colName,
        title: `Mixed Date Formats in "${colName}"`,
        metric: `${dateFormats.size} distinct formats`,
        detail: `Dates appear in multiple formats (${formatsList}).`,
        recommendedAction: 'Standardize all timestamps to ISO-8601 (YYYY-MM-DD) before extracting temporal features.',
      });
    }

    // Check potential ID / high cardinality warning
    if (isPotentialId && !isConstant) {
      columnQualityIssues.push('Unique identifier (exclude from ML features)');
      qualityIssues.push({
        id: `id-${c}`,
        category: 'unsuitable_type',
        severity: 'low',
        column: colName,
        title: `Identifier Column Detected: "${colName}"`,
        metric: `${uniquePct}% unique values`,
        detail: `"${colName}" has unique values for every row and acts as an identifier rather than a generalizable feature.`,
        recommendedAction: 'Retain for record joins/tracking, but exclude from ML model input features to prevent overfitting.',
      });
    } else if (inferredType === 'categorical' && uniqueCount > 25) {
      columnQualityIssues.push(`High cardinality (${uniqueCount} levels)`);
      qualityIssues.push({
        id: `card-${c}`,
        category: 'high_cardinality',
        severity: 'low',
        column: colName,
        title: `High Cardinality Categorical: "${colName}"`,
        metric: `${uniqueCount} unique categories`,
        detail: `Standard one-hot encoding will generate ${uniqueCount} sparse dimensions.`,
        recommendedAction: 'Use Target Encoding, Frequency Encoding, or group rare categories (<1%) into "Other".',
      });
    }

    let numericStats: NumericStats | undefined;
    if (
      (inferredType === 'numeric_continuous' || inferredType === 'numeric_integer') &&
      numericCandidateValues.length > 0
    ) {
      numericStats = calculateNumericStats(numericCandidateValues, missingCount);
      if (numericStats.iqrOutlierCount > 0 && uniqueCount > 2) {
        columnQualityIssues.push(`${numericStats.iqrOutlierCount} IQR outliers (${numericStats.iqrOutlierPct}%)`);
        qualityIssues.push({
          id: `outlier-${c}`,
          category: 'outliers',
          severity: numericStats.iqrOutlierPct > 5 ? 'high' : 'low',
          column: colName,
          title: `Statistical Outliers in "${colName}"`,
          metric: `${numericStats.iqrOutlierCount} outliers (${numericStats.iqrOutlierPct}%)`,
          detail: `Values fall outside the 1.5x IQR bounds [${numericStats.lowerFence}, ${numericStats.upperFence}] (min ${numericStats.min}, max ${numericStats.max}).`,
          recommendedAction:
            'Inspect domain validity; use RobustScaler, winsorization (1st/99th percentile capping), or tree-based models.',
        });
      }

      // Check unexpected negative values in non-negative domain columns
      if (
        numericStats.min < 0 &&
        /price|revenue|sales|cost|qty|quantity|stock|age|duration|weight|amount|income/i.test(colName)
      ) {
        const negCount = numericCandidateValues.filter((v) => v < 0).length;
        if (negCount > 0 && negCount < numericCandidateValues.length * 0.2) {
          inconsistencyNotes.push(`${negCount} negative value(s) in non-negative domain field`);
          columnQualityIssues.push(`${negCount} negative anomalies`);
          qualityIssues.push({
            id: `neg-${c}`,
            category: 'inconsistent_values',
            severity: 'high',
            column: colName,
            title: `Unexpected Negative Values in "${colName}"`,
            metric: `${negCount} negative entries (min ${numericStats.min})`,
            detail: `Column "${colName}" contains ${negCount} negative entries despite representing a typically non-negative quantity.`,
            recommendedAction: 'Verify whether negative entries represent returns/refunds or data entry errors before modeling.',
          });
        }
      }

      if (!isConstant && !isPotentialId) {
        numericColumnVectors.set(colName, numericAlignedVector);
      }
    }

    const topValues: TopValueItem[] = Array.from(valueCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([value, count]) => ({
        value,
        count,
        pct: roundTo((count / Math.max(1, nonNullCount)) * 100, 2),
      }));

    const sampleValues = Array.from(valueCounts.keys()).slice(0, 5);

    const datetimeRange =
      inferredType === 'datetime' && Number.isFinite(minDateMs) && Number.isFinite(maxDateMs)
        ? {
            min: new Date(minDateMs).toISOString().split('T')[0],
            max: new Date(maxDateMs).toISOString().split('T')[0],
          }
        : undefined;

    columns.push({
      name: colName,
      index: c,
      inferredType,
      nonNullCount,
      missingCount,
      missingPct,
      uniqueCount,
      uniquePct,
      isConstant,
      isPotentialId,
      duplicateValueCount,
      sampleValues,
      topValues,
      numericStats,
      datetimeRange,
      inconsistencyNotes,
      qualityIssues: columnQualityIssues,
    });
  }

  // Compute Pearson correlation matrix across top 12 numeric non-constant columns
  const corrColumns = Array.from(numericColumnVectors.keys()).slice(0, 12);
  const matrix: number[][] = corrColumns.map(() => new Array<number>(corrColumns.length).fill(0));
  const correlations: CorrelationPair[] = [];

  for (let i = 0; i < corrColumns.length; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < corrColumns.length; j++) {
      const vecA = numericColumnVectors.get(corrColumns[i])!;
      const vecB = numericColumnVectors.get(corrColumns[j])!;
      const r = pearsonCorrelation(vecA, vecB) ?? 0;
      matrix[i][j] = r;
      matrix[j][i] = r;
      correlations.push({
        colA: corrColumns[i],
        colB: corrColumns[j],
        pearsonR: r,
      });
    }
  }

  correlations.sort((a, b) => Math.abs(b.pearsonR) - Math.abs(a.pearsonR));

  const totalCells = sampledRowCount * columnCount;
  const totalMissingPct = totalCells > 0 ? roundTo((totalMissingCells / totalCells) * 100, 2) : 0;
  const completenessScore = roundTo(100 - totalMissingPct, 2);

  // Sort quality issues by severity: high -> medium -> low
  const severityOrder = { high: 0, medium: 1, low: 2 };
  qualityIssues.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return {
    metadata: {
      filename,
      fileSize,
      fileType,
      sheetName,
      availableSheets,
      rowCount: totalRowCount,
      columnCount,
      sampledRowCount,
      isSampledForProfiling,
    },
    duplicateRowCount,
    duplicateRowPct,
    totalMissingCells,
    totalMissingPct,
    completenessScore,
    constantColumnCount,
    numericColumnCount,
    categoricalColumnCount,
    datetimeColumnCount,
    textColumnCount,
    booleanColumnCount,
    columns,
    previewRows: rows.slice(0, 10),
    representativeSampleRows: buildUniformSample(rows, REPRESENTATIVE_SAMPLE_SIZE),
    correlations: correlations.slice(0, 15),
    correlationMatrix: {
      columns: corrColumns,
      matrix,
    },
    qualityIssues,
  };
}
