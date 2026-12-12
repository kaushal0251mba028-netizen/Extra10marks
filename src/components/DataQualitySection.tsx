import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { DatasetProfile, QualityIssueCategory, SeverityLevel } from '../types/analytics.ts';
import { formatCategoryLabel } from '../utils/formatters.ts';

interface DataQualitySectionProps {
  profile: DatasetProfile;
}

export const DataQualitySection: React.FC<DataQualitySectionProps> = ({ profile }) => {
  const [severityFilter, setSeverityFilter] = useState<'all' | SeverityLevel>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | QualityIssueCategory>('all');

  const counts = useMemo(() => {
    let high = 0;
    let medium = 0;
    let low = 0;
    for (const issue of profile.qualityIssues) {
      if (issue.severity === 'high') high++;
      else if (issue.severity === 'medium') medium++;
      else low++;
    }
    return { high, medium, low, total: profile.qualityIssues.length };
  }, [profile.qualityIssues]);

  const categoriesPresent = useMemo(() => {
    const set = new Set<QualityIssueCategory>();
    for (const i of profile.qualityIssues) set.add(i.category);
    return Array.from(set);
  }, [profile.qualityIssues]);

  const filteredIssues = useMemo(() => {
    return profile.qualityIssues.filter((issue) => {
      if (severityFilter !== 'all' && issue.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
      return true;
    });
  }, [profile.qualityIssues, severityFilter, categoryFilter]);

  const renderSeverityLabel = (severity: SeverityLevel) => {
    if (severity === 'high') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
          <AlertCircle className="w-3.5 h-3.5" />
          High Priority
        </span>
      );
    }
    if (severity === 'medium') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <AlertTriangle className="w-3.5 h-3.5" />
          Medium Priority
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
        <Info className="w-3.5 h-3.5" />
        Low Priority
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Issues Flagged</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {counts.total}
          </div>
          <div className="mt-1 text-xs text-slate-500">Automated structural & type checks</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-red-700">High Severity</div>
          <div className="mt-2 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {counts.high}
          </div>
          <div className="mt-1 text-xs text-slate-500">Requires immediate cleaning</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-amber-700">Medium Severity</div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {counts.medium}
          </div>
          <div className="mt-1 text-xs text-slate-500">Standardization recommended</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-600">Low Severity</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {counts.low}
          </div>
          <div className="mt-1 text-xs text-slate-500">Minor outliers or ID columns</div>
        </div>
      </section>

      {/* Filter Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['all', 'high', 'medium', 'low'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setSeverityFilter(lvl)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                severityFilter === lvl
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lvl === 'all' ? 'All Severities' : `${lvl.charAt(0).toUpperCase() + lvl.slice(1)}`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="quality-cat-select" className="text-xs font-medium text-slate-600">
            Category:
          </label>
          <select
            id="quality-cat-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | QualityIssueCategory)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
          >
            <option value="all">All Issue Types</option>
            {categoriesPresent.map((cat) => (
              <option key={cat} value={cat}>
                {formatCategoryLabel(cat)}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Findings List */}
      {filteredIssues.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" />
          <div className="font-display text-base font-semibold text-slate-900">
            No Matching Quality Issues
          </div>
          <p className="text-sm text-slate-500">
            {profile.qualityIssues.length === 0
              ? 'All columns passed missingness, duplicate, consistency, and type checks.'
              : 'Adjust the severity or category filters above to view other flagged items.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filteredIssues.map((issue) => (
            <div key={issue.id} className="p-6 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  {renderSeverityLabel(issue.severity)}
                  <span aria-hidden="true">·</span>
                  <span>{formatCategoryLabel(issue.category)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-700">
                    {issue.column ? `Column: ${issue.column}` : 'Dataset-level'}
                  </span>
                </div>
                <span className="font-mono text-xs font-semibold text-blue-900 tabular-nums">
                  {issue.metric}
                </span>
              </div>

              <h3 className="font-display text-base font-semibold text-slate-900">{issue.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{issue.detail}</p>
              <div className="pt-1 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">Recommended Treatment: </span>
                {issue.recommendedAction}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
