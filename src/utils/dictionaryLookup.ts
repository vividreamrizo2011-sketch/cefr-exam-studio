import type { DictionaryEntry, SvgShapeSpec } from "../types/exam";

const DICTIONARY_API = "https://api.dictionaryapi.dev/api/v2/entries/en";
const TRANSLATION_API = "https://api.mymemory.translated.net/get";
const COMMONS_API = "https://commons.wikimedia.org/w/api.php";

const TRANSLATION_LANGUAGE = "Uzbek";
const TRANSLATION_CODE = "uz";

interface DictionaryDefinition {
  definition?: string;
  example?: string;
}

interface DictionaryMeaning {
  partOfSpeech?: string;
  definitions?: DictionaryDefinition[];
  synonyms?: string[];
}

interface DictionaryApiEntry {
  word?: string;
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  meanings?: DictionaryMeaning[];
}

interface CommonsImageInfo {
  thumburl?: string;
  url?: string;
  mime?: string;
}

interface CommonsPage {
  index?: number;
  imageinfo?: CommonsImageInfo[];
}

interface CommonsResponse {
  query?: {
    pages?: Record<string, CommonsPage>;
  };
}

function decodeHtml(text: string): string {
  const element = document.createElement("textarea");
  element.innerHTML = text;
  return element.value;
}

async function fetchJson(url: string, timeoutMs = 14_000): Promise<unknown> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }
    return (await response.json()) as unknown;
  } finally {
    window.clearTimeout(timeout);
  }
}

function uniqueStrings(values: string[], limit: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const cleaned = value.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= limit) break;
  }
  return result;
}

function parseDictionaryEntry(payload: unknown): DictionaryApiEntry | null {
  if (!Array.isArray(payload) || payload.length === 0) return null;
  const first = payload[0];
  if (!first || typeof first !== "object") return null;
  return first as DictionaryApiEntry;
}

function buildDefinitions(entry: DictionaryApiEntry): {
  definitions: string[];
  examples: string[];
  synonyms: string[];
  partOfSpeech: string;
} {
  const meanings = Array.isArray(entry.meanings) ? entry.meanings : [];
  const definitions: string[] = [];
  const examples: string[] = [];
  const synonyms: string[] = [];

  for (const meaning of meanings) {
    if (!meaning || typeof meaning !== "object") continue;
    for (const definition of meaning.definitions ?? []) {
      if (definition?.definition) definitions.push(definition.definition);
      if (definition?.example) examples.push(definition.example);
    }
    if (Array.isArray(meaning.synonyms)) synonyms.push(...meaning.synonyms);
    if (definitions.length >= 4 && examples.length >= 3) break;
  }

  return {
    definitions: uniqueStrings(definitions, 4),
    examples: uniqueStrings(examples, 3),
    synonyms: uniqueStrings(synonyms, 8),
    partOfSpeech:
      uniqueStrings(
        meanings
          .map((meaning) => meaning.partOfSpeech ?? "")
          .filter(Boolean),
        2
      ).join(", ") || "word",
  };
}

async function translateWord(word: string): Promise<string> {
  const params = new URLSearchParams({
    q: word,
    langpair: `en|${TRANSLATION_CODE}`,
  });
  try {
    const payload = (await fetchJson(
      `${TRANSLATION_API}?${params.toString()}`,
      12_000
    )) as {
      responseData?: { translatedText?: string };
      responseStatus?: number | string;
      quotaFinished?: boolean;
    };
    const translated = payload.responseData?.translatedText?.trim() ?? "";
    if (!translated || payload.quotaFinished) return "Translation unavailable";
    return decodeHtml(translated);
  } catch {
    return "Translation unavailable";
  }
}

