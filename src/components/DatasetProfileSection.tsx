import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Search } from 'lucide-react';
import type { ColumnProfile, DatasetProfile } from '../types/analytics.ts';
import { formatDataTypeLabel, formatNumber } from '../utils/formatters.ts';

interface DatasetProfileSectionProps {
  profile: DatasetProfile;
}

export const DatasetProfileSection: React.FC<DatasetProfileSectionProps> = ({ profile }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedColName, setSelectedColName] = useState<string>(profile.columns[0]?.name ?? '');

  const filteredColumns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return profile.columns;
    return profile.columns.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        formatDataTypeLabel(c.inferredType).toLowerCase().includes(q),
    );
  }, [profile.columns, searchQuery]);

  const activeColumn: ColumnProfile | undefined = useMemo(
    () => profile.columns.find((c) => c.name === selectedColName) ?? profile.columns[0],
    [profile.columns, selectedColName],
  );

  const numericColumns = useMemo(
    () => profile.columns.filter((c) => c.numericStats !== undefined),
    [profile.columns],
  );

  return (
    <div className="space-y-8">
      {/* Column Inventory Table + Inspector Split */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Column Table */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Column Schema & Diagnostics
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select any column to inspect full descriptive statistics and distributions
              </p>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter columns..."
                className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-2.5">Column</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Unique</th>
                  <th className="px-4 py-2.5 text-right">Missing</th>
                  <th className="px-4 py-2.5 text-right">Outliers</th>
                  <th className="px-4 py-2.5">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredColumns.map((col) => {
                  const isSelected = activeColumn?.name === col.name;
                  return (
                    <tr
                      key={col.name}
                      onClick={() => setSelectedColName(col.name)}
                      className={`cursor-pointer transition-colors h-10 ${
                        isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-2 font-semibold text-slate-900 whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="px-4 py-2 text-slate-600 whitespace-nowrap">
                        {formatDataTypeLabel(col.inferredType)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-800">
                        {col.uniqueCount.toLocaleString()}
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-mono tabular-nums ${
                          col.missingPct > 0 ? 'text-amber-700 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        {col.missingCount} ({col.missingPct}%)
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                        {col.numericStats ? col.numericStats.iqrOutlierCount.toLocaleString() : '—'}
                      </td>
                      <td className="px-4 py-2 text-slate-600 whitespace-nowrap">
                        {col.isConstant
                          ? 'Constant'
                          : col.isPotentialId
                            ? 'Identifier'
                            : col.qualityIssues.length > 0
                              ? `${col.qualityIssues.length} alert(s)`
                              : 'Nominal'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Column Inspector */}
        {activeColumn && (
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="pb-4 border-b border-slate-100">
              <div className="text-xs font-medium text-blue-900">
                {formatDataTypeLabel(activeColumn.inferredType)}
                {activeColumn.isConstant ? ' · Constant Column' : ''}
                {activeColumn.isPotentialId ? ' · Potential ID' : ''}
              </div>
              <h3 className="font-display text-xl font-bold text-slate-900 mt-1 break-words">
                {activeColumn.name}
              </h3>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
                <span>Non-null: {activeColumn.nonNullCount.toLocaleString()}</span>
                <span aria-hidden="true">·</span>
                <span>Missing: {activeColumn.missingPct}%</span>
                <span aria-hidden="true">·</span>
                <span>Unique: {activeColumn.uniqueCount.toLocaleString()} ({activeColumn.uniquePct}%)</span>
              </div>
            </div>

            {activeColumn.numericStats ? (
              <>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  {[
                    ['Mean', formatNumber(activeColumn.numericStats.mean)],
                    ['Median', formatNumber(activeColumn.numericStats.median)],
                    ['Std Dev', formatNumber(activeColumn.numericStats.stdDev)],
                    ['Min', formatNumber(activeColumn.numericStats.min)],
                    ['Q1 (25%)', formatNumber(activeColumn.numericStats.q1)],
                    ['Q3 (75%)', formatNumber(activeColumn.numericStats.q3)],
                    ['Max', formatNumber(activeColumn.numericStats.max)],
                    ['IQR', formatNumber(activeColumn.numericStats.iqr)],
                    ['Skewness', formatNumber(activeColumn.numericStats.skewness)],
                    ['Mode', formatNumber(activeColumn.numericStats.mode)],
                    ['IQR Outliers', `${activeColumn.numericStats.iqrOutlierCount} (${activeColumn.numericStats.iqrOutlierPct}%)`],
                    ['Z > 3 Outliers', String(activeColumn.numericStats.zScoreOutlierCount)],
                  ].map(([label, value]) => (
                    <div key={label} className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="text-slate-500">{label}</div>
                      <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                        {value}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Value Distribution Histogram
                  </div>
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={activeColumn.numericStats.histogram}
                        margin={{ top: 4, right: 8, left: -18, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="bin"
                          tick={{ fontSize: 10, fill: '#64748b' }}
                          interval="preserveStartEnd"
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 10, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            border: 'none',
                            borderRadius: '8px',
                            color: '#fff',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" fill="#1e3a8a" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                {activeColumn.datetimeRange && (
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs font-mono tabular-nums text-slate-700">
                    Date Span: {activeColumn.datetimeRange.min} to {activeColumn.datetimeRange.max}
                  </div>
                )}

                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Most Frequent Values
                  </div>
                  {activeColumn.topValues.length === 0 ? (
                    <div className="text-xs text-slate-500">No non-null values observed.</div>
                  ) : (
                    <div className="space-y-2">
                      {activeColumn.topValues.map((item) => (
                        <div key={item.value} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-800 truncate max-w-[220px]">
                              {item.value}
                            </span>
                            <span className="font-mono text-slate-500 tabular-nums">
                              {item.count.toLocaleString()} ({item.pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-900"
                              style={{ width: `${Math.min(100, item.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Numerical Descriptive Statistics Matrix */}
      {numericColumns.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-display text-base font-bold text-slate-900">
              Numerical Columns Descriptive Statistics
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Calculated directly across observed records
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white text-xs font-medium">
                  <th className="px-4 py-2.5">Column</th>
                  <th className="px-4 py-2.5 text-right">Count</th>
                  <th className="px-4 py-2.5 text-right">Mean</th>
                  <th className="px-4 py-2.5 text-right">Median</th>
                  <th className="px-4 py-2.5 text-right">Std Dev</th>
                  <th className="px-4 py-2.5 text-right">Min</th>
                  <th className="px-4 py-2.5 text-right">Q1</th>
                  <th className="px-4 py-2.5 text-right">Q3</th>
                  <th className="px-4 py-2.5 text-right">Max</th>
                  <th className="px-4 py-2.5 text-right">Skewness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {numericColumns.map((col) => {
                  const s = col.numericStats!;
                  return (
                    <tr key={col.name} className="hover:bg-slate-50 h-10">
                      <td className="px-4 py-2 font-semibold text-slate-900 whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                        {s.count.toLocaleString()}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-900">
                        {formatNumber(s.mean)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-800">
                        {formatNumber(s.median)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-800">
                        {formatNumber(s.stdDev)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(s.min)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(s.q1)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(s.q3)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(s.max)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(s.skewness)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Pearson Correlation Matrix */}
      {profile.correlationMatrix.columns.length >= 2 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Pearson Correlation Matrix
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pairwise linear correlation coefficients (r) across non-constant numeric columns
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="text-xs border-collapse">
              <thead>
                <tr>
                  <th className="p-2 text-left text-slate-500 font-medium">Column</th>
                  {profile.correlationMatrix.columns.map((col) => (
                    <th key={col} className="p-2 font-semibold text-slate-800 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {profile.correlationMatrix.columns.map((rowCol, i) => (
                  <tr key={rowCol}>
                    <td className="p-2 font-semibold text-slate-800 whitespace-nowrap pr-4">
                      {rowCol}
                    </td>
                    {profile.correlationMatrix.matrix[i].map((val, j) => {
                      const abs = Math.abs(val);
                      const bg =
                        i === j
                          ? 'bg-slate-900 text-white'
                          : val > 0.5
                            ? 'bg-blue-900 text-white'
                            : val > 0.2
                              ? 'bg-blue-100 text-blue-950'
                              : val < -0.5
                                ? 'bg-amber-700 text-white'
                                : val < -0.2
                                  ? 'bg-amber-100 text-amber-950'
                                  : 'bg-slate-50 text-slate-600';
                      return (
                        <td
                          key={`${i}-${j}`}
                          className={`p-2 text-center font-mono tabular-nums border border-white min-w-[64px] ${bg}`}
                          title={`${rowCol} vs ${profile.correlationMatrix.columns[j]}: ${val} (strength ${(abs * 100).toFixed(0)}%)`}
                        >
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
