import { SafetyNotice } from './SafetyNotice';

const METRICS = [
  { label: 'ROC AUC', value: '0.813', desc: 'Overall ability to rank positive cases above negative ones.' },
  { label: 'Accuracy', value: '0.71', desc: '110 of 154 test cases classified correctly (71%).' },
  { label: 'Precision', value: '0.59', desc: '32 of 54 higher-risk flags were true positives.' },
  { label: 'Recall', value: '0.59', desc: '32 of 54 actual positive cases were detected.' },
  { label: 'Threshold', value: '0.41', desc: 'Scores at or above 41% are labeled higher risk.' },
];

export function ModelInfoTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Model information &amp; performance
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Evaluation summary reported for the deployed Logistic Regression screening model.
        </p>
      </div>

      {/* Overview row */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6">
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Algorithm</dt>
            <dd className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
              Logistic Regression
            </dd>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Interpretable linear model outputting calibrated probabilities between 0 and 1.
            </p>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Dataset size</dt>
            <dd className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              768 records
            </dd>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              614 training split (80%) · 154 held-out test set (20%).
            </p>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Test set evaluated</dt>
            <dd className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              154 records
            </dd>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              100 Outcome 0 (negative) · 54 Outcome 1 (positive).
            </p>
          </div>
        </dl>
      </section>

      {/* Metrics grid */}
      <section aria-labelledby="metrics-heading">
        <h3
          id="metrics-heading"
          className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3"
        >
          Key evaluation metrics
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {METRICS.map((m) => (
            <div
              key={m.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-5"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{m.label}</p>
              <p className="mt-1.5 text-3xl font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-300">
                {m.value}
              </p>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {m.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Confusion Matrix */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Confusion matrix (n = 154, threshold 0.41)
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Rows show actual clinical outcomes; columns show what the model predicted.
          </p>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-center">
              <thead>
                <tr>
                  <th className="p-2 text-left text-xs font-medium text-slate-500 dark:text-slate-400" />
                  <th className="p-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Predicted: Lower risk (0)
                  </th>
                  <th className="p-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Predicted: Higher risk (1)
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th
                    scope="row"
                    className="p-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                  >
                    Actual: Negative (0)
                  </th>
                  <td className="p-4 border border-white dark:border-[#121C20] bg-teal-50 dark:bg-teal-950/50 rounded-lg">
                    <div className="text-3xl font-mono font-semibold tabular-nums text-teal-800 dark:text-teal-300">
                      78
                    </div>
                    <div className="mt-1 text-xs font-medium text-teal-900/80 dark:text-teal-200/80">
                      True Negatives
                    </div>
                  </td>
                  <td className="p-4 border border-white dark:border-[#121C20] bg-amber-50 dark:bg-amber-950/35 rounded-lg">
                    <div className="text-3xl font-mono font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                      22
                    </div>
                    <div className="mt-1 text-xs font-medium text-amber-900/80 dark:text-amber-200/80">
                      False Positives
                    </div>
                  </td>
                </tr>
                <tr>
                  <th
                    scope="row"
                    className="p-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                  >
                    Actual: Positive (1)
                  </th>
                  <td className="p-4 border border-white dark:border-[#121C20] bg-rose-50 dark:bg-rose-950/40 rounded-lg">
                    <div className="text-3xl font-mono font-semibold tabular-nums text-rose-800 dark:text-rose-300">
                      22
                    </div>
                    <div className="mt-1 text-xs font-medium text-rose-900/80 dark:text-rose-200/80">
                      False Negatives
                    </div>
                  </td>
                  <td className="p-4 border border-white dark:border-[#121C20] bg-teal-50 dark:bg-teal-950/50 rounded-lg">
                    <div className="text-3xl font-mono font-semibold tabular-nums text-teal-800 dark:text-teal-300">
                      32
                    </div>
                    <div className="mt-1 text-xs font-medium text-teal-900/80 dark:text-teal-200/80">
                      True Positives
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            How to read these numbers
          </h3>
          <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Why threshold 0.41?</strong>{' '}
              Lowering the cutoff from 0.50 to 0.41 flags more potential positive cases (improving
              recall) while accepting a modest number of false alarms.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">False negatives (22):</strong>{' '}
              Some people with diabetes still receive a lower-risk score. That is why a low score
              cannot replace a doctor&apos;s evaluation or blood test.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">False positives (22):</strong>{' '}
              A higher-risk flag means your inputs resemble higher-risk cases in the dataset—not a
              confirmed diagnosis.
            </li>
          </ul>
        </div>
      </section>

      <SafetyNotice />
    </div>
  );
}
