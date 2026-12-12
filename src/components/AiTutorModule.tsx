import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  describeAiChatError,
  sendTutorMessage,
  TUTOR_SUGGESTIONS,
  type TutorMessage,
} from "../utils/aiChat";
import {
  canSpeak,
  getSpeechRecognitionConstructor,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from "../utils/browserSpeech";

const CHAT_STORAGE_KEY = "cefr-exam-studio:tutor-chat:v1";
const MAX_INPUT_CHARS = 2_000;

interface ChatMessage extends TutorMessage {
  id: string;
  createdAt: number;
}

const GREETING: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I’m Mira, your free CEFR English tutor. Ask me about grammar, vocabulary, writing feedback or speaking practice. You can type below, or open Voice chat and talk to me.",
  createdAt: Date.now(),
};

function loadMessages(): ChatMessage[] {
  if (typeof window === "undefined") return [GREETING];
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [GREETING];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [GREETING];
    const cleaned = parsed
      .filter((item): item is ChatMessage => {
        if (!item || typeof item !== "object") return false;
        const candidate = item as Partial<ChatMessage>;
        return (
          typeof candidate.id === "string" &&
          (candidate.role === "user" || candidate.role === "assistant") &&
          typeof candidate.content === "string" &&
          candidate.content.trim().length > 0 &&
          typeof candidate.createdAt === "number"
        );
      })
      .slice(-60);
    return cleaned.length > 0 ? cleaned : [GREETING];
  } catch {
    return [GREETING];
  }
}

function newMessage(role: "user" | "assistant", content: string): ChatMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
    createdAt: Date.now(),
  };
}

