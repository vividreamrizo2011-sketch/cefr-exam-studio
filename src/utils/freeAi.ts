import { WRITING_TASKS } from "../data/writingPaper";
import type {
  SpeakingEvaluationResponse,
  WritingGradeResponse,
  WritingTaskSpec,
} from "../types/exam";
import { countWords, getCefrBandFromScore } from "./examLogic";

const FREE_AI_URL = "https://text.pollinations.ai/openai";
const FREE_AI_MODEL = "openai";
const REQUEST_TIMEOUT_MS = 45_000;
const MAX_AI_PROMPT_CHARS = 15_500;

export class FreeAiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "FreeAiError";
    this.status = status;
  }
}

export interface WritingGradeResult {
  grade: WritingGradeResponse;
  source: "ai" | "local";
  notice?: string;
}

export interface SpeakingGradeResult {
  evaluation: SpeakingEvaluationResponse;
  source: "ai" | "local";
  notice?: string;
}

export interface SpeakingEvaluationInput {
  transcript: string;
  partLabel: string;
  promptText: string;
  durationSeconds: number;
  confidence?: number;
}

interface ChatCompletionResponse {
  choices?: {
    message?: {
      content?: string;
    };
  }[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundScore(value: number): number {
  return clamp(Math.round(value), 0, 10);
}

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((item) => asText(item))
      .filter(Boolean)
      .join("; ");
  }
  if (value && typeof value === "object") {
    return Object.values(value)
      .map((item) => asText(item))
      .filter(Boolean)
      .join("; ");
  }
  return "";
}

function asCriterionScore(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return clamp(Math.round(value), 0, 10);
  }
  if (typeof value === "string") {
    const explicit = value.match(/(\d+(?:\.\d+)?)\s*\/\s*10\b/);
    if (explicit) return clamp(Math.round(Number(explicit[1])), 0, 10);
    const numericOnly = value.match(/^\s*(\d+(?:\.\d+)?)\s*$/);
    if (numericOnly) return clamp(Math.round(Number(numericOnly[1])), 0, 10);
  }
  return null;
}

