import { ArrowDown, ArrowRight, Lock, Server, ShieldAlert } from 'lucide-react';
import { SafetyNotice } from './SafetyNotice';

const PIPELINE_STEPS = [
  {
    step: '1',
    title: 'Web app',
    detail: 'Validates your 6 inputs in the browser and displays accessible results.',
  },
  {
    step: '2',
    title: 'Node.js MCP client',
    detail: 'Server-only @modelcontextprotocol/sdk calls listTools then predict_diabetes.',
  },
  {
    step: '3',
    title: 'n8n MCP server',
    detail: 'Streamable HTTP trigger routes the tool call into an HTTP Request node.',
  },
  {
    step: '4',
    title: 'FastAPI service',
    detail: 'Validates the JSON payload and prepares features for inference.',
  },
  {
    step: '5',
    title: 'ML model',
    detail: 'Logistic Regression returns probability, prediction, threshold, and note.',
  },
];

export function AboutTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          About GlucoPredict
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          How predictions travel end to end, key model limitations, and how your data is handled.
        </p>
      </div>

      {/* Architecture flow */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            How it works
          </h3>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Web app → MCP server → n8n HTTP Request tool → FastAPI → ML model
        </p>

        <ol className="mt-6 grid grid-cols-1 lg:grid-cols-5 gap-3 items-stretch">
          {PIPELINE_STEPS.map((node, index) => (
            <li key={node.step} className="flex flex-col lg:flex-row items-center gap-2">
              <div className="w-full h-full rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-400">
                    Stage {node.step}
                  </span>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {node.title}
                  </h4>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {node.detail}
                </p>
              </div>
              {index < PIPELINE_STEPS.length - 1 && (
                <>
                  <ArrowRight
                    className="hidden lg:block w-4 h-4 shrink-0 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <ArrowDown
                    className="block lg:hidden w-4 h-4 shrink-0 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                </>
              )}
            </li>
          ))}
        </ol>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Limitations */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Limitations
            </h3>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Training population:</strong>{' '}
              The dataset includes only women of Pima heritage aged 21 and older. Predictions may be
              unreliable for men, younger individuals, or other ethnic and geographic groups.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Missing measurements:</strong>{' '}
              Several columns in the original CSV encode missing lab measurements as{' '}
              <span className="font-mono">0</span> (Glucose, BloodPressure, SkinThickness, Insulin,
              and BMI). The Data Explorer and Insights charts exclude these zeros.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Not diagnostic:</strong>{' '}
              Logistic Regression captures linear risk patterns only and misses important clinical
              context such as HbA1c, symptoms, medications, and lifestyle factors.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">No simulated results:</strong>{' '}
              If the remote MCP server is unreachable, GlucoPredict displays an error with a Retry
              button rather than computing or faking a fallback prediction.
            </li>
          </ul>
        </section>

        {/* Privacy */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Privacy &amp; security
            </h3>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Local history only:</strong>{' '}
              Past screenings are stored exclusively in your browser&apos;s localStorage. You can
              export them as CSV or delete them anytime in the History tab.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Server-side proxy:</strong>{' '}
              Your browser never connects directly to the MCP endpoint. Requests go through this
              app&apos;s Node.js backend, which validates all numeric ranges before forwarding.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Secret isolation:</strong>{' '}
              <span className="font-mono text-xs">MCP_SERVER_URL</span>,{' '}
              <span className="font-mono text-xs">MCP_AUTH_TOKEN</span>,{' '}
              <span className="font-mono text-xs">N8N_CHAT_WEBHOOK_URL</span>, and{' '}
              <span className="font-mono text-xs">N8N_CHAT_AUTH_TOKEN</span> remain strictly on the
              server and are never exposed to the browser.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">No accounts required:</strong>{' '}
              Do not enter personal identifiers such as your name, email, or medical record number.
            </li>
          </ul>
        </section>
      </div>

      <SafetyNotice />
    </div>
  );
}
