import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { DatasetPayload, DatasetRow } from '../types';

interface DataExplorerTabProps {
  dataset: DatasetPayload | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  isDark: boolean;
}

type NumericCol =
  | 'Pregnancies'
  | 'Glucose'
  | 'BloodPressure'
  | 'SkinThickness'
  | 'Insulin'
  | 'BMI'
  | 'DiabetesPedigreeFunction'
  | 'Age';

const HIST_COLUMNS: Array<{ key: NumericCol; label: string; unit: string }> = [
  { key: 'Glucose', label: 'Glucose', unit: 'mg/dL' },
  { key: 'BMI', label: 'BMI', unit: 'kg/m²' },
  { key: 'BloodPressure', label: 'BloodPressure', unit: 'mm Hg' },
  { key: 'Age', label: 'Age', unit: 'years' },
  { key: 'Pregnancies', label: 'Pregnancies', unit: 'count' },
  { key: 'SkinThickness', label: 'SkinThickness', unit: 'mm' },
  { key: 'Insulin', label: 'Insulin', unit: 'mu U/ml' },
  { key: 'DiabetesPedigreeFunction', label: 'DiabetesPedigreeFunction', unit: 'score' },
];

const HEATMAP_COLS = [
  'Pregnancies',
  'Glucose',
  'BloodPressure',
  'SkinThickness',
  'Insulin',
  'BMI',
  'DiabetesPedigreeFunction',
  'Age',
  'Outcome',
] as const;

const SHORT_LABELS: Record<(typeof HEATMAP_COLS)[number], string> = {
  Pregnancies: 'Preg',
  Glucose: 'Gluc',
  BloodPressure: 'BP',
  SkinThickness: 'Skin',
  Insulin: 'Ins',
  BMI: 'BMI',
  DiabetesPedigreeFunction: 'DPF',
  Age: 'Age',
  Outcome: 'Out',
};

const PAGE_SIZE = 15;

function corrColor(val: number | null, isDark: boolean): { bg: string; text: string } {
  if (val === null) {
    return {
      bg: isDark ? '#1e293b' : '#f1f5f9',
      text: isDark ? '#64748b' : '#94a3b8',
    };
  }
  const abs = Math.min(1, Math.abs(val));
  if (val >= 0) {
    // Teal scale for positive correlation
    const alpha = 0.08 + abs * 0.72;
    return {
      bg: isDark ? `rgba(45, 212, 191, ${alpha.toFixed(2)})` : `rgba(15, 118, 110, ${alpha.toFixed(2)})`,
      text: isDark ? (abs > 0.55 ? '#042f2e' : '#f1f5f9') : abs > 0.55 ? '#ffffff' : '#0f172a',
    };
  }
  // Rose scale for negative correlation
  const alpha = 0.08 + abs * 0.72;
  return {
    bg: isDark ? `rgba(251, 113, 133, ${alpha.toFixed(2)})` : `rgba(190, 18, 60, ${alpha.toFixed(2)})`,
    text: isDark ? (abs > 0.55 ? '#4c0519' : '#f1f5f9') : abs > 0.55 ? '#ffffff' : '#0f172a',
  };
}

