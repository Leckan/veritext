import type { DocumentVerdict } from "../types/analysis";

interface ConfidenceGaugeProps {
  aiProbability: number;
  verdict: DocumentVerdict;
}

export function ConfidenceGauge({ aiProbability, verdict }: ConfidenceGaugeProps) {
  const clamped = Math.max(0, Math.min(100, aiProbability));
  const radius = 54;
  const strokeWidth = 9;
  const circumference = Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 65 ? "#DC2626" : clamped >= 35 ? "#D97706" : "#16A34A";
  const textColor =
    clamped >= 65
      ? "text-red-600"
      : clamped >= 35
      ? "text-amber-600"
      : "text-emerald-600";

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-[124px] h-[72px] shrink-0">
        <svg
          viewBox="0 0 128 74"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label={`AI likelihood ${clamped} percent: ${verdict}`}
        >
          {/* Background track arc */}
          <path
            d="M 10 64 A 54 54 0 0 1 118 64"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          {/* Value arc */}
          <path
            d="M 10 64 A 54 54 0 0 1 118 64"
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <span className="font-mono tabular-nums text-2xl font-semibold leading-none text-slate-900">
            {clamped}%
          </span>
          <span className="text-[11px] text-slate-500 mt-1">AI likelihood</span>
        </div>
      </div>

      <div className="min-w-0">
        <div className="text-xs text-slate-500">Authorship Verdict</div>
        <div className={`text-base font-semibold tracking-tight mt-0.5 ${textColor}`}>
          {verdict}
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">
          {100 - clamped}% human · {clamped}% AI
        </div>
      </div>
    </div>
  );
}
