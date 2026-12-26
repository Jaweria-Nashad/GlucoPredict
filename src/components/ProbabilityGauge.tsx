interface ProbabilityGaugeProps {
  probability: number;
  threshold: number;
  higherRisk: boolean;
  label?: string;
}

export function ProbabilityGauge({
  probability,
  threshold,
  higherRisk,
  label = 'Estimated risk probability',
}: ProbabilityGaugeProps) {
  const clampedProb = Math.max(0, Math.min(1, probability));
  const clampedThreshold = Math.max(0, Math.min(1, threshold));

  const cx = 140;
  const cy = 132;
  const r = 100;

  // Map 0..1 to angle PI..0 (left semicircle to right semicircle)
  const toPoint = (fraction: number, radius = r) => {
    const angle = Math.PI * (1 - fraction);
    return {
      x: cx + radius * Math.cos(angle),
      y: cy - radius * Math.sin(angle),
    };
  };

  const arcPath = (startFrac: number, endFrac: number, radius = r) => {
    const start = toPoint(startFrac, radius);
    const end = toPoint(endFrac, radius);
    const largeArc = endFrac - startFrac > 0.5 ? 1 : 0;
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  };

  const probPoint = toPoint(clampedProb, r);
  const tInner = toPoint(clampedThreshold, r - 14);
  const tOuter = toPoint(clampedThreshold, r + 14);
  const tLabel = toPoint(clampedThreshold, r + 28);

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const percentText = `${(clampedProb * 100).toFixed(1)}%`;
  const thresholdText = `${Math.round(clampedThreshold * 100)}%`;

  const valueColor = higherRisk
    ? 'text-rose-700 dark:text-rose-300'
    : 'text-teal-700 dark:text-teal-300';
  const strokeColor = higherRisk ? '#be123c' : '#0f766e';
  const darkStrokeColor = higherRisk ? '#fb7185' : '#2dd4bf';

  return (
    <div className="w-full max-w-[320px] mx-auto">
      <svg
        viewBox="0 0 280 176"
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`${label}: ${percentText}. Classification threshold: ${thresholdText}.`}
      >
        {/* Background track */}
        <path
          d={arcPath(0, 1)}
          fill="none"
          strokeWidth="16"
          strokeLinecap="butt"
          className="stroke-slate-200 dark:stroke-slate-700/80"
        />

        {/* Lower-risk zone hint */}
        <path
          d={arcPath(0, clampedThreshold)}
          fill="none"
          strokeWidth="16"
          strokeLinecap="butt"
          className="stroke-teal-100 dark:stroke-teal-900/45"
        />

        {/* Higher-risk zone hint */}
        <path
          d={arcPath(clampedThreshold, 1)}
          fill="none"
          strokeWidth="16"
          strokeLinecap="butt"
          className="stroke-rose-100 dark:stroke-rose-950/60"
        />

        {/* Active probability arc */}
        <path
          d={arcPath(0, Math.max(0.005, clampedProb))}
          fill="none"
          strokeWidth="16"
          strokeLinecap="butt"
          style={{ stroke: strokeColor }}
          className="dark:hidden transition-all duration-300"
        />
        <path
          d={arcPath(0, Math.max(0.005, clampedProb))}
          fill="none"
          strokeWidth="16"
          strokeLinecap="butt"
          style={{ stroke: darkStrokeColor }}
          className="hidden dark:block transition-all duration-300"
        />

        {/* Tick labels */}
        {ticks.map((tick) => {
          const inner = toPoint(tick, r - 9);
          const outer = toPoint(tick, r - 18);
          return (
            <g key={tick}>
              <line
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                strokeWidth="1"
                className="stroke-slate-400 dark:stroke-slate-500"
              />
            </g>
          );
        })}

        {/* Threshold marker */}
        <line
          x1={tInner.x}
          y1={tInner.y}
          x2={tOuter.x}
          y2={tOuter.y}
          strokeWidth="2.5"
          className="stroke-amber-600 dark:stroke-amber-400"
        />
        <text
          x={tLabel.x}
          y={tLabel.y}
          textAnchor={clampedThreshold < 0.45 ? 'end' : clampedThreshold > 0.55 ? 'start' : 'middle'}
          className="fill-amber-700 dark:fill-amber-300 text-[10px] font-mono font-medium"
        >
          Threshold {thresholdText}
        </text>

        {/* Active position dot */}
        <circle
          cx={probPoint.x}
          cy={probPoint.y}
          r="7"
          className={
            higherRisk
              ? 'fill-rose-700 dark:fill-rose-400 stroke-white dark:stroke-[#121C20]'
              : 'fill-teal-700 dark:fill-teal-300 stroke-white dark:stroke-[#121C20]'
          }
          strokeWidth="2.5"
        />

        {/* 0% and 100% anchors */}
        <text
          x="32"
          y="152"
          textAnchor="middle"
          className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
        >
          0%
        </text>
        <text
          x="248"
          y="152"
          textAnchor="middle"
          className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
        >
          100%
        </text>

        {/* Center numeric readout */}
        <text
          x={cx}
          y={cy - 18}
          textAnchor="middle"
          className={`text-[34px] font-mono font-semibold tabular-nums fill-current ${valueColor}`}
        >
          {percentText}
        </text>
        <text
          x={cx}
          y={cy + 2}
          textAnchor="middle"
          className="fill-slate-500 dark:fill-slate-400 text-[11px]"
        >
          Probability
        </text>
      </svg>

      {/* Accessible linear scale bar for quick threshold comparison */}
      <div className="mt-2 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums">
        <span>0%</span>
        <span className="font-mono">
          Threshold: <strong className="text-amber-700 dark:text-amber-300">{thresholdText}</strong>
        </span>
        <span>100%</span>
      </div>
    </div>
  );
}
