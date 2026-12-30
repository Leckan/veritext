import { useMemo, useState } from "react";
import { Download, Search, Trash2, ArrowUpRight, FileSearch } from "lucide-react";
import type { AnalysisReport, DocumentVerdict } from "../types/analysis";

interface HistoryViewProps {
  reports: AnalysisReport[];
  onOpenReport: (report: AnalysisReport) => void;
  onExportPdf: (report: AnalysisReport) => void;
  onDeleteReport: (id: string) => void;
  onNewScan: () => void;
}

type VerdictFilter = "all" | DocumentVerdict;

function verdictColorClass(verdict: DocumentVerdict): string {
  if (verdict === "Likely AI-Generated") return "text-red-700";
  if (verdict === "Mixed / AI-Assisted") return "text-amber-700";
  return "text-emerald-700";
}

export function HistoryView({
  reports,
  onOpenReport,
  onExportPdf,
  onDeleteReport,
  onNewScan,
}: HistoryViewProps) {
  const [query, setQuery] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (verdictFilter !== "all" && r.verdict !== verdictFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        (r.sourceFileName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [reports, query, verdictFilter]);

  if (reports.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-16 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-slate-100 text-slate-500 mb-4">
          <FileSearch className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900">
          No scanned documents yet
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
          Completed authorship reports are saved in your browser so you can revisit paragraph highlights or download PDF audits at any time.
        </p>
        <button
          type="button"
          onClick={onNewScan}
          className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          Run First Scan
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Scan History
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {reports.length} saved {reports.length === 1 ? "report" : "reports"} stored locally on this device.
          </p>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by title or ID..."
              className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 w-56"
            />
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
            {(
              [
                { id: "all", label: "All" },
                { id: "Likely AI-Generated", label: "AI" },
                { id: "Mixed / AI-Assisted", label: "Mixed" },
                { id: "Likely Human-Written", label: "Human" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setVerdictFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  verdictFilter === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* High-Density Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
              <th className="py-3 px-4">Document</th>
              <th className="py-3 px-4">Verdict</th>
              <th className="py-3 px-4 text-right">AI Likelihood</th>
              <th className="py-3 px-4 text-right">Confidence</th>
              <th className="py-3 px-4 text-right">Flagged</th>
              <th className="py-3 px-4 text-right">Words</th>
              <th className="py-3 px-4 text-right">Scanned</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="py-10 text-center text-sm text-slate-500"
                >
                  No reports match your current search or filter.
                </td>
              </tr>
            ) : (
              filtered.map((report) => {
                const flaggedCount =
                  report.suspiciousParagraphCount + report.mixedParagraphCount;
                const dateShort = new Date(report.createdAt).toLocaleDateString(
                  "en-US",
                  { month: "short", day: "numeric", year: "numeric" }
                );

                return (
                  <tr
                    key={report.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4 max-w-[280px]">
                      <button
                        type="button"
                        onClick={() => onOpenReport(report)}
                        className="text-left group block w-full"
                      >
                        <div className="font-medium text-slate-900 group-hover:text-blue-700 truncate">
                          {report.title}
                        </div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">
                          {report.id}
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${verdictColorClass(
                          report.verdict
                        )}`}
                      >
                        {report.verdict}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {report.overallAiProbability}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {report.confidenceScore}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {flaggedCount}/{report.paragraphs.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {report.stylometrics.wordCount.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                      {dateShort}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenReport(report)}
                          title="Open report"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          aria-label={`Open ${report.title}`}
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportPdf(report)}
                          title="Export PDF report"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          aria-label={`Export PDF for ${report.title}`}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteReport(report.id)}
                          title="Delete scan"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          aria-label={`Delete ${report.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
