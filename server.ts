import "dotenv/config";
import crypto from "node:crypto";
import path from "node:path";
import express from "express";
import mammoth from "mammoth";
import { createServer as createViteServer } from "vite";
import {
  computeDocumentStylometrics,
  computeParagraphMetrics,
  splitIntoParagraphs,
} from "./server/stylometrics.ts";
import { extractTextFromPdfBase64, runForensicAnalysis } from "./server/gemini.ts";
import type {
  AnalysisReport,
  AnalyzedParagraph,
  DocumentVerdict,
  ParagraphClassification,
} from "./src/types/analysis.ts";

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function deriveClassification(aiProb: number): ParagraphClassification {
  if (aiProb >= 70) return "ai";
  if (aiProb >= 35) return "mixed";
  return "human";
}

function deriveVerdict(aiProb: number): DocumentVerdict {
  if (aiProb >= 65) return "Likely AI-Generated";
  if (aiProb >= 35) return "Mixed / AI-Assisted";
  return "Likely Human-Written";
}

function formatApiError(err: unknown): { status: number; message: string } {
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: number }).status)
      : 500;
  const rawMessage =
    err instanceof Error ? err.message : "An unexpected error occurred during analysis.";

  if (
    status === 403 ||
    rawMessage.includes("PERMISSION_DENIED") ||
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("API key")
  ) {
    return {
      status: 403,
      message:
        "Gemini API authentication failed. Please check or select your API key in Settings > Secrets.",
    };
  }
  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Rate limit or quota reached for the Gemini API. Please wait a moment or select a billing-enabled key in Settings > Secrets.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/extract", async (req, res) => {
    try {
      const { filename, mimeType, dataBase64 } = req.body as {
        filename?: string;
        mimeType?: string;
        dataBase64?: string;
      };

      if (!dataBase64 || typeof dataBase64 !== "string") {
        res.status(400).json({ error: "Missing file content." });
        return;
      }

      const lowerName = (filename ?? "").toLowerCase();
      const buffer = Buffer.from(dataBase64, "base64");

      if (buffer.byteLength > 8 * 1024 * 1024) {
        res.status(400).json({ error: "File exceeds the 8 MB upload limit." });
        return;
      }

      if (
        lowerName.endsWith(".docx") ||
        mimeType ===
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ) {
        const result = await mammoth.extractRawText({ buffer });
        const text = result.value.trim();
        if (!text) {
          res.status(400).json({ error: "No readable text found inside the DOCX file." });
          return;
        }
        res.json({ text });
        return;
      }

      if (lowerName.endsWith(".pdf") || mimeType === "application/pdf") {
        const text = await extractTextFromPdfBase64(dataBase64);
        res.json({ text });
        return;
      }

      res
        .status(400)
        .json({ error: "Unsupported file format. Please upload TXT, MD, DOCX, or PDF." });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/analyze", async (req, res) => {
    try {
      const { title, text, sourceFileName } = req.body as {
        title?: string;
        text?: string;
        sourceFileName?: string;
      };

      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Please provide document text to analyze." });
        return;
      }

      if (text.length > 60000) {
        res
          .status(400)
          .json({ error: "Document exceeds the 60,000-character limit per scan." });
        return;
      }

      const rawParagraphs = splitIntoParagraphs(text);
      if (rawParagraphs.length === 0) {
        res.status(400).json({ error: "No readable paragraphs were found in the document." });
        return;
      }

      const stylometrics = computeDocumentStylometrics(text, rawParagraphs);
      if (stylometrics.wordCount < 15) {
        res.status(400).json({
          error:
            "Please enter at least 15 words so the forensic engine has enough linguistic signal to evaluate.",
        });
        return;
      }

      const forensic = await runForensicAnalysis(rawParagraphs, stylometrics);

      // Strictly align returned paragraph assessments with the exact original paragraphs
      const byIndex = new Map(
        (forensic.paragraphs ?? []).map((p) => [p.paragraphIndex, p])
      );

      const paragraphs: AnalyzedParagraph[] = rawParagraphs.map((paragraphText, index) => {
        const assessed = byIndex.get(index) ?? forensic.paragraphs?.[index];
        const aiProbability = clampScore(
          assessed ? assessed.aiProbability : forensic.overallAiProbability
        );
        const classification = deriveClassification(aiProbability);
        const confidence = clampScore(
          assessed ? assessed.confidence : Math.max(50, forensic.confidenceScore - 8)
        );
        const metrics = computeParagraphMetrics(paragraphText);

        // Keep only flagged phrases that genuinely appear in the paragraph text
        const lowerPara = paragraphText.toLowerCase();
        const flaggedPhrases = (assessed?.flaggedPhrases ?? [])
          .filter(
            (phrase) =>
              typeof phrase === "string" &&
              phrase.trim().length >= 3 &&
              lowerPara.includes(phrase.trim().toLowerCase())
          )
          .slice(0, 3);

        return {
          index,
          text: paragraphText,
          aiProbability,
          confidence,
          classification,
          reason:
            assessed?.reason?.trim() ||
            "Evaluated based on local sentence rhythm, lexical patterning, and structural coherence.",
          signals: (assessed?.signals ?? []).slice(0, 3),
          flaggedPhrases,
          metrics,
        };
      });

      const overallAiProbability = clampScore(forensic.overallAiProbability);
      const overallHumanProbability = 100 - overallAiProbability;
      const confidenceScore = clampScore(forensic.confidenceScore);
      const verdict = deriveVerdict(overallAiProbability);

      const suspiciousParagraphCount = paragraphs.filter(
        (p) => p.classification === "ai"
      ).length;
      const mixedParagraphCount = paragraphs.filter(
        (p) => p.classification === "mixed"
      ).length;
      const humanParagraphCount = paragraphs.filter(
        (p) => p.classification === "human"
      ).length;

      const cleanTitle =
        title?.trim() ||
        sourceFileName?.replace(/\.[^.]+$/, "") ||
        rawParagraphs[0].slice(0, 52).trim() + (rawParagraphs[0].length > 52 ? "..." : "");

      const report: AnalysisReport = {
        id: `VT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
        title: cleanTitle,
        sourceFileName: sourceFileName?.trim() || undefined,
        createdAt: new Date().toISOString(),
        verdict,
        overallAiProbability,
        overallHumanProbability,
        confidenceScore,
        executiveSummary: forensic.executiveSummary?.trim() || "",
        keyFindings: (forensic.keyFindings ?? []).slice(0, 4),
        paragraphs,
        stylometrics,
        suspiciousParagraphCount,
        mixedParagraphCount,
        humanParagraphCount,
      };

      res.json(report);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Veritext server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
