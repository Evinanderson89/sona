import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  ANSWER_LIMIT,
  answerScore,
  computeMetrics,
  pickDrill,
  weakestAnswer,
  type BaselineMetrics,
  type InterviewAnswer,
  type InterviewEvent,
  type InterviewSession,
} from "@sona/shared";
import { Button } from "../../components/Button";
import { Comparison, PlayButton, ui } from "../../components/interview";
import { api } from "../../lib/api";
import { saveAudio } from "../../lib/audio";
import { isDemoActive } from "../../lib/demo";
import {
  startRecording,
  type ActiveRecording,
  type RecordingResult,
} from "../../lib/recorder";
import { getInterview, getProfile, saveInterview } from "../../lib/storage";
import { theme } from "../../lib/theme";

interface Asked {
  questionId: string;
  question: string;
  isFollowUp: boolean;
}

type Phase = "ready" | "starting" | "recording" | "stopping" | "review" | "scoring" | "feedback" | "compared";

const newId = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export default function InterviewSessionScreen() {
  const { id, questionId } = useLocalSearchParams<{ id: string; questionId?: string }>();
  const [event, setEvent] = useState<InterviewEvent | null | undefined>();
  const [queue, setQueue] = useState<Asked[]>([]);
  const [wantFollowUp, setWantFollowUp] = useState(false);
  const [baseline, setBaseline] = useState<BaselineMetrics>();
  const [session, setSession] = useState<InterviewSession>(() => ({
    id: newId("s"),
    createdAt: new Date().toISOString(),
    answers: [],
  }));
  const [redoing, setRedoing] = useState<InterviewAnswer | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [transcript, setTranscript] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [speechLost, setSpeechLost] = useState(false);
  const recording = useRef<ActiveRecording | null>(null);
  const take = useRef<RecordingResult | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    (async () => {
      const [e, profile, demo] = await Promise.all([
        getInterview(id),
        getProfile(),
        isDemoActive(),
      ]);
      if (e) {
        const one = e.questions.find((q) => q.id === questionId);
        const drill = pickDrill(e, new Date());
        const questions = one ? [one] : drill.questions;
        setQueue(
          questions.map((q) => ({ questionId: q.id, question: q.question, isFollowUp: false })),
        );
        setWantFollowUp(!one && drill.followUp);
      }
      // The demo profile is someone else's voice.
      if (profile && !demo) setBaseline(profile.baseline);
      setEvent(e);
    })();
    return () => {
      mounted.current = false;
      // Leaving mid-answer must not leave the microphone on.
      void recording.current?.cancel();
      recording.current = null;
    };
  }, [id, questionId]);

  useEffect(() => {
    if (phase !== "recording") return;
    const start = Date.now();
    setElapsed(0);
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(t);
  }, [phase]);

  if (event === undefined) return null;
  const current: Asked | undefined = redoing ?? queue[session.answers.length];
  if (!event || (!current && phase !== "feedback" && phase !== "compared")) {
    return (
      <View style={ui.container}>
        <Text style={ui.body}>There's nothing to practice here.</Text>
        <Button title="See all interviews" onPress={() => router.replace("/interview")} />
      </View>
    );
  }

  async function onRecord() {
    setError("");
    setNotice("");
    setSpeechLost(false);
    setPhase("starting");
    try {
      const rec = await startRecording({ onSpeechLost: () => setSpeechLost(true) });
      if (!mounted.current) return void rec.cancel();
      recording.current = rec;
      setPhase("recording");
    } catch (err) {
      take.current = null;
      setNotice(`${(err as Error).message} You can type your answer instead.`);
      setPhase("review");
    }
  }

  async function onStop() {
    const rec = recording.current;
    if (!rec) return;
    recording.current = null;
    setPhase("stopping");
    const result = await rec.stop();
    if (!mounted.current) return;
    // Phones can't transcribe yet and return placeholder text.
    const heard = Platform.OS === "web" ? result.transcript : "";
    take.current = heard ? result : null;
    setTranscript(heard);
    setNotice(
      heard ? "" : "Sona couldn't make out any words. Try again, or type your answer.",
    );
    setPhase("review");
  }

  function onType() {
    take.current = null;
    setNotice("");
    setPhase("review");
  }

  async function onSubmit() {
    const said = transcript.trim();
    if (!said || !current || !event) return;
    if (said.length > ANSWER_LIMIT) {
      setError("That's longer than an interviewer would sit through. Trim it down.");
      return;
    }
    setError("");
    setPhase("scoring");
    try {
      const metrics = take.current
        ? computeMetrics({ ...take.current, transcript: said })
        : undefined;
      const { role, company, interviewer, jobDescription, background, previousRound } = event;
      const res = await api.interviewAnswer({
        context: { role, company, interviewer, jobDescription, background, previousRound },
        question: current.question,
        transcript: said,
        metrics,
        baseline: metrics ? baseline : undefined,
        wantFollowUp: wantFollowUp && !redoing && session.answers.length === 0,
        firstAttempt: redoing
          ? { transcript: redoing.transcript, fix: redoing.rating.fix }
          : undefined,
      });
      const answerId = newId("a");
      const answer: InterviewAnswer = {
        id: answerId,
        questionId: current.questionId,
        question: current.question,
        isFollowUp: current.isFollowUp,
        transcript: said,
        metrics,
        rating: res.rating,
        createdAt: new Date().toISOString(),
        hasAudio: await saveAudio(answerId, take.current?.audio),
      };
      const next: InterviewSession = redoing
        ? {
            ...session,
            redo: { ofAnswerId: redoing.id, answer, verdict: res.verdict! },
          }
        : { ...session, answers: [...session.answers, answer] };
      // Saved after every answer, so stopping halfway loses nothing.
      const fresh = await getInterview(event.id);
      if (fresh) {
        await saveInterview({
          ...fresh,
          sessions: [...fresh.sessions.filter((s) => s.id !== next.id), next],
        });
      }
      let q = queue;
      if (res.followUp) {
        q = [
          queue[0],
          { questionId: current.questionId, question: res.followUp, isFollowUp: true },
          ...queue.slice(1),
        ];
        setQueue(q);
      }
      setSession(next);
      setTranscript("");
      take.current = null;
      setPhase(redoing ? "compared" : next.answers.length >= q.length ? "feedback" : "ready");
    } catch (err) {
      setError((err as Error).message);
      setPhase("review");
    }
  }

  function done() {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: "/interview/[id]", params: { id: event!.id } });
  }

  if (phase === "compared" && session.redo && redoing) {
    return (
      <ScrollView contentContainerStyle={ui.container}>
        <Text style={ui.title}>Before and after</Text>
        <Comparison
          before={redoing}
          after={session.redo.answer}
          verdict={session.redo.verdict}
        />
        <Button size="lg" title="Done" onPress={done} />
      </ScrollView>
    );
  }

  if (phase === "feedback") {
    const weakest = weakestAnswer(session.answers)!;
    const rest = session.answers.filter((a) => a !== weakest);
    return (
      <ScrollView contentContainerStyle={ui.container}>
        <Text style={ui.title}>{rest.length ? "Redo this one" : "One more time"}</Text>
        <AnswerCard answer={weakest} />
        <View style={ui.callout}>
          <Text style={ui.eyebrowAccent}>Change one thing</Text>
          <Text style={ui.body}>{weakest.rating.fix}</Text>
        </View>
        <Button
          size="lg"
          title="Answer it again"
          onPress={() => {
            setRedoing(weakest);
            setPhase("ready");
          }}
        />
        <Button variant="ghost" title="Finish without a redo" onPress={done} />
        {rest.length ? (
          <View style={ui.group}>
            <Text style={ui.heading}>Your other answers</Text>
            {rest.map((a) => (
              <AnswerCard key={a.id} answer={a} showFix />
            ))}
          </View>
        ) : null}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={ui.container} keyboardShouldPersistTaps="handled">
      <View style={ui.group}>
        <Text style={ui.eyebrow}>
          {redoing
            ? "Second attempt"
            : `Question ${session.answers.length + 1} of ${Math.max(
                queue.length + (wantFollowUp && session.answers.length === 0 ? 1 : 0),
                1,
              )}${current!.isFollowUp ? " · Follow-up" : ""}`}
        </Text>
        <Text style={ui.question}>{current!.question}</Text>
      </View>
      {redoing ? (
        <View style={ui.callout}>
          <Text style={ui.eyebrowAccent}>Change one thing</Text>
          <Text style={ui.body}>{redoing.rating.fix}</Text>
        </View>
      ) : null}

      {phase === "ready" || phase === "starting" ? (
        <View style={ui.group}>
          <Button
            size="lg"
            title="Start answering"
            onPress={onRecord}
            loading={phase === "starting"}
          />
          <Button variant="ghost" title="Type instead" onPress={onType} />
        </View>
      ) : null}

      {phase === "recording" || phase === "stopping" ? (
        <View style={[ui.card, { alignItems: "center", gap: 14, padding: 24 }]}>
          <Text style={[ui.title, { fontFamily: theme.font.label }]}>{clock(elapsed)}</Text>
          <Text
            style={speechLost ? ui.error : ui.small}
            accessibilityLiveRegion="polite"
          >
            {speechLost
              ? "Your browser stopped turning speech into text. Press Stop, then type the rest."
              : elapsed >= 120
                ? "Past two minutes. Time to wrap up."
                : "I'm listening. One to two minutes is about right."}
          </Text>
          <Button variant="danger" title="Stop" onPress={onStop} loading={phase === "stopping"} />
        </View>
      ) : null}

      {phase === "review" ? (
        <View style={ui.group}>
          {notice ? <Text style={ui.dim}>{notice}</Text> : null}
          <Text style={ui.body}>Your answer</Text>
          {take.current ? (
            <Text style={ui.small}>Fix anything Sona misheard before you send it.</Text>
          ) : null}
          <TextInput
            value={transcript}
            onChangeText={setTranscript}
            multiline
            style={[ui.input, ui.textarea]}
            accessibilityLabel="Your answer"
          />
          {error ? (
            <Text style={ui.error} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <Button
            size="lg"
            title="Send answer"
            onPress={onSubmit}
            disabled={!transcript.trim()}
          />
          <Button variant="ghost" title="Record again" onPress={onRecord} />
        </View>
      ) : null}

      {phase === "scoring" ? (
        <View style={[ui.card, { alignItems: "center", padding: 24 }]}>
          <ActivityIndicator color={theme.colors.accent} />
          <Text style={ui.small}>
            {redoing ? "Comparing your two attempts…" : "The interviewer is thinking…"}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function AnswerCard({ answer, showFix }: { answer: InterviewAnswer; showFix?: boolean }) {
  const r = answer.rating;
  const parts = [
    `Relevance ${r.relevance}`,
    `Evidence ${r.evidence}`,
    `Structure ${r.structure}`,
    ...(r.delivery === null ? [] : [`Delivery ${r.delivery}`]),
  ];
  return (
    <View style={ui.card}>
      <View style={[ui.row, { alignItems: "flex-start" }]}>
        <Text style={[ui.heading, { flex: 1 }]}>{answer.question}</Text>
        <Text style={ui.heading}>{answerScore(r, false)}/10</Text>
      </View>
      <Text style={ui.small}>{parts.join(" · ")}</Text>
      <Text style={ui.quote}>“{answer.transcript}”</Text>
      {answer.hasAudio ? <PlayButton id={answer.id} label="your answer" /> : null}
      <Text style={ui.body}>{r.note}</Text>
      {showFix ? <Text style={ui.dim}>Next time: {r.fix}</Text> : null}
    </View>
  );
}

function clock(sec: number) {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}
