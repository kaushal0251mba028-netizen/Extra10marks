import React from 'react';
import type { AIAdvisoryResult } from '../types/analytics.ts';

interface BusinessApplicationsSectionProps {
  advisory: AIAdvisoryResult;
}

export const BusinessApplicationsSection: React.FC<BusinessApplicationsSectionProps> = ({
  advisory,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6">
        {advisory.businessApplications.map((app, idx) => (
          <article
            key={`${app.domain}-${idx}`}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="font-mono font-semibold text-blue-900 tabular-nums">
                  0{idx + 1}.
                </span>
                <span className="font-bold text-slate-900 text-sm">{app.domain}</span>
                <span aria-hidden="true" className="text-slate-400">
                  ·
                </span>
                <span className="text-slate-600">Linked to: {app.linkedObjective}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-sm">
              <div className="space-y-1.5">
                <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Business Problem
                </h3>
                <p className="text-slate-800 leading-relaxed">{app.businessProblem}</p>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Expected Outcomes
                </h3>
                <p className="text-slate-800 leading-relaxed">{app.expectedOutcomes}</p>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Management Benefits
                </h3>
                <p className="text-slate-800 leading-relaxed">{app.managementBenefits}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100 text-xs">
              <div>
                <div className="font-semibold text-slate-900 mb-2">Practical Applications</div>
                <ul className="space-y-1.5 text-slate-700">
                  {app.practicalApplications.map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-2">Limitations & Operational Risks</div>
                <ul className="space-y-1.5 text-slate-600">
                  {app.limitations.map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
