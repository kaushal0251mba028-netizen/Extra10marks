import React, { useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Download, FileSpreadsheet, Loader2, UploadCloud } from 'lucide-react';
import type { SampleDatasetInfo } from '../types/analytics.ts';
import { formatBytes } from '../utils/formatters.ts';

interface UploadWorkbenchProps {
  samples: SampleDatasetInfo[];
  isProcessing: boolean;
  processingStage: string;
  error: string | null;
  onUploadFile: (file: File) => void;
  onSelectSample: (sampleId: string) => void;
}

const ACCEPTED_EXTENSIONS = ['.csv', '.xls', '.xlsx'];
const MAX_SIZE_BYTES = 50 * 1024 * 1024;

export const UploadWorkbench: React.FC<UploadWorkbenchProps> = ({
  samples,
  isProcessing,
  processingStage,
  error,
  onUploadFile,
  onSelectSample,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<{ name: string; size: number } | null>(null);

  const validateAndSubmit = (file: File) => {
    setClientError(null);
    const lowerName = file.name.toLowerCase();
    const hasValidExt = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasValidExt) {
      setClientError('Unsupported file format. Please upload a .csv, .xls, or .xlsx dataset.');
      return;
    }
    if (file.size === 0) {
      setClientError('The selected file is 0 bytes and cannot be analyzed.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setClientError(`File size (${formatBytes(file.size)}) exceeds the 50 MB limit.`);
      return;
    }
    setPendingFile({ name: file.name, size: file.size });
    onUploadFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isProcessing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndSubmit(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) validateAndSubmit(file);
    e.target.value = '';
  };

  const displayError = clientError || error;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Analytics Advisor
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#upload-zone" className="hover:text-blue-900 transition-colors whitespace-nowrap shrink-0">
              Dataset Upload
            </a>
            <a href="#sample-datasets" className="hover:text-blue-900 transition-colors whitespace-nowrap shrink-0">
              Sample Datasets
            </a>
            <a href="#pipeline-coverage" className="hover:text-blue-900 transition-colors whitespace-nowrap shrink-0">
              Analysis Scope
            </a>
          </nav>
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => inputRef.current?.click()}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            Select Dataset
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10 space-y-12">
        {/* Hero + Upload Focal Anchor */}
        <section id="upload-zone" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 bg-slate-900 text-white rounded-xl p-8 flex flex-col justify-between">
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-wider text-blue-300 uppercase">
                Automated Profiling & Strategy
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-balance">
                AI-Powered Data Analytics Advisor
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Upload structured CSV or Excel datasets to compute exact column-level statistics, detect structural quality issues, and generate tailored machine learning, statistical, and business recommendations.
              </p>
            </div>

            <div className="pt-8 mt-8 border-t border-slate-800 grid grid-cols-3 gap-4 text-left">
              <div>
                <div className="font-mono text-lg font-semibold text-white tabular-nums">CSV / XLS</div>
                <div className="text-xs text-slate-400 mt-0.5">XLSX supported</div>
              </div>
              <div>
                <div className="font-mono text-lg font-semibold text-white tabular-nums">50 MB</div>
                <div className="text-xs text-slate-400 mt-0.5">Max upload size</div>
              </div>
              <div>
                <div className="font-mono text-lg font-semibold text-white tabular-nums">8 Views</div>
                <div className="text-xs text-slate-400 mt-0.5">PDF & JSON export</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-center">
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xls,.xlsx,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={handleFileChange}
              className="hidden"
            />

            <div
              role="button"
              tabIndex={0}
              onClick={() => !isProcessing && inputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isProcessing) {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!isProcessing) setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDragging(false);
              }}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-900 ${
                isDragging
                  ? 'border-blue-800 bg-blue-50/60'
                  : 'border-slate-300 hover:border-blue-800 hover:bg-slate-50/80'
              } ${isProcessing ? 'pointer-events-none opacity-80' : ''}`}
            >
              {isProcessing ? (
                <div className="space-y-3 py-4">
                  <Loader2 className="w-10 h-10 text-blue-900 animate-spin mx-auto" />
                  <div className="font-display text-lg font-semibold text-slate-900">
                    {processingStage || 'Processing dataset...'}
                  </div>
                  {pendingFile && (
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {pendingFile.name} · {formatBytes(pendingFile.size)}
                    </div>
                  )}
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Computing exact descriptive statistics, outlier fences, and generating dynamic AI recommendations.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-lg bg-blue-50 text-blue-900 flex items-center justify-center mx-auto">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      Drag and drop your dataset here
                    </h2>
                    <p className="text-sm text-slate-600">
                      Or click to browse local CSV, XLS, or XLSX spreadsheets
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-3 pt-2 text-xs text-slate-500">
                    <span>Papa Parse CSV Engine</span>
                    <span aria-hidden="true">·</span>
                    <span>SheetJS Excel Engine</span>
                    <span aria-hidden="true">·</span>
                    <span>Up to 50 MB</span>
                  </div>
                </div>
              )}
            </div>

            {displayError && (
              <div
                role="alert"
                className="mt-4 p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-900"
              >
                <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Dataset Error</div>
                  <div className="text-red-800 mt-0.5">{displayError}</div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Sample Datasets */}
        <section id="sample-datasets" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Sample Datasets for Immediate Testing
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Test CSV and multi-sheet Excel parsing, quality detection, and dynamic recommendations with realistic business data.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {samples.map((sample) => (
              <div
                key={sample.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-mono tabular-nums">
                    <span className="font-semibold text-blue-900 uppercase">{sample.format}</span>
                    <span>
                      {sample.rows} rows · {sample.columns} cols
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    {sample.name}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{sample.description}</p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <a
                    href={`/api/samples/${sample.id}/download`}
                    download={sample.filename}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download {sample.format.toUpperCase()}
                  </a>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => {
                      setClientError(null);
                      setPendingFile({ name: sample.filename, size: 12400 });
                      onSelectSample(sample.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Analyze
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Analysis Scope */}
        <section id="pipeline-coverage" className="bg-white border border-slate-200 rounded-xl p-8">
          <div className="mb-6">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Eight-Stage Analytical Workflow
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Every uploaded file runs through deterministic statistical computation before generating AI strategy.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6">
            {[
              { num: '01.', title: 'Overview & Preview', desc: 'File metadata, completeness score, and exact 10-row data preview.' },
              { num: '02.', title: 'Dataset Profile', desc: 'Column types, unique cardinality, percentiles, skewness, and Pearson correlations.' },
              { num: '03.', title: 'Data Quality Audit', desc: 'Missing values, duplicate records, outliers, casing anomalies, and type mismatches.' },
              { num: '04.', title: 'Preprocessing Plan', desc: 'Encoding, scaling, imputation, and cleaning methods mapped to exact columns.' },
              { num: '05.', title: 'Analytical Objectives', desc: 'Dynamic classification, regression, clustering, forecasting, and anomaly objectives.' },
              { num: '06.', title: 'ML Recommendations', desc: 'Ranked algorithms scored out of 100 with evaluation metrics and trade-offs.' },
              { num: '07.', title: 'Statistical Techniques', desc: 'Hypothesis testing, correlation, regression, ANOVA, chi-square, and PCA.' },
              { num: '08.', title: 'Business Applications', desc: 'Management benefits, expected ROI outcomes, and operational limitations.' },
            ].map((item) => (
              <div key={item.num} className="space-y-1">
                <div className="text-xs font-mono font-semibold text-blue-900">{item.num}</div>
                <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
