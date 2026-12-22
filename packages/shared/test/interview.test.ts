import test from "node:test";
import assert from "node:assert/strict";
import {
  activeInterview,
  bestScore,
  compareRatings,
  countdownLabel,
  daysUntil,
  isValidDate,
  pickDrill,
  weakestAnswer,
  type InterviewAnswer,
  type InterviewEvent,
} from "../src/index";

const NOW = new Date(2026, 11, 22, 23, 30);

function answer(q: string, n: number, extra: Partial<InterviewAnswer> = {}): InterviewAnswer {
  return {
    id: `${q}-${n}`, questionId: q, question: q, isFollowUp: false, transcript: "t",
    rating: { relevance: n, evidence: n, structure: n, delivery: null, note: "n", fix: "f" },
    createdAt: "", ...extra,
  };
}
function event(date: string, answers: InterviewAnswer[] = []): InterviewEvent {
  return {
    id: "e", role: "PM", company: "", interviewer: "peer", jobDescription: "", background: "",
    date, createdAt: "",
    questions: ["a", "b", "c", "d", "e"].map((id) => ({ id, question: id, competency: id, why: id })),
    sessions: answers.length ? [{ id: "s", createdAt: "", answers }] : [],
  };
}
const ids = (e: InterviewEvent) => pickDrill(e, NOW).questions.map((q) => q.id);

test("days are calendar days, late evening included", () => {
  assert.equal(daysUntil("2026-12-23", NOW), 1);
  assert.equal(daysUntil("2026-12-22", NOW), 0);
  assert.equal(daysUntil("2026-12-21", new Date(2026, 11, 22, 0, 5)), -1);
  assert.equal(daysUntil("2027-01-01", NOW), 10);
  assert.deepEqual([1, 0, -1, -3, 4].map(countdownLabel), ["Tomorrow", "Today", "Yesterday", "3 days ago", "4 days"]);
});

test("rejects impossible dates", () => {
  assert.ok(isValidDate("2028-02-29"));
  for (const d of ["2027-02-29", "2027-13-01", "27-1-1", ""]) assert.ok(!isValidDate(d), d);
});

test("drill takes unseen questions first, then the lowest scores", () => {
  assert.deepEqual(ids(event("2026-12-30")), ["a", "b"]);
  assert.deepEqual(ids(event("2026-12-30", [answer("a", 5), answer("b", 9)])), ["c", "d"]);
  const all = [answer("a", 5), answer("b", 9), answer("c", 3), answer("d", 8), answer("e", 7)];
  assert.deepEqual(ids(event("2026-12-30", all)), ["c", "a"]);
});

test("drill changes shape as the day gets close", () => {
  const e = (d: string) => pickDrill(event(d, [answer("b", 9)]), NOW);
  assert.equal(e("2026-12-23").kind, "rehearsal");
  assert.equal(e("2026-12-23").questions.length, 4);
  assert.deepEqual(e("2026-12-22").questions.map((q) => q.id), ["b"]);
  assert.equal(e("2026-12-22").kind, "warmup");
  assert.equal(e("2026-12-21").kind, "debrief");
});

test("follow-ups don't count toward the planned question, redos do", () => {
  const e = event("2026-12-30", [answer("a", 4), answer("a", 10, { isFollowUp: true })]);
  assert.equal(bestScore(e, "a"), 4);
  e.sessions[0].redo = { ofAnswerId: "x", answer: answer("a", 7), verdict: { fixLanded: true, whatChanged: "" } };
  assert.equal(bestScore(e, "a"), 7);
  assert.equal(bestScore(e, "b"), null);
});

test("weakest answer is judged on content, so typed and spoken compare fairly", () => {
  const spoken = answer("a", 6);
  spoken.rating.delivery = 1;
  assert.equal(weakestAnswer([spoken, answer("b", 5)])?.questionId, "b");
  assert.equal(weakestAnswer([]), undefined);
});

test("delivery is compared only when both attempts were spoken", () => {
  const a = answer("a", 4).rating;
  assert.equal(compareRatings(a, { ...a, delivery: 8 }).length, 3);
  assert.equal(compareRatings({ ...a, delivery: 5 }, { ...a, delivery: 8 }).length, 4);
});

test("notices when you've already practiced today", () => {
  const e = event("2026-12-30", [answer("a", 5)]);
  e.sessions[0].createdAt = new Date(2026, 11, 21, 12).toISOString();
  assert.equal(pickDrill(e, NOW).title, "Today's drill");
  e.sessions[0].createdAt = new Date(2026, 11, 22, 8).toISOString();
  assert.equal(pickDrill(e, NOW).title, "Another round");
});

test("home shows the next interview, then a recent one without a debrief", () => {
  const e = (id: string, date: string, done = false): InterviewEvent => ({
    ...event(date), id, ...(done ? { debrief: { outcome: "waiting", notes: "", createdAt: "" } } : {}),
  });
  const past = e("past", "2026-12-20");
  assert.equal(activeInterview([past, e("far", "2027-02-01"), e("near", "2026-12-24")], NOW)?.id, "near");
  assert.equal(activeInterview([past, e("old", "2026-11-01")], NOW)?.id, "past");
  assert.equal(activeInterview([e("done", "2026-12-20", true), e("old", "2026-11-01")], NOW), undefined);
});
