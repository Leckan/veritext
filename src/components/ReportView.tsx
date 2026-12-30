import { useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Download,
  Eye,
  EyeOff,
} from "lucide-react";
import type {
  AnalysisReport,
  AnalyzedParagraph,
  ParagraphClassification,
} from "../types/analysis";
import { ConfidenceGauge } from "./ConfidenceGauge";
import { BurstinessChart } from "./BurstinessChart";

interface ReportViewProps {
  report: AnalysisReport;
  onExportPdf: (report: AnalysisReport) => void;
}

type ParagraphFilter = "all" | "suspicious" | "human";
type InspectorTab = "paragraph" | "overview";

function classificationText(classification: ParagraphClassification): string {
  if (classification === "ai") return "Likely AI";
  if (classification === "mixed") return "Mixed / Uncertain";
  return "Likely Human";
}

function classificationColorClass(classification: ParagraphClassification): string {
  if (classification === "ai") return "text-red-700";
  if (classification === "mixed") return "text-amber-700";
  return "text-emerald-700";
}

function renderHighlightedText(
  text: string,
  phrases: string[],
  classification: ParagraphClassification,
  showPhrases: boolean
) {
  if (!showPhrases || phrases.length === 0 || classification === "human") {
    return text;
  }

  // Find non-overlapping matches of flagged phrases in paragraph text
  const lower = text.toLowerCase();
  const ranges: Array<{ start: number; end: number }> = [];

  for (const rawPhrase of phrases) {
    const phrase = rawPhrase.trim().toLowerCase();
    if (phrase.length < 3) continue;
    let searchFrom = 0;
    while (searchFrom < lower.length) {
      const idx = lower.indexOf(phrase, searchFrom);
      if (idx === -1) break;
      const end = idx + phrase.length;
      const overlaps = ranges.some((r) => !(end <= r.start || idx >= r.end));
      if (!overlaps) {
        ranges.push({ start: idx, end });
      }
      searchFrom = end;
    }
  }

  if (ranges.length === 0) return text;
  ranges.sort((a, b) => a.start - b.start);

  const underlineClass =
    classification === "ai"
      ? "bg-red-200/70 underline decoration-red-500/80 decoration-2 underline-offset-2 rounded-[2px] px-0.5"
      : "bg-amber-200/65 underline decoration-amber-500/80 decoration-2 underline-offset-2 rounded-[2px] px-0.5";

  const nodes: Array<string | { key: number; content: string }> = [];
  let cursor = 0;
  ranges.forEach((range, idx) => {
    if (range.start > cursor) {
      nodes.push(text.slice(cursor, range.start));
    }
    nodes.push({ key: idx, content: text.slice(range.start, range.end) });
    cursor = range.end;
  });
  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return nodes.map((part, idx) =>
    typeof part === "string" ? (
      <span key={`t-${idx}`}>{part}</span>
    ) : (
      <mark key={`m-${part.key}`} className={`${underlineClass} text-slate-900`}>
        {part.content}
      </mark>
    )
  );
}

