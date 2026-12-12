import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { AIAdvisoryResult } from '../types/analytics.ts';
import { formatCategoryLabel } from '../utils/formatters.ts';

interface AnalyticalObjectivesSectionProps {
  advisory: AIAdvisoryResult;
  onInspectAlgorithms: (objectiveId: string) => void;
}

export const AnalyticalObjectivesSection: React.FC<AnalyticalObjectivesSectionProps> = ({
  advisory,
  onInspectAlgorithms,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {advisory.analyticalObjectives.map((obj, index) => {
          const topAlgo = obj.algorithms[0];
          return (
            <article
              key={obj.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-blue-900 tabular-nums">
                      0{index + 1}.
                    </span>
                    <span className="font-semibold text-slate-800">
                      {formatCategoryLabel(obj.category)}
                    </span>
                  </div>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {obj.algorithms.length} algorithms ranked
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">{obj.title}</h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    {obj.businessQuestion}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Target Variable</span>
                    <span className="font-mono font-semibold text-slate-900 text-right">
                      {obj.targetVariable ?? 'Unsupervised (No single target)'}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Input Variables</span>
                    <span className="font-mono text-slate-700 text-right break-words">
                      {obj.inputVariables.join(', ')}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-3 leading-relaxed">
                  <span className="font-semibold text-slate-800">Feasibility Note: </span>
                  {obj.feasibilityNote}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                {topAlgo ? (
                  <div className="text-xs text-slate-600 truncate">
                    Top Pick:{' '}
                    <span className="font-semibold text-slate-900">{topAlgo.name}</span>{' '}
                    <span className="font-mono text-blue-900 tabular-nums">
                      ({topAlgo.suitabilityScore}/100)
                    </span>
                  </div>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => onInspectAlgorithms(obj.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 hover:text-blue-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View ML Rankings
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
