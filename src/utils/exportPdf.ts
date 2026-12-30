import { jsPDF } from "jspdf";
import type { AnalysisReport, ParagraphClassification } from "../types/analysis";

function classificationLabel(classification: ParagraphClassification): string {
  if (classification === "ai") return "AI-Generated (High Risk)";
  if (classification === "mixed") return "Mixed / Uncertain";
  return "Human-Written";
}

function verdictRgb(aiProb: number): [number, number, number] {
  if (aiProb >= 65) return [220, 38, 38]; // Crimson
  if (aiProb >= 35) return [217, 119, 6]; // Amber
  return [22, 163, 74]; // Green
}

function paragraphColors(classification: ParagraphClassification): {
  bg: [number, number, number];
  border: [number, number, number];
  accent: [number, number, number];
} {
  if (classification === "ai") {
    return {
      bg: [254, 242, 242],
      border: [252, 165, 165],
      accent: [185, 28, 28],
    };
  }
  if (classification === "mixed") {
    return {
      bg: [255, 251, 235],
      border: [252, 211, 77],
      accent: [180, 83, 9],
    };
  }
  return {
    bg: [248, 250, 252],
    border: [226, 232, 240],
    accent: [21, 128, 61],
  };
}

function sanitizeFileName(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "document"
  );
}

