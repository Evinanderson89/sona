import type { BaselineMetrics, SpeechMetrics } from "./types";

export type InterviewerKind =
  | "recruiter"
  | "hiring_manager"
  | "peer"
  | "executive";

export const INTERVIEWERS: Array<{
  id: InterviewerKind;
  label: string;
  blurb: string;
}> = [
  { id: "recruiter", label: "Recruiter", blurb: "Screens for fit, motivation and basics" },
  { id: "hiring_manager", label: "Hiring manager", blurb: "Wants proof you can do this job" },
  { id: "peer", label: "Future teammate", blurb: "Digs into how you actually work" },
  { id: "executive", label: "Executive", blurb: "Tests judgment and the big picture" },
];

export const MATERIAL_LIMIT = 12000;
export const ANSWER_LIMIT = 8000;

export interface InterviewContext {
  role: string;
  company: string;
  interviewer: InterviewerKind;
  jobDescription: string;
  background: string;
  // What the candidate noted after an earlier round, when this is a later one.
  previousRound?: string;
}

export interface PlannedQuestion {
  id: string;
  question: string;
  competency: string;
  why: string;
}

export interface AnswerRating {
  relevance: number;
  evidence: number;
  structure: number;
  // null when the answer was typed: there is no voice to judge.
  delivery: number | null;
  note: string;
  fix: string;
}

export interface RedoVerdict {
  fixLanded: boolean;
  whatChanged: string;
}

export interface InterviewAnswer {
  id: string;
  questionId: string;
  question: string;
  isFollowUp: boolean;
  transcript: string;
  // Absent when the answer was typed.
  metrics?: SpeechMetrics;
  rating: AnswerRating;
  createdAt: string;
  hasAudio?: boolean;
  stitches?: string;
}

export interface InterviewSession {
  id: string;
  createdAt: string;
  answers: InterviewAnswer[];
  redo?: { ofAnswerId: string; answer: InterviewAnswer; verdict: RedoVerdict };
}

export type InterviewOutcome = "advanced" | "waiting" | "rejected";

export interface InterviewEvent extends InterviewContext {
  id: string;
  date: string; // YYYY-MM-DD, in the user's own calendar
  createdAt: string;
  questions: PlannedQuestion[];
  sessions: InterviewSession[];
  debrief?: { outcome: InterviewOutcome; notes: string; createdAt: string };
}

export interface InterviewPlanRequest {
  context: InterviewContext;
}
export interface InterviewPlanResponse {
  questions: Array<Omit<PlannedQuestion, "id">>;
}

export interface InterviewAnswerRequest {
  context: InterviewContext;
  question: string;
  transcript: string;
  metrics?: SpeechMetrics;
  baseline?: BaselineMetrics;
  wantFollowUp?: boolean;
  firstAttempt?: { transcript: string; fix: string };
}
export interface InterviewAnswerResponse {
  rating: AnswerRating;
  followUp?: string;
  verdict?: RedoVerdict;
}

// ---- dates ----

export function isValidDate(date: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.toISOString().slice(0, 10) === date;
}

export function localDate(now: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

// Whole calendar days, so 11pm the night before is still "tomorrow".
export function daysUntil(date: string, now: Date): number {
  return Math.round((Date.parse(date) - Date.parse(localDate(now))) / 86400000);
}

export function countdownLabel(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days > 1) return `${days} days`;
  return days === -1 ? "Yesterday" : `${-days} days ago`;
}

// ---- scoring ----

export function answerScore(r: AnswerRating, includeDelivery = true): number {
  const parts = [r.relevance, r.evidence, r.structure];
  if (includeDelivery && r.delivery !== null) parts.push(r.delivery);
  return Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 10) / 10;
}

// Content decides which answer to redo. Mixing in delivery would make spoken
// and typed answers incomparable.
export function weakestAnswer(
  answers: InterviewAnswer[],
): InterviewAnswer | undefined {
  return answers.reduce<InterviewAnswer | undefined>(
    (worst, a) =>
      !worst || answerScore(a.rating, false) < answerScore(worst.rating, false)
        ? a
        : worst,
    undefined,
  );
}