export function ReportView({ report, onExportPdf }: ReportViewProps) {
  const firstSuspiciousIndex = useMemo(() => {
    const found = report.paragraphs.find(
      (p) => p.classification === "ai" || p.classification === "mixed"
    );
    return found ? found.index : 0;
  }, [report]);

  const [selectedIndex, setSelectedIndex] = useState<number>(firstSuspiciousIndex);
  const [filter, setFilter] = useState<ParagraphFilter>("all");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("paragraph");
  const [showInlinePhrases, setShowInlinePhrases] = useState<boolean>(true);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  const paragraphRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  // Keep selectedIndex valid if report switches
  const activeParagraph: AnalyzedParagraph =
    report.paragraphs[selectedIndex] ?? report.paragraphs[0];

  const suspiciousIndices = useMemo(
    () =>
      report.paragraphs
        .filter((p) => p.classification === "ai" || p.classification === "mixed")
        .map((p) => p.index),
    [report.paragraphs]
  );

  const visibleParagraphs = useMemo(() => {
    if (filter === "suspicious") {
      return report.paragraphs.filter(
        (p) => p.classification === "ai" || p.classification === "mixed"
      );
    }
    if (filter === "human") {
      return report.paragraphs.filter((p) => p.classification === "human");
    }
    return report.paragraphs;
  }, [report.paragraphs, filter]);

  const handleSelectParagraph = (index: number, shouldScroll = false) => {
    setSelectedIndex(index);
    setInspectorTab("paragraph");
    if (shouldScroll) {
      const target = paragraphRefs.current[index];
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  };

  const stepFlagged = (direction: -1 | 1) => {
    if (suspiciousIndices.length === 0) return;
    const currentPos = suspiciousIndices.indexOf(activeParagraph.index);
    let nextPos = 0;
    if (currentPos === -1) {
      nextPos = direction === 1 ? 0 : suspiciousIndices.length - 1;
    } else {
      nextPos =
        (currentPos + direction + suspiciousIndices.length) %
        suspiciousIndices.length;
    }
    const targetIdx = suspiciousIndices[nextPos];
    if (filter === "human") setFilter("all");
    handleSelectParagraph(targetIdx, true);
  };

  const handleCopySummary = async () => {
    const summaryText = `${report.title}\nVerdict: ${report.verdict} (${report.overallAiProbability}% AI likelihood, ${report.confidenceScore}% confidence)\nSuspicious paragraphs: ${report.suspiciousParagraphCount} AI, ${report.mixedParagraphCount} mixed, ${report.humanParagraphCount} human\n\n${report.executiveSummary}`;
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const formattedTimestamp = new Date(report.createdAt).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const confidenceLabel =
    report.confidenceScore >= 80
      ? "High reliability"
      : report.confidenceScore >= 60
      ? "Moderate reliability"
      : "Limited sample signal";

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-7 space-y-6">
      {/* Document Header Line */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 truncate">
            {report.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            <span>{report.id}</span>
            <span aria-hidden="true">·</span>
            <span className="font-sans">{formattedTimestamp}</span>
            <span aria-hidden="true">·</span>
            <span>{report.stylometrics.wordCount.toLocaleString()} words</span>
            <span aria-hidden="true">·</span>
            <span>{report.stylometrics.paragraphCount} paragraphs</span>
            <span aria-hidden="true">·</span>
            <span>{report.stylometrics.readingTimeMinutes} min read</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Summary Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                Copy Summary
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onExportPdf(report)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF Report
          </button>
        </div>
      </div>

      {/* Single-Elevation Executive Metrics Strip (no nested cards) */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        {/* Metric 1: Gauge + Verdict */}
        <div className="p-5 flex items-center">
          <ConfidenceGauge
            aiProbability={report.overallAiProbability}
            verdict={report.verdict}
          />
        </div>

        {/* Metric 2: Detector Confidence */}
        <div className="p-5 flex flex-col justify-center">
          <div className="text-xs text-slate-500">Detector Confidence</div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {report.confidenceScore}%
            </span>
            <span className="text-xs text-slate-500">{confidenceLabel}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-3">
            <div
              className="h-full bg-slate-900 rounded-full"
              style={{ width: `${report.confidenceScore}%` }}
            />
          </div>
        </div>

        {/* Metric 3: Flagged Paragraph Breakdown */}
        <div className="p-5 flex flex-col justify-center">
          <div className="text-xs text-slate-500">Suspicious Paragraphs</div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {report.suspiciousParagraphCount + report.mixedParagraphCount}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              of {report.paragraphs.length} flagged
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs mt-2.5 font-mono tabular-nums">
            <span className="text-red-700 font-medium">
              {report.suspiciousParagraphCount} AI
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-amber-700 font-medium">
              {report.mixedParagraphCount} Mixed
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-emerald-700 font-medium">
              {report.humanParagraphCount} Human
            </span>
          </div>
        </div>

        {/* Metric 4: Stylometric Indicators */}
        <div className="p-5 flex flex-col justify-center">
          <div className="text-xs text-slate-500">Stylometric Profile</div>
          <div className="grid grid-cols-3 gap-2 mt-2">
            <div>
              <div className="font-mono tabular-nums text-lg font-semibold text-slate-900">
                {report.stylometrics.burstinessScore}
              </div>
              <div className="text-[11px] text-slate-500">Burstiness</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-lg font-semibold text-slate-900">
                {report.stylometrics.lexicalDiversity}
              </div>
              <div className="text-[11px] text-slate-500">Richness</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-lg font-semibold text-slate-900">
                {report.stylometrics.avgSentenceLength}w
              </div>
              <div className="text-[11px] text-slate-500">Avg Sent.</div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Document Composition Heatmap Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-medium text-slate-700">
            Document Authorship Map
          </span>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-red-500 inline-block" />
              AI-Generated (70–100%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-amber-400 inline-block" />
              Mixed (35–69%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500 inline-block" />
              Human (0–34%)
            </span>
          </div>
        </div>

        <div className="flex items-stretch gap-1 h-4 w-full">
          {report.paragraphs.map((para) => {
            const weight = Math.max(12, para.metrics.wordCount);
            const isSelected = para.index === activeParagraph.index;
            const barBg =
              para.classification === "ai"
                ? "bg-red-500 hover:bg-red-600"
                : para.classification === "mixed"
                ? "bg-amber-400 hover:bg-amber-500"
                : "bg-emerald-500/80 hover:bg-emerald-600";

            return (
              <button
                key={para.index}
                type="button"
                onClick={() => handleSelectParagraph(para.index, true)}
                style={{ flexGrow: weight }}
                title={`Paragraph ${para.index + 1}: ${para.aiProbability}% AI (${classificationText(
                  para.classification
                )})`}
                className={`rounded-[3px] transition-opacity ${barBg} ${
                  isSelected
                    ? "ring-2 ring-slate-900 ring-offset-1 opacity-100"
                    : "opacity-85 hover:opacity-100"
                }`}
                aria-label={`Jump to paragraph ${para.index + 1}, ${para.aiProbability}% AI`}
              />
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Split: Annotated Document Reader + Side Forensic Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Annotated Document Surface */}
        <div className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Reader Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
              {(
                [
                  { id: "all", label: `All (${report.paragraphs.length})` },
                  {
                    id: "suspicious",
                    label: `Suspicious (${
                      report.suspiciousParagraphCount + report.mixedParagraphCount
                    })`,
                  },
                  {
                    id: "human",
                    label: `Human (${report.humanParagraphCount})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowInlinePhrases((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {showInlinePhrases ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              {showInlinePhrases ? "Phrase Markers On" : "Phrase Markers Off"}
            </button>
          </div>

          {/* Paragraphs Stream */}
          <div className="p-5 sm:p-7 space-y-4">
            {visibleParagraphs.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No paragraphs match this filter.
                </p>
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="mt-3 text-xs font-medium text-blue-700 hover:underline"
                >
                  Show all paragraphs
                </button>
              </div>
            ) : (
              visibleParagraphs.map((para) => {
                const isSelected = para.index === activeParagraph.index;
                const surfaceClass =
                  para.classification === "ai"
                    ? "bg-red-50/80 hover:bg-red-50 border-red-200/80"
                    : para.classification === "mixed"
                    ? "bg-amber-50/80 hover:bg-amber-50 border-amber-200/80"
                    : "bg-white hover:bg-slate-50/80 border-transparent hover:border-slate-200";

                return (
                  <button
                    key={para.index}
                    ref={(el) => {
                      paragraphRefs.current[para.index] = el;
                    }}
                    type="button"
                    onClick={() => handleSelectParagraph(para.index)}
                    className={`w-full text-left block rounded-lg border px-4 py-3.5 transition-all ${surfaceClass} ${
                      isSelected ? "ring-2 ring-slate-900/85 border-slate-900/20" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <span className="font-mono tabular-nums text-[11px] font-medium text-slate-500">
                        Paragraph {para.index + 1}
                      </span>
                      <span
                        className={`font-mono tabular-nums text-[11px] font-semibold ${classificationColorClass(
                          para.classification
                        )}`}
                      >
                        {para.aiProbability}% AI · {classificationText(para.classification)}
                      </span>
                    </div>
                    <p className="text-[15.5px] leading-[1.75] text-slate-800">
                      {renderHighlightedText(
                        para.text,
                        para.flaggedPhrases,
                        para.classification,
                        showInlinePhrases
                      )}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Sticky Forensic Inspector Panel */}
        <aside className="lg:col-span-5 xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden lg:sticky lg:top-20">
          {/* Inspector Mode Tabs */}
          <div className="flex items-center border-b border-slate-200 bg-slate-50/70 px-2 pt-2">
            <button
              type="button"
              onClick={() => setInspectorTab("paragraph")}
              className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                inspectorTab === "paragraph"
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              Paragraph {activeParagraph.index + 1} Audit
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab("overview")}
              className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                inspectorTab === "overview"
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              Document Overview
            </button>
          </div>

          {inspectorTab === "paragraph" ? (
            <div className="p-5 space-y-5">
              {/* Paragraph Score Header */}
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <div className="text-xs text-slate-500">
                    Paragraph {activeParagraph.index + 1} of {report.paragraphs.length}
                  </div>
                  <div
                    className={`text-base font-semibold mt-0.5 ${classificationColorClass(
                      activeParagraph.classification
                    )}`}
                  >
                    {classificationText(activeParagraph.classification)}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-2xl font-semibold leading-none text-slate-900">
                    {activeParagraph.aiProbability}%
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Conf. {activeParagraph.confidence}%
                  </div>
                </div>
              </div>

              {/* Jump between suspicious paragraphs */}
              {suspiciousIndices.length > 0 && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">
                    Navigate flagged ({suspiciousIndices.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => stepFlagged(-1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Prev
                    </button>
                    <button
                      type="button"
                      onClick={() => stepFlagged(1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Forensic Rationale */}
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-1.5">
                  Forensic Rationale
                </h3>
                <p className="text-sm leading-relaxed text-slate-700">
                  {activeParagraph.reason}
                </p>
              </div>

              {/* Observed Linguistic Signals (clean typographic list, no pills) */}
              {activeParagraph.signals.length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">
                    Observed Linguistic Signals
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {activeParagraph.signals.map((sig, i) => (
                      <li key={i} className="flex items-baseline gap-2">
                        <span className="font-mono text-slate-400">
                          0{i + 1}.
                        </span>
                        <span>{sig}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Flagged Phrases */}
              {activeParagraph.flaggedPhrases.length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">
                    Flagged Verbatim Phrases
                  </h3>
                  <ul className="space-y-1.5">
                    {activeParagraph.flaggedPhrases.map((phrase, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-slate-800 font-mono bg-slate-50 border border-slate-200/80 rounded px-2.5 py-1.5"
                      >
                        “{phrase}”
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Local Paragraph Metrics */}
              <div className="pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900 mb-2.5">
                  Paragraph Metrics
                </h3>
                <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
                  <div className="flex items-baseline justify-between">
                    <dt className="text-slate-500">Words</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {activeParagraph.metrics.wordCount}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <dt className="text-slate-500">Sentences</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {activeParagraph.metrics.sentenceCount}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <dt className="text-slate-500">Avg length</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {activeParagraph.metrics.avgSentenceLength}w
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <dt className="text-slate-500">Cadence SD</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      ±{activeParagraph.metrics.sentenceLengthStdDev}w
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          ) : (
            <div className="p-5 space-y-5">
              {/* Executive Summary */}
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-1.5">
                  Executive Summary
                </h3>
                <p className="text-sm leading-relaxed text-slate-700">
                  {report.executiveSummary}
                </p>
              </div>

              {/* Key Forensic Findings */}
              {report.keyFindings.length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">
                    Key Findings
                  </h3>
                  <ol className="space-y-2 text-xs leading-relaxed text-slate-700">
                    {report.keyFindings.map((finding, idx) => (
                      <li key={idx} className="flex items-baseline gap-2">
                        <span className="font-mono text-slate-400 shrink-0">
                          0{idx + 1}.
                        </span>
                        <span>{finding}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Burstiness Chart */}
              <div className="pt-4 border-t border-slate-200">
                <BurstinessChart
                  sentenceLengths={report.stylometrics.sentenceLengths}
                  avgSentenceLength={report.stylometrics.avgSentenceLength}
                  burstinessScore={report.stylometrics.burstinessScore}
                />
              </div>

              {/* Detected Cliché Markers */}
              {report.stylometrics.detectedMarkers.length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                  <h3 className="text-xs font-semibold text-slate-900 mb-1.5">
                    High-Frequency LLM Transitions Found (
                    {report.stylometrics.detectedMarkers.length})
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600 font-mono">
                    {report.stylometrics.detectedMarkers.join(" · ")}
                  </p>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
