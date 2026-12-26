import { AlertTriangle } from 'lucide-react';
import { COHORT_WARNING, SAFETY_DISCLAIMER } from '../types';

interface SafetyNoticeProps {
  compact?: boolean;
}

export function SafetyNotice({ compact = false }: SafetyNoticeProps) {
  return (
    <div
      role="note"
      className={`rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/25 text-amber-950 dark:text-amber-100 ${
        compact ? 'px-4 py-3 text-xs leading-relaxed' : 'px-5 py-4 text-sm leading-relaxed'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle
          className={`${compact ? 'w-4 h-4 mt-0.5' : 'w-4 h-4 mt-0.5'} shrink-0 text-amber-700 dark:text-amber-400`}
          aria-hidden="true"
        />
        <div>
          <p className="font-semibold text-amber-950 dark:text-amber-100">
            {SAFETY_DISCLAIMER}
          </p>
          <p className="mt-1 text-amber-900/90 dark:text-amber-200/85">
            {COHORT_WARNING}
          </p>
        </div>
      </div>
    </div>
  );
}
