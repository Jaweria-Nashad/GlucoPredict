import { Loader2 } from 'lucide-react';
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
import type { DatasetPayload, PredictionResult, TabId } from '../types';
import { SafetyNotice } from './SafetyNotice';

interface InsightsTabProps {
  dataset: DatasetPayload | null;
  datasetLoading: boolean;
  datasetError: string | null;
  onRetryDataset: () => void;
  latestResult: PredictionResult | null;
  isDark: boolean;
  onNavigate: (tab: TabId) => void;
}

const COMPARE_METRICS: Array<{
  key: 'Glucose' | 'BMI' | 'BloodPressure' | 'Age';
  title: string;
  unit: string;
  note: string;
}> = [
  {
    key: 'Glucose',
    title: 'Glucose',
    unit: 'mg/dL',
    note: '2-hour plasma glucose (zeros excluded as missing).',
  },
  {
    key: 'BMI',
    title: 'BMI',
    unit: 'kg/m²',
    note: 'Body mass index (zeros excluded as missing).',
  },
  {
    key: 'BloodPressure',
    title: 'Blood Pressure',
    unit: 'mm Hg',
    note: 'Diastolic blood pressure (zeros excluded as missing).',
  },
  {
    key: 'Age',
    title: 'Age',
    unit: 'years',
    note: 'Participant age in years.',
  },
];

export function InsightsTab({
  dataset,
  datasetLoading,
  datasetError,
  onRetryDataset,
  latestResult,
  isDark,
  onNavigate,
}: InsightsTabProps) {
  const tickColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? '#1f3036' : '#e2e8f0';

  if (datasetLoading && !dataset) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-12 flex flex-col items-center justify-center text-center">
        <Loader2 className="w-7 h-7 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Loading reference dataset statistics…
        </p>
      </div>
    );
  }

  if (datasetError || !dataset) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-6 text-sm text-rose-900 dark:text-rose-200"
      >
        <p className="font-semibold">Unable to load dataset averages</p>
        <p className="mt-1 text-xs">{datasetError || 'Unknown error.'}</p>
        <button
          type="button"
          onClick={onRetryDataset}
          className="mt-3 px-4 py-2 text-xs font-semibold rounded-lg bg-rose-700 hover:bg-rose-800 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Insights vs. dataset averages
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Compare your latest screening values against the mean measurements of the{' '}
            <span className="font-mono tabular-nums">{dataset.totalCount}</span> reference records
            grouped by outcome.
          </p>
        </div>
        {!latestResult && (
          <button
            type="button"
            onClick={() => onNavigate('predict')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors whitespace-nowrap"
          >
            Run a screening to overlay your values
          </button>
        )}
      </div>

      {/* Color legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
        {latestResult && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-sky-600 dark:bg-sky-400" aria-hidden="true" />
            Your screening
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-teal-700 dark:bg-teal-400" aria-hidden="true" />
          Outcome 0 avg (no diabetes, n={dataset.outcomeCounts.negative})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-rose-700 dark:bg-rose-400" aria-hidden="true" />
          Outcome 1 avg (diabetes, n={dataset.outcomeCounts.positive})
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {COMPARE_METRICS.map((metric) => {
          const stat = dataset.stats[metric.key];
          const userVal = latestResult ? latestResult.inputs[metric.key] : null;
          const data = [
            ...(userVal !== null
              ? [
                  {
                    group: 'You',
                    value: Number(userVal.toFixed(1)),
                    fill: isDark ? '#38BDF8' : '#0284C7',
                  },
                ]
              : []),
            {
              group: 'Outcome 0',
              value: Number(stat.outcome0Mean.toFixed(1)),
              fill: isDark ? '#2DD4BF' : '#0F766E',
            },
            {
              group: 'Outcome 1',
              value: Number(stat.outcome1Mean.toFixed(1)),
              fill: isDark ? '#FB7185' : '#BE123C',
            },
          ];

          return (
            <article
              key={metric.key}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {metric.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {metric.note}
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {metric.unit}
                </span>
              </div>

              <div className="mt-4 h-[210px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="group" tick={{ fill: tickColor, fontSize: 12 }} />
                    <YAxis tick={{ fill: tickColor, fontSize: 12 }} width={44} />
                    <Tooltip
                      formatter={(val) => [`${val} ${metric.unit}`, metric.title]}
                      contentStyle={{
                        backgroundColor: isDark ? '#121C20' : '#FFFFFF',
                        borderColor: isDark ? '#1F3036' : '#CBD5E1',
                        color: isDark ? '#F1F5F9' : '#0F172A',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={68}>
                      {data.map((entry) => (
                        <Cell key={entry.group} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <dl className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Your value</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {userVal !== null ? `${userVal.toFixed(1)}` : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Outcome 0 avg</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-300">
                    {stat.outcome0Mean.toFixed(1)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Outcome 1 avg</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums text-rose-700 dark:text-rose-300">
                    {stat.outcome1Mean.toFixed(1)}
                  </dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Averages exclude missing zero entries in Glucose ({dataset.stats.Glucose.missingCount}),
        BloodPressure ({dataset.stats.BloodPressure.missingCount}), and BMI (
        {dataset.stats.BMI.missingCount}). Comparing to group averages is educational only and does
        not diagnose disease.
      </p>

      <SafetyNotice compact />
    </div>
  );
}
