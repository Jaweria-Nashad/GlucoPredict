import { AlertCircle, CheckCircle2, Stethoscope } from 'lucide-react';
import type { PredictionResult } from '../types';
import { formatShortDate, isHigherRisk } from '../utils/helpers';
import { ProbabilityGauge } from './ProbabilityGauge';
import { SafetyNotice } from './SafetyNotice';

interface ResultCardProps {
  result: PredictionResult;
  onGoToWhatIf?: () => void;
  onGoToInsights?: () => void;
}

export function ResultCard({ result, onGoToWhatIf, onGoToInsights }: ResultCardProps) {
  const higher = isHigherRisk(result.probability, result.threshold, result.prediction);
  const diffPct = (result.probability - result.threshold) * 100;

  return (
    <div
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Screening result · {formatShortDate(result.receivedAt)}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            {higher ? (
              <AlertCircle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
            )}
            <h3
              className={`text-xl font-semibold tracking-tight ${
                higher
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-teal-700 dark:text-teal-300'
              }`}
            >
              {higher ? 'Higher risk' : 'Lower risk'}
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Model classification: <span className="font-medium text-slate-900 dark:text-slate-100">{result.prediction}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">
              {diffPct >= 0 ? `+${diffPct.toFixed(1)}` : diffPct.toFixed(1)} pts
            </span>{' '}
            vs. threshold
          </p>
        </div>

        <div className="text-right font-mono tabular-nums">
          <div className="text-xs text-slate-500 dark:text-slate-400">Raw score</div>
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {result.probability.toFixed(3)}
          </div>
        </div>
      </div>

      <div className="py-6">
        <ProbabilityGauge
          probability={result.probability}
          threshold={result.threshold}
          higherRisk={higher}
        />
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <Stethoscope className="w-4 h-4 mt-1 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <div>
            <p className="font-medium text-slate-900 dark:text-slate-100">
              Consider speaking with a healthcare professional
            </p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-400">
              {higher
                ? 'This screening result is at or above the model threshold. Only a qualified clinician can evaluate your health with proper lab tests such as HbA1c or fasting plasma glucose.'
                : 'This screening result is below the model threshold, but a low score does not rule out diabetes or prediabetes. Continue routine checkups with a clinician if you have symptoms or risk factors.'}
            </p>
            {result.note && (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Server note: {result.note}
              </p>
            )}
          </div>
        </div>

        {(onGoToInsights || onGoToWhatIf) && (
          <div className="flex flex-wrap gap-2">
            {onGoToInsights && (
              <button
                type="button"
                onClick={onGoToInsights}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 focus-visible:outline-2 focus-visible:outline-teal-600 focus-visible:outline-offset-2 transition-colors whitespace-nowrap"
              >
                Compare in Insights
              </button>
            )}
            {onGoToWhatIf && (
              <button
                type="button"
                onClick={onGoToWhatIf}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-teal-600 focus-visible:outline-offset-2 transition-colors whitespace-nowrap"
              >
                Explore What-If Scenarios
              </button>
            )}
          </div>
        )}

        <SafetyNotice compact />
      </div>
    </div>
  );
}
