import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  INTERVIEWERS,
  allAnswers,
  bestScore,
  countdownLabel,
  daysUntil,
  knitWord,
  latestAnswer,
  pickDrill,
  type InterviewEvent,
  type InterviewOutcome,
} from "@sona/shared";
import { Button } from "../../components/Button";
import { Fabric, useScreenWidth } from "../../components/Fabric";
import { Swatch } from "../../components/Swatch";
import { Comparison, ui } from "../../components/interview";
import { deleteAudio } from "../../lib/audio";
import { deleteInterview, getInterview, saveInterview } from "../../lib/storage";

const OUTCOMES: Array<{ id: InterviewOutcome; label: string }> = [
  { id: "advanced", label: "I'm through" },
  { id: "waiting", label: "Waiting to hear" },
  { id: "rejected", label: "Not this time" },
];

export default function InterviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [event, setEvent] = useState<InterviewEvent | null | undefined>();
  const [debriefing, setDebriefing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getInterview(id).then(setEvent);
    }, [id]),
  );

  const width = useScreenWidth();
  const cols = width < 640 ? 36 : 60;
  const date = event?.date;
  const countdown = useMemo(
    () => (date ? knitWord(countdownLabel(daysUntil(date, new Date())), cols, "y", "k") : []),
    [date, cols],
  );

  if (event === undefined) return null;
  if (event === null) {
    return (
      <View style={ui.container}>
        <Text style={ui.body}>That interview isn't on this device.</Text>
        <Button title="See all interviews" onPress={() => router.replace("/interview")} />
      </View>
    );
  }

  const now = new Date();
  const days = daysUntil(event.date, now);
  const drill = pickDrill(event, now);
  const who = INTERVIEWERS.find((i) => i.id === event.interviewer)!;
  const redos = event.sessions
    .filter((s) => s.redo)
    .slice(-3)
    .reverse();

  async function update(next: InterviewEvent) {
    await saveInterview(next);
    setEvent(next);
    setDebriefing(false);
  }

  function practice(questionId?: string) {
    router.push({
      pathname: "/interview/session",
      params: questionId ? { id: event!.id, questionId } : { id: event!.id },
    });
  }

  async function onDelete() {
    const ok = await confirmDelete();
    if (!ok) return;
    await deleteInterview(event!.id);
    await deleteAudio(allAnswers(event!).map((a) => a.id)).catch(() => {});
    router.replace("/interview");
  }

  const showDebriefForm = !event.debrief && (days < 0 || debriefing);

  return (
    <ScrollView contentContainerStyle={ui.container} keyboardShouldPersistTaps="handled">
      <View style={{ alignSelf: "center", marginTop: -22 }}>
        <Fabric rows={countdown} width={width} label={countdownLabel(days)} />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={ui.title}>{event.role}</Text>
        <Text style={ui.dim}>
          {[event.company, who.label, formatDate(event.date)].filter(Boolean).join(" · ")}
        </Text>
      </View>

      {event.debrief ? (
        <View style={ui.card}>
          <Text style={ui.heading}>
            {OUTCOMES.find((o) => o.id === event.debrief!.outcome)!.label}
          </Text>
          {event.debrief.notes ? <Text style={ui.quote}>{event.debrief.notes}</Text> : null}
          <Button
            title={
              event.debrief.outcome === "advanced"
                ? "Prepare for the next round"
                : "Prepare for another interview"
            }
            onPress={() =>
              router.push({ pathname: "/interview/new", params: { from: event.id } })
            }
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => update({ ...event, debrief: undefined })}
            style={ui.play}
          >
            <Text style={ui.link}>Change this</Text>
          </Pressable>
        </View>
      ) : showDebriefForm ? (
        <DebriefForm
          onSave={(outcome, notes) =>
            update({
              ...event,
              debrief: { outcome, notes, createdAt: new Date().toISOString() },
            })
          }
        />
      ) : (
        <View style={ui.card}>
          <Text style={ui.heading}>{drill.title}</Text>
          <Text style={ui.dim}>{drill.reason}</Text>
          <Button
            size="lg"
            title={`Start · ${drill.questions.length + (drill.followUp ? 1 : 0)} question${
              drill.questions.length + (drill.followUp ? 1 : 0) === 1 ? "" : "s"
            }`}
            onPress={() => practice()}
          />
          {days === 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setDebriefing(true)}
              style={ui.play}
            >
              <Text style={ui.link}>Already done? Say how it went</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      <View style={ui.group}>
        <Text style={ui.heading}>Likely questions</Text>
        {event.questions.map((q) => {
          const best = bestScore(event, q.id);
          const last = latestAnswer(event, q.id);
          return (
            <Pressable
              key={q.id}
              accessibilityRole="button"
              onPress={() => practice(q.id)}
              style={ui.card}
            >
              <View style={ui.row}>
                <Text style={[ui.eyebrow, { flex: 1 }]}>{q.competency}</Text>
                <Text style={ui.small}>
                  {best === null ? "Not tried" : `Best ${best}/10`}
                </Text>
              </View>
              <Text style={ui.heading}>{q.question}</Text>
              <Swatch stitches={last?.stitches} cols={30} label="Your last answer, knitted" />
              <Text style={ui.small}>
                {last ? `Next time: ${last.rating.fix}` : q.why}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {redos.length ? (
        <View style={ui.group}>
          <Text style={ui.heading}>Before and after</Text>
          {redos.map((s) => {
            const first = s.answers.find((a) => a.id === s.redo!.ofAnswerId);
            return first ? (
              <View key={s.id} style={ui.card}>
                <Comparison
                  before={first}
                  after={s.redo!.answer}
                  verdict={s.redo!.verdict}
                />
              </View>
            ) : null;
          })}
        </View>
      ) : null}

      <View style={ui.row}>
        <Button
          variant="secondary"
          title="Edit"
          onPress={() =>
            router.push({ pathname: "/interview/new", params: { id: event.id } })
          }
        />
        <Button variant="ghost" title="Delete" onPress={onDelete} />
      </View>
    </ScrollView>
  );
}

function DebriefForm({
  onSave,
}: {
  onSave: (outcome: InterviewOutcome, notes: string) => void;
}) {
  const [outcome, setOutcome] = useState<InterviewOutcome | null>(null);
  const [notes, setNotes] = useState("");
  return (
    <View style={ui.card}>
      <Text style={ui.heading}>How did it go?</Text>
      <View style={[ui.row, { flexWrap: "wrap" }]}>
        {OUTCOMES.map((o) => (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: outcome === o.id }}
            onPress={() => setOutcome(o.id)}
            style={[ui.chip, outcome === o.id && ui.chipOn]}
          >
            <Text style={ui.body}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={ui.small}>
        What did they ask that you didn't expect? (optional)
      </Text>
      <TextInput
        value={notes}
        onChangeText={setNotes}
        multiline
        maxLength={4000}
        style={[ui.input, ui.textarea]}
        accessibilityLabel="Notes"
      />
      <Button
        title="Save"
        disabled={!outcome}
        onPress={() => outcome && onSave(outcome, notes.trim())}
      />
    </View>
  );
}

function confirmDelete(): Promise<boolean> {
  const message = "Delete this interview, its answers and its recordings?";
  if (Platform.OS === "web") return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert("Delete interview", message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: "Delete", style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

function formatDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
