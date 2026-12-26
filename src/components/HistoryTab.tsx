import { useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Trash2 } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HistoryEntry, TabId } from '../types';
import { exportHistoryToCsv, formatShortDate, isHigherRisk } from '../utils/helpers';
import { SafetyNotice } from './SafetyNotice';

interface HistoryTabProps {
  history: HistoryEntry[];
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  isDark: boolean;
  onNavigate: (tab: TabId) => void;
}

export function HistoryTab({
  history,
  onDeleteEntry,
  onClearAll,
  isDark,
  onNavigate,
}: HistoryTabProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const tickColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? '#1f3036' : '#e2e8f0';

  // Chronological order for trend line
  const trendData = [...history]
    .reverse()
    .map((entry, idx) => ({
      index: idx + 1,
      date: formatShortDate(entry.receivedAt),
      probability: Number((entry.probability * 100).toFixed(1)),
      threshold: Number((entry.threshold * 100).toFixed(1)),
      label: entry.prediction,
      source: entry.source === 'what-if' ? 'What-If' : 'Predict',
    }));

  const referenceThreshold = history[0]?.threshold ?? 0.41;

  if (history.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Screening history
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Past screenings are stored privately in your browser using localStorage.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-10 text-center">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No saved screenings yet
          </h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Each screening you run on the Predict or What-If tab is saved automatically on this
            device so you can track trends and export CSV records.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('predict')}
            className="mt-5 px-5 py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors"
          >
            Start your first screening
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Screening history
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            <span className="font-mono tabular-nums">{history.length}</span> saved{' '}
            {history.length === 1 ? 'entry' : 'entries'} stored locally in this browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportHistoryToCsv(history)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 focus-visible:outline-2 focus-visible:outline-rose-600 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear all
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-rose-700 hover:bg-rose-800 text-white focus-visible:outline-2 focus-visible:outline-rose-600 whitespace-nowrap"
              >
                Confirm clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Trend Line Chart */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Risk probability trend
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Dashed line shows threshold ({Math.round(referenceThreshold * 100)}%)
          </span>
        </div>
        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData} margin={{ top: 14, right: 20, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: tickColor, fontSize: 11 }}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={[0, 100]}
                unit="%"
                tick={{ fill: tickColor, fontSize: 12 }}
                width={46}
              />
              <Tooltip
                formatter={(val) => [`${val}%`, 'Probability']}
                labelFormatter={(label) => `Date: ${label}`}
                contentStyle={{
                  backgroundColor: isDark ? '#121C20' : '#FFFFFF',
                  borderColor: isDark ? '#1F3036' : '#CBD5E1',
                  color: isDark ? '#F1F5F9' : '#0F172A',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <ReferenceLine
                y={Math.round(referenceThreshold * 100)}
                stroke={isDark ? '#FBBF24' : '#B45309'}
                strokeDasharray="5 4"
              />
              <Line
                type="monotone"
                dataKey="probability"
                stroke={isDark ? '#2DD4BF' : '#0F766E'}
                strokeWidth={2.5}
                dot={{ r: 4, fill: isDark ? '#2DD4BF' : '#0F766E' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Saved Entries Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-900/70 text-xs font-medium text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">Date</th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">Source</th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">Classification</th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">Probability</th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">Glucose</th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">BMI</th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">BP</th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">Age</th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {history.map((entry) => {
                const higher = isHigherRisk(entry.probability, entry.threshold, entry.prediction);
                return (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatShortDate(entry.receivedAt)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {entry.source === 'what-if' ? 'What-If' : 'Predict'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          higher
                            ? 'text-rose-700 dark:text-rose-300'
                            : 'text-teal-700 dark:text-teal-300'
                        }`}
                      >
                        {higher ? (
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {entry.prediction}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {(entry.probability * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {entry.inputs.Glucose}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {entry.inputs.BMI.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {entry.inputs.BloodPressure}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {entry.inputs.Age}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        aria-label={`Delete screening from ${formatShortDate(entry.receivedAt)}`}
                        className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 focus-visible:outline-2 focus-visible:outline-rose-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <SafetyNotice compact />
    </div>
  );
}
