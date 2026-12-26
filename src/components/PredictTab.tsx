import { useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import {
  DEFAULT_FORM_VALUES,
  FIELD_SPECS,
  SAMPLE_SCREENING_VALUES,
  type PredictionResult,
  type ScreeningFormValues,
  type ScreeningInput,
  type TabId,
} from '../types';
import { validateScreeningForm } from '../utils/helpers';
import { BmiCalculator } from './BmiCalculator';
import { ResultCard } from './ResultCard';
import { SafetyNotice } from './SafetyNotice';

interface PredictTabProps {
  formValues: ScreeningFormValues;
  onChangeFormValues: (next: ScreeningFormValues) => void;
  latestResult: PredictionResult | null;
  onSubmitScreening: (input: ScreeningInput) => Promise<void>;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onClearError: () => void;
  onNavigate: (tab: TabId) => void;
}

export function PredictTab({
  formValues,
  onChangeFormValues,
  latestResult,
  onSubmitScreening,
  loading,
  error,
  onRetry,
  onClearError,
  onNavigate,
}: PredictTabProps) {
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ScreeningInput, string>>>({});
  const [showBmiCalc, setShowBmiCalc] = useState(false);

  const handleFieldChange = (key: keyof ScreeningInput, value: string) => {
    onChangeFormValues({ ...formValues, [key]: value });
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (error) onClearError();
  };

  const handleLoadSample = () => {
    onChangeFormValues({ ...SAMPLE_SCREENING_VALUES });
    setFieldErrors({});
    onClearError();
  };

  const handleReset = () => {
    onChangeFormValues({ ...DEFAULT_FORM_VALUES });
    setFieldErrors({});
    onClearError();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateScreeningForm(formValues);
    if (!validation.valid || !validation.data) {
      setFieldErrors(validation.errors);
      return;
    }
    setFieldErrors({});
    await onSubmitScreening(validation.data);
  };

  const isDefaultPedigree =
    formValues.DiabetesPedigreeFunction.trim() !== '' &&
    Math.abs(Number(formValues.DiabetesPedigreeFunction) - 0.37) < 0.0001;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Diabetes risk screening
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Enter all six required measurements below. Every field is validated before sending to
            the remote model.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            Load sample
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-5">
            {FIELD_SPECS.map((spec) => {
              const inputId = `field-${spec.key}`;
              const helpId = `help-${spec.key}`;
              const errorId = `error-${spec.key}`;
              const fieldErr = fieldErrors[spec.key];
              const isBmi = spec.key === 'BMI';
              const isPedigree = spec.key === 'DiabetesPedigreeFunction';

              return (
                <div key={spec.key} className={isBmi ? 'sm:col-span-2' : ''}>
                  <div className="flex items-baseline justify-between gap-2">
                    <label
                      htmlFor={inputId}
                      className="text-sm font-medium text-slate-900 dark:text-slate-100"
                    >
                      {spec.label}
                    </label>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {spec.min}–{spec.max} {spec.unit}
                    </span>
                  </div>

                  <input
                    id={inputId}
                    name={spec.key}
                    type="number"
                    inputMode={spec.integer ? 'numeric' : 'decimal'}
                    min={spec.min}
                    max={spec.max}
                    step={spec.step}
                    required
                    value={formValues[spec.key]}
                    onChange={(e) => handleFieldChange(spec.key, e.target.value)}
                    placeholder={spec.placeholder}
                    aria-invalid={Boolean(fieldErr)}
                    aria-describedby={fieldErr ? `${helpId} ${errorId}` : helpId}
                    className={`mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border bg-white dark:bg-slate-900/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-colors ${
                      fieldErr
                        ? 'border-rose-500 dark:border-rose-400 focus:ring-rose-500'
                        : 'border-slate-300 dark:border-slate-700 focus:ring-teal-600 dark:focus:ring-teal-400'
                    }`}
                  />

                  <p id={helpId} className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {spec.help}
                    {isPedigree && isDefaultPedigree && (
                      <span className="ml-1 font-medium text-teal-700 dark:text-teal-400">
                        (family history unknown)
                      </span>
                    )}
                  </p>

                  {fieldErr && (
                    <p
                      id={errorId}
                      role="alert"
                      className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-400"
                    >
                      {fieldErr}
                    </p>
                  )}

                  {isBmi && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => setShowBmiCalc((prev) => !prev)}
                        aria-expanded={showBmiCalc}
                        className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600 rounded"
                      >
                        {showBmiCalc ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {showBmiCalc ? 'Hide height/weight calculator' : 'Calculate BMI from height & weight'}
                      </button>
                      {showBmiCalc && (
                        <BmiCalculator
                          onApply={(bmi) => {
                            handleFieldChange('BMI', bmi);
                            setShowBmiCalc(false);
                          }}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 px-4 py-3 text-sm text-rose-900 dark:text-rose-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-rose-700 dark:text-rose-400" aria-hidden="true" />
                <div className="flex-1">
                  <p className="font-medium">Unable to complete prediction</p>
                  <p className="mt-0.5 text-xs text-rose-800 dark:text-rose-300">{error}</p>
                  <button
                    type="button"
                    onClick={onRetry}
                    disabled={loading}
                    className="mt-2.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-rose-700 hover:bg-rose-800 text-white focus-visible:outline-2 focus-visible:outline-rose-600 transition-colors"
                  >
                    Retry
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-teal-600 focus-visible:outline-offset-2 transition-colors min-w-[170px]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Running screening…
                </>
              ) : (
                'Get risk screening'
              )}
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              All fields required · Live MCP call
            </span>
          </div>
        </form>

        {/* Result Column */}
        <div className="lg:col-span-6 space-y-4">
          {loading ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-8 flex flex-col items-center justify-center text-center min-h-[360px]">
              <Loader2 className="w-8 h-8 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                Contacting the prediction model
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-sm">
                Calling <span className="font-mono text-xs">predict_diabetes</span> on the remote
                MCP server and validating the returned JSON response.
              </p>
            </div>
          ) : latestResult ? (
            <ResultCard
              result={latestResult}
              onGoToInsights={() => onNavigate('insights')}
              onGoToWhatIf={() => onNavigate('what-if')}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-8 space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Your screening result will appear here
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Complete the form and press <strong>Get risk screening</strong> to receive a live
                  probability score, threshold marker, risk category label, and follow-up guidance.
                  You can also click <strong>Load sample</strong> to try realistic measurements.
                </p>
              </div>
              <dl className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Model threshold</dt>
                  <dd className="mt-0.5 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    0.41 (41%)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Privacy</dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                    Saved locally only
                  </dd>
                </div>
              </dl>
              <SafetyNotice compact />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
