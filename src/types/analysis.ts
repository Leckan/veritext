export type ParagraphClassification = "ai" | "mixed" | "human";

export type DocumentVerdict =
  | "Likely AI-Generated"
  | "Mixed / AI-Assisted"
  | "Likely Human-Written";

export interface ParagraphMetrics {
  wordCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  sentenceLengthStdDev: number;
  lexicalDiversity: number;
  aiMarkerCount: number;
}

export interface AnalyzedParagraph {
  index: number;
  text: string;
  aiProbability: number; // 0-100
  confidence: number; // 0-100
  classification: ParagraphClassification;
  reason: string;
  signals: string[];
  flaggedPhrases: string[];
  metrics: ParagraphMetrics;
}

export interface StylometricProfile {
  wordCount: number;
  characterCount: number;
  sentenceCount: number;
  paragraphCount: number;
  readingTimeMinutes: number;
  avgSentenceLength: number;
  burstinessScore: number; // 0-100 (higher = more human-like variance)
  lexicalDiversity: number; // 0-100 (unique word richness)
  aiMarkerDensity: number; // markers per 100 words
  detectedMarkers: string[];
  sentenceLengths: number[]; // word count of each sentence in document order
}

export interface AnalysisReport {
  id: string;
  title: string;
  sourceFileName?: string;
  createdAt: string;
  verdict: DocumentVerdict;
  overallAiProbability: number; // 0-100
  overallHumanProbability: number; // 0-100
  confidenceScore: number; // 0-100
  executiveSummary: string;
  keyFindings: string[];
  paragraphs: AnalyzedParagraph[];
  stylometrics: StylometricProfile;
  suspiciousParagraphCount: number;
  mixedParagraphCount: number;
  humanParagraphCount: number;
}