async function findCommonsImage(word: string): Promise<string | undefined> {
  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: `filetype:bitmap ${word}`,
    gsrnamespace: "6",
    gsrlimit: "6",
    prop: "imageinfo",
    iiprop: "url|mime",
    iiurlwidth: "640",
    format: "json",
    origin: "*",
  });
  try {
    const payload = (await fetchJson(
      `${COMMONS_API}?${params.toString()}`,
      12_000
    )) as CommonsResponse;
    const pages = Object.values(payload.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 0) - (b.index ?? 0)
    );
    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info?.thumburl && !info?.url) continue;
      if (info.mime && !info.mime.startsWith("image/")) continue;
      return info.thumburl || info.url;
    }
  } catch {
    // A missing image is fine; the word card below is the fallback.
  }
  return undefined;
}

function fallbackIllustration(
  word: string,
  partOfSpeech: string
): {
  caption: string;
  backgroundColor: string;
  shapes: SvgShapeSpec[];
} {
  const palettes = [
    { background: "#EFF6FF", accent: "#1D4ED8", soft: "#BFDBFE" },
    { background: "#ECFDF5", accent: "#047857", soft: "#A7F3D0" },
    { background: "#FFF7ED", accent: "#C2410C", soft: "#FED7AA" },
    { background: "#F5F3FF", accent: "#6D28D9", soft: "#DDD6FE" },
  ];
  const hash = Array.from(word).reduce(
    (total, character) => total + character.charCodeAt(0),
    0
  );
  const palette = palettes[hash % palettes.length];
  const fontSize = word.length > 16 ? 20 : word.length > 10 ? 25 : 32;

  return {
    caption: `Word card · ${partOfSpeech}`,
    backgroundColor: palette.background,
    shapes: [
      {
        kind: "rect",
        x: 14,
        y: 14,
        width: 292,
        height: 152,
        rx: 14,
        fill: "#FFFFFF",
        stroke: palette.soft,
        strokeWidth: 2,
      },
      {
        kind: "circle",
        cx: 58,
        cy: 52,
        r: 16,
        fill: palette.soft,
      },
      {
        kind: "circle",
        cx: 84,
        cy: 70,
        r: 9,
        fill: palette.accent,
      },
      {
        kind: "rect",
        x: 36,
        y: 116,
        width: 98,
        height: 8,
        rx: 4,
        fill: palette.soft,
      },
      {
        kind: "text",
        x: 160,
        y: 92,
        text: word,
        fill: palette.accent,
        fontSize,
        fontWeight: 700,
      },
      {
        kind: "text",
        x: 160,
        y: 120,
        text: partOfSpeech,
        fill: "#64748B",
        fontSize: 13,
        fontWeight: 500,
      },
    ],
  };
}

export async function lookupDictionaryFree(word: string): Promise<DictionaryEntry> {
  const cleaned = word.trim();
  const [dictionaryPayload, translation, imageUrl] = await Promise.all([
    fetchJson(
      `${DICTIONARY_API}/${encodeURIComponent(cleaned.toLowerCase())}`,
      14_000
    ).catch(() => null),
    translateWord(cleaned),
    findCommonsImage(cleaned),
  ]);

  const entry = parseDictionaryEntry(dictionaryPayload);
  if (!entry) {
    return {
      word: cleaned,
      partOfSpeech: "word or phrase",
      cefrLevel: "—",
      phonetic: "",
      translationLanguage: TRANSLATION_LANGUAGE,
      translation,
      definitions: [
        "No dictionary entry was found. Try the base form of the word (for example “run” instead of “running”), or check the spelling.",
      ],
      examples: [],
      synonyms: [],
      illustration: fallbackIllustration(cleaned, "word card"),
      imageUrl,
    };
  }

  const parsed = buildDefinitions(entry);
  const phonetic =
    entry.phonetic ||
    entry.phonetics?.find((item) => item.text)?.text ||
    "";

  return {
    word: entry.word || cleaned,
    partOfSpeech: parsed.partOfSpeech,
    cefrLevel: "—",
    phonetic,
    translationLanguage: TRANSLATION_LANGUAGE,
    translation,
    definitions:
      parsed.definitions.length > 0
        ? parsed.definitions
        : ["No definition text was returned for this entry."],
    examples: parsed.examples,
    synonyms: parsed.synonyms,
    illustration: fallbackIllustration(entry.word || cleaned, parsed.partOfSpeech),
    imageUrl,
  };
}
