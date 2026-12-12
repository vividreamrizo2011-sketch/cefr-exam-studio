import type { ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Headphones,
  Languages,
  Mic,
  PenTool,
  ShieldAlert,
  Trophy,
} from "lucide-react";
import type { ModuleId } from "../types/exam";

interface OverviewLandingProps {
  onSelectModule: (module: ModuleId) => void;
  activeCollectionNumber?: number;
  activeCollectionTitle?: string;
  totalCollections?: number;
  children?: ReactNode;
}

const MODULES: {
  id: Exclude<ModuleId, "overview">;
  index: string;
  title: string;
  meta: string;
  description: string;
  icon: typeof BookOpen;
  accentClass: string;
  cta: string;
}[] = [
  {
    id: "reading",
    index: "01",
    title: "Reading Comprehension",
    meta: "5 Parts · 35 Questions · 60:00 Strict Timer · Scored /75",
    description:
      "Complete a passage gap-fill, match statements to eight notices, match headings to six paragraphs, tackle a longer text with multiple choice and True/False/Not Given, then finish with a summary completion.",
    icon: BookOpen,
    accentClass: "bg-indigo-50 text-indigo-700 ring-indigo-100",
    cta: "Open Reading",
  },
  {
    id: "listening",
    index: "02",
    title: "Listening Examination",
    meta: "6 Parts · 35 Questions · Plays Twice · Audio + 2:00 Transfer",
    description:
      "Answer short dialogues and monologues, complete festival notes, match four speakers to statements, label a community-centre plan, work through three longer extracts, and summarise a lecture. Pause, rewind, and fast-forward stay locked.",
    icon: Headphones,
    accentClass: "bg-teal-50 text-teal-700 ring-teal-100",
    cta: "Open Listening",
  },
  {
    id: "writing",
    index: "03",
    title: "Writing & AI Examiner",
    meta: "3 Tasks · Same-Theme Task 1 · 42 Ruled Lines Each · AI /75",
    description:
      "On one shared event theme for the active collection, write a short informal email to a friend (~50 words) and a formal email to the organiser (120–150 words), then produce a balanced discussion essay (180–200+ words) with live word counts and AI feedback.",
    icon: PenTool,
    accentClass: "bg-amber-50 text-amber-700 ring-amber-100",
    cta: "Open Writing",
  },
  {
    id: "speaking",
    index: "04",
    title: "Speaking Studio",
    meta: "Timed Parts 1.1, 1.2, 2 & 3 · Video + Audio · Free AI /75",
    description:
      "Answer three timed personal questions, compare two related pictures, deliver a two-minute cue-card long turn, and present a balanced debate argument from a pros-and-cons table. Record video with audio and follow the live transcript.",
    icon: Mic,
    accentClass: "bg-rose-50 text-rose-700 ring-rose-100",
    cta: "Open Speaking",
  },
  {
    id: "dictionary",
    index: "05",
    title: "Smart Dictionary & Reading Assistant",
    meta: "ENG → UZB · Definitions, IPA, Uzbek Translation & Images",
    description:
      "Read the built-in article or upload your own .txt, .md, .pdf or .docx file, then click unknown words to inspect English definitions, IPA spelling, an instant Uzbek translation, and an illustration. Highlights stay visible as you read.",
    icon: Languages,
    accentClass: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    cta: "Open Dictionary",
  },
  {
    id: "tutor",
    index: "06",
    title: "AI Tutor — Chat & Voice",
    meta: "Free Text AI · Browser Voice Input · Spoken Replies",
    description:
      "Ask Mira about grammar, vocabulary, writing feedback or speaking practice. Type your question or use the microphone; replies are read aloud in English. No sign-in or API key is needed.",
    icon: Bot,
    accentClass: "bg-violet-50 text-violet-700 ring-violet-100",
    cta: "Open AI Tutor",
  },
  {
    id: "leaderboard",
    index: "07",
    title: "Leaderboard & Accounts",
    meta: "Optional Free Account · Scores by Collection · Collection Ranking",
    description:
      "Create a free account to sync your scores by collection across devices and compare your result with other learners in the active collection. Complete all four papers to enter that collection’s ranked leaderboard.",
    icon: Trophy,
    accentClass: "bg-amber-50 text-amber-700 ring-amber-100",
    cta: "Open Leaderboard",
  },
];

export function OverviewLanding({
  onSelectModule,
  activeCollectionNumber,
  activeCollectionTitle,
  totalCollections = 100,
  children,
}: OverviewLandingProps) {
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#081426] via-[#0b2447] to-[#14507a] p-8 text-white shadow-[0_24px_60px_rgba(8,20,38,0.28)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-blue-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl"
        />
        <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
              CEFR Multilevel Preparation · B1 to C1
            </p>
            <h1 className="mt-2 max-w-2xl font-serif text-3xl font-semibold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
              Full-Length English Exam Practice with Proctored Integrity
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-200">
              Train across the complete four-paper CEFR exam—Reading, Listening,
              Writing, and Speaking—with 35-question receptive papers, a
              three-task writing booklet, staged speaking prompts, and an
              interactive vocabulary assistant plus a free AI chat and voice
              tutor. There are {totalCollections} sequential collections
              {activeCollectionNumber
                ? `; you are currently working on Collection ${String(
                    activeCollectionNumber
                  ).padStart(3, "0")}${
                    activeCollectionTitle ? ` — ${activeCollectionTitle}` : ""
                  }`
                : ""}
              . Pass a collection at B1 or above (38/75 average) to unlock
              the next one. Each skill is scored out of 75 and combined into
              one overall band. The exam works without an account; a free
              account optionally syncs your collection scores to the
              leaderboard.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onSelectModule("reading")}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
              >
                <span>Start Reading Paper</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onSelectModule("dictionary")}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-medium text-white backdrop-blur transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
              >
                <span>Open Reading Assistant</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectModule("collections")}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-medium text-white backdrop-blur transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
              >
                <span>Browse {totalCollections} Collections</span>
              </button>
            </div>
            <p className="mt-4 text-xs text-slate-300">
              Official bands: 38–50 = B1 · 51–64 = B2 · 65–75 = C1. Below 38 does
              not confirm B1.
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur lg:col-span-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldAlert className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Global Strict Exam Rules</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              During active Reading, Listening, Writing, and Speaking sessions,
              tab switches and window focus losses are monitored automatically.
            </p>
            <dl className="mt-4 space-y-2 border-t border-white/15 pt-3 text-xs text-slate-200">
              <div className="flex items-center justify-between gap-2">
                <dt className="font-medium text-slate-100">1st Violation</dt>
                <dd>Strict proctoring warning</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="font-medium text-slate-100">2nd Violation</dt>
                <dd className="font-medium text-red-300">
                  Auto-lock &amp; submission
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {children}

      <section aria-label="Exam modules" className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((mod) => {
          const Icon = mod.icon;
          return (
            <article
              key={mod.id}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_2px_18px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_16px_40px_rgba(15,23,42,0.12)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                    {mod.index}
                  </span>
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${mod.accentClass}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
                <h2 className="mt-3 font-serif text-lg font-semibold text-slate-900">
                  {mod.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500">{mod.meta}</p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {mod.description}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => onSelectModule(mod.id)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 transition-colors hover:text-blue-900 whitespace-nowrap shrink-0"
                >
                  <span>{mod.cta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
