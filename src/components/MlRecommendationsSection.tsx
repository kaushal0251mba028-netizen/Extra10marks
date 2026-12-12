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
import { Award, Info } from 'lucide-react';
import type { AIAdvisoryResult } from '../types/analytics.ts';
import { formatCategoryLabel } from '../utils/formatters.ts';

interface MlRecommendationsSectionProps {
  advisory: AIAdvisoryResult;
  selectedObjectiveId: string;
  onSelectObjective: (id: string) => void;
}

export const MlRecommendationsSection: React.FC<MlRecommendationsSectionProps> = ({
  advisory,
  selectedObjectiveId,
  onSelectObjective,
}) => {
  const activeObjective =
    advisory.analyticalObjectives.find((o) => o.id === selectedObjectiveId) ??
    advisory.analyticalObjectives[0];

  if (!activeObjective) return null;

  const chartData = activeObjective.algorithms.map((a) => ({
    name: a.name,
    score: a.suitabilityScore,
    isBest: a.isBest,
  }));

  const bestAlgo = activeObjective.algorithms.find((a) => a.isBest) ?? activeObjective.algorithms[0];

  return (
    <div className="space-y-6">
      {/* Honest Disclaimer Notice */}
      <div className="bg-slate-900 text-white rounded-xl p-4 flex items-start gap-3 text-xs">
        <Info className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
        <span className="leading-relaxed text-slate-200">{advisory.advisoryDisclaimer}</span>
      </div>

      {/* Objective Selector Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-1.5">
        {advisory.analyticalObjectives.map((obj) => {
          const active = obj.id === activeObjective.id;
          return (
            <button
              key={obj.id}
              type="button"
              onClick={() => onSelectObjective(obj.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-blue-900 text-white'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {obj.title}
            </button>
          );
        })}
      </div>

      {/* Objective Context + Suitability Score Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-blue-900">
              {formatCategoryLabel(activeObjective.category)}
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              {activeObjective.title}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {activeObjective.businessQuestion}
            </p>
          </div>

          {bestAlgo && (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
                <Award className="w-4 h-4" />
                Top Ranked Algorithm
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-base font-bold text-slate-900">
                  {bestAlgo.name}
                </span>
                <span className="font-mono text-sm font-bold text-blue-900 tabular-nums">
                  {bestAlgo.suitabilityScore} / 100
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{bestAlgo.whySuitable}</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              AI Suitability Score Comparison (0–100)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Relative suitability based on dataset dimensionality, sample size, and feature types
            </p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={150}
                  tick={{ fontSize: 11, fill: '#0f172a', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown) => [`${value} / 100`, 'Suitability Score']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="score" radius={[0, 4, 4, 0]} maxBarSize={26}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.isBest ? '#1e3a8a' : '#64748b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Detailed Ranked Algorithms List */}
      <section className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {activeObjective.algorithms.map((algo) => (
          <div key={`${algo.rank}-${algo.name}`} className="p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
                  <span className="font-mono font-bold text-blue-900 tabular-nums">
                    Rank #{algo.rank}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{algo.family}</span>
                  {algo.isBest && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-emerald-700">Best Recommended Algorithm</span>
                    </>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900">{algo.name}</h3>
              </div>

              <div className="text-right">
                <div className="text-xs text-slate-500">Suitability Score</div>
                <div className="font-mono text-2xl font-bold text-blue-900 tabular-nums">
                  {algo.suitabilityScore}
                  <span className="text-sm font-normal text-slate-400">/100</span>
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{algo.whySuitable}</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
              <div>
                <div className="font-semibold text-slate-900 mb-1">Target & Input Variables</div>
                <div className="text-slate-600 font-mono">
                  Target: {algo.targetVariable ?? 'None (Unsupervised)'}
                </div>
                <div className="text-slate-600 font-mono mt-1 break-words">
                  Inputs: {algo.inputVariables.join(', ')}
                </div>
              </div>

              <div>
                <div className="font-semibold text-slate-900 mb-1">Evaluation Metrics</div>
                <ul className="space-y-1 text-slate-600">
                  {algo.evaluationMetrics.map((m) => (
                    <li key={m}>· {m}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="font-semibold text-slate-900 mb-1">Advantages & Limitations</div>
                <div className="space-y-1.5 text-slate-600">
                  <div>
                    <span className="font-semibold text-emerald-800">Pros: </span>
                    {algo.advantages.join('; ')}
                  </div>
                  <div>
                    <span className="font-semibold text-amber-800">Limits: </span>
                    {algo.limitations.join('; ')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
};
