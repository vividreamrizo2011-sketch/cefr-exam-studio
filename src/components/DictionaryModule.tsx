import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eraser,
  FileUp,
  Loader2,
  Search,
  Volume2,
} from "lucide-react";
import {
  DICTIONARY_LANGUAGE_PAIR_LABEL,
  DICTIONARY_SOURCE_LANGUAGE,
  DICTIONARY_TARGET_LANGUAGE,
  SAMPLE_ARTICLE_TEXT,
  SAMPLE_ARTICLE_TITLE,
  SAMPLE_INITIAL_DICTIONARY_ENTRY,
} from "../data/cefrContent";
import type { DictionaryEntry, SvgShapeSpec } from "../types/exam";
import { lookupDictionaryFree } from "../utils/dictionaryLookup";
import {
  DocumentParseError,
  parseDocumentFile,
} from "../utils/documentParsing";
import { tokenizeArticleParagraph } from "../utils/examLogic";

const HIGHLIGHT_STORAGE_KEY = "cefr-exam-studio:highlighted-words:v1";

function loadHighlightedWords(): string[] {
  if (typeof window === "undefined") return ["resilience"];
  try {
    const raw = window.localStorage.getItem(HIGHLIGHT_STORAGE_KEY);
    if (!raw) return ["resilience"];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return ["resilience"];
    return parsed
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.toLowerCase());
  } catch {
    return ["resilience"];
  }
}

function renderSvgShape(shape: SvgShapeSpec, idx: number) {
  const common = {
    fill: shape.fill ?? "none",
    stroke: shape.stroke ?? "none",
    strokeWidth: shape.strokeWidth ?? 0,
  };

  switch (shape.kind) {
    case "rect":
      return (
        <rect
          key={idx}
          x={shape.x ?? 0}
          y={shape.y ?? 0}
          width={shape.width ?? 40}
          height={shape.height ?? 40}
          rx={shape.rx ?? 0}
          {...common}
        />
      );
    case "circle":
      return (
        <circle
          key={idx}
          cx={shape.cx ?? 160}
          cy={shape.cy ?? 90}
          r={shape.r ?? 20}
          {...common}
        />
      );
    case "ellipse":
      return (
        <ellipse
          key={idx}
          cx={shape.cx ?? 160}
          cy={shape.cy ?? 90}
          rx={shape.width ?? 30}
          ry={shape.height ?? 20}
          {...common}
        />
      );
    case "line":
      return (
        <line
          key={idx}
          x1={shape.x1 ?? 0}
          y1={shape.y1 ?? 0}
          x2={shape.x2 ?? 100}
          y2={shape.y2 ?? 100}
          {...common}
        />
      );
    case "polygon":
      return shape.points ? (
        <polygon key={idx} points={shape.points} {...common} />
      ) : null;
    case "path":
      return shape.d ? <path key={idx} d={shape.d} {...common} /> : null;
    case "text":
      return shape.text ? (
        <text
          key={idx}
          x={shape.x ?? 160}
          y={shape.y ?? 90}
          fill={shape.fill ?? "#0F172A"}
          fontSize={shape.fontSize ?? 24}
          fontWeight={shape.fontWeight ?? 600}
          textAnchor="middle"
        >
          {shape.text}
        </text>
      ) : null;
    default:
      return null;
  }
}

