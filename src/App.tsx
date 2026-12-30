import { useState } from "react";
import {
  FilePlus2,
  FileCheck2,
  Clock,
  Download,
  Menu,
  X,
} from "lucide-react";
import type { AnalysisReport } from "./types/analysis";
import {
  addScanToHistory,
  loadScanHistory,
  removeScanFromHistory,
} from "./utils/storage";
import { exportReportToPdf } from "./utils/exportPdf";
import { ScanWorkspace } from "./components/ScanWorkspace";
import { ReportView } from "./components/ReportView";
import { HistoryView } from "./components/HistoryView";

type ActiveView = "scan" | "report" | "history";

export default function App() {
  const [history, setHistory] = useState<AnalysisReport[]>(() => loadScanHistory());
  const [activeView, setActiveView] = useState<ActiveView>("scan");
  const [activeReport, setActiveReport] = useState<AnalysisReport | null>(
    () => history[0] ?? null
  );

  // Draft state for New Scan workspace
  const [draftTitle, setDraftTitle] = useState("");
  const [draftText, setDraftText] = useState("");
  const [draftFileName, setDraftFileName] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleAnalyze = async () => {
    setAnalyzeError(null);
    setIsAnalyzing(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draftTitle,
          text: draftText,
          sourceFileName: draftFileName,
        }),
      });

      const data = (await response.json()) as AnalysisReport & { error?: string };
      if (!response.ok || data.error) {
        throw new Error(data.error || "Analysis failed. Please try again.");
      }

      setHistory((prev) => addScanToHistory(prev, data));
      setActiveReport(data);
      setActiveView("report");
    } catch (err) {
      setAnalyzeError(
        err instanceof Error
          ? err.message
          : "Unable to analyze document. Please check your connection and try again."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleOpenReport = (report: AnalysisReport) => {
    setActiveReport(report);
    setActiveView("report");
    setMobileMenuOpen(false);
  };

  const handleDeleteReport = (id: string) => {
    setHistory((prev) => {
      const next = removeScanFromHistory(prev, id);
      if (activeReport?.id === id) {
        const replacement = next[0] ?? null;
        setActiveReport(replacement);
        if (!replacement && activeView === "report") {
          setActiveView("scan");
        }
      }
      return next;
    });
  };

  const handleExportPdf = (report: AnalysisReport) => {
    exportReportToPdf(report);
  };

  const breadcrumb =
    activeView === "scan"
      ? ["Workspace", "New Scan"]
      : activeView === "history"
      ? ["Workspace", "Scan History"]
      : ["Reports", activeReport?.title ?? "Current Report"];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Wordmark */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveView("scan");
            setMobileMenuOpen(false);
          }}
          className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 text-slate-900 shrink-0"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="3"
              y="3"
              width="18"
              height="18"
              rx="4"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M7.5 12.5L10.5 15.5L16.5 9"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-display text-base font-bold tracking-tight text-slate-900">
            Veritext
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Sidebar Navigation */}
      <nav className="p-3 space-y-1 shrink-0" aria-label="Main navigation">
        <button
          type="button"
          onClick={() => {
            setActiveView("scan");
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            activeView === "scan"
              ? "bg-slate-100 text-slate-900"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <FilePlus2 className="w-4 h-4 shrink-0" />
          New Scan
        </button>

        <button
          type="button"
          disabled={!activeReport}
          onClick={() => {
            if (activeReport) {
              setActiveView("report");
              setMobileMenuOpen(false);
            }
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
            activeView === "report"
              ? "bg-slate-100 text-slate-900"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <FileCheck2 className="w-4 h-4 shrink-0" />
          Active Report
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView("history");
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            activeView === "history"
              ? "bg-slate-100 text-slate-900"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            <Clock className="w-4 h-4 shrink-0" />
            Scan History
          </span>
          {history.length > 0 && (
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {history.length}
            </span>
          )}
        </button>
      </nav>

      {/* Recent Scans Quick Switcher */}
      <div className="mt-4 pt-4 px-3 border-t border-slate-200 flex-1 overflow-y-auto">
        <div className="px-3 mb-2 text-xs font-medium text-slate-500">
          Recent Scans
        </div>
        {history.length === 0 ? (
          <p className="px-3 text-xs text-slate-400 leading-relaxed">
            Analyzed documents will appear here for quick access.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {history.slice(0, 6).map((item) => {
              const isActive =
                activeView === "report" && activeReport?.id === item.id;
              const scoreColor =
                item.overallAiProbability >= 65
                  ? "text-red-600"
                  : item.overallAiProbability >= 35
                  ? "text-amber-600"
                  : "text-emerald-600";

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleOpenReport(item)}
                    className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                      isActive
                        ? "bg-slate-100 text-slate-900"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-xs font-medium truncate">
                      {item.title}
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mt-0.5">
                      <span className={scoreColor}>
                        {item.overallAiProbability}% AI
                      </span>
                      <span className="text-slate-400">
                        {item.stylometrics.wordCount}w
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Quiet Footer */}
      <div className="px-5 py-3.5 border-t border-slate-200 text-[11px] text-slate-400">
        Veritext Authorship Lab
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Top Bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm min-w-0"
            >
              <span className="text-slate-500 whitespace-nowrap shrink-0">
                {breadcrumb[0]}
              </span>
              <span className="text-slate-300 shrink-0" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">
                {breadcrumb[1]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeView === "report" && activeReport ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveView("scan")}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  New Scan
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPdf(activeReport)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PDF
                </button>
              </>
            ) : activeView === "history" ? (
              <button
                type="button"
                onClick={() => setActiveView("scan")}
                className="px-4 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                New Scan
              </button>
            ) : null}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0">
          {activeView === "scan" && (
            <ScanWorkspace
              title={draftTitle}
              text={draftText}
              sourceFileName={draftFileName}
              isAnalyzing={isAnalyzing}
              error={analyzeError}
              onTitleChange={setDraftTitle}
              onTextChange={setDraftText}
              onSourceFileNameChange={setDraftFileName}
              onAnalyze={handleAnalyze}
              onClearError={() => setAnalyzeError(null)}
            />
          )}

          {activeView === "report" && activeReport && (
            <ReportView
              key={activeReport.id}
              report={activeReport}
              onExportPdf={handleExportPdf}
            />
          )}

          {activeView === "history" && (
            <HistoryView
              reports={history}
              onOpenReport={handleOpenReport}
              onExportPdf={handleExportPdf}
              onDeleteReport={handleDeleteReport}
              onNewScan={() => setActiveView("scan")}
            />
          )}
        </main>
      </div>
    </div>
  );
}
