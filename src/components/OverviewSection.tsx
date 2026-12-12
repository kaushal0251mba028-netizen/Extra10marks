import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Info, Loader2, RefreshCw } from 'lucide-react';
import type { AIAdvisoryResult, DatasetProfile } from '../types/analytics.ts';
import { formatBytes } from '../utils/formatters.ts';

interface OverviewSectionProps {
  profile: DatasetProfile;
  advisory: AIAdvisoryResult | null;
  isAiLoading: boolean;
  aiError: string | null;
  onRetryAi: () => void;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  profile,
  advisory,
  isAiLoading,
  aiError,
  onRetryAi,
}) => {
  const { metadata, previewRows, columns } = profile;

  const typeDistribution = [
    { name: 'Numeric', count: profile.numericColumnCount, color: '#1e3a8a' },
    { name: 'Categorical', count: profile.categoricalColumnCount, color: '#2563eb' },
    { name: 'Datetime', count: profile.datetimeColumnCount, color: '#0f766e' },
    { name: 'Boolean', count: profile.booleanColumnCount, color: '#475569' },
    { name: 'Text', count: profile.textColumnCount, color: '#64748b' },
    { name: 'Constant/Empty', count: profile.constantColumnCount, color: '#d97706' },
  ].filter((d) => d.count > 0);

  const missingChartData = columns
    .filter((c) => c.missingPct > 0)
    .sort((a, b) => b.missingPct - a.missingPct)
    .slice(0, 10)
    .map((c) => ({
      column: c.name.length > 16 ? `${c.name.slice(0, 15)}…` : c.name,
      fullName: c.name,
      missingPct: c.missingPct,
      missingCount: c.missingCount,
    }));

  const highSeverityCount = profile.qualityIssues.filter((i) => i.severity === 'high').length;

  return (
    <div className="space-y-8">
      {/* KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Dataset Dimensions</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metadata.rowCount.toLocaleString()} × {metadata.columnCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums truncate">
            {metadata.fileType.toUpperCase()} · {formatBytes(metadata.fileSize)}
            {metadata.sheetName ? ` · ${metadata.sheetName}` : ''}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Cell Completeness</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {profile.completenessScore}%
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {profile.totalMissingCells.toLocaleString()} missing cells ({profile.totalMissingPct}%)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Duplicate Records</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {profile.duplicateRowCount.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {profile.duplicateRowPct}% of profiled rows
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Quality Alerts</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {profile.qualityIssues.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {highSeverityCount} high severity · {profile.constantColumnCount} constant cols
          </div>
        </div>
      </section>

      {/* AI Executive Brief */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Executive Analytical Brief
            </h2>
            {advisory?.domainContext && (
              <p className="text-xs font-medium text-blue-900 mt-0.5">
                Identified Domain: {advisory.domainContext}
              </p>
            )}
          </div>
          {metadata.isSampledForProfiling && (
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Profiled {metadata.sampledRowCount.toLocaleString()} uniform sample rows of{' '}
              {metadata.rowCount.toLocaleString()}
            </span>
          )}
        </div>

        {isAiLoading ? (
          <div className="py-6 flex items-center gap-3 text-sm text-slate-600">
            <Loader2 className="w-5 h-5 text-blue-900 animate-spin shrink-0" />
            <span>
              Generating domain context, ML recommendations, statistical methods, and business applications from calculated profile...
            </span>
          </div>
        ) : aiError ? (
          <div className="mt-4 p-4 rounded-lg bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 text-sm text-red-900">
              <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">AI Analysis Unavailable</div>
                <div className="text-red-800 mt-0.5">{aiError}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetryAi}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry AI Analysis
            </button>
          </div>
        ) : advisory ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">{advisory.executiveSummary}</p>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
              <Info className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" />
              <span>{advisory.advisoryDisclaimer}</span>
            </div>
          </div>
        ) : null}
      </section>

      {/* Structural Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Column Type Composition
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution of inferred schema types across {metadata.columnCount} columns
            </p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={typeDistribution} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {typeDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Missing Values by Column
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Columns with missing observations (% of profiled rows)
            </p>
          </div>
          {missingChartData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-slate-500 bg-slate-50 rounded-lg border border-slate-100">
              Zero missing values detected across all {metadata.columnCount} columns.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={missingChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    dataKey="column"
                    type="category"
                    width={110}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [`${value}% missing`, 'Missing Rate']}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: 'none',
                      borderRadius: '8px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="missingPct" fill="#1e3a8a" radius={[0, 4, 4, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* First 10 Rows Data Preview */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Dataset Preview (First 10 Rows)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              Showing {previewRows.length} of {metadata.rowCount.toLocaleString()} rows · {metadata.columnCount} columns
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white text-xs font-medium">
                <th className="px-4 py-2.5 font-mono w-12 text-slate-400">#</th>
                {columns.map((col) => (
                  <th key={col.name} className="px-4 py-2.5 whitespace-nowrap font-semibold">
                    {col.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {previewRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 transition-colors h-10">
                  <td className="px-4 py-2 font-mono text-slate-400 tabular-nums">{idx + 1}</td>
                  {columns.map((col) => {
                    const val = row[col.name];
                    const isNull = val === null || val === undefined;
                    const isNumeric =
                      col.inferredType === 'numeric_continuous' || col.inferredType === 'numeric_integer';
                    return (
                      <td
                        key={col.name}
                        className={`px-4 py-2 whitespace-nowrap max-w-[220px] truncate ${
                          isNumeric ? 'font-mono tabular-nums text-slate-900' : 'text-slate-700'
                        } ${isNull ? 'text-amber-700 italic' : ''}`}
                      >
                        {isNull ? 'NULL' : String(val)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
