import React from 'react';
import type { AIAdvisoryResult } from '../types/analytics.ts';

interface StatisticalTechniquesSectionProps {
  advisory: AIAdvisoryResult;
}

export const StatisticalTechniquesSection: React.FC<StatisticalTechniquesSectionProps> = ({
  advisory,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {advisory.statisticalTechniques.map((tech, idx) => (
          <div key={`${tech.technique}-${idx}`} className="p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-2.5">
                <span className="font-mono font-semibold text-blue-900 tabular-nums">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span className="font-semibold text-slate-800">{tech.category}</span>
              </div>
              <span className="font-mono text-slate-600">
                Columns: {tech.applicableColumns.join(', ')}
              </span>
            </div>

            <h3 className="font-display text-lg font-bold text-slate-900">{tech.technique}</h3>
            <p className="text-sm text-slate-700 leading-relaxed">{tech.purpose}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-xs">
              <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-lg">
                <div className="font-semibold text-slate-900 mb-1">Assumptions & Prerequisites</div>
                <p className="text-slate-600 leading-relaxed">{tech.assumptions}</p>
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-lg">
                <div className="font-semibold text-slate-900 mb-1">Expected Analytical Insight</div>
                <p className="text-slate-600 leading-relaxed">{tech.expectedInsight}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
