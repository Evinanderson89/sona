import { Hono } from "hono";
import { z } from "zod";
import {
  ANSWER_LIMIT,
  INTERVIEWERS,
  INTERVIEW_ANSWER_SYSTEM,
  INTERVIEW_PLAN_SYSTEM,
  MATERIAL_LIMIT,
  type InterviewAnswerResponse,
  type InterviewContext,
  type InterviewPlanResponse,
} from "@sona/shared";
import { callClaudeJson } from "./anthropic.js";
import { BudgetExceededError } from "./budget.js";

const interview = new Hono();

// ---- what the app sends ----

const contextSchema = z.object({
  role: z.string().trim().min(1).max(200),
  company: z.string().trim().max(200),
  interviewer: z.enum(["recruiter", "hiring_manager", "peer", "executive"]),
  jobDescription: z.string().max(MATERIAL_LIMIT),
  background: z.string().max(MATERIAL_LIMIT),
  previousRound: z.string().max(MATERIAL_LIMIT).optional(),
});

const planSchema = z.object({ context: contextSchema });

const metricsSchema = z.object({
  durationSeconds: z.number(),
  wordCount: z.number(),
  wordsPerMinute: z.number(),
  fillerCount: z.number(),
  fillerWords: z.array(z.string()),
  longestPauseSeconds: z.number(),
  pauseRatio: z.number(),
  prosody: z
    .object({
      pitchRangeSemitones: z.number(),
      pitchVariation: z.number(),
      loudnessDynamics: z.number(),
      voicedFrames: z.number(),
    })
    .passthrough()
    .optional(),
});

const answerSchema = z.object({
  context: contextSchema,
  question: z.string().min(1).max(1000),
  transcript: z.string().trim().min(1).max(ANSWER_LIMIT),
  metrics: metricsSchema.optional(),
  baseline: z
    .object({
      wordsPerMinute: z.number(),
      fillerRate: z.number(),
      pitchRangeSemitones: z.number(),
    })
    .passthrough()
    .optional(),
  wantFollowUp: z.boolean().optional(),
  firstAttempt: z
    .object({
      transcript: z.string().max(ANSWER_LIMIT),
      fix: z.string().max(2000),
    })
    .optional(),
});

// ---- what the model sends back ----

const text = z.string().trim().min(1);
// Accepts "7" as well as 7, but a missing score is an error, never a zero.
const score = z
  .union([z.number(), z.string().trim().min(1).transform(Number)])
  .pipe(z.number().finite())
  .transform((n) => Math.min(10, Math.max(1, Math.round(n))));

const planResult = z.object({
  questions: z
    .array(z.object({ question: text, competency: text, why: text }))
    .min(3),
});

const answerResult = z.object({
  rating: z.object({
    relevance: score,
    evidence: score,
    structure: score,
    delivery: z.union([z.null(), score]).optional(),
    note: text,
    fix: text,
  }),
  followUp: z.string().trim().nullish(),
  verdict: z.object({ fixLanded: z.boolean(), whatChanged: text }).nullish(),
});

// ---- prompts ----

// Pasted text can't close its own tag and pose as part of the prompt.
function tag(name: string, value: string): string {
  return `<${name}>\n${value.replace(/<(?=\/?[a-z_]+>)/gi, "‹")}\n</${name}>`;
}

function contextLines(c: InterviewContext): string[] {
  const who = INTERVIEWERS.find((i) => i.id === c.interviewer)!;
  const lines = [
    `ROLE: ${c.role}`,
    `COMPANY: ${c.company || "not given"}`,
    `INTERVIEWER: ${who.label} (${who.blurb.toLowerCase()})`,
  ];
  if (c.jobDescription.trim())
    lines.push(tag("job_description", c.jobDescription.trim()));
  if (c.background.trim()) lines.push(tag("background", c.background.trim()));
  if (c.previousRound?.trim())
    lines.push(tag("previous_round", c.previousRound.trim()));
  return lines;
}

const BAD_REPLY = "The coach's reply didn't come through properly. Please try again.";

function fail(err: unknown): { error: string } {
  // Handled by server.ts, which answers 402.
  if (err instanceof BudgetExceededError) throw err;
  console.error("Interview request failed:", err);
  const message = (err as Error).message;
  const unusable = err instanceof z.ZodError || message.startsWith("Claude returned");
  return { error: unusable ? BAD_REPLY : message };
}

interview.post("/plan", async (c) => {
  const parsed = planSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", issues: parsed.error.issues }, 400);
  }
  try {
    const raw = await callClaudeJson<unknown>({
      system: INTERVIEW_PLAN_SYSTEM,
      user: contextLines(parsed.data.context).join("\n"),
      maxTokens: 2000,
    });
    const plan: InterviewPlanResponse = planResult.parse(raw);
    return c.json({ questions: plan.questions.slice(0, 8) });
  } catch (err) {
    return c.json(fail(err), 502);
  }
});

interview.post("/answer", async (c) => {
  const parsed = answerSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "Invalid request", issues: parsed.error.issues }, 400);
  }
  const { context, question, transcript, metrics, baseline, wantFollowUp, firstAttempt } =
    parsed.data;

  const lines = contextLines(context);
  lines.push("", tag("question", question), tag("answer", transcript));
  if (metrics) {
    const perMin = metrics.fillerCount / Math.max(metrics.durationSeconds / 60, 0.1);
    lines.push(
      `VOICE: ${metrics.durationSeconds}s, ${metrics.wordsPerMinute} wpm, ${perMin.toFixed(1)} fillers/min, longest pause ${metrics.longestPauseSeconds}s`,
    );
    const p = metrics.prosody;
    if (p && p.voicedFrames > 0) {
      lines.push(
        `PITCH: range ${p.pitchRangeSemitones} semitones, variation ${p.pitchVariation}, loudness dynamics ${p.loudnessDynamics}`,
      );
    }
    if (baseline) {
      lines.push(
        `PERSONAL BASELINE: ${baseline.wordsPerMinute} wpm, ${baseline.fillerRate.toFixed(1)} fillers/min, pitch range ${baseline.pitchRangeSemitones} semitones`,
      );
    }
  } else {
    lines.push("VOICE: none, this answer was typed. delivery must be null.");
  }
  if (firstAttempt) {
    lines.push(
      tag("first_attempt", firstAttempt.transcript),
      `SUGGESTED FIX: ${firstAttempt.fix}`,
    );
  }
  lines.push(`FOLLOW_UP: ${wantFollowUp ? "yes" : "no"}`);

  try {
    const raw = await callClaudeJson<unknown>({
      system: INTERVIEW_ANSWER_SYSTEM,
      user: lines.join("\n"),
      maxTokens: 1500,
    });
    const r = answerResult.parse(raw);
    if (firstAttempt && !r.verdict) throw new Error("Claude returned a redo without a verdict");
    const out: InterviewAnswerResponse = {
      rating: {
        ...r.rating,
        // Never show a voice score for an answer nobody heard.
        delivery: metrics ? (r.rating.delivery ?? null) : null,
      },
      followUp: wantFollowUp && r.followUp ? r.followUp : undefined,
      verdict: firstAttempt && r.verdict ? r.verdict : undefined,
    };
    return c.json(out);
  } catch (err) {
    return c.json(fail(err), 502);
  }
});

export default interview;
