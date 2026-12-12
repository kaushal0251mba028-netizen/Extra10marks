import React from 'react';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import type { AIAdvisoryResult } from '../types/analytics.ts';

interface AIStateWrapperProps {
  advisory: AIAdvisoryResult | null;
  isLoading: boolean;
  error: string | null;
  sectionTitle: string;
  onRetry: () => void;
  children: (advisory: AIAdvisoryResult) => React.ReactNode;
}

export const AIStateWrapper: React.FC<AIStateWrapperProps> = ({
  advisory,
  isLoading,
  error,
  sectionTitle,
  onRetry,
  children,
}) => {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-blue-900 animate-spin mx-auto" />
        <div className="font-display text-base font-semibold text-slate-900">
          Analyzing Dataset for {sectionTitle}
        </div>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Evaluating column statistics, missingness, correlations, and representative sample rows via Gemini AI.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-display text-base font-semibold text-slate-900">
              Unable to Generate {sectionTitle}
            </div>
            <p className="text-sm text-red-800">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry AI Analysis
        </button>
      </div>
    );
  }

  if (!advisory) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <div className="font-display text-base font-semibold text-slate-900">
          AI Advisory Pending
        </div>
        <p className="text-sm text-slate-500">
          Click below to run Gemini AI analysis for {sectionTitle}.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg transition-colors cursor-pointer"
        >
          Generate Recommendations
        </button>
      </div>
    );
  }

  return <>{children(advisory)}</>;
};
