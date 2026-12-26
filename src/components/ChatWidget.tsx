import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import {
  AlertTriangle,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import {
  SAFETY_DISCLAIMER,
  type ChatMessage,
  type ChatStatus,
  type PredictionResult,
} from '../types';
import { formatShortDate } from '../utils/helpers';

interface ChatWidgetProps {
  chatStatus: ChatStatus | null;
  chatStatusLoading: boolean;
  onRefreshChatStatus: () => void;
  latestResult: PredictionResult | null;
}

const CHAT_STORAGE_KEY = 'glucopredict_chat_messages_v1';
const SESSION_STORAGE_KEY = 'glucopredict_chat_session_v1';

const STARTER_PROMPTS = [
  'What measurements do you need to run a diabetes risk screening?',
  'Check risk for age 46, glucose 148, BP 76, BMI 33.6, 3 pregnancies, DPF 0.627.',
  'What does the 0.41 risk threshold mean?',
];

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadSessionId(): string {
  try {
    const existing = localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) return existing;
    const next = `gp_${createId().replace(/-/g, '')}`;
    localStorage.setItem(SESSION_STORAGE_KEY, next);
    return next;
  } catch {
    return `gp_${createId().replace(/-/g, '')}`;
  }
}

function loadMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChatMessage =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as ChatMessage).id === 'string' &&
        ((item as ChatMessage).role === 'user' || (item as ChatMessage).role === 'assistant') &&
        typeof (item as ChatMessage).text === 'string' &&
        typeof (item as ChatMessage).createdAt === 'string'
    );
  } catch {
    return [];
  }
}

function renderFormattedText(text: string) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700/80 font-mono text-[12px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return <em key={idx}>{token.slice(1, -1)}</em>;
    }
    return token;
  });
}