function asBand(value: unknown, scoreOutOf75: number): string {
  const raw = asText(value).toUpperCase();
  if (raw.includes("C1")) return "C1";
  if (raw.includes("B2")) return "B2";
  if (raw.includes("B1")) return "B1";
  if (raw.includes("BELOW")) return "Below B1";
  return getCefrBandFromScore(scoreOutOf75);
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const first = trimmed.indexOf("{");
    const last = trimmed.lastIndexOf("}");
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(trimmed.slice(first, last + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function freeChatJson(
  systemInstruction: string,
  userPrompt: string
): Promise<Record<string, unknown>> {
  if (userPrompt.length > MAX_AI_PROMPT_CHARS) {
    throw new FreeAiError(
      "The response is too long for the free AI service. Shorten it slightly and try again.",
      413
    );
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );

  try {
    const response = await fetch(FREE_AI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: FREE_AI_MODEL,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    const bodyText = await response.text();
    if (!response.ok) {
      let detail = bodyText.slice(0, 240);
      try {
        const parsed = JSON.parse(bodyText) as {
          error?: string | { message?: string };
        };
        if (typeof parsed.error === "string") detail = parsed.error;
        else if (parsed.error?.message) detail = parsed.error.message;
      } catch {
        // Keep the short text response.
      }
      throw new FreeAiError(
        detail || `Free AI request failed with status ${response.status}.`,
        response.status
      );
    }

    let payload: ChatCompletionResponse;
    try {
      payload = JSON.parse(bodyText) as ChatCompletionResponse;
    } catch {
      throw new FreeAiError("The free AI service returned an unreadable reply.");
    }

    const content = payload.choices?.[0]?.message?.content ?? "";
    const parsed = extractJsonObject(content);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new FreeAiError("The free AI service did not return valid JSON.");
    }
    return parsed as Record<string, unknown>;
  } catch (error) {
    if (error instanceof FreeAiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new FreeAiError("The free AI request timed out. Please try again.");
    }
    throw new FreeAiError(
      "Could not reach the free AI service. Check your internet connection."
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

export function describeFreeAiFailure(error: unknown): string {
  if (error instanceof FreeAiError) {
    if (error.status === 402 || error.status === 429) {
      return "The free AI service allows one request every 45 seconds. A local estimate is shown instead — try again shortly for full AI feedback.";
    }
    if (error.status === 413) {
      return "Your response is too long for the free AI service. Trim it slightly and submit again.";
    }
    return `Free AI is unavailable right now (${error.message}). A local estimate is shown instead.`;
  }
  return "Free AI is unavailable right now. A local estimate is shown instead.";
}

function averageScores(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((total, value) => total + value, 0) / values.length);
}

function writingScoreFromCriteria(criteria: {
  taskAchievement: number;
  coherence: number;
  vocabulary: number;
  grammar: number;
}): number {
  const mean =
    (criteria.taskAchievement +
      criteria.coherence +
      criteria.vocabulary +
      criteria.grammar) /
    4;
  return clamp(Math.round(mean * 7.5), 0, 75);
}

interface LocalWritingCriteria {
  taskAchievement: number;
  coherence: number;
  vocabulary: number;
  grammar: number;
}

function localWritingCriteria(
  text: string,
  minWords: number,
  maxWords: number
): LocalWritingCriteria {
  const words = countWords(text);
  if (words === 0 || !text.trim()) {
    return {
      taskAchievement: 0,
      coherence: 0,
      vocabulary: 0,
      grammar: 0,
    };
  }

  const sentences = text
    .split(/[.!?]+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const sentenceCount = Math.max(1, sentences.length);
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean).length;
  const tokens = text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
  const uniqueRatio =
    tokens.length > 0 ? new Set(tokens).size / tokens.length : 0;
  const longWordRatio =
    tokens.length > 0
      ? tokens.filter((word) => word.length >= 8).length / tokens.length
      : 0;
  const linkers =
    text.match(
      /\b(however|therefore|moreover|although|because|for example|for instance|in addition|on the other hand|consequently|finally|firstly|secondly|as a result|in contrast)\b/gi
    )?.length ?? 0;
  const averageSentenceLength = words / sentenceCount;

  let taskAchievement: number;
  if (words < minWords * 0.5) taskAchievement = 3;
  else if (words < minWords * 0.8) taskAchievement = 5;
  else if (words <= maxWords * 1.2) taskAchievement = 8;
  else taskAchievement = 7;

  const coherence = roundScore(
    4 + Math.min(3, Math.max(0, paragraphs - 1)) + Math.min(3, linkers)
  );
  const vocabulary = roundScore(
    4 + uniqueRatio * 7 + Math.min(2, longWordRatio * 12)
  );

  let grammar = 7;
  if (averageSentenceLength < 5 || averageSentenceLength > 30) grammar -= 2;
  else if (averageSentenceLength < 7 || averageSentenceLength > 25) grammar -= 1;
  if (/\bi\b/.test(text)) grammar -= 1;
  if (/[.!?]\s*[a-z]/.test(text)) grammar -= 1;
  if (/\s{2,}/.test(text)) grammar -= 1;
  grammar = roundScore(grammar);

  return {
    taskAchievement: roundScore(taskAchievement),
    coherence,
    vocabulary,
    grammar,
  };
}

function localWritingGrade(
  responses: Record<string, string>,
  tasks: WritingTaskSpec[] = WRITING_TASKS
): WritingGradeResponse {
  const perTask = tasks.map((task) => {
    const text = responses[task.id] ?? "";
    const criteria = localWritingCriteria(
      text,
      task.targetWordsMin,
      task.targetWordsMax
    );
    const taskScore = writingScoreFromCriteria(criteria);
    const words = countWords(text);
    return {
      taskId: task.id,
      label: task.pageLabel.replace(/^Page \d+ · /, ""),
      criteria,
      words,
      targetMin: task.targetWordsMin,
      targetMax: task.targetWordsMax,
      band: getCefrBandFromScore(taskScore),
    };
  });

  const criteria = {
    taskAchievement: averageScores(
      perTask.map((task) => task.criteria.taskAchievement)
    ),
    coherence: averageScores(perTask.map((task) => task.criteria.coherence)),
    vocabulary: averageScores(perTask.map((task) => task.criteria.vocabulary)),
    grammar: averageScores(perTask.map((task) => task.criteria.grammar)),
  };
  const overallScore = writingScoreFromCriteria(criteria);

  return {
    overallBand: getCefrBandFromScore(overallScore),
    overallScore,
    summary:
      "Local estimate (free AI unavailable). Scores are based on length, paragraphing, linking words, vocabulary range and sentence control. Use the notes below to revise, then submit again for full AI feedback.",
    criteria,
    tasks: perTask.map((task) => ({
      taskId: task.label,
      band: task.band,
      strengths:
        task.words === 0
          ? "No response was written for this task."
          : `You wrote ${task.words} words, within the ${task.targetMin}–${task.targetMax}-word target guidance. The response is readable and on topic.`,
      improvements:
        task.words === 0
          ? `Write ${task.targetMin}–${task.targetMax} words addressing every bullet point in the prompt.`
          : task.words < task.targetMin
            ? `Develop the response to at least ${task.targetMin} words, adding reasons, details or examples.`
            : task.words > task.targetMax
              ? `Trim the response towards ${task.targetMax} words so every sentence adds value.`
              : "Vary sentence length, add precise topic vocabulary, and check linkers and punctuation.",
      correctedSample:
        "Aim for a clear opening, two developed body paragraphs and a short closing sentence.",
    })),
  };
}

function normalizeWritingGrade(
  raw: Record<string, unknown>,
  responses: Record<string, string>,
  tasks: WritingTaskSpec[] = WRITING_TASKS
): WritingGradeResponse {
  const local = localWritingGrade(responses, tasks);
  const rawCriteria =
    raw.criteria && typeof raw.criteria === "object"
      ? (raw.criteria as Record<string, unknown>)
      : {};

  const criteria = {
    taskAchievement:
      asCriterionScore(rawCriteria.taskAchievement) ??
      local.criteria.taskAchievement,
    coherence:
      asCriterionScore(rawCriteria.coherence) ?? local.criteria.coherence,
    vocabulary:
      asCriterionScore(rawCriteria.vocabulary) ?? local.criteria.vocabulary,
    grammar: asCriterionScore(rawCriteria.grammar) ?? local.criteria.grammar,
  };
  const overallScore = writingScoreFromCriteria(criteria);
  const overallBand = asBand(raw.overallBand, overallScore);
  const rawTasks = Array.isArray(raw.tasks) ? raw.tasks : [];

  const normalizedTasks = tasks.map((task, index) => {
    const localTask = local.tasks[index];
    const wantedId = task.id.replace("_", "").toLowerCase();
    const wantedLabel = localTask.taskId.replace(/\s+/g, "").toLowerCase();
    const candidate =
      rawTasks.find((item) => {
        if (!item || typeof item !== "object") return false;
        const record = item as Record<string, unknown>;
        const id = asText(record.taskId).replace(/[\s_-]+/g, "").toLowerCase();
        return (
          id === wantedId ||
          id === wantedLabel ||
          id.includes(task.id.replace("_", "")) ||
          id.includes(String(index + 1))
        );
      }) ?? rawTasks[index];

    const record =
      candidate && typeof candidate === "object"
        ? (candidate as Record<string, unknown>)
        : {};

    return {
      taskId: localTask.taskId,
      band:
        countWords(responses[task.id] ?? "") === 0
          ? "Below B1"
          : asBand(record.band, overallScore),
      strengths: asText(record.strengths) || localTask.strengths,
      improvements: asText(record.improvements) || localTask.improvements,
      correctedSample:
        asText(record.suggestedUpgrade) ||
        asText(record.correctedSample) ||
        localTask.correctedSample,
    };
  });

  return {
    overallBand,
    overallScore,
    summary:
      asText(raw.summary) ||
      `The examiner evaluated all ${tasks.length} tasks. Focus on the next steps for each task before your next attempt.`,
    criteria,
    tasks: normalizedTasks,
  };
}

export async function gradeWritingFree(
  responses: Record<string, string>,
  tasks: WritingTaskSpec[] = WRITING_TASKS
): Promise<WritingGradeResult> {
  const sections = tasks.map(
    (task) => `--- ${task.pageLabel} · ${task.targetLabel} ---
PROMPT: ${task.senderOrContext} ${task.promptSubject}
${task.promptBody.join(" ")}
CANDIDATE RESPONSE: ${responses[task.id]?.trim() || "(blank)"}`
  ).join("\n\n");

  const taskLabels = tasks
    .map((task) => task.pageLabel.replace(/^Page \d+ · /, ""))
    .join(", ");
  const userPrompt = `Evaluate all ${tasks.length} CEFR writing tasks and return compact JSON only.

${sections}

Return exactly this shape:
{
  "summary": "max 45 words",
  "criteria": {
    "taskAchievement": 0,
    "coherence": 0,
    "vocabulary": 0,
    "grammar": 0
  },
  "tasks": [
    {
      "taskId": "Task 1.1",
      "band": "B1",
      "strengths": "max 30 words",
      "improvements": "max 30 words",
      "suggestedUpgrade": "one improved model sentence, max 30 words"
    }
  ]
}

Use whole numbers 0-10 for every criterion, not descriptions. Include one task object for each task: ${taskLabels}. Bands must be one of: Below B1, B1, B2, C1. If a task is blank, give it a low band and say what is missing. Be strict but constructive.`;

  try {
    const raw = await freeChatJson(
      "You are a certified CEFR writing examiner. You return only one valid JSON object with no markdown, no comments and no extra keys. Criteria values are integers from 0 to 10.",
      userPrompt
    );
    return {
      grade: normalizeWritingGrade(raw, responses, tasks),
      source: "ai",
    };
  } catch (error) {
    return {
      grade: localWritingGrade(responses, tasks),
      source: "local",
      notice: describeFreeAiFailure(error),
    };
  }
}

function localSpeakingEvaluation(
  input: SpeakingEvaluationInput
): SpeakingEvaluationResponse {
  const transcript = input.transcript.trim();
  if (!transcript) {
    return {
      transcript: "[No speech was recognised]",
      cefrBand: "Below B1",
      overallScore: 0,
      fluencyScore: 0,
      pronunciationScore: 0,
      lexicalScore: 0,
      grammarScore: 0,
      fluencyFeedback:
        "No connected speech was detected. Check the microphone, speak clearly and record again.",
      pronunciationFeedback:
        "Pronunciation could not be assessed without a transcript.",
      lexicalFeedback: "No vocabulary was detected.",
      grammarFeedback: "No sentences were detected.",
      upgradedResponse:
        "Record a clear answer of 30–60 seconds using full sentences and at least one reason or example.",
    };
  }

  const words = countWords(transcript);
  const tokens = transcript.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
  const uniqueRatio = tokens.length > 0 ? new Set(tokens).size / tokens.length : 0;
  const fillers =
    transcript.match(/\b(um|uh|erm|like|you know|sort of|kind of)\b/gi)?.length ??
    0;
  const sentences = transcript
    .split(/[.!?]+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const averageSentenceLength = words / Math.max(1, sentences.length);

  const fluency = roundScore(
    3 +
      Math.min(4, words / 35) +
      Math.min(2, uniqueRatio * 3) -
      Math.min(2, fillers / 3)
  );
  const pronunciation =
    typeof input.confidence === "number" && input.confidence > 0
      ? roundScore(input.confidence * 10)
      : fluency;
  const lexical = roundScore(4 + uniqueRatio * 8);
  let grammar = 6;
  if (averageSentenceLength >= 7 && averageSentenceLength <= 22) grammar += 2;
  if (/\b(because|although|however|which|that|while|if)\b/i.test(transcript)) {
    grammar += 1;
  }
  if (fillers > 3) grammar -= 1;
  grammar = roundScore(grammar);

  const mean = (fluency + pronunciation + lexical + grammar) / 4;
  const overallScore = clamp(Math.round(mean * 7.5), 0, 75);

  return {
    transcript,
    cefrBand: getCefrBandFromScore(overallScore),
    overallScore,
    fluencyScore: fluency,
    pronunciationScore: pronunciation,
    lexicalScore: lexical,
    grammarScore: grammar,
    fluencyFeedback:
      words < 30
        ? "The answer is very short. Extend it with a reason and an example."
        : fillers > 2
          ? "Ideas come across, but reduce fillers and pause instead of repeating 'um' or 'like'."
          : "You maintained a connected answer. Link ideas more explicitly next time.",
    pronunciationFeedback:
      typeof input.confidence === "number" && input.confidence > 0
        ? "Estimated from browser speech-recognition confidence. Record in a quiet room and articulate word endings clearly."
        : "Pronunciation was not measured directly; speak clearly and at a steady pace.",
    lexicalFeedback:
      uniqueRatio < 0.45
        ? "Vocabulary is repetitive. Use more precise topic words and collocations."
        : "You used a reasonable range of vocabulary. Add one or two less common topic expressions.",
    grammarFeedback:
      averageSentenceLength > 25
        ? "Some sentences are very long. Break them into shorter units and check verb forms."
        : "Sentence control is developing. Use a mix of simple and complex structures accurately.",
    upgradedResponse:
      "A stronger answer would open with a direct position, support it with one concrete example, and close with a short consequence or recommendation.",
  };
}

export async function evaluateSpeakingFree(
  input: SpeakingEvaluationInput
): Promise<SpeakingGradeResult> {
  const transcript = input.transcript.trim();
  if (!transcript) {
    return {
      evaluation: localSpeakingEvaluation(input),
      source: "local",
      notice:
        "No speech was recognised, so a local result is shown. Check microphone permission and record again.",
    };
  }

  const confidenceText =
    typeof input.confidence === "number" && input.confidence > 0
      ? `${Math.round(input.confidence * 100)}% average browser speech-recognition confidence`
      : "not available";

  const userPrompt = `Evaluate this CEFR speaking response and return compact JSON only.

Part: ${input.partLabel}
Question: ${input.promptText}
Duration: ${Math.round(input.durationSeconds)} seconds
Transcript confidence: ${confidenceText}
Transcript: "${transcript}"

Return exactly:
{
  "fluencyScore": 0,
  "pronunciationScore": 0,
  "lexicalScore": 0,
  "grammarScore": 0,
  "fluencyFeedback": "max 30 words",
  "pronunciationFeedback": "max 30 words",
  "lexicalFeedback": "max 30 words",
  "grammarFeedback": "max 30 words",
  "upgradedResponse": "one stronger version of the answer, max 60 words"
}

All scores are whole numbers 0-10. Judge pronunciation from the transcript and the confidence figure, and mention that it is an estimate. Be strict but constructive. Do not add markdown or extra keys.`;

  try {
    const raw = await freeChatJson(
      "You are a certified CEFR speaking examiner. You return only one valid JSON object with no markdown or extra keys. All four scores are integers from 0 to 10.",
      userPrompt
    );

    const local = localSpeakingEvaluation(input);
    const fluencyScore =
      asCriterionScore(raw.fluencyScore) ?? local.fluencyScore;
    const pronunciationScore =
      asCriterionScore(raw.pronunciationScore) ?? local.pronunciationScore;
    const lexicalScore =
      asCriterionScore(raw.lexicalScore) ?? local.lexicalScore;
    const grammarScore =
      asCriterionScore(raw.grammarScore) ?? local.grammarScore;
    const mean =
      (fluencyScore + pronunciationScore + lexicalScore + grammarScore) / 4;
    const overallScore = clamp(Math.round(mean * 7.5), 0, 75);

    return {
      evaluation: {
        transcript,
        cefrBand: getCefrBandFromScore(overallScore),
        overallScore,
        fluencyScore,
        pronunciationScore,
        lexicalScore,
        grammarScore,
        fluencyFeedback:
          asText(raw.fluencyFeedback) || local.fluencyFeedback,
        pronunciationFeedback:
          asText(raw.pronunciationFeedback) || local.pronunciationFeedback,
        lexicalFeedback:
          asText(raw.lexicalFeedback) || local.lexicalFeedback,
        grammarFeedback:
          asText(raw.grammarFeedback) || local.grammarFeedback,
        upgradedResponse:
          asText(raw.upgradedResponse) || local.upgradedResponse,
      },
      source: "ai",
    };
  } catch (error) {
    return {
      evaluation: localSpeakingEvaluation(input),
      source: "local",
      notice: describeFreeAiFailure(error),
    };
  }
}