export interface DimensionChange {
  label: string;
  before: number;
  after: number;
}

export function compareRatings(
  before: AnswerRating,
  after: AnswerRating,
): DimensionChange[] {
  const out: DimensionChange[] = [
    { label: "Relevance", before: before.relevance, after: after.relevance },
    { label: "Evidence", before: before.evidence, after: after.evidence },
    { label: "Structure", before: before.structure, after: after.structure },
  ];
  if (before.delivery !== null && after.delivery !== null) {
    out.push({ label: "Delivery", before: before.delivery, after: after.delivery });
  }
  return out;
}

// ---- daily drill ----

export function allAnswers(event: InterviewEvent): InterviewAnswer[] {
  return event.sessions.flatMap((s) =>
    s.redo ? [...s.answers, s.redo.answer] : s.answers,
  );
}

export function bestScore(
  event: InterviewEvent,
  questionId: string,
): number | null {
  const scores = allAnswers(event)
    .filter((a) => a.questionId === questionId && !a.isFollowUp)
    .map((a) => answerScore(a.rating, false));
  return scores.length ? Math.max(...scores) : null;
}

// The most recent answer to a planned question, for its coaching note.
export function latestAnswer(
  event: InterviewEvent,
  questionId: string,
): InterviewAnswer | undefined {
  return allAnswers(event)
    .filter((a) => a.questionId === questionId && !a.isFollowUp)
    .pop();
}

export function practicedOn(event: InterviewEvent, now: Date): boolean {
  const today = localDate(now);
  return event.sessions.some((s) => localDate(new Date(s.createdAt)) === today);
}

export interface Drill {
  kind: "practice" | "rehearsal" | "warmup" | "debrief";
  title: string;
  reason: string;
  questions: PlannedQuestion[];
  followUp: boolean;
}

export function pickDrill(event: InterviewEvent, now: Date): Drill {
  const days = daysUntil(event.date, now);
  if (days < 0) {
    return {
      kind: "debrief",
      title: "How did it go?",
      reason: "Write it down while you still remember.",
      questions: [],
      followUp: false,
    };
  }
  const scored = event.questions.map((q) => ({ q, s: bestScore(event, q.id) }));
  if (days === 0) {
    const best = [...scored].sort((a, b) => (b.s ?? 0) - (a.s ?? 0))[0];
    return {
      kind: "warmup",
      title: "Warm up your voice",
      reason: "One answer you already do well. Nothing new today.",
      questions: best ? [best.q] : [],
      followUp: false,
    };
  }
  // Unseen questions first in the order they matter, then the shakiest.
  const byNeed = [...scored].sort((a, b) => (a.s ?? -1) - (b.s ?? -1));
  if (days === 1) {
    return {
      kind: "rehearsal",
      title: "Dress rehearsal",
      reason: "A longer run, the way it will feel tomorrow.",
      questions: byNeed.slice(0, 4).map((x) => x.q),
      followUp: true,
    };
  }
  const unseen = scored.filter((x) => x.s === null).length;
  const done = practicedOn(event, now) ? "You've practiced today. " : "";
  return {
    kind: "practice",
    title: practicedOn(event, now) ? "Another round" : "Today's drill",
    reason: unseen
      ? `${done}${unseen} likely question${unseen === 1 ? "" : "s"} you haven't tried yet.`
      : `${done}Back to the answers that need the most work.`,
    questions: byNeed.slice(0, 2).map((x) => x.q),
    followUp: true,
  };
}

// The interview to put on the home screen: the next one coming up, otherwise a
// recent one still waiting for its debrief.
export function activeInterview(
  events: InterviewEvent[],
  now: Date,
): InterviewEvent | undefined {
  const open = events
    .filter((e) => !e.debrief)
    .map((e) => ({ e, days: daysUntil(e.date, now) }));
  const upcoming = open
    .filter((x) => x.days >= 0)
    .sort((a, b) => a.days - b.days)[0];
  const recent = open
    .filter((x) => x.days < 0 && x.days >= -14)
    .sort((a, b) => b.days - a.days)[0];
  return (upcoming ?? recent)?.e;
}
