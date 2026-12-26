import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  DEFAULT_FORM_VALUES,
  SAFETY_DISCLAIMER,
  type ChatStatus,
  type DatasetPayload,
  type HistoryEntry,
  type McpStatus,
  type PredictionResult,
  type ScreeningFormValues,
  type ScreeningInput,
  type TabId,
} from './types';
import {
  loadHistory,
  loadThemePreference,
  saveHistory,
  saveThemePreference,
  validateScreeningForm,
} from './utils/helpers';
import { HomeTab } from './components/HomeTab';
import { PredictTab } from './components/PredictTab';
import { InsightsTab } from './components/InsightsTab';
import { WhatIfTab } from './components/WhatIfTab';
import { HistoryTab } from './components/HistoryTab';
import { DataExplorerTab } from './components/DataExplorerTab';
import { ModelInfoTab } from './components/ModelInfoTab';
import { AboutTab } from './components/AboutTab';
import { ChatWidget } from './components/ChatWidget';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'predict', label: 'Predict' },
  { id: 'insights', label: 'Insights' },
  { id: 'what-if', label: 'What-If' },
  { id: 'history', label: 'History' },
  { id: 'data-explorer', label: 'Data Explorer' },
  { id: 'model-info', label: 'Model Info' },
  { id: 'about', label: 'About' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [formValues, setFormValues] = useState<ScreeningFormValues>(DEFAULT_FORM_VALUES);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [latestResult, setLatestResult] = useState<PredictionResult | null>(() => {
    const existing = loadHistory();
    return existing.length > 0 ? existing[0] : null;
  });

  const [mcpStatus, setMcpStatus] = useState<McpStatus | null>(null);
  const [mcpLoading, setMcpLoading] = useState(false);

  const [predictLoading, setPredictLoading] = useState(false);
  const [predictError, setPredictError] = useState<string | null>(null);
  const lastSubmittedRef = useRef<ScreeningInput | null>(null);

  const [whatIfLoading, setWhatIfLoading] = useState(false);
  const [whatIfError, setWhatIfError] = useState<string | null>(null);

  const [dataset, setDataset] = useState<DatasetPayload | null>(null);
  const [datasetLoading, setDatasetLoading] = useState(false);
  const [datasetError, setDatasetError] = useState<string | null>(null);

  const [chatStatus, setChatStatus] = useState<ChatStatus | null>(null);
  const [chatStatusLoading, setChatStatusLoading] = useState(false);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  // Persist history to localStorage
  useEffect(() => {
    saveHistory(history);
  }, [history]);

  const fetchMcpStatus = useCallback(async (forceRefresh = false) => {
    setMcpLoading(true);
    try {
      const res = await fetch(`/api/mcp/status${forceRefresh ? '?refresh=1' : ''}`);
      const data = (await res.json()) as McpStatus;
      setMcpStatus(data);
    } catch {
      setMcpStatus({
        connected: false,
        toolName: 'predict_diabetes',
        error: 'Could not reach the backend server to check MCP status.',
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setMcpLoading(false);
    }
  }, []);

  const fetchDataset = useCallback(async () => {
    setDatasetLoading(true);
    setDatasetError(null);
    try {
      const res = await fetch('/api/dataset');
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Failed to load diabetes.csv dataset.');
      }
      const data = (await res.json()) as DatasetPayload;
      setDataset(data);
    } catch (err) {
      setDatasetError(err instanceof Error ? err.message : 'Unable to load dataset.');
    } finally {
      setDatasetLoading(false);
    }
  }, []);

  const fetchChatStatus = useCallback(async () => {
    setChatStatusLoading(true);
    try {
      const res = await fetch('/api/chat/status');
      const data = (await res.json()) as ChatStatus;
      setChatStatus(data);
    } catch {
      setChatStatus({
        configured: false,
        error: 'Could not reach the backend server to check chat status.',
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setChatStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMcpStatus(false);
    void fetchDataset();
    void fetchChatStatus();
  }, [fetchMcpStatus, fetchDataset, fetchChatStatus]);

  const callPredictionApi = useCallback(
    async (input: ScreeningInput, source: 'predict' | 'what-if'): Promise<PredictionResult> => {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });

      const body = (await res.json().catch(() => ({}))) as Partial<PredictionResult> & {
        error?: string;
      };

      if (!res.ok) {
        throw new Error(body.error || 'The prediction server returned an error. Please try again.');
      }

      if (
        typeof body.probability !== 'number' ||
        typeof body.threshold !== 'number' ||
        typeof body.prediction !== 'string'
      ) {
        throw new Error('Received an incomplete response from the prediction server.');
      }

      const result: PredictionResult = {
        probability: body.probability,
        threshold: body.threshold,
        prediction: body.prediction,
        note: body.note || SAFETY_DISCLAIMER,
        inputs: body.inputs ?? input,
        receivedAt: body.receivedAt || new Date().toISOString(),
      };

      const entry: HistoryEntry = {
        ...result,
        id:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        source,
      };
      setHistory((prev) => [entry, ...prev]);

      // Refresh MCP status indicator positively after a successful call
      setMcpStatus((prev) =>
        prev
          ? { ...prev, connected: true, error: undefined, checkedAt: result.receivedAt }
          : prev
      );

      return result;
    },
    []
  );

  const handlePredictSubmit = useCallback(
    async (input: ScreeningInput) => {
      lastSubmittedRef.current = input;
      setPredictLoading(true);
      setPredictError(null);
      try {
        const result = await callPredictionApi(input, 'predict');
        setLatestResult(result);
      } catch (err) {
        setPredictError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to the prediction server. Please retry.'
        );
      } finally {
        setPredictLoading(false);
      }
    },
    [callPredictionApi]
  );

  const handleRetryPredict = useCallback(() => {
    if (lastSubmittedRef.current) {
      void handlePredictSubmit(lastSubmittedRef.current);
      return;
    }
    const validation = validateScreeningForm(formValues);
    if (validation.valid && validation.data) {
      void handlePredictSubmit(validation.data);
    }
  }, [formValues, handlePredictSubmit]);

  const handleRunWhatIf = useCallback(
    async (input: ScreeningInput): Promise<PredictionResult | null> => {
      setWhatIfLoading(true);
      setWhatIfError(null);
      try {
        return await callPredictionApi(input, 'what-if');
      } catch (err) {
        setWhatIfError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to the prediction server. Please retry.'
        );
        return null;
      } finally {
        setWhatIfLoading(false);
      }
    },
    [callPredictionApi]
  );

  const handleDeleteHistory = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;
    else return;

    e.preventDefault();
    const nextTab = TABS[nextIdx];
    setActiveTab(nextTab.id);
    tabRefs.current[nextIdx]?.focus();
  };

  const navigate = useCallback((tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const isDark = theme === 'dark';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7FAFA] dark:bg-[#0B1214] text-slate-900 dark:text-slate-100 transition-colors duration-150">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-teal-700 focus:text-white focus:text-sm focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Sticky Header + Mobile-Friendly Tab Strip (compact height <= 15% mobile viewport) */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0E171A]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-13 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="text-lg font-semibold tracking-tight text-teal-800 dark:text-teal-300 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 rounded"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            GlucoPredict
          </button>

          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors whitespace-nowrap shrink-0"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>

        <nav
          aria-label="Primary sections"
          className="max-w-[1200px] mx-auto px-4 sm:px-6 overflow-x-auto no-scrollbar border-t border-slate-100 dark:border-slate-800/70"
        >
          <div role="tablist" aria-label="GlucoPredict views" className="flex items-center gap-1 min-w-max">
            {TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => navigate(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative px-3.5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 focus-visible:outline-offset-[-2px] transition-colors ${
                    selected
                      ? 'text-teal-800 dark:text-teal-300'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                  {tab.id === 'history' && history.length > 0 && (
                    <span className="ml-1.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      ({history.length})
                    </span>
                  )}
                  {selected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 bottom-0 h-0.5 bg-teal-700 dark:bg-teal-400 rounded-t-full"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8"
      >
        <div
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
        >
          {activeTab === 'home' && (
            <HomeTab
              mcpStatus={mcpStatus}
              mcpLoading={mcpLoading}
              onRefreshMcp={() => void fetchMcpStatus(true)}
              onNavigate={navigate}
              historyCount={history.length}
            />
          )}

          {activeTab === 'predict' && (
            <PredictTab
              formValues={formValues}
              onChangeFormValues={setFormValues}
              latestResult={latestResult}
              onSubmitScreening={handlePredictSubmit}
              loading={predictLoading}
              error={predictError}
              onRetry={handleRetryPredict}
              onClearError={() => setPredictError(null)}
              onNavigate={navigate}
            />
          )}

          {activeTab === 'insights' && (
            <InsightsTab
              dataset={dataset}
              datasetLoading={datasetLoading}
              datasetError={datasetError}
              onRetryDataset={() => void fetchDataset()}
              latestResult={latestResult}
              isDark={isDark}
              onNavigate={navigate}
            />
          )}

          {activeTab === 'what-if' && (
            <WhatIfTab
              baselineResult={latestResult}
              onRunWhatIf={handleRunWhatIf}
              loading={whatIfLoading}
              error={whatIfError}
              onClearError={() => setWhatIfError(null)}
              isDark={isDark}
              onNavigate={navigate}
            />
          )}

          {activeTab === 'history' && (
            <HistoryTab
              history={history}
              onDeleteEntry={handleDeleteHistory}
              onClearAll={handleClearHistory}
              isDark={isDark}
              onNavigate={navigate}
            />
          )}

          {activeTab === 'data-explorer' && (
            <DataExplorerTab
              dataset={dataset}
              loading={datasetLoading}
              error={datasetError}
              onRetry={() => void fetchDataset()}
              isDark={isDark}
            />
          )}

          {activeTab === 'model-info' && <ModelInfoTab />}

          {activeTab === 'about' && <AboutTab />}
        </div>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E171A] mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <p>{SAFETY_DISCLAIMER}</p>
          <p>Model trained on women of Pima heritage aged 21+ only · Local browser storage</p>
        </div>
      </footer>

      <ChatWidget
        chatStatus={chatStatus}
        chatStatusLoading={chatStatusLoading}
        onRefreshChatStatus={() => void fetchChatStatus()}
        latestResult={latestResult}
      />
    </div>
  );
}