export function AiTutorModule() {
  const [messages, setMessages] = useState<ChatMessage[]>(loadMessages);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"text" | "voice">("text");
  const [isListening, setIsListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [voiceSupported, setVoiceSupported] = useState(false);

  const messagesRef = useRef<ChatMessage[]>(messages);
  const sendingRef = useRef(false);
  const modeRef = useRef<"text" | "voice">("text");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechTokenRef = useRef(0);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const speechSupported = useMemo(() => canSpeak(), []);
  const voiceInputSupported = useMemo(
    () => getSpeechRecognitionConstructor() !== null,
    []
  );

  useEffect(() => {
    setVoiceSupported(speechSupported && voiceInputSupported);
  }, [speechSupported, voiceInputSupported]);

  useEffect(() => {
    messagesRef.current = messages;
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Chat still works when storage is blocked.
    }
  }, [messages]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const container = chatScrollRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [messages, isSending, error, interim]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      stopSpeaking();
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  function appendMessage(message: ChatMessage) {
    messagesRef.current = [...messagesRef.current, message];
    setMessages(messagesRef.current);
  }

  function stopSpeech() {
    speechTokenRef.current += 1;
    stopSpeaking();
    setSpeakingId(null);
  }

  function readAloud(message: ChatMessage) {
    if (!canSpeak()) {
      setError("This browser cannot play spoken replies. Try Chrome or Edge.");
      return;
    }
    if (speakingId === message.id) {
      stopSpeech();
      return;
    }
    stopSpeech();
    const token = speechTokenRef.current;
    setSpeakingId(message.id);
    void speakText(message.content).finally(() => {
      if (speechTokenRef.current === token) setSpeakingId(null);
    });
  }

  async function requestReply(history: TutorMessage[], speakReply: boolean) {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setIsSending(true);
    setError(null);
    try {
      const reply = await sendTutorMessage(history);
      const assistantMessage = newMessage("assistant", reply);
      appendMessage(assistantMessage);
      if (speakReply && canSpeak()) {
        const token = speechTokenRef.current;
        setSpeakingId(assistantMessage.id);
        void speakText(reply).finally(() => {
          if (speechTokenRef.current === token) setSpeakingId(null);
        });
      }
    } catch (err) {
      setError(describeAiChatError(err));
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  }

  async function sendMessage(rawText: string) {
    const text = rawText.trim().slice(0, MAX_INPUT_CHARS);
    if (!text || sendingRef.current) return;

    stopSpeech();
    const userMessage = newMessage("user", text);
    appendMessage(userMessage);
    setDraft("");
    setInterim("");
    setError(null);

    const history = messagesRef.current.map(({ role, content }) => ({
      role,
      content,
    }));
    await requestReply(history, modeRef.current === "voice");
  }

  async function retryLast() {
    if (sendingRef.current) return;
    const history = messagesRef.current.map(({ role, content }) => ({
      role,
      content,
    }));
    await requestReply(history, modeRef.current === "voice");
  }

  function startListening() {
    if (sendingRef.current) return;
    const Recognition = getSpeechRecognitionConstructor();
    if (!Recognition) {
      setError(
        "Voice input is not available in this browser. Use Chrome or Edge, or type your message."
      );
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }

    stopSpeech();
    setError(null);
    setInterim("");
    setMode("voice");
    modeRef.current = "voice";

    const recognition = new Recognition();
    recognition.lang = "en-GB";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalTranscript = "";

    recognition.onresult = (event) => {
      let live = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript ?? "";
        if (result.isFinal) finalTranscript += `${transcript} `;
        else live += transcript;
      }
      setInterim(live || finalTranscript.trim());
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      recognitionRef.current = null;
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError(
          "Microphone access was blocked. Allow the microphone in your browser settings, then try again."
        );
      } else if (event.error === "audio-capture") {
        setError("No microphone was found. Check your device and try again.");
      } else if (event.error !== "aborted" && event.error !== "no-speech") {
        setError(`Voice input stopped (${event.error}). Please try again.`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      const transcript = finalTranscript.trim();
      setInterim("");
      if (transcript) void sendMessage(transcript);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setError("Could not start voice input. Wait a moment and try again.");
    }
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setIsListening(false);
  }

  function clearChat() {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setIsListening(false);
    setInterim("");
    stopSpeech();
    stopSpeaking();
    setError(null);
    setDraft("");
    messagesRef.current = [GREETING];
    setMessages(messagesRef.current);
  }

  async function copyMessage(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1_800);
    } catch {
      setError("Could not copy the reply. Select the text and copy it manually.");
    }
  }

  const showSuggestions = messages.length <= 1;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-r from-[#111c44] via-[#1c2f6b] to-[#2b4f9e] px-5 py-5 text-white shadow-[0_14px_35px_rgba(30,64,175,0.18)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <Bot className="h-5 w-5 text-amber-300" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300">
                Free AI tutor
              </p>
              <h1 className="mt-0.5 font-serif text-xl font-semibold">
                Chat &amp; Voice Practice
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-indigo-100">
                Grammar help, vocabulary explanations, writing feedback and
                speaking practice. Type or use your microphone — no account or
                API key needed.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/40 bg-emerald-400/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-100">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Free · no sign-in
            </span>
            <button
              type="button"
              onClick={clearChat}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              New chat
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section
          aria-label="AI tutor conversation"
          className="flex min-h-[34rem] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-indigo-800">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">Mira</p>
                <p className="text-[11px] text-emerald-700">
                  {isSending
                    ? "Thinking…"
                    : isListening
                      ? "Listening to you…"
                      : speakingId
                        ? "Speaking…"
                        : "Online · CEFR tutor"}
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setMode("text")}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  mode === "text"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Text chat
              </button>
              <button
                type="button"
                onClick={() => setMode("voice")}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 transition-colors ${
                  mode === "voice"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Mic className="h-3 w-3" aria-hidden="true" />
                Voice chat
              </button>
            </div>
          </div>

          <div
            ref={chatScrollRef}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50/70 px-4 py-4"
            aria-live="polite"
          >
            {messages.map((message) => {
              const isUser = message.role === "user";
              const isSpeakingThis = speakingId === message.id;
              return (
                <div
                  key={message.id}
                  className={`flex gap-2.5 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && (
                    <span className="mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-800">
                      <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
                      isUser
                        ? "rounded-br-md bg-blue-700 text-white"
                        : "rounded-bl-md border border-slate-200 bg-white text-slate-800"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    {!isUser && (
                      <div className="mt-2 flex items-center gap-1 border-t border-slate-100 pt-1.5">
                        <button
                          type="button"
                          onClick={() => readAloud(message)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          aria-label={
                            isSpeakingThis
                              ? "Stop reading this reply"
                              : "Read this reply aloud"
                          }
                        >
                          {isSpeakingThis ? (
                            <Square className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Volume2 className="h-3 w-3" aria-hidden="true" />
                          )}
                          {isSpeakingThis ? "Stop" : "Listen"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyMessage(message)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                        >
                          {copiedId === message.id ? (
                            <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          )}
                          {copiedId === message.id ? "Copied" : "Copy"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-indigo-800">
                  <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3.5 py-3 shadow-sm">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400" />
                </div>
              </div>
            )}

            {isListening && (
              <div className="flex justify-end">
                <div className="inline-flex max-w-[85%] items-center gap-2 rounded-2xl rounded-br-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900">
                  <Mic className="h-4 w-4 animate-pulse text-rose-600" aria-hidden="true" />
                  <span>{interim || "Listening… speak now"}</span>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
            >
              <span className="inline-flex items-start gap-1.5">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {error}
              </span>
              <button
                type="button"
                onClick={() => void retryLast()}
                disabled={isSending}
                className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-1 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Retry
              </button>
            </div>
          )}

          <div className="border-t border-slate-100 bg-white p-3">
            {mode === "text" ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendMessage(draft);
                }}
                className="space-y-2"
              >
                <div className="flex items-end gap-2">
                  <textarea
                    value={draft}
                    onChange={(event) =>
                      setDraft(event.target.value.slice(0, MAX_INPUT_CHARS))
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        void sendMessage(draft);
                      }
                    }}
                    rows={2}
                    maxLength={MAX_INPUT_CHARS}
                    placeholder="Ask about grammar, vocabulary, writing or speaking…"
                    aria-label="Message the AI tutor"
                    className="max-h-32 min-h-[3.25rem] flex-1 resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || isSending}
                    className="inline-flex h-[3.25rem] items-center gap-1.5 rounded-xl bg-indigo-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-4 w-4" aria-hidden="true" />
                    )}
                    Send
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span>Enter to send · Shift+Enter for a new line</span>
                  <span className="font-mono tabular-nums">
                    {draft.length}/{MAX_INPUT_CHARS}
                  </span>
                </div>
              </form>
            ) : (
              <div className="flex flex-col items-center gap-2 py-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={startListening}
                    disabled={isSending || !voiceSupported}
                    className={`inline-flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition-all ${
                      isListening
                        ? "animate-pulse bg-rose-600 ring-4 ring-rose-200"
                        : "bg-indigo-700 ring-4 ring-indigo-100 hover:bg-indigo-800"
                    } disabled:cursor-not-allowed disabled:bg-slate-300 disabled:ring-slate-100`}
                    aria-label={isListening ? "Stop voice input" : "Start voice input"}
                  >
                    {isSending ? (
                      <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                    ) : isListening ? (
                      <Square className="h-6 w-6" aria-hidden="true" />
                    ) : (
                      <Mic className="h-7 w-7" aria-hidden="true" />
                    )}
                  </button>
                  {speakingId && (
                    <button
                      type="button"
                      onClick={stopSpeech}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <VolumeX className="h-4 w-4" aria-hidden="true" />
                      Stop speaking
                    </button>
                  )}
                </div>
                <p className="text-center text-xs font-medium text-slate-600">
                  {!voiceSupported
                    ? "Voice chat needs Chrome or Edge with microphone access. You can still use Text chat."
                    : isListening
                      ? "Listening… tap the button when you finish speaking."
                      : isSending
                        ? "Mira is preparing a reply…"
                        : speakingId
                          ? "Mira is reading the reply aloud."
                          : "Tap the microphone, speak in English, then tap again."}
                </p>
                {isListening && interim && (
                  <p className="max-w-xl text-center text-xs italic text-slate-500">
                    “{interim}”
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setMode("text")}
                  className="text-[11px] font-medium text-indigo-700 hover:underline"
                >
                  Switch to typing instead
                </button>
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_18px_rgba(15,23,42,0.06)]">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              Try a prompt
            </h2>
            <div className="mt-2 space-y-2">
              {TUTOR_SUGGESTIONS.slice(0, showSuggestions ? 5 : 3).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void sendMessage(suggestion)}
                  disabled={isSending}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-[11px] leading-relaxed text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-900 disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
            <h2 className="text-xs font-semibold">How voice chat works</h2>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed">
              <li>1. Open Voice chat and allow microphone access.</li>
              <li>2. Tap the mic and speak English at a natural pace.</li>
              <li>3. Mira transcribes your speech, replies, and reads the answer aloud.</li>
            </ul>
            <p className="mt-2 border-t border-emerald-200 pt-2 text-[10px] text-emerald-800">
              Speech recognition and text-to-speech run in your browser. The text
              reply comes from the free Pollinations AI service, so it may pause
              for about 45 seconds between requests.
            </p>
          </section>

          {speechSupported && (
            <button
              type="button"
              onClick={stopSpeech}
              disabled={!speakingId}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              Stop all speech
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
