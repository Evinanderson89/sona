import { allAnswers } from "@sona/shared";
import { getProfile, listConversations, listInterviews, listJournal } from "./storage";

export interface Band {
  id: string;
  date: string;
  title: string;
  said: string;
  stitches?: string;
}

// Everything you've said to Sona, newest first: one band per take.
export async function loadScarf(): Promise<Band[]> {
  const [journal, talks, interviews, profile] = await Promise.all([
    listJournal(),
    listConversations(),
    listInterviews(),
    getProfile(),
  ]);
  const bands: Band[] = [
    ...journal.map((e) => ({
      id: e.id,
      date: e.createdAt,
      title: e.video.title,
      said: e.userTranscript,
      stitches: e.stitches,
    })),
    ...talks.flatMap((s) =>
      s.turns.map((t, i) => ({
        id: `${s.id}-${i}`,
        date: t.answeredAt,
        title: t.question,
        said: t.userTranscript,
        stitches: t.stitches,
      })),
    ),
    ...interviews.flatMap((e) =>
      allAnswers(e).map((a) => ({
        id: a.id,
        date: a.createdAt,
        title: a.question,
        said: a.transcript,
        stitches: a.stitches,
      })),
    ),
  ];
  if (profile?.stitches) {
    bands.push({
      id: "cast-on",
      date: profile.lastCalibratedAt,
      title: "The first thing you told Sona",
      said: "",
      stitches: profile.stitches,
    });
  }
  return bands.sort((a, b) => (a.date < b.date ? 1 : -1));
}
