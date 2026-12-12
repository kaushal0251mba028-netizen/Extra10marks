import React, { useMemo, useState } from 'react';
import type { AIAdvisoryResult, PreprocessingCategory } from '../types/analytics.ts';
import { formatCategoryLabel } from '../utils/formatters.ts';

interface PreprocessingSectionProps {
  advisory: AIAdvisoryResult;
}

export const PreprocessingSection: React.FC<PreprocessingSectionProps> = ({ advisory }) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | PreprocessingCategory>('all');

  const categories = useMemo(() => {
    const set = new Set<PreprocessingCategory>();
    for (const item of advisory.preprocessingRecommendations) {
      set.add(item.category);
    }
    return Array.from(set);
  }, [advisory.preprocessingRecommendations]);

  const items = useMemo(() => {
    if (categoryFilter === 'all') return advisory.preprocessingRecommendations;
    return advisory.preprocessingRecommendations.filter((p) => p.category === categoryFilter);
  }, [advisory.preprocessingRecommendations, categoryFilter]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Steps ({advisory.preprocessingRecommendations.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {formatCategoryLabel(cat)}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {items.map((step) => (
          <div key={`${step.stepOrder}-${step.method}`} className="p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2.5 text-slate-500">
                <span className="font-mono font-semibold text-blue-900 tabular-nums">
                  Step {String(step.stepOrder).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-700">
                  {formatCategoryLabel(step.category)}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-semibold ${
                    step.priority === 'high'
                      ? 'text-red-700'
                      : step.priority === 'medium'
                        ? 'text-amber-700'
                        : 'text-slate-600'
                  }`}
                >
                  {step.priority.charAt(0).toUpperCase() + step.priority.slice(1)} Priority
                </span>
              </div>
              <div className="font-mono text-xs text-slate-600">
                Columns: {step.targetColumns.join(', ')}
              </div>
            </div>

            <h3 className="font-display text-base font-bold text-slate-900">{step.method}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{step.rationale}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
