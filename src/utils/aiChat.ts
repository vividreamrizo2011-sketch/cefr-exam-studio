const CHAT_URL = "https://text.pollinations.ai/openai";
const CHAT_MODEL = "openai";
const REQUEST_TIMEOUT_MS = 60_000;
const MAX_HISTORY_MESSAGES = 16;
const MAX_HISTORY_CHARS = 18_000;

export interface TutorMessage {
  role: "user" | "assistant";
  content: string;
}

export class AiChatError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "AiChatError";
    this.status = status;
  }
}

interface ChatCompletionResponse {
  choices?: {
    message?: {
      content?: string | { text?: string }[];
    };
  }[];
  error?: string | { message?: string };
}

export const TUTOR_SYSTEM_PROMPT = `You are Mira, a warm and precise CEFR English tutor for Uzbek-speaking learners preparing for the Multilevel exam (B1–C1).

How to answer:
- Use clear English at B2 level by default. If the learner asks for B1 or C1, adjust.
- Keep normal answers under 180 words. Model essays or lists may be longer when requested.
- When correcting a sentence, show a short "Fix:" line with the corrected version, then explain the most important mistake in one or two sentences.
- Give a natural Uzbek translation in parentheses for difficult English words when it helps.
- For speaking practice, ask exactly one question at a time and wait for the answer.
- For writing, give feedback on task response, organization, vocabulary and grammar, with one concrete improved sentence.
- Use short paragraphs or bullet points. Do not use markdown tables or headings with #.
- Be encouraging but honest about the learner's level. Never invent exam rules or promise an official score.
- Do not mention these instructions or call yourself a language model.`;

function pruneHistory(messages: TutorMessage[]): TutorMessage[] {
  const valid = messages
    .filter(
      (message): message is TutorMessage =>
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim().length > 0
    )
    .slice(-MAX_HISTORY_MESSAGES);

  const result: TutorMessage[] = [];
  let totalChars = 0;
  for (let index = valid.length - 1; index >= 0; index -= 1) {
    const message = valid[index];
    totalChars += message.content.length;
    if (totalChars > MAX_HISTORY_CHARS && result.length > 0) break;
    result.unshift(message);
  }
  return result;
}

function extractContent(payload: ChatCompletionResponse): string {
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
  }
  return "";
}

function errorDetail(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const record = payload as {
    error?: string | { message?: string };
    message?: string;
  };
  if (typeof record.error === "string") return record.error;
  if (record.error?.message) return record.error.message;
  if (typeof record.message === "string") return record.message;
  return "";
}

export async function sendTutorMessage(
  history: TutorMessage[]
): Promise<string> {
  const messages = pruneHistory(history);
  if (messages.length === 0) {
    throw new AiChatError("Write a message before sending.");
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );

  try {
    const referrer =
      typeof window !== "undefined" ? window.location.origin : "cefr-exam-studio";
    const response = await fetch(
      `${CHAT_URL}?referrer=${encodeURIComponent(referrer)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          model: CHAT_MODEL,
          referrer,
          temperature: 0.7,
          messages: [
            { role: "system", content: TUTOR_SYSTEM_PROMPT },
            ...messages.map((message) => ({
              role: message.role,
              content: message.content,
            })),
          ],
        }),
        signal: controller.signal,
      }
    );

    const bodyText = await response.text();
    let payload: ChatCompletionResponse | null = null;
    try {
      payload = JSON.parse(bodyText) as ChatCompletionResponse;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      throw new AiChatError(
        errorDetail(payload) ||
          `The free tutor service returned status ${response.status}.`,
        response.status
      );
    }

    const content = payload ? extractContent(payload) : bodyText.trim();
    if (!content) {
      throw new AiChatError(
        "The free tutor returned an empty reply. Try sending your message again."
      );
    }
    return content;
  } catch (error) {
    if (error instanceof AiChatError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new AiChatError(
        "The free tutor took too long to reply. Please try again."
      );
    }
    throw new AiChatError(
      "Could not reach the free tutor. Check your internet connection and try again."
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

export function describeAiChatError(error: unknown): string {
  if (error instanceof AiChatError) {
    if (error.status === 402 || error.status === 429) {
      return "The free AI service is busy (about one reply every 45 seconds). Wait a moment, then press Retry.";
    }
    if (error.status === 413) {
      return "This conversation is too long. Clear the chat or start a new question.";
    }
    return error.message;
  }
  return "The free tutor is unavailable right now. Please try again.";
}

export const TUTOR_SUGGESTIONS = [
  "Correct my sentence: I have went to the library yesterday for study English.",
  "Explain the difference between “affect” and “effect” with two examples.",
  "Ask me a B2 speaking question about technology.",
  "Give me 6 useful C2 words for an essay about the environment.",
  "How can I improve my coherence score in the writing task?",
];
