import { GoogleGenAI } from "@google/genai";
import type {
  DocumentVerdict,
  ParagraphClassification,
  StylometricProfile,
} from "../src/types/analysis.ts";

let cachedClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    const err = new Error(
      "GEMINI_API_KEY is not configured. Please add your Gemini API key in the Settings > Secrets panel."
    ) as Error & { status?: number };
    err.status = 403;
    throw err;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedClient;
}

export interface GeminiParagraphAssessment {
  paragraphIndex: number;
  aiProbability: number;
  confidence: number;
  classification: ParagraphClassification;
  reason: string;
  signals: string[];
  flaggedPhrases: string[];
}

export interface GeminiForensicResponse {
  verdict: DocumentVerdict;
  overallAiProbability: number;
  confidenceScore: number;
  executiveSummary: string;
  keyFindings: string[];
  paragraphs: GeminiParagraphAssessment[];
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const status =
        typeof error === "object" && error !== null && "status" in error
          ? Number((error as { status?: number }).status)
          : undefined;
      const isRetryable = status === undefined || status >= 500 || status === 408;
      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export async function runForensicAnalysis(
  paragraphs: string[],
  stylometrics: StylometricProfile
): Promise<GeminiForensicResponse> {
  const ai = getClient();

  const numberedDoc = paragraphs
    .map((text, idx) => `[PARAGRAPH ${idx}]\n${text}`)
    .join("\n\n");

  const systemInstruction = `You are a forensic computational linguist specializing in distinguishing human-authored writing from AI-generated text (such as output from large language models).

Analyze the provided document rigorously, objectively, and conservatively. Avoid false positives on formal, academic, technical, or non-native human writing, while accurately catching synthetic LLM hallmarks:
- Structural uniformity and low sentence-length burstiness (monotonous rhythmic pacing)
- Over-polished, overly balanced "on the one hand / on the other hand" hedging and neat three-part lists
- Generic summary closures ("In conclusion", "Ultimately", "As we move forward")
- LLM cliché collocations ("delve into", "tapestry", "pivotal role", "testament to", "rapidly evolving landscape", "holistic approach", "multifaceted")
- Lack of concrete, idiosyncratic, lived detail, personal voice, or genuine stylistic friction

Conversely, recognize genuine human authorship signals:
- Irregular sentence cadence (short fragments juxtaposed with sprawling complex clauses)
- Specific, concrete, non-generic anecdotes, dates, quirks, or imperfect transitions
- Distinctive stance, dry humor, domain idiosyncrasies, or unconventional phrasing

Scoring Calibration Rules:
- Evaluate EVERY single paragraph from index 0 to ${paragraphs.length - 1}.
- "aiProbability" (0-100): estimated probability that the paragraph was generated or heavily rewritten by AI.
  - 70-100 -> classification: "ai"
  - 35-69 -> classification: "mixed"
  - 0-34 -> classification: "human"
- "confidence" (0-100): how reliable the judgment is (shorter paragraphs < 30 words should have lower confidence, e.g., 45-68; rich longer paragraphs with clear signals can reach 80-96).
- "flaggedPhrases": up to 3 SHORT exact verbatim substrings copied directly from that paragraph that exemplify AI phrasing (return [] for clearly human paragraphs).
- "signals": 1 to 3 concise, specific linguistic signal labels (3-6 words each).
- "reason": 1-2 crisp, specific sentences explaining why this paragraph scored as it did.
- Overall "verdict":
  - overallAiProbability >= 65 -> "Likely AI-Generated"
  - overallAiProbability >= 35 and < 65 -> "Mixed / AI-Assisted"
  - overallAiProbability < 35 -> "Likely Human-Written"
- "executiveSummary": 2-3 clear, neutral, editorial sentences summarizing the document's authorship profile.
- "keyFindings": 3-4 concrete, evidence-backed forensic observations referencing specific patterns in the text.`;

  const prompt = `Computed Stylometric Context:
- Word count: ${stylometrics.wordCount}
- Paragraph count: ${stylometrics.paragraphCount}
- Average sentence length: ${stylometrics.avgSentenceLength} words
- Burstiness index (0-100, higher = more varied human cadence): ${stylometrics.burstinessScore}
- Lexical diversity (0-100): ${stylometrics.lexicalDiversity}
- Detected common AI phrase markers (${stylometrics.detectedMarkers.length}): ${
    stylometrics.detectedMarkers.length > 0
      ? stylometrics.detectedMarkers.slice(0, 12).join(", ")
      : "None"
  }

Document to analyze (${paragraphs.length} paragraphs total):

${numberedDoc}`;

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: "medium",
      },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            verdict: {
              type: "string",
              enum: [
                "Likely AI-Generated",
                "Mixed / AI-Assisted",
                "Likely Human-Written",
              ],
            },
            overallAiProbability: {
              type: "integer",
              description: "Overall probability 0-100 that the document is AI-generated.",
            },
            confidenceScore: {
              type: "integer",
              description: "Overall detector confidence 0-100 based on text length and signal clarity.",
            },
            executiveSummary: {
              type: "string",
              description: "2-3 clear, objective sentences summarizing the forensic verdict.",
            },
            keyFindings: {
              type: "array",
              items: { type: "string" },
              description: "3-4 concrete forensic observations.",
            },
            paragraphs: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  paragraphIndex: { type: "integer" },
                  aiProbability: { type: "integer" },
                  confidence: { type: "integer" },
                  classification: {
                    type: "string",
                    enum: ["ai", "mixed", "human"],
                  },
                  reason: { type: "string" },
                  signals: {
                    type: "array",
                    items: { type: "string" },
                  },
                  flaggedPhrases: {
                    type: "array",
                    items: { type: "string" },
                  },
                },
                required: [
                  "paragraphIndex",
                  "aiProbability",
                  "confidence",
                  "classification",
                  "reason",
                  "signals",
                  "flaggedPhrases",
                ],
              },
            },
          },
          required: [
            "verdict",
            "overallAiProbability",
            "confidenceScore",
            "executiveSummary",
            "keyFindings",
            "paragraphs",
          ],
        },
      },
    })
  );

  const rawJson = interaction.output_text?.trim();
  if (!rawJson) {
    throw new Error("The detection engine returned an empty response. Please try again.");
  }

  return JSON.parse(rawJson) as GeminiForensicResponse;
}

export async function extractTextFromPdfBase64(dataBase64: string): Promise<string> {
  const ai = getClient();

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: [
        {
          type: "document",
          mime_type: "application/pdf",
          data: dataBase64,
        },
        {
          type: "text",
          text: "Extract all readable body text verbatim from this PDF document. Separate distinct paragraphs with a blank line (double newline). Omit repeating page headers, page numbers, and decorative footers. Output ONLY the extracted text with no commentary or markdown fences.",
        },
      ],
      generation_config: {
        thinking_level: "low",
      },
      store: false,
    })
  );

  const extracted = interaction.output_text?.trim() ?? "";
  if (!extracted) {
    throw new Error("No readable text could be extracted from this PDF.");
  }
  return extracted;
}
