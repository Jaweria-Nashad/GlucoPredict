import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  SAMPLE_SCREENING_VALUES,
  type PredictionResult,
  type ScreeningInput,
  type TabId,
} from '../types';
import { isHigherRisk } from '../utils/helpers';
import { SafetyNotice } from './SafetyNotice';

interface WhatIfTabProps {
  baselineResult: PredictionResult | null;
  onRunWhatIf: (input: ScreeningInput) => Promise<PredictionResult | null>;
  loading: boolean;
  error: string | null;
  onClearError: () => void;
  isDark: boolean;
  onNavigate: (tab: TabId) => void;
}

const DEFAULT_BASELINE: ScreeningInput = {
  Pregnancies: Number(SAMPLE_SCREENING_VALUES.Pregnancies),
  Glucose: Number(SAMPLE_SCREENING_VALUES.Glucose),
  BloodPressure: Number(SAMPLE_SCREENING_VALUES.BloodPressure),
  BMI: Number(SAMPLE_SCREENING_VALUES.BMI),
  DiabetesPedigreeFunction: Number(SAMPLE_SCREENING_VALUES.DiabetesPedigreeFunction),
  Age: Number(SAMPLE_SCREENING_VALUES.Age),
};

export function WhatIfTab({
  baselineResult,
  onRunWhatIf,
  loading,
  error,
  onClearError,
  isDark,
  onNavigate,
}: WhatIfTabProps) {
  const baseInputs = baselineResult?.inputs ?? DEFAULT_BASELINE;
  const [glucose, setGlucose] = useState(baseInputs.Glucose);
  const [bmi, setBmi] = useState(baseInputs.BMI);
  const [comparison, setComparison] = useState<PredictionResult | null>(null);

  useEffect(() => {
    const src = baselineResult?.inputs ?? DEFAULT_BASELINE;
    setGlucose(src.Glucose);
    setBmi(src.BMI);
    setComparison(null);
  }, [baselineResult?.receivedAt]);

  const handleCalculate = async () => {
    onClearError();
    const nextInput: ScreeningInput = {
      ...baseInputs,
      Glucose: glucose,
      BMI: bmi,
    };
    const res = await onRunWhatIf(nextInput);
    if (res) {
      setComparison(res);
    }
  };

  const handleResetSliders = () => {
    setGlucose(baseInputs.Glucose);
    setBmi(baseInputs.BMI);
    setComparison(null);
    onClearError();
  };

  const hasChanges = glucose !== baseInputs.Glucose || bmi !== baseInputs.BMI;
  const oldProb = baselineResult?.probability ?? null;
  const newProb = comparison?.probability ?? null;
  const threshold = comparison?.threshold ?? baselineResult?.threshold ?? 0.41;
  const deltaPct = oldProb !== null && newProb !== null ? (newProb - oldProb) * 100 : null;

  const chartData = [
    ...(baselineResult
      ? [
          {
            name: 'Previous',
            probability: Number((baselineResult.probability * 100).toFixed(1)),
            higher: isHigherRisk(
              baselineResult.probability,
              baselineResult.threshold,
              baselineResult.prediction
            ),
          },
        ]
      : []),
    ...(comparison
      ? [
          {
            name: 'What-If',
            probability: Number((comparison.probability * 100).toFixed(1)),
            higher: isHigherRisk(comparison.probability, comparison.threshold, comparison.prediction),
          },
        ]
      : []),
  ];

  const tickColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? '#1f3036' : '#e2e8f0';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            What-If scenario explorer
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Adjust Glucose and BMI sliders, then click <strong>Calculate</strong> to query the live
            model. Moving sliders does not call the server automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('predict')}
          className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors whitespace-nowrap"
        >
          {baselineResult ? 'Edit baseline values' : 'Run a screening first'}
        </button>
      </div>

      {!baselineResult && (
        <div className="rounded-xl border border-teal-200 dark:border-teal-800/70 bg-teal-50/70 dark:bg-teal-950/25 px-4 py-3 text-sm text-teal-950 dark:text-teal-100">
          Using sample baseline values (Pregnancies {DEFAULT_BASELINE.Pregnancies}, BloodPressure{' '}
          {DEFAULT_BASELINE.BloodPressure}, DPF {DEFAULT_BASELINE.DiabetesPedigreeFunction}, Age{' '}
          {DEFAULT_BASELINE.Age}). Submit a screening in the Predict tab to compare against your
          own baseline.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Slider controls */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6 space-y-6">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Adjust modifiable measurements
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Other values remain fixed at baseline: Pregnancies{' '}
              <span className="font-mono tabular-nums">{baseInputs.Pregnancies}</span> · BP{' '}
              <span className="font-mono tabular-nums">{baseInputs.BloodPressure}</span> mm Hg · DPF{' '}
              <span className="font-mono tabular-nums">{baseInputs.DiabetesPedigreeFunction}</span> · Age{' '}
              <span className="font-mono tabular-nums">{baseInputs.Age}</span>
            </p>
          </div>

          {/* Glucose Slider */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="whatif-glucose"
                className="text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                Glucose
              </label>
              <div className="font-mono tabular-nums text-sm">
                <span className="text-lg font-semibold text-teal-700 dark:text-teal-300">
                  {glucose}
                </span>
                <span className="ml-1 text-xs text-slate-500 dark:text-slate-400">mg/dL</span>
                {glucose !== baseInputs.Glucose && (
                  <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                    ({glucose > baseInputs.Glucose ? '+' : ''}
                    {glucose - baseInputs.Glucose})
                  </span>
                )}
              </div>
            </div>
            <input
              id="whatif-glucose"
              type="range"
              min={40}
              max={400}
              step={1}
              value={glucose}
              onChange={(e) => setGlucose(Number(e.target.value))}
              className="w-full gp-slider"
            />
            <div className="flex justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>40</span>
              <span>Baseline: {baseInputs.Glucose}</span>
              <span>400</span>
            </div>
          </div>

          {/* BMI Slider */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="whatif-bmi"
                className="text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                BMI
              </label>
              <div className="font-mono tabular-nums text-sm">
                <span className="text-lg font-semibold text-teal-700 dark:text-teal-300">
                  {bmi.toFixed(1)}
                </span>
                <span className="ml-1 text-xs text-slate-500 dark:text-slate-400">kg/m²</span>
                {bmi !== baseInputs.BMI && (
                  <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                    ({bmi > baseInputs.BMI ? '+' : ''}
                    {(bmi - baseInputs.BMI).toFixed(1)})
                  </span>
                )}
              </div>
            </div>
            <input
              id="whatif-bmi"
              type="range"
              min={10}
              max={80}
              step={0.1}
              value={bmi}
              onChange={(e) => setBmi(Number(e.target.value))}
              className="w-full gp-slider"
            />
            <div className="flex justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>10.0</span>
              <span>Baseline: {baseInputs.BMI.toFixed(1)}</span>
              <span>80.0</span>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 px-4 py-3 text-sm text-rose-900 dark:text-rose-200"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-rose-700 dark:text-rose-400" aria-hidden="true" />
                <div>
                  <p className="font-medium text-xs">{error}</p>
                  <button
                    type="button"
                    onClick={handleCalculate}
                    disabled={loading}
                    className="mt-2 px-3 py-1 text-xs font-semibold rounded-md bg-rose-700 hover:bg-rose-800 text-white"
                  >
                    Retry
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCalculate}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-teal-600 focus-visible:outline-offset-2 transition-colors min-w-[140px]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Calculating…
                </>
              ) : (
                'Calculate'
              )}
            </button>
            <button
              type="button"
              onClick={handleResetSliders}
              disabled={loading || (!hasChanges && !comparison)}
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 transition-colors"
            >
              Reset sliders
            </button>
          </div>
        </section>

        {/* Comparison Results */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Old vs. new comparison
            </h3>
            {deltaPct !== null && (
              <span
                className={`text-sm font-mono font-semibold tabular-nums ${
                  deltaPct < 0
                    ? 'text-teal-700 dark:text-teal-300'
                    : deltaPct > 0
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {deltaPct > 0 ? `+${deltaPct.toFixed(1)}` : deltaPct.toFixed(1)} percentage pts
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
            {/* Baseline panel */}
            <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-4 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {baselineResult ? 'Previous screening' : 'Baseline inputs (not yet scored)'}
                </p>
                {baselineResult ? (
                  <>
                    <p className="mt-2 text-3xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {(baselineResult.probability * 100).toFixed(1)}%
                    </p>
                    <p
                      className={`mt-1 inline-flex items-center gap-1.5 text-xs font-semibold ${
                        isHigherRisk(
                          baselineResult.probability,
                          baselineResult.threshold,
                          baselineResult.prediction
                        )
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-teal-700 dark:text-teal-300'
                      }`}
                    >
                      {isHigherRisk(
                        baselineResult.probability,
                        baselineResult.threshold,
                        baselineResult.prediction
                      ) ? (
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {baselineResult.prediction}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Run a prediction on the Predict tab to compare against an existing score.
                  </p>
                )}
              </div>
              <p className="mt-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                Glucose {baseInputs.Glucose} mg/dL · BMI {baseInputs.BMI.toFixed(1)}
              </p>
            </div>

            {/* New What-If panel */}
            <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-4 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <ArrowRight className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  What-If scenario
                </p>
                {loading ? (
                  <div className="mt-3 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    Querying model…
                  </div>
                ) : comparison ? (
                  <>
                    <p className="mt-2 text-3xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {(comparison.probability * 100).toFixed(1)}%
                    </p>
                    <p
                      className={`mt-1 inline-flex items-center gap-1.5 text-xs font-semibold ${
                        isHigherRisk(comparison.probability, comparison.threshold, comparison.prediction)
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-teal-700 dark:text-teal-300'
                      }`}
                    >
                      {isHigherRisk(
                        comparison.probability,
                        comparison.threshold,
                        comparison.prediction
                      ) ? (
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {comparison.prediction}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Adjust sliders and press <strong>Calculate</strong> to fetch the updated score.
                  </p>
                )}
              </div>
              <p className="mt-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                Glucose {glucose} mg/dL · BMI {bmi.toFixed(1)}
              </p>
            </div>
          </div>

          {chartData.length > 0 && (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 18, right: 20, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 12 }} />
                  <YAxis
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fill: tickColor, fontSize: 12 }}
                    width={46}
                  />
                  <Tooltip
                    formatter={(val) => [`${val}%`, 'Probability']}
                    contentStyle={{
                      backgroundColor: isDark ? '#121C20' : '#FFFFFF',
                      borderColor: isDark ? '#1F3036' : '#CBD5E1',
                      color: isDark ? '#F1F5F9' : '#0F172A',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine
                    y={Math.round(threshold * 100)}
                    stroke={isDark ? '#FBBF24' : '#B45309'}
                    strokeDasharray="5 4"
                    label={{
                      value: `Threshold ${Math.round(threshold * 100)}%`,
                      position: 'insideTopRight',
                      fill: isDark ? '#FCD34D' : '#92400E',
                      fontSize: 11,
                    }}
                  />
                  <Bar dataKey="probability" radius={[6, 6, 0, 0]} maxBarSize={76}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.higher
                            ? isDark
                              ? '#FB7185'
                              : '#BE123C'
                            : isDark
                              ? '#2DD4BF'
                              : '#0F766E'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <SafetyNotice compact />
        </section>
      </div>
    </div>
  );
}
