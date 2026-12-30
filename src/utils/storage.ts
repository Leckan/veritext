import type { AnalysisReport } from "../types/analysis";

const STORAGE_KEY = "veritext_scan_history_v1";
const MAX_HISTORY_ITEMS = 30;

export function loadScanHistory(): AnalysisReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as AnalysisReport[];
  } catch {
    return [];
  }
}

export function saveScanHistory(reports: AnalysisReport[]): void {
  try {
    const trimmed = reports.slice(0, MAX_HISTORY_ITEMS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function addScanToHistory(
  existing: AnalysisReport[],
  report: AnalysisReport
): AnalysisReport[] {
  const updated = [report, ...existing.filter((item) => item.id !== report.id)].slice(
    0,
    MAX_HISTORY_ITEMS
  );
  saveScanHistory(updated);
  return updated;
}

export function removeScanFromHistory(
  existing: AnalysisReport[],
  id: string
): AnalysisReport[] {
  const updated = existing.filter((item) => item.id !== id);
  saveScanHistory(updated);
  return updated;
}
