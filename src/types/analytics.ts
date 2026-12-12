export type FileFormat = 'csv' | 'xls' | 'xlsx';

export type ColumnDataType =
  | 'numeric_continuous'
  | 'numeric_integer'
  | 'categorical'
  | 'boolean'
  | 'datetime'
  | 'text'
  | 'constant'
  | 'empty';

export interface FileMetadata {
  filename: string;
  fileSize: number;
  fileType: FileFormat;
  sheetName?: string;
  availableSheets?: string[];
  rowCount: number;
  columnCount: number;
  sampledRowCount: number;
  isSampledForProfiling: boolean;
}

export interface HistogramBin {
  bin: string;
  count: number;
}

export interface NumericStats {
  count: number;
  missing: number;
  mean: number;
  median: number;
  mode: number | null;
  stdDev: number;
  variance: number;
  min: number;
  max: number;
  q1: number;
  q3: number;
  iqr: number;
  skewness: number;
  sum: number;
  iqrOutlierCount: number;
  iqrOutlierPct: number;
  zScoreOutlierCount: number;
  lowerFence: number;
  upperFence: number;
  histogram: HistogramBin[];
}

export interface TopValueItem {
  value: string;
  count: number;
  pct: number;
}

export interface ColumnProfile {
  name: string;
  index: number;
  inferredType: ColumnDataType;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  uniquePct: number;
  isConstant: boolean;
  isPotentialId: boolean;
  duplicateValueCount: number;
  sampleValues: string[];
  topValues: TopValueItem[];
  numericStats?: NumericStats;
  datetimeRange?: { min: string; max: string };
  inconsistencyNotes: string[];
  qualityIssues: string[];
}

export type QualityIssueCategory =
  | 'missing_values'
  | 'duplicate_records'
  | 'inconsistent_values'
  | 'outliers'
  | 'unsuitable_type'
  | 'constant_column'
  | 'high_cardinality';

export type SeverityLevel = 'high' | 'medium' | 'low';

export interface DataQualityIssue {
  id: string;
  category: QualityIssueCategory;
  severity: SeverityLevel;
  column: string | null;
  title: string;
  metric: string;
  detail: string;
  recommendedAction: string;
}

export interface CorrelationPair {
  colA: string;
  colB: string;
  pearsonR: number;
}

export type CellPrimitive = string | number | boolean | null;
export type DataRow = Record<string, CellPrimitive>;

export interface DatasetProfile {
  metadata: FileMetadata;
  duplicateRowCount: number;
  duplicateRowPct: number;
  totalMissingCells: number;
  totalMissingPct: number;
  completenessScore: number;
  constantColumnCount: number;
  numericColumnCount: number;
  categoricalColumnCount: number;
  datetimeColumnCount: number;
  textColumnCount: number;
  booleanColumnCount: number;
  columns: ColumnProfile[];
  previewRows: DataRow[];
  representativeSampleRows: DataRow[];
  correlations: CorrelationPair[];
  correlationMatrix: {
    columns: string[];
    matrix: number[][];
  };
  qualityIssues: DataQualityIssue[];
}

export type PreprocessingCategory =
  | 'missing_values'
  | 'encoding'
  | 'scaling'
  | 'outlier_treatment'
  | 'data_cleaning'
  | 'feature_engineering';

export interface PreprocessingRecommendation {
  stepOrder: number;
  category: PreprocessingCategory;
  targetColumns: string[];
  method: string;
  rationale: string;
  priority: SeverityLevel;
}

export type AnalyticalCategory =
  | 'classification'
  | 'regression'
  | 'clustering'
  | 'forecasting'
  | 'anomaly_detection'
  | 'association_analysis'
  | 'exploratory_analysis';

export interface AlgorithmRecommendation {
  name: string;
  family: string;
  rank: number;
  suitabilityScore: number;
  isBest: boolean;
  whySuitable: string;
  targetVariable: string | null;
  inputVariables: string[];
  evaluationMetrics: string[];
  advantages: string[];
  limitations: string[];
}

export interface AnalyticalObjective {
  id: string;
  title: string;
  category: AnalyticalCategory;
  businessQuestion: string;
  targetVariable: string | null;
  inputVariables: string[];
  feasibilityNote: string;
  algorithms: AlgorithmRecommendation[];
}

export interface StatisticalTechnique {
  technique: string;
  category: string;
  applicableColumns: string[];
  purpose: string;
  assumptions: string;
  expectedInsight: string;
}

export interface BusinessApplication {
  domain: string;
  linkedObjective: string;
  businessProblem: string;
  expectedOutcomes: string;
  managementBenefits: string;
  practicalApplications: string[];
  limitations: string[];
}

export interface AIAdvisoryResult {
  executiveSummary: string;
  domainContext: string;
  advisoryDisclaimer: string;
  preprocessingRecommendations: PreprocessingRecommendation[];
  analyticalObjectives: AnalyticalObjective[];
  statisticalTechniques: StatisticalTechnique[];
  businessApplications: BusinessApplication[];
}

export interface FullAnalysisResponse {
  profile: DatasetProfile;
  advisory: AIAdvisoryResult;
  generatedAt: string;
}

export interface SampleDatasetInfo {
  id: string;
  name: string;
  filename: string;
  format: FileFormat;
  description: string;
  rows: number;
  columns: number;
}