export function exportReportToPdf(report: AnalysisReport): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = 18;
    }
  };

  // --- Header Band ---
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("VERITEXT", margin, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const formattedDate = new Date(report.createdAt).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  doc.text(
    `Authorship Forensic Report  ·  ${report.id}  ·  ${formattedDate}`,
    pageWidth - margin,
    y,
    { align: "right" }
  );

  y += 4;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageWidth - margin, y);

  // --- Document Title ---
  y += 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(report.title, contentWidth) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 6.5 + 3;

  // --- Executive Verdict Panel ---
  const [vr, vg, vb] = verdictRgb(report.overallAiProbability);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 34, 2, 2, "FD");

  // Verdict text & large score
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("AUTHORSHIP VERDICT", margin + 5, y + 7);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(vr, vg, vb);
  doc.text(report.verdict, margin + 5, y + 14.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Detector Confidence: ${report.confidenceScore}%   ·   Suspicious Paragraphs: ${report.suspiciousParagraphCount} AI, ${report.mixedParagraphCount} Mixed, ${report.humanParagraphCount} Human`,
    margin + 5,
    y + 21
  );

  // Right-aligned score readout
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(`${report.overallAiProbability}%`, pageWidth - margin - 5, y + 13.5, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("AI PROBABILITY", pageWidth - margin - 5, y + 19, { align: "right" });

  // Horizontal probability bar
  const barX = margin + 5;
  const barY = y + 26;
  const barW = contentWidth - 10;
  doc.setFillColor(226, 232, 240);
  doc.roundedRect(barX, barY, barW, 3.2, 1.5, 1.5, "F");
  const fillW = Math.max(2, (report.overallAiProbability / 100) * barW);
  doc.setFillColor(vr, vg, vb);
  doc.roundedRect(barX, barY, fillW, 3.2, 1.5, 1.5, "F");

  y += 42;

  // --- Stylometric Metrics Row ---
  const metrics = [
    { label: "WORDS", value: report.stylometrics.wordCount.toLocaleString() },
    { label: "PARAGRAPHS", value: String(report.stylometrics.paragraphCount) },
    { label: "AVG SENTENCE", value: `${report.stylometrics.avgSentenceLength}w` },
    { label: "BURSTINESS", value: `${report.stylometrics.burstinessScore}/100` },
    { label: "LEXICAL RICHNESS", value: `${report.stylometrics.lexicalDiversity}/100` },
  ];
  const colW = contentWidth / metrics.length;
  metrics.forEach((m, idx) => {
    const cx = margin + idx * colW;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(m.label, cx, y);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(m.value, cx, y + 5.5);
  });

  y += 11;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // --- Executive Summary ---
  if (report.executiveSummary) {
    ensureSpace(22);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Executive Summary", margin, y);
    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const summaryLines = doc.splitTextToSize(
      report.executiveSummary,
      contentWidth
    ) as string[];
    doc.text(summaryLines, margin, y);
    y += summaryLines.length * 4.6 + 5;
  }

  // --- Key Findings ---
  if (report.keyFindings.length > 0) {
    ensureSpace(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Key Forensic Findings", margin, y);
    y += 5.5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.2);
    doc.setTextColor(51, 65, 85);
    for (let i = 0; i < report.keyFindings.length; i++) {
      const lines = doc.splitTextToSize(
        `${i + 1}.  ${report.keyFindings[i]}`,
        contentWidth - 2
      ) as string[];
      ensureSpace(lines.length * 4.5 + 2);
      doc.text(lines, margin + 1, y);
      y += lines.length * 4.5 + 1.8;
    }
    y += 4;
  }

  // --- Paragraph-by-Paragraph Highlighted Breakdown ---
  ensureSpace(18);
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("Paragraph-by-Paragraph Authorship Audit", margin, y);
  y += 6.5;

  for (const para of report.paragraphs) {
    const palette = paragraphColors(para.classification);
    const innerWidth = contentWidth - 8;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.2);
    const bodyLines = doc.splitTextToSize(para.text, innerWidth) as string[];

    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.3);
    const reasonText = `Assessment: ${para.reason}${
      para.signals.length > 0 ? `  |  Signals: ${para.signals.join(", ")}` : ""
    }`;
    const reasonLines = doc.splitTextToSize(reasonText, innerWidth) as string[];

    const headerHeight = 6.5;
    const bodyHeight = bodyLines.length * 4.3;
    const reasonHeight = reasonLines.length * 3.9;
    const boxHeight = headerHeight + bodyHeight + reasonHeight + 7.5;

    // If a single paragraph box fits on a page, keep it together cleanly
    if (boxHeight < pageHeight - 40) {
      ensureSpace(boxHeight + 4);
      doc.setFillColor(...palette.bg);
      doc.setDrawColor(...palette.border);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, contentWidth, boxHeight, 1.8, 1.8, "FD");

      // Header row inside box
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.3);
      doc.setTextColor(...palette.accent);
      doc.text(
        `Paragraph ${para.index + 1}  ·  ${para.aiProbability}% AI  ·  ${classificationLabel(
          para.classification
        )}`,
        margin + 4,
        y + 5.2
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Confidence ${para.confidence}%  ·  ${para.metrics.wordCount} words`,
        pageWidth - margin - 4,
        y + 5.2,
        { align: "right" }
      );

      // Verbatim paragraph text
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.2);
      doc.setTextColor(15, 23, 42);
      doc.text(bodyLines, margin + 4, y + 10.6);

      // Rationale
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.2);
      doc.setTextColor(71, 85, 105);
      doc.text(reasonLines, margin + 4, y + 10.6 + bodyHeight + 2.2);

      y += boxHeight + 3.8;
    } else {
      // Very long paragraph fallback: stream across pages cleanly
      ensureSpace(14);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...palette.accent);
      doc.text(
        `Paragraph ${para.index + 1}  ·  ${para.aiProbability}% AI  ·  ${classificationLabel(
          para.classification
        )}  ·  Confidence ${para.confidence}%`,
        margin,
        y
      );
      y += 5;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.2);
      doc.setTextColor(15, 23, 42);
      for (const line of bodyLines) {
        ensureSpace(5);
        doc.text(line, margin + 2, y);
        y += 4.3;
      }
      y += 1.5;

      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.2);
      doc.setTextColor(71, 85, 105);
      for (const line of reasonLines) {
        ensureSpace(4.5);
        doc.text(line, margin + 2, y);
        y += 3.9;
      }
      y += 5;
    }
  }

  // --- Running Footer on All Pages ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Veritext Authorship Analysis · ${report.id} · Probabilistic linguistic assessment; verify alongside editorial review.`,
      margin,
      pageHeight - 8.5
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 8.5, {
      align: "right",
    });
  }

  doc.save(`${sanitizeFileName(report.title)}-ai-detection-report.pdf`);
}
