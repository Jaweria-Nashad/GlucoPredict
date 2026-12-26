import { ArrowRight, CheckCircle2, Loader2, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import type { McpStatus, TabId } from '../types';
import { formatShortDate } from '../utils/helpers';
import { SafetyNotice } from './SafetyNotice';

interface HomeTabProps {
  mcpStatus: McpStatus | null;
  mcpLoading: boolean;
  onRefreshMcp: () => void;
  onNavigate: (tab: TabId) => void;
  historyCount: number;
}

export function HomeTab({
  mcpStatus,
  mcpLoading,
  onRefreshMcp,
  onNavigate,
  historyCount,
}: HomeTabProps) {
  const isConnected = mcpStatus?.connected === true;
  const schemaFields =
    mcpStatus?.inputSchema &&
    typeof mcpStatus.inputSchema.properties === 'object' &&
    mcpStatus.inputSchema.properties !== null
      ? Object.keys(mcpStatus.inputSchema.properties)
      : [];

  return (
    <div className="space-y-10">
      {/* Hero section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-8 flex flex-col justify-center">
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400 tracking-wide">
            Educational diabetes risk screening
          </p>
          <h1 className="mt-3 text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.15]">
            Clear, live risk screening powered by a remote clinical model.
          </h1>
          <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-[62ch]">
            GlucoPredict sends six standard health measurements securely from this server to a
            live machine-learning model through the Model Context Protocol (MCP). Review your
            estimated probability against the model threshold, compare values against the training
            dataset, and test how Glucose and BMI changes affect the score.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('predict')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-teal-600 focus-visible:outline-offset-2 transition-colors whitespace-nowrap"
            >
              Start screening
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('data-explorer')}
              className="px-5 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 focus-visible:outline-2 focus-visible:outline-teal-600 focus-visible:outline-offset-2 transition-colors whitespace-nowrap"
            >
              Explore dataset
            </button>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>768 reference records</span>
            <span aria-hidden="true">·</span>
            <span>ROC AUC <span className="font-mono tabular-nums">0.813</span></span>
            <span aria-hidden="true">·</span>
            <span>Decision threshold <span className="font-mono tabular-nums">0.41</span></span>
            {historyCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="text-teal-700 dark:text-teal-400 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600 rounded"
                >
                  {historyCount} saved {historyCount === 1 ? 'screening' : 'screenings'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Real MCP Connection Status Card */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                MCP Server Status
              </h2>
              <button
                type="button"
                onClick={onRefreshMcp}
                disabled={mcpLoading}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors"
                aria-label="Refresh MCP connection status"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${mcpLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Refresh
              </button>
            </div>

            <div className="mt-4">
              {mcpLoading && !mcpStatus ? (
                <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  Checking MCP server connection…
                </div>
              ) : isConnected ? (
                <div className="flex items-center gap-2 text-sm font-semibold text-teal-700 dark:text-teal-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Connected</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm font-semibold text-rose-700 dark:text-rose-300">
                  <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Unavailable</span>
                </div>
              )}

              {mcpStatus && !isConnected && mcpStatus.error && (
                <p className="mt-2 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                  {mcpStatus.error}
                </p>
              )}
            </div>

            <dl className="mt-5 space-y-2.5 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Tool</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100">
                  {mcpStatus?.toolName || 'predict_diabetes'}
                </dd>
              </div>
              {mcpStatus?.host && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Host</dt>
                  <dd className="font-mono text-slate-900 dark:text-slate-100 truncate">
                    {mcpStatus.host}
                  </dd>
                </div>
              )}
              {isConnected && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Transport</dt>
                  <dd className="text-slate-900 dark:text-slate-100">Streamable HTTP</dd>
                </div>
              )}
              {schemaFields.length > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Schema inputs</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {schemaFields.length} fields
                  </dd>
                </div>
              )}
              {isConnected && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Bearer auth</dt>
                  <dd className="text-slate-900 dark:text-slate-100">
                    {mcpStatus?.authConfigured ? 'Configured' : 'Not set'}
                  </dd>
                </div>
              )}
              {mcpStatus?.checkedAt && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Last checked</dt>
                  <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {formatShortDate(mcpStatus.checkedAt)}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <p className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Predictions are executed server-side only. No predictions are ever estimated or
            simulated in your browser.
          </p>
        </aside>
      </section>

      {/* 3 Steps */}
      <section aria-labelledby="how-to-use-heading">
        <h2
          id="how-to-use-heading"
          className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100"
        >
          How to use GlucoPredict in 3 steps
        </h2>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              num: '01',
              title: 'Enter your health values',
              body: 'Fill in six required fields on the Predict tab: Pregnancies, Glucose, BloodPressure, BMI, DiabetesPedigreeFunction (defaults to 0.37 if unknown), and Age. Use the built-in BMI calculator if needed.',
            },
            {
              num: '02',
              title: 'Run the live model screening',
              body: 'This app validates your numbers and sends them through the backend MCP client to the predict_diabetes tool, returning a probability, classification label, and threshold.',
            },
            {
              num: '03',
              title: 'Compare and plan next steps',
              body: 'Inspect how your measurements compare with the dataset averages in Insights, test Glucose and BMI scenarios in What-If, and review saved screenings in History.',
            },
          ].map((step) => (
            <div
              key={step.num}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6"
            >
              <span className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-400">
                Step {step.num}
              </span>
              <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                {step.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Safety reminder */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          Important screening notice
        </div>
        <SafetyNotice />
      </section>
    </div>
  );
}