export function DictionaryModule() {
  const [searchQuery, setSearchQuery] = useState<string>("resilience");
  const [entry, setEntry] = useState<DictionaryEntry>(
    SAMPLE_INITIAL_DICTIONARY_ENTRY
  );
  const [isExampleEntry, setIsExampleEntry] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [imageBroken, setImageBroken] = useState<boolean>(false);

  const [articleTitle, setArticleTitle] = useState<string>(SAMPLE_ARTICLE_TITLE);
  const [articleText, setArticleText] = useState<string>(SAMPLE_ARTICLE_TEXT);
  const [isEditingText, setIsEditingText] = useState<boolean>(false);
  const [selectedWord, setSelectedWord] = useState<string>("resilience");
  const [highlightedWords, setHighlightedWords] = useState<string[]>(
    loadHighlightedWords
  );
  const [isReadingDocument, setIsReadingDocument] = useState<boolean>(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const highlightedSet = useMemo(
    () => new Set(highlightedWords.map((word) => word.toLowerCase())),
    [highlightedWords]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        HIGHLIGHT_STORAGE_KEY,
        JSON.stringify(highlightedWords)
      );
    } catch {
      // Ignore blocked storage; highlighting still works for this session.
    }
  }, [highlightedWords]);

  const lookupWord = async (wordToFind: string, contextSentence?: string) => {
    const cleaned = wordToFind.trim();
    if (!cleaned) return;

    setSelectedWord(cleaned);
    setSearchQuery(cleaned);
    setIsLoading(true);
    setLookupError(null);
    setImageBroken(false);
    setHighlightedWords((prev) => {
      const normalized = cleaned.toLowerCase();
      return prev.includes(normalized) ? prev : [...prev, normalized];
    });

    try {
      const nextEntry = await lookupDictionaryFree(cleaned);
      setEntry(nextEntry);
      setIsExampleEntry(false);
    } catch (err) {
      setLookupError(
        err instanceof Error
          ? err.message
          : "Unable to look up this word right now. Check your connection and try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookupWord(searchQuery);
  };

  const handlePronounceWord = (text: string, lang = "en-GB") => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    window.speechSynthesis.speak(u);
  };

  const handleUploadDocument = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setIsReadingDocument(true);
    setUploadNotice(null);
    setUploadError(null);

    try {
      const parsed = await parseDocumentFile(file);
      setArticleTitle(file.name.replace(/\.[^.]+$/, ""));
      setArticleText(parsed.text);
      setIsEditingText(false);
      setUploadNotice(
        `${file.name} · ${parsed.format.toUpperCase()} · ${parsed.text.length.toLocaleString()} characters extracted${parsed.truncated ? " (truncated)" : ""}.`
      );
    } catch (error) {
      setUploadError(
        error instanceof DocumentParseError
          ? error.message
          : "Could not read this document. Try a .txt, .md, .pdf or .docx file."
      );
    } finally {
      setIsReadingDocument(false);
    }
  };

  const handleMouseSelection = () => {
    const sel = window.getSelection()?.toString().trim() ?? "";
    if (sel && sel.length <= 40 && /^[A-Za-z\s'’-]+$/.test(sel)) {
      void lookupWord(sel);
    }
  };

  const paragraphs = articleText
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-xl font-semibold text-slate-900">
              Module 5: Smart Dictionary &amp; Reading Assistant
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Search any English word on the left or click/highlight any word in
              the article reader. Every lookup is translated from English to
              Uzbek.
            </p>
          </div>

          <div
            aria-label={`Translation direction: ${DICTIONARY_SOURCE_LANGUAGE} to ${DICTIONARY_TARGET_LANGUAGE}`}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900"
          >
            <span>{DICTIONARY_SOURCE_LANGUAGE}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{DICTIONARY_TARGET_LANGUAGE}</span>
            <span className="rounded-full bg-emerald-700 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
              {DICTIONARY_LANGUAGE_PAIR_LABEL}
            </span>
          </div>
        </div>
      </div>

      {/* Split-Screen Layout: Left Dictionary & Illustration | Right Document Reader */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Panel: Dictionary Search, Phonetics, Translation & Illustration */}
        <section
          aria-label="Dictionary lookup panel"
          className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-5 space-y-5 lg:col-span-5"
        >
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search an English word..."
                aria-label="Search English dictionary"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isLoading ? "Looking up..." : "Define & Translate"}
            </button>
          </form>

          {lookupError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{lookupError}</span>
            </div>
          )}

          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-slate-900">
                    {entry.word}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span className="italic">{entry.partOfSpeech}</span>
                    <span aria-hidden="true">·</span>
                    {entry.phonetic && (
                      <>
                        <span className="font-mono text-slate-700">
                          {entry.phonetic}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    {entry.cefrLevel !== "—" && (
                      <span className="font-semibold text-blue-700">
                        CEFR {entry.cefrLevel}
                      </span>
                    )}
                    {isExampleEntry && (
                      <span className="whitespace-nowrap">· Sample entry</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handlePronounceWord(entry.word)}
                  aria-label={`Pronounce ${entry.word}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  <Volume2 className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                  <span>Listen</span>
                </button>
              </div>

              <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-emerald-800">
                      {DICTIONARY_TARGET_LANGUAGE} translation ·{" "}
                      {DICTIONARY_LANGUAGE_PAIR_LABEL}
                    </p>
                    <p className="mt-0.5 text-base font-semibold text-emerald-950">
                      {entry.translation}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePronounceWord(entry.translation, "uz-UZ")}
                    aria-label={`Listen to the Uzbek translation of ${entry.word}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Uzbek</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Visual Concept Illustration */}
            <div>
              <p className="text-xs font-semibold text-slate-600">
                Visual Concept Illustration
              </p>
              <div className="mt-2 overflow-hidden rounded-lg border border-slate-200">
                {entry.imageUrl && !imageBroken ? (
                  <img
                    src={entry.imageUrl}
                    alt={`Illustration for ${entry.word}`}
                    loading="lazy"
                    onError={() => setImageBroken(true)}
                    className="block h-44 w-full bg-slate-100 object-cover"
                  />
                ) : (
                  <svg
                    viewBox="0 0 320 180"
                    role="img"
                    aria-label={entry.illustration.caption}
                    className="block h-44 w-full"
                    style={{
                      backgroundColor:
                        entry.illustration.backgroundColor || "#F1F5F9",
                    }}
                  >
                    {entry.illustration.shapes.map((shape, idx) =>
                      renderSvgShape(shape, idx)
                    )}
                  </svg>
                )}
                <p className="border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
                  {entry.imageUrl && !imageBroken
                    ? `Image · Wikimedia Commons · ${entry.word}`
                    : entry.illustration.caption}
                </p>
              </div>
            </div>

            {/* Definitions */}
            <div>
              <h3 className="text-xs font-semibold text-slate-600">
                Definitions
              </h3>
              <ol className="mt-1.5 list-decimal space-y-1.5 pl-4 text-sm leading-relaxed text-slate-800">
                {entry.definitions.map((def, idx) => (
                  <li key={idx}>{def}</li>
                ))}
              </ol>
            </div>

            {/* Examples */}
            {entry.examples.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-slate-600">
                  Contextual Examples
                </h3>
                <ul className="mt-1.5 space-y-1.5 text-sm italic text-slate-600">
                  {entry.examples.map((ex, idx) => (
                    <li key={idx}>“{ex}”</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Synonyms */}
            {entry.synonyms.length > 0 && (
              <div className="border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Synonyms: </span>
                {entry.synonyms.join(" · ")}
              </div>
            )}
          </div>
        </section>

        {/* Right Panel: Interactive Document / Article Reader */}
        <section
          aria-label="Interactive document reader"
          className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6 space-y-5 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <h2 className="font-serif text-lg font-semibold text-slate-900">
                {articleTitle}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={highlightedWords.length === 0}
                onClick={() => setHighlightedWords([])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-white disabled:text-slate-400 whitespace-nowrap shrink-0"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear highlights ({highlightedWords.length})</span>
              </button>

              <label
                className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 ${
                  isReadingDocument ? "cursor-wait opacity-60" : "cursor-pointer"
                }`}
              >
                {isReadingDocument ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {isReadingDocument
                    ? "Reading document…"
                    : "Upload .txt / .md / .pdf / .docx"}
                </span>
                <input
                  type="file"
                  accept=".txt,.md,.markdown,.pdf,.docx,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleUploadDocument}
                  disabled={isReadingDocument}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={() => setIsEditingText((prev) => !prev)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {isEditingText ? "Done Editing" : "Paste Custom Text"}
              </button>
            </div>
          </div>

          {uploadNotice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>{uploadNotice}</span>
            </div>
          )}

          {uploadError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{uploadError}</span>
            </div>
          )}

          {isEditingText ? (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="custom-article-title"
                  className="block text-xs font-medium text-slate-700"
                >
                  Document Title
                </label>
                <input
                  id="custom-article-title"
                  type="text"
                  value={articleTitle}
                  onChange={(e) => setArticleTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="custom-article-body"
                  className="block text-xs font-medium text-slate-700"
                >
                  Paste Article or Study Passage
                </label>
                <textarea
                  id="custom-article-body"
                  rows={12}
                  value={articleText}
                  onChange={(e) => setArticleText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div
              onMouseUp={handleMouseSelection}
              className="space-y-4 text-[16px] leading-8 text-slate-800"
            >
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span>Click any word below (or highlight a phrase) to inspect its English meaning, IPA spelling, Uzbek translation and illustration.</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-200 ring-1 ring-amber-400"
                  />
                  Unknown words stay highlighted
                </span>
              </p>

              {paragraphs.map((para, pIdx) => {
                const tokens = tokenizeArticleParagraph(para);
                return (
                  <p key={pIdx}>
                    {tokens.map((tok, tIdx) => {
                      if (!tok.isWord) {
                        return <span key={tIdx}>{tok.text}</span>;
                      }
                      const normalizedWord = tok.cleanWord.toLowerCase();
                      const isActive =
                        selectedWord.toLowerCase() === normalizedWord;
                      const isHighlighted = highlightedSet.has(normalizedWord);
                      return (
                        <button
                          key={tIdx}
                          type="button"
                          onClick={() => void lookupWord(tok.cleanWord, para)}
                          title={
                            isHighlighted
                              ? "Highlighted unknown word — click to review"
                              : "Click to look up and highlight"
                          }
                          className={`inline rounded px-0.5 transition-colors hover:bg-blue-100 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-blue-600 ${
                            isActive
                              ? "bg-blue-100 font-semibold text-blue-900 underline decoration-blue-600 underline-offset-4"
                              : isHighlighted
                                ? "bg-amber-100 font-medium text-amber-950 underline decoration-amber-400 decoration-dotted underline-offset-4"
                                : ""
                          }`}
                        >
                          {tok.text}
                        </button>
                      );
                    })}
                  </p>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