export function ChatWidget({
  chatStatus,
  chatStatusLoading,
  onRefreshChatStatus,
  latestResult,
}: ChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages());
  const [sessionId, setSessionId] = useState<string>(() => loadSessionId());
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const endOfMessagesRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-100)));
    } catch {
      // Ignore storage quota issues
    }
  }, [messages]);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    if (open) {
      endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendMessage = async (rawText: string, appendUserMessage = true) => {
    const text = rawText.trim();
    if (!text || sending) return;

    setError(null);
    setLastFailedMessage(null);

    if (appendUserMessage) {
      const userMsg: ChatMessage = {
        id: createId(),
        role: 'user',
        text,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    }

    setSending(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, sessionId }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        configured?: boolean;
      };

      if (!res.ok || typeof body.reply !== 'string') {
        throw new Error(body.error || 'Could not get a reply from the n8n chat workflow.');
      }

      const assistantMsg: ChatMessage = {
        id: createId(),
        role: 'assistant',
        text: body.reply,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send message. Please try again.';
      setError(msg);
      setLastFailedMessage(text);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input, true);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input, true);
    }
  };

  const handleNewChat = () => {
    const nextSession = `gp_${createId().replace(/-/g, '')}`;
    setSessionId(nextSession);
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, nextSession);
      localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setMessages([]);
    setError(null);
    setLastFailedMessage(null);
    inputRef.current?.focus();
  };

  const handleInsertLatestScreening = () => {
    if (!latestResult) return;
    const { Pregnancies, Glucose, BloodPressure, BMI, DiabetesPedigreeFunction, Age } =
      latestResult.inputs;
    const summary = `My latest screening had Pregnancies=${Pregnancies}, Glucose=${Glucose} mg/dL, BloodPressure=${BloodPressure} mm Hg, BMI=${BMI}, DiabetesPedigreeFunction=${DiabetesPedigreeFunction}, Age=${Age} (probability ${(latestResult.probability * 100).toFixed(1)}%, ${latestResult.prediction}). Can you explain this result?`;
    setInput(summary);
    inputRef.current?.focus();
  };

  const isConfigured = chatStatus?.configured === true;

  return (
    <>
      {/* Floating Launcher Button */}
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls="n8n-chat-dialog"
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 shadow-lg focus-visible:outline-2 focus-visible:outline-teal-600 focus-visible:outline-offset-2 transition-transform active:scale-95 text-sm font-semibold whitespace-nowrap"
        >
          <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Chat</span>
        </button>
      )}

      {/* Chat Drawer Panel */}
      {open && (
        <section
          id="n8n-chat-dialog"
          role="dialog"
          aria-modal="false"
          aria-label="GlucoPredict screening chat"
          className="fixed inset-x-2 bottom-2 sm:inset-x-auto sm:bottom-5 sm:right-5 z-50 w-auto sm:w-[400px] h-[78dvh] sm:h-[580px] max-h-[calc(100dvh-16px)] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C20] shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-[#0E171A]">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                Screening Chat
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {chatStatusLoading && !chatStatus
                  ? 'Checking n8n chat connection…'
                  : isConfigured
                    ? `Connected · ${chatStatus.host || 'n8n workflow'}`
                    : 'Chat URL not configured'}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onRefreshChatStatus}
                disabled={chatStatusLoading}
                aria-label="Refresh chat connection status"
                title="Refresh status"
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors"
              >
                <RefreshCw
                  className={`w-4 h-4 ${chatStatusLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={handleNewChat}
                disabled={sending || messages.length === 0}
                aria-label="Start new chat"
                title="New chat"
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  launcherRef.current?.focus();
                }}
                aria-label="Close chat"
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3"
            aria-live="polite"
            aria-relevant="additions"
          >
            {!isConfigured && (
              <div className="rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/75 dark:bg-amber-950/25 p-3.5 text-xs text-amber-950 dark:text-amber-100 space-y-1.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="w-4 h-4 mt-0.5 shrink-0 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">Connect your &ldquo;When chat message received&rdquo; node</p>
                    <p className="mt-1 leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                      No separate Webhook node is needed—the Chat Trigger node creates its own Chat
                      URL:
                    </p>
                    <ol className="mt-1.5 list-decimal list-inside space-y-0.5 text-[11px] leading-relaxed text-amber-900/95 dark:text-amber-100/90">
                      <li>Open <strong>When chat message received</strong> in n8n.</li>
                      <li>Turn <strong>Make Chat Publicly Available</strong> ON.</li>
                      <li>Set <strong>Mode</strong> to <strong>Embedded Chat</strong>.</li>
                      <li>Copy the <strong>Chat URL</strong> shown in that node (and set the workflow to Active).</li>
                      <li>Save it in Secrets as <span className="font-mono">N8N_CHAT_WEBHOOK_URL</span>.</li>
                    </ol>
                    {chatStatus?.error && (
                      <p className="mt-1 text-[11px] font-mono text-amber-800 dark:text-amber-300">
                        {chatStatus.error}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={onRefreshChatStatus}
                      disabled={chatStatusLoading}
                      className="mt-2 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-amber-400 dark:border-amber-600 text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/40"
                    >
                      Check connection
                    </button>
                  </div>
                </div>
              </div>
            )}

            {messages.length === 0 && (
              <div className="space-y-3 pt-1">
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Chat directly with your n8n MCP client workflow to ask screening questions or
                  submit measurements in plain language.
                </p>

                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Try a prompt
                  </p>
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => {
                        if (isConfigured) {
                          void sendMessage(prompt, true);
                        } else {
                          setInput(prompt);
                          inputRef.current?.focus();
                        }
                      }}
                      className="w-full text-left px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 hover:border-teal-600 dark:hover:border-teal-400 hover:text-teal-800 dark:hover:text-teal-300 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                    msg.role === 'user'
                      ? 'bg-teal-700 dark:bg-teal-500 text-white dark:text-slate-950 rounded-br-sm'
                      : 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                  }`}
                >
                  {msg.role === 'assistant' ? renderFormattedText(msg.text) : msg.text}
                </div>
                <span className="mt-1 px-1 text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {msg.role === 'user' ? 'You' : 'Workflow'} · {formatShortDate(msg.createdAt)}
                </span>
              </div>
            ))}

            {sending && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm bg-slate-100 dark:bg-slate-800/90 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  Waiting for n8n workflow…
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 px-3 py-2.5 text-xs text-rose-900 dark:text-rose-200"
              >
                <p className="font-medium">{error}</p>
                {lastFailedMessage && (
                  <button
                    type="button"
                    onClick={() => void sendMessage(lastFailedMessage, false)}
                    disabled={sending}
                    className="mt-2 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-rose-700 hover:bg-rose-800 text-white"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            <div ref={endOfMessagesRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="px-3.5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] space-y-2"
          >
            {latestResult && (
              <button
                type="button"
                onClick={handleInsertLatestScreening}
                className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600 rounded"
              >
                Insert latest screening values
              </button>
            )}
            <div className="flex items-end gap-2">
              <label htmlFor="chat-message-input" className="sr-only">
                Message
              </label>
              <textarea
                ref={inputRef}
                id="chat-message-input"
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={2000}
                placeholder={isConfigured ? 'Ask a question or enter values…' : 'Configure N8N_CHAT_WEBHOOK_URL first…'}
                className="flex-1 resize-none max-h-28 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-400"
              />
              <button
                type="submit"
                disabled={sending || input.trim().length === 0 || !isConfigured}
                aria-label="Send message"
                className="inline-flex items-center justify-center p-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-teal-600 transition-colors shrink-0"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
              {SAFETY_DISCLAIMER} Enter to send · Shift+Enter for new line.
            </p>
          </form>
        </section>
      )}
    </>
  );
}
