interface BurstinessChartProps {
  sentenceLengths: number[];
  avgSentenceLength: number;
  burstinessScore: number;
}

export function BurstinessChart({
  sentenceLengths,
  avgSentenceLength,
  burstinessScore,
}: BurstinessChartProps) {
  if (sentenceLengths.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-slate-500">
        Not enough sentences to plot cadence variance.
      </div>
    );
  }

  const maxLen = Math.max(24, ...sentenceLengths);
  const chartHeight = 92;
  const avgY = chartHeight - Math.min(1, avgSentenceLength / maxLen) * chartHeight;

  const interpretation =
    burstinessScore >= 60
      ? "High variance (typical of natural human rhythm)"
      : burstinessScore >= 38
      ? "Moderate variance (mixed or edited cadence)"
      : "Low variance (uniform sentence pacing common in AI prose)";

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <div>
          <h4 className="text-xs font-semibold text-slate-900">
            Sentence Length Cadence
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">{interpretation}</p>
        </div>
        <div className="text-right font-mono tabular-nums text-xs text-slate-600 shrink-0">
          Avg {avgSentenceLength}w
        </div>
      </div>

      <div className="relative border border-slate-200 bg-slate-50/50 rounded-lg p-3">
        <svg
          viewBox={`0 0 ${Math.max(sentenceLengths.length * 10, 120)} ${chartHeight + 8}`}
          className="w-full h-[104px]"
          preserveAspectRatio="none"
          role="img"
          aria-label={`Sentence length distribution across ${sentenceLengths.length} sentences`}
        >
          {/* Average reference dashed line */}
          <line
            x1="0"
            x2={Math.max(sentenceLengths.length * 10, 120)}
            y1={avgY + 4}
            y2={avgY + 4}
            stroke="#94A3B8"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {sentenceLengths.map((len, i) => {
            const barWidth = Math.max(
              3,
              Math.max(sentenceLengths.length * 10, 120) / sentenceLengths.length - 3
            );
            const x =
              (i * Math.max(sentenceLengths.length * 10, 120)) /
                sentenceLengths.length +
              1.5;
            const barHeight = Math.max(4, (len / maxLen) * chartHeight);
            const y = chartHeight - barHeight + 4;
            const isNearMean = Math.abs(len - avgSentenceLength) <= 4;

            return (
              <rect
                key={i}
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx="1.5"
                fill={isNearMean ? "#64748B" : "#0F172A"}
                opacity={isNearMean ? 0.55 : 0.9}
              >
                <title>{`Sentence ${i + 1}: ${len} words`}</title>
              </rect>
            );
          })}
        </svg>

        <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums mt-2 pt-2 border-t border-slate-200/80">
          <span>Sentence 1</span>
          <span>Burstiness {burstinessScore}/100</span>
          <span>Sentence {sentenceLengths.length}</span>
        </div>
      </div>
    </div>
  );
}
