export type ModuleId =
  | "overview"
  | "reading"
  | "listening"
  | "writing"
  | "speaking"
  | "dictionary"
  | "tutor"
  | "leaderboard"
  | "collections";

export type ExamPhase = "ready" | "active" | "submitted" | "locked";

export interface ProctoringState {
  violations: number;
  lastViolationAt: number;
  warningOpen: boolean;
  lockedReason: string | null;
}

export type ChoiceQuestionType = "mcq" | "tfng" | "matching";

export interface ChoiceQuestion {
  id: string;
  number: number;
  prompt: string;
  options?: {
    key: string;
    text: string;
  }[];
  correctKey: string;
  explanation: string;
  questionType?: ChoiceQuestionType;
}

export interface GapSegment {
  type: "text" | "gap";
  content?: string;
  gapId?: string;
  number?: number;
  acceptedAnswers?: string[];
}

export interface ReadingPart {
  id: string;
  partNumber: number;
  title: string;
  cefrRange: string;
  instructions: string;
  passageTitle?: string;
  passageParagraphs?: string[];
  matchingLabel?: string;
  matchingOptions?: {
    key: string;
    text: string;
  }[];
  wordBank?: string[];
  gapSegments?: GapSegment[];
  questions?: ChoiceQuestion[];
}

export interface ListeningCue {
  speaker: string;
  text: string;
  voice?: string;
  pauseAfterMs?: number;
}

export interface ListeningPart {
  id: string;
  partNumber: number;
  title: string;
  cefrRange: string;
  instructions: string;
  audioStartSec?: number;
  audioEndSec?: number;
  matchingLabel?: string;
  matchingOptions?: { key: string; text: string }[];
  visualSrc?: string;
  visualAlt?: string;
  visualCaption?: string;
  questions?: ChoiceQuestion[];
  gapSegments?: GapSegment[];
}

export interface ExamScoreResult {
  correctCount: number;
  totalCount: number;
  percentage: number;
  scoreOutOf75: number;
  estimatedBand: string;
  itemResults: Record<
    string,
    {
      isCorrect: boolean;
      userAnswer: string;
      correctAnswer: string;
    }
  >;
}

export interface WritingTaskSpec {
  id: "task1_1" | "task1_2" | "task2";
  pageLabel: string;
  title: string;
  cefrLevel: string;
  targetWordsMin: number;
  targetWordsMax: number;
  targetLabel: string;
  recommendedMinutes?: number;
  senderOrContext: string;
  promptSubject: string;
  promptBody: string[];
  requirements: string[];
}

export interface WritingGradeResponse {
  overallBand: string;
  overallScore: number;
  summary: string;
  criteria: {
    taskAchievement: number;
    coherence: number;
    vocabulary: number;
    grammar: number;
  };
  tasks: {
    taskId: string;
    band: string;
    strengths: string;
    improvements: string;
    correctedSample: string;
  }[];
}

export interface SpeakingVisual {
  src: string;
  alt: string;
  label: string;
}

export interface SpeakingDebate {
  statement: string;
  pros: string[];
  cons: string[];
}

export interface SpeakingPartSpec {
  id: "part1_1" | "part1_2" | "part2" | "part3";
  partNumber: number;
  title: string;
  cefrLevel: string;
  durationHint: string;
  prepSeconds?: number;
  speakSeconds?: number;
  setPrepSeconds?: number;
  instructions: string;
  visuals?: SpeakingVisual[];
  debate?: SpeakingDebate;
  questions: {
    id: string;
    label: string;
    promptText: string;
    cuePoints?: string[];
    prepSeconds?: number;
    speakSeconds?: number;
  }[];
}

export interface SpeakingEvaluationResponse {
  transcript: string;
  cefrBand: string;
  overallScore: number;
  fluencyScore: number;
  pronunciationScore: number;
  lexicalScore: number;
  grammarScore: number;
  fluencyFeedback: string;
  pronunciationFeedback: string;
  lexicalFeedback: string;
  grammarFeedback: string;
  upgradedResponse: string;
}

export interface SvgShapeSpec {
  kind: "rect" | "circle" | "ellipse" | "line" | "path" | "polygon" | string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rx?: number;
  cx?: number;
  cy?: number;
  r?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  d?: string;
  points?: string;
  text?: string;
  fontSize?: number;
  fontWeight?: number | string;
}

export interface DictionaryEntry {
  word: string;
  partOfSpeech: string;
  cefrLevel: string;
  phonetic: string;
  translationLanguage: string;
  translation: string;
  definitions: string[];
  examples: string[];
  synonyms: string[];
  imageUrl?: string;
  illustration: {
    caption: string;
    backgroundColor: string;
    shapes: SvgShapeSpec[];
  };
}

export interface ModuleScore {
  module: "reading" | "listening" | "writing" | "speaking";
  scoreOutOf75: number;
  band: string;
  updatedAt: number;
  collectionId?: string;
}

export type SkillModule = ModuleScore["module"];

export type ModuleScoreMap = Partial<Record<SkillModule, ModuleScore>>;

export type CollectionScoreMap = Record<string, ModuleScoreMap>;

export interface ListeningPaper {
  parts: ListeningPart[];
  script: ListeningCue[];
  audioFile?: string;
  audioPlays?: number;
  totalQuestions: number;
  estimatedSeconds?: number;
}

export interface ReadingPaper {
  parts: ReadingPart[];
  totalQuestions: number;
}

export interface ExamCollection {
  id: string;
  number: number;
  title: string;
  theme: string;
  cefrRange: string;
  description: string;
  reading: ReadingPaper;
  listening: ListeningPaper;
  writing: WritingTaskSpec[];
  speaking: SpeakingPartSpec[];
}