export function DataExplorerTab({
  dataset,
  loading,
  error,
  onRetry,
  isDark,
}: DataExplorerTabProps) {
  const [histCol, setHistCol] = useState<NumericCol>('Glucose');
  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | '0' | '1'>('all');
  const [page, setPage] = useState(1);

  const tickColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? '#1f3036' : '#e2e8f0';

  const histogramData = useMemo(() => {
    if (!dataset) return [];
    const values = dataset.records
      .map((r) => r[histCol])
      .filter((v): v is number => v !== null);
    if (values.length === 0) return [];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const binCount = 12;
    const width = (max - min) / binCount || 1;

    const bins = Array.from({ length: binCount }, (_, idx) => {
      const start = min + idx * width;
      const end = start + width;
      return {
        range:
          histCol === 'DiabetesPedigreeFunction'
            ? `${start.toFixed(2)}`
            : `${Math.round(start)}`,
        fullRange:
          histCol === 'DiabetesPedigreeFunction'
            ? `${start.toFixed(2)}–${end.toFixed(2)}`
            : `${Math.round(start)}–${Math.round(end)}`,
        outcome0: 0,
        outcome1: 0,
      };
    });

    for (const row of dataset.records) {
      const v = row[histCol];
      if (v === null) continue;
      let idx = Math.floor((v - min) / width);
      if (idx >= binCount) idx = binCount - 1;
      if (idx < 0) idx = 0;
      if (row.Outcome === 0) bins[idx].outcome0 += 1;
      else bins[idx].outcome1 += 1;
    }

    return bins;
  }, [dataset, histCol]);

  const scatterData = useMemo(() => {
    if (!dataset) return { neg: [], pos: [] };
    const neg: Array<{ glucose: number; bmi: number; age: number; bp: number | null }> = [];
    const pos: Array<{ glucose: number; bmi: number; age: number; bp: number | null }> = [];
    for (const r of dataset.records) {
      if (r.Glucose === null || r.BMI === null) continue;
      const pt = { glucose: r.Glucose, bmi: r.BMI, age: r.Age, bp: r.BloodPressure };
      if (r.Outcome === 0) neg.push(pt);
      else pos.push(pt);
    }
    return { neg, pos };
  }, [dataset]);

  const filteredRows = useMemo(() => {
    if (!dataset) return [];
    const q = search.trim().toLowerCase();
    return dataset.records
      .map((row, idx) => ({ ...row, rowIndex: idx + 1 }))
      .filter((row) => {
        if (outcomeFilter !== 'all' && String(row.Outcome) !== outcomeFilter) {
          return false;
        }
        if (!q) return true;
        const fields = [
          String(row.rowIndex),
          row.Pregnancies,
          row.Glucose ?? 'missing',
          row.BloodPressure ?? 'missing',
          row.SkinThickness ?? 'missing',
          row.Insulin ?? 'missing',
          row.BMI ?? 'missing',
          row.DiabetesPedigreeFunction,
          row.Age,
          row.Outcome,
        ];
        return fields.some((f) => String(f).toLowerCase().includes(q));
      });
  }, [dataset, search, outcomeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (loading && !dataset) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-12 flex flex-col items-center justify-center text-center">
        <Loader2 className="w-7 h-7 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Loading diabetes.csv dataset…
        </p>
      </div>
    );
  }

  if (error || !dataset) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-6 text-sm text-rose-900 dark:text-rose-200"
      >
        <p className="font-semibold">Unable to load dataset</p>
        <p className="mt-1 text-xs">{error || 'Unknown error.'}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 px-4 py-2 text-xs font-semibold rounded-lg bg-rose-700 hover:bg-rose-800 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const outcomeData = [
    { name: 'Outcome 0 (no diabetes)', count: dataset.outcomeCounts.negative, color: isDark ? '#2DD4BF' : '#0F766E' },
    { name: 'Outcome 1 (diabetes)', count: dataset.outcomeCounts.positive, color: isDark ? '#FB7185' : '#BE123C' },
  ];

  const fmtCell = (val: number | null, digits?: number) => {
    if (val === null) return <span className="text-slate-400 dark:text-slate-500">—</span>;
    return digits !== undefined ? val.toFixed(digits) : val;
  };

  const renderHeader = (label: string, missing?: number) => (
    <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
      <div>{label}</div>
      {missing !== undefined && missing > 0 && (
        <div className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
          {missing} missing
        </div>
      )}
    </th>
  );

  const histMeta = HIST_COLUMNS.find((c) => c.key === histCol)!;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Data Explorer
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Exploring <span className="font-mono">diabetes.csv</span> (
          <span className="font-mono tabular-nums">{dataset.totalCount}</span> records). Values of{' '}
          <span className="font-mono">0</span> in Glucose, BloodPressure, SkinThickness, Insulin,
          and BMI are treated as missing.
        </p>
      </div>

      {/* Summary Row */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total records</p>
          <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {dataset.totalCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Outcome 0</p>
          <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-300">
            {dataset.outcomeCounts.negative}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Outcome 1</p>
          <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-rose-700 dark:text-rose-300">
            {dataset.outcomeCounts.positive}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Positive rate</p>
          <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {((dataset.outcomeCounts.positive / dataset.totalCount) * 100).toFixed(1)}%
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Zero-as-missing cells</p>
          <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {dataset.stats.Glucose.missingCount +
              dataset.stats.BloodPressure.missingCount +
              dataset.stats.SkinThickness.missingCount +
              dataset.stats.Insulin.missingCount +
              dataset.stats.BMI.missingCount}
          </p>
        </div>
      </section>

      {/* Row 1: Outcome distribution + Feature Histogram */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Outcome distribution
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Class balance in the training dataset.
          </p>
          <div className="mt-4 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outcomeData} margin={{ top: 10, right: 12, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  tickFormatter={(v: string) => (v.includes('0') ? 'Outcome 0' : 'Outcome 1')}
                />
                <YAxis tick={{ fill: tickColor, fontSize: 12 }} width={42} />
                <Tooltip
                  formatter={(val) => [`${val} records`, 'Count']}
                  contentStyle={{
                    backgroundColor: isDark ? '#121C20' : '#FFFFFF',
                    borderColor: isDark ? '#1F3036' : '#CBD5E1',
                    color: isDark ? '#F1F5F9' : '#0F172A',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={76}>
                  {outcomeData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <p>
              Outcome 0: <span className="font-mono tabular-nums">{((dataset.outcomeCounts.negative / dataset.totalCount) * 100).toFixed(1)}%</span> ·
              Outcome 1: <span className="font-mono tabular-nums">{((dataset.outcomeCounts.positive / dataset.totalCount) * 100).toFixed(1)}%</span>
            </p>
            <p>
              Missing (0): Glucose {dataset.stats.Glucose.missingCount}, BP{' '}
              {dataset.stats.BloodPressure.missingCount}, Skin{' '}
              {dataset.stats.SkinThickness.missingCount}, Insulin{' '}
              {dataset.stats.Insulin.missingCount}, BMI {dataset.stats.BMI.missingCount}
            </p>
          </div>
        </section>

        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Feature histogram
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Distribution of {histMeta.label} ({histMeta.unit}) split by outcome. Missing zeros
                excluded.
              </p>
            </div>
            <div>
              <label htmlFor="hist-select" className="sr-only">
                Select feature for histogram
              </label>
              <select
                id="hist-select"
                value={histCol}
                onChange={(e) => setHistCol(e.target.value as NumericCol)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-400"
              >
                {HIST_COLUMNS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 h-[265px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogramData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="range" tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis tick={{ fill: tickColor, fontSize: 12 }} width={40} />
                <Tooltip
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullRange
                      ? `${histMeta.label}: ${payload[0].payload.fullRange} ${histMeta.unit}`
                      : ''
                  }
                  contentStyle={{
                    backgroundColor: isDark ? '#121C20' : '#FFFFFF',
                    borderColor: isDark ? '#1F3036' : '#CBD5E1',
                    color: isDark ? '#F1F5F9' : '#0F172A',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="outcome0"
                  name="Outcome 0"
                  stackId="a"
                  fill={isDark ? '#2DD4BF' : '#0F766E'}
                />
                <Bar
                  dataKey="outcome1"
                  name="Outcome 1"
                  stackId="a"
                  fill={isDark ? '#FB7185' : '#BE123C'}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 2: Scatter Plot + Correlation Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Glucose vs. BMI scatter plot
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Showing {scatterData.neg.length + scatterData.pos.length} records with valid Glucose and
            BMI values.
          </p>
          <div className="mt-4 h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 12, right: 16, bottom: 20, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  type="number"
                  dataKey="glucose"
                  name="Glucose"
                  unit=" mg/dL"
                  domain={[40, 210]}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  label={{
                    value: 'Glucose (mg/dL)',
                    position: 'insideBottom',
                    offset: -10,
                    fill: tickColor,
                    fontSize: 12,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="bmi"
                  name="BMI"
                  domain={[15, 70]}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  width={44}
                  label={{
                    value: 'BMI',
                    angle: -90,
                    position: 'insideLeft',
                    fill: tickColor,
                    fontSize: 12,
                  }}
                />
                <ZAxis range={[28, 28]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  formatter={(val, name) => [val, name]}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const p = payload[0].payload as {
                      glucose: number;
                      bmi: number;
                      age: number;
                      bp: number | null;
                    };
                    const seriesName = payload[0].name;
                    return (
                      <div className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C20] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 shadow-sm">
                        <p className="font-semibold">{seriesName}</p>
                        <p className="font-mono tabular-nums mt-0.5">Glucose: {p.glucose} mg/dL</p>
                        <p className="font-mono tabular-nums">BMI: {p.bmi}</p>
                        <p className="font-mono tabular-nums">BP: {p.bp ?? '—'} · Age: {p.age}</p>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Scatter
                  name="Outcome 0"
                  data={scatterData.neg}
                  fill={isDark ? 'rgba(45, 212, 191, 0.7)' : 'rgba(15, 118, 110, 0.65)'}
                />
                <Scatter
                  name="Outcome 1"
                  data={scatterData.pos}
                  fill={isDark ? 'rgba(251, 113, 133, 0.78)' : 'rgba(190, 18, 60, 0.7)'}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Correlation heatmap
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pairwise Pearson correlation (<span className="font-mono">r</span>) excluding missing
            zero entries.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-[11px] font-mono tabular-nums">
              <thead>
                <tr>
                  <th className="p-1 text-left font-sans text-slate-500 dark:text-slate-400" />
                  {HEATMAP_COLS.map((col) => (
                    <th
                      key={col}
                      className="p-1 text-center font-medium text-slate-600 dark:text-slate-400"
                      title={col}
                    >
                      {SHORT_LABELS[col]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {HEATMAP_COLS.map((rowCol) => (
                  <tr key={rowCol}>
                    <th
                      scope="row"
                      className="pr-2 py-1 text-left font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
                      title={rowCol}
                    >
                      {SHORT_LABELS[rowCol]}
                    </th>
                    {HEATMAP_COLS.map((col) => {
                      const val = dataset.correlations[rowCol]?.[col] ?? null;
                      const colors = corrColor(val, isDark);
                      return (
                        <td
                          key={col}
                          title={`${rowCol} vs ${col}: r = ${val !== null ? val.toFixed(3) : 'N/A'}`}
                          style={{ backgroundColor: colors.bg, color: colors.text }}
                          className="p-1 text-center border border-white dark:border-[#121C20] rounded-xs min-w-[36px]"
                        >
                          {val !== null ? val.toFixed(2) : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>−1.0 (negative)</span>
            <span>0.0 (no linear relation)</span>
            <span>+1.0 (positive)</span>
          </div>
        </section>
      </div>

      {/* Searchable Data Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C20] overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Searchable records
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Showing <span className="font-mono tabular-nums">{filteredRows.length}</span> matching
              rows · Dashes (<span className="font-mono">—</span>) denote zero-as-missing values.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search values or 'missing'"
                aria-label="Search dataset rows"
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-400 w-52"
              />
            </div>

            <div
              className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80"
              role="group"
              aria-label="Filter by outcome"
            >
              {[
                { id: 'all' as const, label: 'All' },
                { id: '0' as const, label: 'Outcome 0' },
                { id: '1' as const, label: 'Outcome 1' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setOutcomeFilter(opt.id);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    outcomeFilter === opt.id
                      ? 'bg-white dark:bg-[#121C20] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-900/70 font-medium text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th scope="col" className="px-3.5 py-2.5 text-left whitespace-nowrap">#</th>
                {renderHeader('Preg')}
                {renderHeader('Glucose', dataset.stats.Glucose.missingCount)}
                {renderHeader('BP', dataset.stats.BloodPressure.missingCount)}
                {renderHeader('Skin', dataset.stats.SkinThickness.missingCount)}
                {renderHeader('Insulin', dataset.stats.Insulin.missingCount)}
                {renderHeader('BMI', dataset.stats.BMI.missingCount)}
                {renderHeader('DPF')}
                {renderHeader('Age')}
                <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
              {pageRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-8 text-center font-sans text-sm text-slate-500 dark:text-slate-400"
                  >
                    No records match your search.
                  </td>
                </tr>
              ) : (
                pageRows.map((row: DatasetRow & { rowIndex: number }) => (
                  <tr
                    key={row.rowIndex}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400">
                      {row.rowIndex}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-800 dark:text-slate-200">
                      {row.Pregnancies}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-800 dark:text-slate-200">
                      {fmtCell(row.Glucose)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-800 dark:text-slate-200">
                      {fmtCell(row.BloodPressure)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-800 dark:text-slate-200">
                      {fmtCell(row.SkinThickness)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-800 dark:text-slate-200">
                      {fmtCell(row.Insulin)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-800 dark:text-slate-200">
                      {fmtCell(row.BMI, 1)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-800 dark:text-slate-200">
                      {row.DiabetesPedigreeFunction.toFixed(3)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-800 dark:text-slate-200">
                      {row.Age}
                    </td>
                    <td
                      className={`px-3.5 py-2.5 text-right font-semibold ${
                        row.Outcome === 1
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-teal-700 dark:text-teal-300'
                      }`}
                    >
                      {row.Outcome}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <span>
            Page <span className="font-mono tabular-nums">{safePage}</span> of{' '}
            <span className="font-mono tabular-nums">{totalPages}</span>
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-teal-600"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-teal-600"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
