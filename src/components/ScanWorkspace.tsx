import { useRef, useState } from "react";
import { Upload, FileText, Trash2, ArrowRight, AlertCircle } from "lucide-react";
import { SAMPLE_DOCUMENTS, type SampleDocument } from "../data/samples";

interface ScanWorkspaceProps {
  title: string;
  text: string;
  sourceFileName: string;
  isAnalyzing: boolean;
  error: string | null;
  onTitleChange: (value: string) => void;
  onTextChange: (value: string) => void;
  onSourceFileNameChange: (value: string) => void;
  onAnalyze: () => void;
  onClearError: () => void;
}

function countWords(input: string): number {
  const matches = input.trim().match(/[a-zA-Z0-9]+(?:['’-][a-zA-Z0-9]+)*/g);
  return matches ? matches.length : 0;
}

function countParagraphs(input: string): number {
  const normalized = input.replace(/\r\n/g, "\n").trim();
  if (!normalized) return 0;
  const blocks = normalized
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (blocks.length === 1 && normalized.includes("\n")) {
    return normalized
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean).length;
  }
  return blocks.length;
}

export function ScanWorkspace({
  title,
  text,
  sourceFileName,
  isAnalyzing,
  error,
  onTitleChange,
  onTextChange,
  onSourceFileNameChange,
  onAnalyze,
  onClearError,
}: ScanWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtractingFile, setIsExtractingFile] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const wordCount = countWords(text);
  const paragraphCount = countParagraphs(text);
  const charCount = text.length;
  const canSubmit = wordCount >= 15 && !isAnalyzing && !isExtractingFile;

  const processFile = async (file: File) => {
    setUploadError(null);
    onClearError();

    const lower = file.name.toLowerCase();
    const isPlainText =
      lower.endsWith(".txt") ||
      lower.endsWith(".md") ||
      file.type === "text/plain" ||
      file.type === "text/markdown";

    const isRichDoc =
      lower.endsWith(".pdf") ||
      lower.endsWith(".docx") ||
      file.type === "application/pdf" ||
      file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    if (!isPlainText && !isRichDoc) {
      setUploadError(
        "Unsupported file type. Upload a .txt, .md, .docx, or .pdf document."
      );
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setUploadError("File exceeds the 8 MB limit.");
      return;
    }

    try {
      setIsExtractingFile(true);
      if (isPlainText) {
        const content = await file.text();
        onTextChange(content.trim());
        onSourceFileNameChange(file.name);
        if (!title.trim()) {
          onTitleChange(file.name.replace(/\.[^.]+$/, ""));
        }
      } else {
        const arrayBuffer = await file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        let binary = "";
        const chunkSize = 0x8000;
        for (let i = 0; i < bytes.length; i += chunkSize) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
        }
        const dataBase64 = btoa(binary);

        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type,
            dataBase64,
          }),
        });

        const payload = (await res.json()) as { text?: string; error?: string };
        if (!res.ok || !payload.text) {
          throw new Error(payload.error || "Could not extract text from file.");
        }

        onTextChange(payload.text);
        onSourceFileNameChange(file.name);
        if (!title.trim()) {
          onTitleChange(file.name.replace(/\.[^.]+$/, ""));
        }
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to read the uploaded file."
      );
    } finally {
      setIsExtractingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleLoadSample = (sample: SampleDocument) => {
    setUploadError(null);
    onClearError();
    onTitleChange(sample.title);
    onTextChange(sample.text);
    onSourceFileNameChange("");
  };

  const handleClear = () => {
    setUploadError(null);
    onClearError();
    onTitleChange("");
    onTextChange("");
    onSourceFileNameChange("");
  };

  const activeError = uploadError || error;

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      {/* Page Title & Lead */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Document Authorship Scan
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Paste text or upload a document to evaluate human versus AI authorship at the paragraph level.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.docx,.pdf,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
            }}
          />
          <button
            type="button"
            disabled={isAnalyzing || isExtractingFile}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4 text-slate-500" />
            {isExtractingFile ? "Extracting File..." : "Upload Document"}
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {activeError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1">{activeError}</div>
          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              onClearError();
            }}
            className="text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Editor Surface */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void processFile(file);
        }}
        className={`mt-6 bg-white border rounded-xl transition-colors ${
          isDragging
            ? "border-blue-600 bg-blue-50/30"
            : "border-slate-200"
        }`}
      >
        {/* Document Title Row */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200">
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Untitled document (optional report title)"
            disabled={isAnalyzing}
            className="flex-1 text-sm font-medium text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none min-w-0"
          />
          {sourceFileName && (
            <span className="text-xs text-slate-500 font-mono truncate max-w-[200px]">
              {sourceFileName}
            </span>
          )}
          {(text.length > 0 || title.length > 0) && (
            <button
              type="button"
              onClick={handleClear}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        {/* Textarea or Loading Skeleton */}
        {isAnalyzing ? (
          <div className="p-6 space-y-5 min-h-[340px]" aria-busy="true">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium text-slate-900">
                Analyzing linguistic signals and paragraph authorship...
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {paragraphCount} paragraphs · {wordCount} words
              </span>
            </div>
            <div className="space-y-4 pt-2">
              <div className="space-y-2 animate-pulse">
                <div className="h-3.5 bg-slate-200/80 rounded w-full" />
                <div className="h-3.5 bg-slate-200/80 rounded w-11/12" />
                <div className="h-3.5 bg-slate-200/80 rounded w-4/5" />
              </div>
              <div className="space-y-2 animate-pulse pt-2">
                <div className="h-3.5 bg-slate-200/70 rounded w-full" />
                <div className="h-3.5 bg-slate-200/70 rounded w-5/6" />
                <div className="h-3.5 bg-slate-200/70 rounded w-3/4" />
              </div>
              <div className="space-y-2 animate-pulse pt-2">
                <div className="h-3.5 bg-slate-200/60 rounded w-11/12" />
                <div className="h-3.5 bg-slate-200/60 rounded w-2/3" />
              </div>
            </div>
          </div>
        ) : (
          <textarea
            value={text}
            onChange={(e) => {
              onTextChange(e.target.value);
              if (uploadError) setUploadError(null);
            }}
            placeholder="Paste your essay, report, article, or memo here — or drag and drop a .txt, .md, .docx, or .pdf file onto this workspace. Separate paragraphs with blank lines for precise paragraph-level highlighting."
            rows={14}
            maxLength={60000}
            className="w-full px-5 py-4 text-[15px] leading-relaxed text-slate-800 placeholder:text-slate-400 bg-transparent resize-y focus:outline-none min-h-[320px]"
          />
        )}

        {/* Editor Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 rounded-b-xl">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>{wordCount.toLocaleString()} words</span>
            <span aria-hidden="true">·</span>
            <span>{paragraphCount} {paragraphCount === 1 ? "paragraph" : "paragraphs"}</span>
            <span aria-hidden="true">·</span>
            <span>{charCount.toLocaleString()} / 60,000 chars</span>
          </div>

          <div className="flex items-center gap-4">
            {wordCount > 0 && wordCount < 15 && (
              <span className="text-xs text-amber-700">
                Enter at least 15 words to run scan
              </span>
            )}
            <button
              type="button"
              disabled={!canSubmit}
              onClick={onAnalyze}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              {isAnalyzing ? "Analyzing Document..." : "Analyze Document"}
              {!isAnalyzing && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Curated Sample Documents Table (clean single-elevation list, no nested cards) */}
      <div className="mt-10">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Sample Documents
          </h2>
          <span className="text-xs text-slate-500">
            Load a benchmark sample to test paragraph highlighting
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {SAMPLE_DOCUMENTS.map((sample) => (
            <div
              key={sample.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate">{sample.title}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 pl-6">
                  <span>{sample.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{sample.expectedProfile}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleLoadSample(sample)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Load Sample
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
