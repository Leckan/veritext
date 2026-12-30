import type { ParagraphMetrics, StylometricProfile } from "../src/types/analysis.ts";

const AI_PHRASE_MARKERS: string[] = [
  "delve into",
  "delving into",
  "in conclusion",
  "it is important to note",
  "it's important to note",
  "it is worth noting",
  "plays a pivotal role",
  "pivotal role",
  "testament to",
  "rich tapestry",
  "tapestry of",
  "in today's rapidly evolving",
  "rapidly evolving",
  "ever-evolving",
  "multifaceted",
  "underscore the importance",
  "underscores the importance",
  "foster a sense of",
  "fostering",
  "landscape of",
  "navigating the complexities",
  "complexities of",
  "paramount importance",
  "of paramount",
  "seamless integration",
  "holistic approach",
  "leveraging",
  "streamline",
  "furthermore",
  "moreover",
  "consequently",
  "notably",
  "in summary",
  "ultimately",
  "by harnessing",
  "harness the power",
  "game-changer",
  "paradigm shift",
  "comprehensive overview",
  "sheds light on",
  "a myriad of",
  "embark on a journey",
];

export function splitIntoParagraphs(rawText: string): string[] {
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalized) return [];

  // Primary split on blank lines
  let blocks = normalized
    .split(/\n\s*\n+/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 0);

  // If the entire text came in with single newlines separating paragraphs (common in PDF copy/paste)
  if (blocks.length === 1 && normalized.includes("\n")) {
    const lineBlocks = normalized
      .split(/\n+/)
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter((line) => line.length > 0);
    if (lineBlocks.length > 1) {
      blocks = lineBlocks;
    }
  }

  return blocks;
}

export function extractWords(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z0-9]+(?:['’-][a-z0-9]+)*/g);
  return matches ?? [];
}

export function extractSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const raw = cleaned
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“‘(])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return raw.length > 0 ? raw : [cleaned];
}

function standardDeviation(values: number[]): number {
  if (values.length <= 1) return 0;
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function findAiMarkers(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const marker of AI_PHRASE_MARKERS) {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "g");
    const hits = lower.match(regex);
    if (hits && hits.length > 0) {
      found.push(marker);
    }
  }
  return found;
}

export function computeParagraphMetrics(text: string): ParagraphMetrics {
  const words = extractWords(text);
  const sentences = extractSentences(text);
  const sentenceLengths = sentences.map((s) => extractWords(s).length).filter((n) => n > 0);

  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentenceLengths.length);
  const avgSentenceLength =
    sentenceLengths.length > 0
      ? Number((sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length).toFixed(1))
      : wordCount;
  const stdDev = Number(standardDeviation(sentenceLengths).toFixed(1));

  // Root Type-Token Ratio normalized cleanly to 0-100 scale
  const uniqueWords = new Set(words).size;
  const rawTtr = wordCount > 0 ? uniqueWords / Math.sqrt(wordCount) : 0;
  const lexicalDiversity = Math.min(100, Math.round((rawTtr / 8.5) * 100));

  const aiMarkerCount = findAiMarkers(text).length;

  return {
    wordCount,
    sentenceCount,
    avgSentenceLength,
    sentenceLengthStdDev: stdDev,
    lexicalDiversity,
    aiMarkerCount,
  };
}

export function computeDocumentStylometrics(
  fullText: string,
  paragraphs: string[]
): StylometricProfile {
  const words = extractWords(fullText);
  const wordCount = words.length;
  const characterCount = fullText.length;

  const allSentences = paragraphs.flatMap((p) => extractSentences(p));
  const sentenceLengths = allSentences
    .map((s) => extractWords(s).length)
    .filter((len) => len > 0);

  const sentenceCount = Math.max(1, sentenceLengths.length);
  const avgSentenceLength =
    sentenceLengths.length > 0
      ? Number((sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length).toFixed(1))
      : wordCount;

  // Burstiness: coefficient of variation of sentence lengths scaled to 0-100
  const stdDev = standardDeviation(sentenceLengths);
  const cv = avgSentenceLength > 0 ? stdDev / avgSentenceLength : 0;
  // Typical AI CV sits around 0.25-0.42; authentic human prose often hits 0.50-0.85+
  const burstinessScore = Math.max(0, Math.min(100, Math.round((cv / 0.85) * 100)));

  // Lexical richness via moving-window type-token ratio (window = 50 words) for length invariance
  let lexicalDiversity = 0;
  if (words.length > 0) {
    const windowSize = 50;
    if (words.length <= windowSize) {
      lexicalDiversity = Math.round((new Set(words).size / words.length) * 100);
    } else {
      let sum = 0;
      let count = 0;
      const step = Math.max(1, Math.floor((words.length - windowSize) / 40));
      for (let i = 0; i <= words.length - windowSize; i += step) {
        const slice = words.slice(i, i + windowSize);
        sum += new Set(slice).size / windowSize;
        count += 1;
      }
      lexicalDiversity = Math.round((sum / Math.max(1, count)) * 100);
    }
  }

  const detectedMarkers = findAiMarkers(fullText);
  const aiMarkerDensity =
    wordCount > 0 ? Number(((detectedMarkers.length / wordCount) * 100).toFixed(2)) : 0;

  const readingTimeMinutes = Math.max(1, Math.round(wordCount / 225));

  return {
    wordCount,
    characterCount,
    sentenceCount,
    paragraphCount: paragraphs.length,
    readingTimeMinutes,
    avgSentenceLength,
    burstinessScore,
    lexicalDiversity,
    aiMarkerDensity,
    detectedMarkers,
    sentenceLengths: sentenceLengths.slice(0, 80),
  };
}
