import type { HistoryEntry, ScreeningFormValues, ScreeningInput } from '../types';
import { FIELD_SPECS } from '../types';

const HISTORY_STORAGE_KEY = 'glucopredict_history_v1';
const THEME_STORAGE_KEY = 'glucopredict_theme_v1';

export function validateScreeningForm(values: ScreeningFormValues): {
  valid: boolean;
  data?: ScreeningInput;
  errors: Partial<Record<keyof ScreeningInput, string>>;
} {
  const errors: Partial<Record<keyof ScreeningInput, string>> = {};
  const parsed: Partial<ScreeningInput> = {};

  for (const spec of FIELD_SPECS) {
    const raw = values[spec.key].trim();
    if (raw === '') {
      errors[spec.key] = `${spec.label} is required.`;
      continue;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      errors[spec.key] = 'Enter a valid number.';
      continue;
    }
    if (spec.integer && !Number.isInteger(num)) {
      errors[spec.key] = 'Must be a whole number.';
      continue;
    }
    if (num < spec.min || num > spec.max) {
      errors[spec.key] = `Must be between ${spec.min} and ${spec.max}.`;
      continue;
    }
    parsed[spec.key] = num;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: parsed as ScreeningInput,
    errors: {},
  };
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HistoryEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as HistoryEntry).id === 'string' &&
        typeof (item as HistoryEntry).probability === 'number' &&
        typeof (item as HistoryEntry).threshold === 'number' &&
        typeof (item as HistoryEntry).receivedAt === 'string' &&
        Boolean((item as HistoryEntry).inputs)
    );
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(0, 200)));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  } catch {
    return 'light';
  }
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function exportHistoryToCsv(entries: HistoryEntry[]): void {
  const headers = [
    'Date',
    'Source',
    'Probability',
    'ProbabilityPercent',
    'Threshold',
    'Prediction',
    'Pregnancies',
    'Glucose',
    'BloodPressure',
    'BMI',
    'DiabetesPedigreeFunction',
    'Age',
    'Note',
  ];

  const escapeCsv = (value: string | number) => {
    const str = String(value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((entry) => [
    entry.receivedAt,
    entry.source,
    entry.probability.toFixed(4),
    (entry.probability * 100).toFixed(1),
    entry.threshold.toFixed(4),
    entry.prediction,
    entry.inputs.Pregnancies,
    entry.inputs.Glucose,
    entry.inputs.BloodPressure,
    entry.inputs.BMI,
    entry.inputs.DiabetesPedigreeFunction,
    entry.inputs.Age,
    entry.note,
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `glucopredict-history-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function isHigherRisk(probability: number, threshold: number, label: string): boolean {
  const normalized = label.toLowerCase();
  if (normalized.includes('high') || normalized.includes('positive') || normalized === '1') {
    return true;
  }
  if (normalized.includes('low') || normalized.includes('negative') || normalized === '0') {
    return false;
  }
  return probability >= threshold;
}

export function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}
