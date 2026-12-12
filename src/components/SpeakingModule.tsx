import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Mic,
  Square,
  Timer,
  Volume2,
} from "lucide-react";
import { useStrictProctoring } from "../hooks/useStrictProctoring";
import type {
  ExamPhase,
  ModuleScore,
  SpeakingEvaluationResponse,
  SpeakingPartSpec,
} from "../types/exam";
import {
  formatCountdown,
  getCefrBandFromScore,
} from "../utils/examLogic";
import { evaluateSpeakingFree } from "../utils/freeAi";
import { ExamToolbar, ProctoringWarningModal } from "./ProctoringModals";

interface SpeakingModuleProps {
  parts: SpeakingPartSpec[];
  collectionId?: string;
  collectionTitle?: string;
  onScore?: (score: ModuleScore) => void;
}

interface RecordingContext {
  questionId: string;
  partLabel: string;
  promptText: string;
}

interface SpeechAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechAlternativeLike;
}

interface SpeechResultEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechResultLike;
  };
}

interface SpeechErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: SpeechErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const speechWindow = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return (
    speechWindow.SpeechRecognition ??
    speechWindow.webkitSpeechRecognition ??
    null
  );
}

function pickMimeType(candidates: string[]): string {
  if (typeof MediaRecorder === "undefined") return "";
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

export function SpeakingModule({
  parts,
  collectionId,
  collectionTitle,
  onScore,
}: SpeakingModuleProps) {
  const [phase, setPhase] = useState<ExamPhase>("ready");
  const [selectedPartIdx, setSelectedPartIdx] = useState<number>(0);
  const [selectedQIdx, setSelectedQIdx] = useState<number>(0);

  const [mediaStatus, setMediaStatus] = useState<
    "idle" | "ready" | "audio_only" | "error"
  >("idle");
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [prepSecondsLeft, setPrepSecondsLeft] = useState<number | null>(null);
  const [prepSource, setPrepSource] = useState<"question" | "set" | null>(null);

  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [recordedVideoBlob, setRecordedVideoBlob] = useState<Blob | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);

  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [gradeNotice, setGradeNotice] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);
  const [liveTranscript, setLiveTranscript] = useState<string>("");
  const [finalTranscript, setFinalTranscript] = useState<string>("");
  const [evaluation, setEvaluation] =
    useState<SpeakingEvaluationResponse | null>(null);
  const [recordingContext, setRecordingContext] =
    useState<RecordingContext | null>(null);
  const [sessionScores, setSessionScores] = useState<Record<string, number>>({});

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoRecorderRef = useRef<MediaRecorder | null>(null);
  const audioRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<BlobPart[]>([]);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const recordedVideoUrlRef = useRef<string | null>(null);
  const recordedAudioUrlRef = useRef<string | null>(null);
  const mountedRef = useRef<boolean>(true);
  const sessionScoresRef = useRef<Record<string, number>>({});
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef<string>("");
  const confidenceSamplesRef = useRef<number[]>([]);
  const isRecordingRef = useRef<boolean>(false);
  const recordingStartedAtRef = useRef<number>(0);
  const recordingDurationRef = useRef<number>(0);

  const currentPart = parts[selectedPartIdx] ?? parts[0];
  const currentQuestion =
    currentPart.questions[selectedQIdx] ?? currentPart.questions[0];
  const effectivePrepSeconds =
    currentQuestion.prepSeconds ?? currentPart.prepSeconds ?? null;
  const effectiveSpeakSeconds =
    currentQuestion.speakSeconds ?? currentPart.speakSeconds ?? null;
  const effectiveSetPrepSeconds = currentPart.setPrepSeconds ?? null;

  useEffect(() => {
    mountedRef.current = true;
    setSpeechSupported(Boolean(getSpeechRecognitionConstructor()));
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const revokeRecordedUrls = useCallback(() => {
    if (recordedVideoUrlRef.current) {
      URL.revokeObjectURL(recordedVideoUrlRef.current);
      recordedVideoUrlRef.current = null;
    }
    if (recordedAudioUrlRef.current) {
      URL.revokeObjectURL(recordedAudioUrlRef.current);
      recordedAudioUrlRef.current = null;
    }
  }, []);

  const stopMediaTracks = useCallback(() => {
    if (videoRecorderRef.current && videoRecorderRef.current.state !== "inactive") {
      videoRecorderRef.current.stop();
    }
    if (audioRecorderRef.current && audioRecorderRef.current.state !== "inactive") {
      audioRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const { proctoring, dismissWarning, resetProctoring } = useStrictProctoring({
    isArmed: phase === "active",
    onAutoLockSubmit: () => {
      stopMediaTracks();
      setIsRecording(false);
      setPhase("locked");
    },
  });

  const initializeCameraAndMic = useCallback(async () => {
    setMediaError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaStatus("error");
      setMediaError(
        "Browser media capture is unavailable here. Use a recent Chrome or Edge browser and allow microphone access."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setMediaStatus("ready");
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        streamRef.current = audioOnly;
        setMediaStatus("audio_only");
        setMediaError(
          "Camera unavailable — microphone-only capture is active. Audio will still be recorded and graded."
        );
      } catch {
        setMediaStatus("error");
        setMediaError(
          "Microphone and camera permissions were denied or unavailable. Allow access in your browser settings, then start the session again."
        );
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      isRecordingRef.current = false;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      stopMediaTracks();
      revokeRecordedUrls();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [revokeRecordedUrls, stopMediaTracks]);

  // Recording elapsed timer
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Part 2 preparation countdown
  useEffect(() => {
    if (prepSecondsLeft === null || prepSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setPrepSecondsLeft((s) => (s && s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [prepSecondsLeft]);

  const clearRecording = useCallback(() => {
    isRecordingRef.current = false;
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    transcriptRef.current = "";
    confidenceSamplesRef.current = [];
    recordingDurationRef.current = 0;
    revokeRecordedUrls();
    setRecordedVideoUrl(null);
    setRecordedVideoBlob(null);
    setRecordedAudioUrl(null);
    setRecordedAudioBlob(null);
    setEvaluation(null);
    setEvalError(null);
    setGradeNotice(null);
    setSpeechError(null);
    setLiveTranscript("");
    setFinalTranscript("");
    setRecordingContext(null);
  }, [revokeRecordedUrls]);

  const resetSessionScores = useCallback(() => {
    sessionScoresRef.current = {};
    setSessionScores({});
  }, []);

  const handleStartExam = () => {
    resetProctoring();
    clearRecording();
    resetSessionScores();
    setPhase("active");
    void initializeCameraAndMic();
  };

  const handleReset = () => {
    stopMediaTracks();
    resetProctoring();
    setIsRecording(false);
    setRecordingSeconds(0);
    setPrepSecondsLeft(null);
    setPrepSource(null);
    clearRecording();
    resetSessionScores();
    setMediaStatus("idle");
    setPhase("ready");
  };

  const handleSpeakQuestion = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentQuestion.promptText);
    utterance.lang = "en-GB";
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  };

  const handleStartRecording = () => {
    setEvalError(null);
    setEvaluation(null);
    clearRecording();

    if (!streamRef.current) {
      setEvalError(
        "No live microphone stream is connected. Allow microphone access and start the session again."
      );
      return;
    }

    const stream = streamRef.current;
    const audioTracks = stream.getAudioTracks();
    const videoTracks = stream.getVideoTracks();

    if (audioTracks.length === 0) {
      setEvalError("No microphone track is available to record.");
      return;
    }

    const audioStream = new MediaStream(audioTracks);
    const audioMime = pickMimeType([
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus",
    ]);
    const audioRecorder = audioMime
      ? new MediaRecorder(audioStream, { mimeType: audioMime })
      : new MediaRecorder(audioStream);
    audioChunksRef.current = [];
    audioRecorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
    };
    audioRecorder.onstop = () => {
      if (!mountedRef.current) return;
      const mime = audioRecorder.mimeType || "audio/webm";
      const blob = new Blob(audioChunksRef.current, { type: mime });
      if (blob.size === 0) return;
      const url = URL.createObjectURL(blob);
      recordedAudioUrlRef.current = url;
      setRecordedAudioBlob(blob);
      setRecordedAudioUrl(url);
    };
    audioRecorderRef.current = audioRecorder;

    let videoRecorder: MediaRecorder | null = null;
    if (videoTracks.length > 0) {
      const videoStream = new MediaStream([...videoTracks, ...audioTracks]);
      const videoMime = pickMimeType([
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
        "video/mp4",
      ]);
      const activeVideoRecorder = videoMime
        ? new MediaRecorder(videoStream, { mimeType: videoMime })
        : new MediaRecorder(videoStream);
      videoRecorder = activeVideoRecorder;
      videoChunksRef.current = [];
      activeVideoRecorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) videoChunksRef.current.push(ev.data);
      };
      activeVideoRecorder.onstop = () => {
        if (!mountedRef.current) return;
        const mime = activeVideoRecorder.mimeType || "video/webm";
        const blob = new Blob(videoChunksRef.current, { type: mime });
        if (blob.size === 0) return;
        const url = URL.createObjectURL(blob);
        recordedVideoUrlRef.current = url;
        setRecordedVideoBlob(blob);
        setRecordedVideoUrl(url);
      };
      videoRecorderRef.current = activeVideoRecorder;
    } else {
      videoRecorderRef.current = null;
    }

    isRecordingRef.current = true;
    recordingStartedAtRef.current = Date.now();
    recordingDurationRef.current = 0;
    audioRecorder.start();
    videoRecorder?.start();

    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      setSpeechError(
        "Live transcription needs a recent Chrome or Edge browser. The recording still works, but AI grading requires a transcript."
      );
    } else {
      setSpeechSupported(true);
      setSpeechError(null);
      const recognition = new SpeechRecognition();
      recognition.lang = "en-GB";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        let interim = "";
        for (let index = event.resultIndex; index < event.results.length; index++) {
          const result = event.results[index];
          const alternative = result[0];
          if (!alternative) continue;
          if (result.isFinal) {
            const cleaned = alternative.transcript.trim();
            if (cleaned) {
              transcriptRef.current = `${transcriptRef.current} ${cleaned}`
                .replace(/\s+/g, " ")
                .trim();
            }
            if (
              Number.isFinite(alternative.confidence) &&
              alternative.confidence > 0
            ) {
              confidenceSamplesRef.current.push(alternative.confidence);
            }
          } else {
            interim += ` ${alternative.transcript}`;
          }
        }
        setFinalTranscript(transcriptRef.current);
        setLiveTranscript(interim.trim());
      };
      recognition.onerror = (event) => {
        if (event.error === "no-speech" || event.error === "aborted") return;
        setSpeechError(
          event.error === "not-allowed"
            ? "Live transcription was blocked. Allow microphone access in your browser settings."
            : `Live transcription paused (${event.error}). Keep speaking; it will restart automatically.`
        );
      };
      recognition.onend = () => {
        if (isRecordingRef.current) {
          try {
            recognition.start();
          } catch {
            // Chrome can reject an immediate restart; the next result resumes.
          }
        }
      };
      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setSpeechError(
          "Live transcription could not start. Stop and record the response again."
        );
      }
    }

    setRecordingContext({
      questionId: currentQuestion.id,
      partLabel: `${currentPart.title} · ${currentQuestion.label}`,
      promptText: currentQuestion.promptText,
    });
    setPrepSecondsLeft(null);
    setPrepSource(null);
    setRecordingSeconds(0);
    setIsRecording(true);
  };

  const handleStopRecording = () => {
    isRecordingRef.current = false;
    recognitionRef.current?.stop();
    if (videoRecorderRef.current && videoRecorderRef.current.state !== "inactive") {
      videoRecorderRef.current.stop();
    }
    if (audioRecorderRef.current && audioRecorderRef.current.state !== "inactive") {
      audioRecorderRef.current.stop();
    }
    const elapsed = Math.max(
      1,
      Math.round((Date.now() - recordingStartedAtRef.current) / 1000)
    );
    recordingDurationRef.current = elapsed;
    setRecordingSeconds(elapsed);
    setLiveTranscript("");
    setIsRecording(false);
  };

  // Stop automatically when the speaking limit for the current task is reached.
  useEffect(() => {
    if (!isRecording || effectiveSpeakSeconds === null) return;
    if (recordingSeconds >= effectiveSpeakSeconds) {
      handleStopRecording();
    }
  }, [effectiveSpeakSeconds, isRecording, recordingSeconds]);

  const handleEvaluateRecording = async () => {
    const transcript = transcriptRef.current.trim();
    if (!transcript) {
      setEvalError(
        "No speech was recognised. Check that the microphone is working, speak clearly, and record again. Live transcription requires Chrome or Edge."
      );
      return;
    }

    const context = recordingContext ?? {
      questionId: currentQuestion.id,
      partLabel: `${currentPart.title} · ${currentQuestion.label}`,
      promptText: currentQuestion.promptText,
    };
    const confidence =
      confidenceSamplesRef.current.length > 0
        ? confidenceSamplesRef.current.reduce((total, value) => total + value, 0) /
          confidenceSamplesRef.current.length
        : undefined;

    setIsEvaluating(true);
    setEvalError(null);
    setGradeNotice(null);

    try {
      const result = await evaluateSpeakingFree({
        transcript,
        partLabel: context.partLabel,
        promptText: context.promptText,
        durationSeconds: recordingDurationRef.current || recordingSeconds,
        confidence,
      });
      const evaluated = result.evaluation;
      setEvaluation(evaluated);
      setGradeNotice(result.notice ?? null);

      const responseScore = Math.max(
        0,
        Math.min(75, Math.round(evaluated.overallScore))
      );
      const nextScores = {
        ...sessionScoresRef.current,
        [context.questionId]: responseScore,
      };
      sessionScoresRef.current = nextScores;
      setSessionScores(nextScores);

      const values = Object.values(nextScores);
      const sessionAverage = Math.round(
        values.reduce((total, score) => total + score, 0) / values.length
      );
      onScore?.({
        module: "speaking",
        scoreOutOf75: sessionAverage,
        band: getCefrBandFromScore(sessionAverage),
        updatedAt: Date.now(),
        collectionId,
      });
    } catch (err) {
      setEvalError(
        err instanceof Error ? err.message : "Unable to evaluate speaking response."
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleFinishSession = () => {
    stopMediaTracks();
    setIsRecording(false);
    setPhase("submitted");
    if (!evaluation && (recordedAudioBlob || recordedVideoBlob)) {
      void handleEvaluateRecording();
    }
  };

  const isMediaReady =
    mediaStatus === "ready" || mediaStatus === "audio_only";
  const sessionScoreValues = Object.values(sessionScores);
  const sessionScoreCount = sessionScoreValues.length;
  const sessionAverage =
    sessionScoreCount > 0
      ? Math.round(
          sessionScoreValues.reduce((total, score) => total + score, 0) /
            sessionScoreCount
        )
      : 0;

  return (
    <div className="space-y-6">
      <ProctoringWarningModal
        open={proctoring.warningOpen}
        violations={proctoring.violations}
        onAcknowledge={dismissWarning}
      />

      <ExamToolbar
        moduleTitle={`Module 4: CEFR Speaking Studio${collectionTitle ? ` — ${collectionTitle}` : ""}`}
        cefrMeta="Parts 1.1, 1.2, 2 & 3 · Visual prompts · Video + audio · Browser transcript + free AI score /75"
        phase={phase}
        secondsRemaining={null}
        proctoring={proctoring}
        onStart={handleStartExam}
        onSubmit={handleFinishSession}
        onReset={handleReset}
        startLabel="Begin Speaking Session"
        submitLabel={
          isEvaluating ? "Evaluating with Free AI..." : "Finish & Evaluate Session"
        }
        disableSubmit={isEvaluating}
      />

      {phase === "ready" && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6">
          <h2 className="font-serif text-lg font-semibold text-slate-900">
            Speaking Assessment Format
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Practice the complete CEFR speaking test: Part 1.1 has three
            personal questions with 5 seconds to prepare and 30 seconds to
            speak each; Part 1.2 compares two pictures across three questions
            with 10 seconds to prepare and 45 seconds each (or an optional
            one-minute set preparation); Part 2 is a two-minute cue-card long
            turn after one minute to prepare; and Part 3 is a two-minute
            balanced debate after one minute to prepare. Your camera and
            microphone record video and audio, while your browser creates a
            live transcript for the free AI examiner. Live transcription works
            best in recent Chrome or Edge browsers.
          </p>
        </section>
      )}

      {phase !== "ready" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-2">
              {parts.map((part, idx) => (
                <button
                  key={part.id}
                  type="button"
                  disabled={isRecording}
                  onClick={() => {
                    setSelectedPartIdx(idx);
                    setSelectedQIdx(0);
                    setPrepSecondsLeft(null);
                    setPrepSource(null);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                    selectedPartIdx === idx
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {part.title}
                </button>
              ))}
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Part {currentPart.partNumber} · CEFR {currentPart.cefrLevel} ·{" "}
                    {currentPart.durationHint}
                  </p>
                  <h2 className="mt-1 font-serif text-xl font-semibold text-slate-900">
                    {currentQuestion.label}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {currentPart.questions.length > 1 && (
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                      {currentPart.questions.map((q, qIdx) => (
                        <button
                          key={q.id}
                          type="button"
                          disabled={isRecording}
                          onClick={() => {
                            setSelectedQIdx(qIdx);
                            setPrepSecondsLeft(null);
                            setPrepSource(null);
                          }}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                            selectedQIdx === qIdx
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSpeakQuestion}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                    <span>Play Question Audio</span>
                  </button>
                </div>
              </div>

              <p className="text-base leading-relaxed text-slate-800">
                {currentQuestion.promptText}
              </p>

              {currentPart.visuals && currentPart.visuals.length > 0 && (
                <div className="space-y-2">
                  {currentPart.visuals.map((visual) => (
                    <figure
                      key={visual.src}
                      className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                    >
                      <img
                        src={visual.src}
                        alt={visual.alt}
                        className="block max-h-[420px] w-full object-contain"
                      />
                      <figcaption className="border-t border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
                        {visual.label}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}

              {currentPart.debate && (
                <div className="overflow-hidden rounded-xl border border-indigo-200 bg-indigo-50/60">
                  <div className="border-b border-indigo-100 px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                      Debatable statement
                    </p>
                    <p className="mt-1 font-serif text-lg font-semibold leading-snug text-slate-900">
                      “{currentPart.debate.statement}”
                    </p>
                  </div>
                  <div className="grid gap-0 sm:grid-cols-2">
                    <div className="border-b border-indigo-100 px-4 py-3 sm:border-b-0 sm:border-r">
                      <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                        Arguments for
                      </p>
                      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-700">
                        {currentPart.debate.pros.map((point) => (
                          <li key={point}>• {point}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-rose-700">
                        Arguments against
                      </p>
                      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-700">
                        {currentPart.debate.cons.map((point) => (
                          <li key={point}>• {point}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {(effectivePrepSeconds !== null ||
                effectiveSetPrepSeconds !== null ||
                currentQuestion.cuePoints) && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-slate-700">
                      {currentQuestion.cuePoints
                        ? "You should mention:"
                        : "Preparation"}
                      {effectiveSpeakSeconds !== null && (
                        <span className="ml-2 font-normal text-slate-500">
                          Speaking limit: {formatCountdown(effectiveSpeakSeconds)}
                        </span>
                      )}
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      {effectivePrepSeconds !== null && (
                        <button
                          type="button"
                          disabled={isRecording}
                          onClick={() => {
                            setPrepSecondsLeft(effectivePrepSeconds);
                            setPrepSource("question");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {prepSource === "question" &&
                            prepSecondsLeft !== null
                              ? `Prep: ${formatCountdown(prepSecondsLeft)}`
                              : `Prepare ${effectivePrepSeconds}s`}
                          </span>
                        </button>
                      )}

                      {effectiveSetPrepSeconds !== null && (
                        <button
                          type="button"
                          disabled={isRecording}
                          onClick={() => {
                            setPrepSecondsLeft(effectiveSetPrepSeconds);
                            setPrepSource("set");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {prepSource === "set" && prepSecondsLeft !== null
                              ? `Set prep: ${formatCountdown(prepSecondsLeft)}`
                              : `Prepare whole set · ${effectiveSetPrepSeconds}s`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {prepSecondsLeft !== null && (
                    <p
                      className={`mt-2 font-mono text-xs font-semibold tabular-nums ${
                        prepSecondsLeft === 0
                          ? "text-emerald-700"
                          : prepSecondsLeft <= 10
                            ? "text-red-600"
                            : "text-slate-600"
                      }`}
                      role="status"
                    >
                      {prepSecondsLeft === 0
                        ? "Preparation complete — you may start speaking."
                        : `Preparation remaining: ${formatCountdown(prepSecondsLeft)}`}
                    </p>
                  )}

                  {currentQuestion.cuePoints && (
                    <ul className="mt-2 space-y-1 text-sm text-slate-700">
                      {currentQuestion.cuePoints.map((pt, idx) => (
                        <li key={idx}>• {pt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>

            {speechError && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>{speechError}</span>
              </div>
            )}

            {evalError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                <span>{evalError}</span>
              </div>
            )}

            {gradeNotice && (
              <div
                role="status"
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              >
                {gradeNotice}
              </div>
            )}

            {evaluation && (
              <section
                aria-label="Free AI speaking evaluation"
                className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-medium text-blue-700">
                      Speaking Examiner Feedback
                    </p>
                    <h3 className="mt-1 font-serif text-2xl font-semibold text-slate-900">
                      CEFR Band:{" "}
                      {evaluation.cefrBand ||
                        getCefrBandFromScore(evaluation.overallScore)}
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {evaluation.overallScore} / 75
                    </span>
                    <p className="text-[11px] text-slate-500">this response</p>
                  </div>
                </div>

                {sessionScoreCount > 0 && (
                  <p className="rounded-lg bg-blue-50 px-3.5 py-2 text-xs text-blue-900">
                    Saved speaking average:{" "}
                    <strong className="font-semibold">
                      {sessionAverage} / 75
                    </strong>{" "}
                    across {sessionScoreCount} graded response
                    {sessionScoreCount === 1 ? "" : "s"} ·{" "}
                    {getCefrBandFromScore(sessionAverage)}
                  </p>
                )}

                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Verbatim Speech Transcript
                  </p>
                  <p className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-800">
                    {evaluation.transcript}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      title: "Fluency & Coherence",
                      score: evaluation.fluencyScore,
                      text: evaluation.fluencyFeedback,
                    },
                    {
                      title: "Pronunciation",
                      score: evaluation.pronunciationScore,
                      text: evaluation.pronunciationFeedback,
                    },
                    {
                      title: "Lexical Resource",
                      score: evaluation.lexicalScore,
                      text: evaluation.lexicalFeedback,
                    },
                    {
                      title: "Grammar",
                      score: evaluation.grammarScore,
                      text: evaluation.grammarFeedback,
                    },
                  ].map((crit) => (
                    <div
                      key={crit.title}
                      className="rounded-lg border border-slate-200 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900">
                          {crit.title}
                        </span>
                        <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                          {crit.score}/10
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {crit.text}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                  <strong className="font-semibold text-slate-900">
                    C1 Sample Phrasing:
                  </strong>{" "}
                  {evaluation.upgradedResponse}
                </div>
                <p className="text-xs text-slate-500">
                  Official bands: 38–50 = B1 · 51–64 = B2 · 65–75 = C1.
                </p>
              </section>
            )}
          </div>

          <div className="space-y-4 lg:col-span-5">
            <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_18px_rgba(15,23,42,0.06)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Candidate Camera &amp; Microphone
                </h3>
                <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                  {isRecording
                    ? `Recording ${formatCountdown(recordingSeconds)}${
                        effectiveSpeakSeconds !== null
                          ? ` / ${formatCountdown(effectiveSpeakSeconds)}`
                          : ""
                      }`
                    : mediaStatus === "ready"
                      ? "Camera + Mic Ready"
                      : mediaStatus === "audio_only"
                        ? "Mic Ready"
                        : "Standby"}
                </span>
              </div>

              <div className="relative aspect-video overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
                {mediaStatus !== "ready" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/90 p-4 text-center text-slate-300">
                    <Camera className="h-6 w-6 text-slate-400" aria-hidden="true" />
                    <p className="text-xs">
                      {mediaStatus === "audio_only"
                        ? "Audio-only recording active"
                        : "Camera preview standby"}
                    </p>
                  </div>
                )}
              </div>

              {mediaError && (
                <p className="text-xs text-amber-700">{mediaError}</p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {!isRecording ? (
                  <button
                    type="button"
                    disabled={phase !== "active" || !isMediaReady}
                    onClick={handleStartRecording}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    <Mic className="h-4 w-4" aria-hidden="true" />
                    <span>
                      Record Response
                      {effectiveSpeakSeconds !== null
                        ? ` · ${effectiveSpeakSeconds}s limit`
                        : ""}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 whitespace-nowrap"
                  >
                    <Square className="h-4 w-4" aria-hidden="true" />
                    <span>Stop Recording</span>
                  </button>
                )}

              </div>

              <p className="text-xs text-slate-500">
                {speechSupported
                  ? "Live transcription is active while you record. Speak clearly and keep the microphone on."
                  : "Live transcription is not supported in this browser. Use Chrome or Edge for AI grading."}
              </p>

              {(finalTranscript || liveTranscript) && (
                <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-600">
                    Live Transcript
                  </p>
                  <p className="text-sm leading-relaxed text-slate-800">
                    {finalTranscript}
                    {liveTranscript && (
                      <span className="text-slate-400"> {liveTranscript}</span>
                    )}
                  </p>
                </div>
              )}

              {recordedVideoUrl && (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-xs font-medium text-slate-600">
                    Recorded Video + Audio
                  </p>
                  <video
                    controls
                    src={recordedVideoUrl}
                    className="w-full rounded-lg border border-slate-200 bg-black"
                  />
                </div>
              )}

              {recordedAudioUrl && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <p className="text-xs font-medium text-slate-600">
                    Recorded Audio Preview
                  </p>
                  <audio controls src={recordedAudioUrl} className="w-full" />
                  <button
                    type="button"
                    disabled={isEvaluating}
                    onClick={handleEvaluateRecording}
                    className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
                  >
                    {isEvaluating
                      ? "Evaluating with Free AI..."
                      : "Grade Speaking with Free AI"}
                  </button>
                  <p className="text-[11px] text-slate-500">
                    Grading uses a free keyless AI service. If it is cooling
                    down, a local estimate is shown so you still get feedback.
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
