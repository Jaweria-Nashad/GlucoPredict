import { useState } from 'react';
import { Calculator } from 'lucide-react';

interface BmiCalculatorProps {
  onApply: (bmi: string) => void;
}

export function BmiCalculator({ onApply }: BmiCalculatorProps) {
  const [unit, setUnit] = useState<'metric' | 'imperial'>('metric');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [weightLb, setWeightLb] = useState('');
  const [error, setError] = useState('');
  const [computed, setComputed] = useState<number | null>(null);

  const handleCalculate = () => {
    setError('');
    setComputed(null);

    if (unit === 'metric') {
      const h = Number(heightCm);
      const w = Number(weightKg);
      if (!Number.isFinite(h) || h < 80 || h > 250) {
        setError('Enter height in cm between 80 and 250.');
        return;
      }
      if (!Number.isFinite(w) || w < 20 || w > 350) {
        setError('Enter weight in kg between 20 and 350.');
        return;
      }
      const bmi = w / ((h / 100) * (h / 100));
      setComputed(Number(bmi.toFixed(1)));
    } else {
      const ft = Number(heightFt);
      const inches = heightIn.trim() === '' ? 0 : Number(heightIn);
      const lb = Number(weightLb);
      const totalIn = ft * 12 + inches;
      if (!Number.isFinite(ft) || !Number.isFinite(inches) || totalIn < 36 || totalIn > 96) {
        setError('Enter height between 3 ft and 8 ft.');
        return;
      }
      if (!Number.isFinite(lb) || lb < 45 || lb > 750) {
        setError('Enter weight in lbs between 45 and 750.');
        return;
      }
      const bmi = (lb / (totalIn * totalIn)) * 703;
      setComputed(Number(bmi.toFixed(1)));
    }
  };

  return (
    <div className="mt-2 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
          <Calculator className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          Height &amp; weight BMI calculator
        </span>
        <div
          className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80"
          role="group"
          aria-label="Measurement units"
        >
          <button
            type="button"
            onClick={() => {
              setUnit('metric');
              setError('');
              setComputed(null);
            }}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              unit === 'metric'
                ? 'bg-white dark:bg-[#121C20] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            cm / kg
          </button>
          <button
            type="button"
            onClick={() => {
              setUnit('imperial');
              setError('');
              setComputed(null);
            }}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              unit === 'imperial'
                ? 'bg-white dark:bg-[#121C20] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            ft·in / lb
          </button>
        </div>
      </div>

      {unit === 'metric' ? (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="bmi-cm" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
              Height (cm)
            </label>
            <input
              id="bmi-cm"
              type="number"
              inputMode="decimal"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              placeholder="165"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-400"
            />
          </div>
          <div>
            <label htmlFor="bmi-kg" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
              Weight (kg)
            </label>
            <input
              id="bmi-kg"
              type="number"
              inputMode="decimal"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="72"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-400"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="bmi-ft" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
              Feet
            </label>
            <input
              id="bmi-ft"
              type="number"
              inputMode="numeric"
              value={heightFt}
              onChange={(e) => setHeightFt(e.target.value)}
              placeholder="5"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-400"
            />
          </div>
          <div>
            <label htmlFor="bmi-in" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
              Inches
            </label>
            <input
              id="bmi-in"
              type="number"
              inputMode="numeric"
              value={heightIn}
              onChange={(e) => setHeightIn(e.target.value)}
              placeholder="5"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-400"
            />
          </div>
          <div>
            <label htmlFor="bmi-lb" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
              Weight (lb)
            </label>
            <input
              id="bmi-lb"
              type="number"
              inputMode="decimal"
              value={weightLb}
              onChange={(e) => setWeightLb(e.target.value)}
              placeholder="158"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-400"
            />
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-rose-700 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleCalculate}
          className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          Compute BMI
        </button>

        {computed !== null && (
          <div className="flex items-center gap-3">
            <span className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              BMI: {computed}
            </span>
            {computed >= 10 && computed <= 80 ? (
              <button
                type="button"
                onClick={() => onApply(computed.toFixed(1))}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 transition-colors"
              >
                Use {computed}
              </button>
            ) : (
              <span className="text-xs text-rose-700 dark:text-rose-400">
                Outside screening range (10–80)
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
