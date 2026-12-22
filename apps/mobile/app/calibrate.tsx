import { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  Alert,
  TextInput,
  Pressable,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  computeMetrics,
  knitWord,
  type SpeechMetrics,
  type UserProfile,
} from "@sona/shared";
import { Fabric, useScreenWidth } from "../components/Fabric";
import { LiveKnit } from "../components/LiveKnit";
import { Button } from "../components/Button";
import { InterviewCard } from "../components/InterviewCard";
import { theme } from "../lib/theme";
import { startRecording, type ActiveRecording } from "../lib/recorder";
import { api } from "../lib/api";
import { getProfile, saveProfile } from "../lib/storage";
import { enterDemoMode } from "../lib/demo";

const PROMPT =
  "Tell me about a place that mattered to you as a kid. Don't prepare. Just talk for about a minute.";

type Phase = "idle" | "recording" | "review" | "submitting";

export default function CalibrateScreen() {
  const params = useLocalSearchParams<{ recalibrate?: string }>();
  const isRecalibrate = params.recalibrate === "1";

  const [phase, setPhase] = useState<Phase>("idle");
  const width = useScreenWidth();
  const hello = useMemo(() => knitWord("Sona", 34, "k", "d"), []);
  const [transcript, setTranscript] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [live, setLive] = useState("");
  const recordingRef = useRef<ActiveRecording | null>(null);
  const recordingMetaRef = useRef<{
    durationSeconds: number;
    pauseSegments: Array<{ startSec: number; endSec: number }>;
    prosody?: import("@sona/shared").ProsodyMetrics;
    stitches?: string;
  } | null>(null);

  useEffect(() => {
    if (phase !== "recording") return;
    const start = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 250);
    return () => clearInterval(timer);
  }, [phase]);

  async function onStart() {
    try {
      setLive("");
      const rec = await startRecording({ onStitches: setLive });
      recordingRef.current = rec;
      setElapsed(0);
      setPhase("recording");
    } catch (err) {
      showError((err as Error).message);
    }
  }

  async function onStop() {
    const rec = recordingRef.current;
    if (!rec) return;
    try {
      const result = await rec.stop();
      recordingRef.current = null;
      setTranscript(result.transcript);
      recordingMetaRef.current = {
        durationSeconds: result.durationSeconds,
        pauseSegments: result.pauseSegments,
        prosody: result.prosody,
        stitches: result.stitches,
      };
      setPhase("review");
    } catch (err) {
      showError((err as Error).message);
    }
  }

  async function onSubmit() {
    if (!transcript.trim()) {
      showError("Need a transcript to calibrate.");
      return;
    }
    setPhase("submitting");
    try {
      const meta: NonNullable<typeof recordingMetaRef.current> = recordingMetaRef.current ?? {
        durationSeconds: Math.max(30, transcript.split(/\s+/).length / 2.5),
        pauseSegments: [],
      };
      const metrics = computeMetrics({
        transcript,
        durationSeconds: meta.durationSeconds,
        pauseSegments: meta.pauseSegments,
        prosody: meta.prosody,
      });
      const existing = await getProfile();
      const result = await api.calibrate({
        transcript,
        metrics,
        previousArchetype: existing?.archetypeName,
      });
      const baseline = baselineFromMetrics(metrics);
      const nextVersion = (existing?.version ?? 0) + 1;
      const profile: UserProfile = {
        version: nextVersion,
        archetypeName: result.archetypeName,
        archetypeDescription: result.archetypeDescription,
        growthEdges: result.growthEdges,
        baseline,
        stitches: meta.stitches,
        takesSinceCalibration: 0,
        lastCalibratedAt: new Date().toISOString(),
        history: [
          {
            version: nextVersion,
            archetypeName: result.archetypeName,
            baseline,
            createdAt: new Date().toISOString(),
          },
          ...(existing?.history ?? []),
        ].slice(0, 12),
      };
      await saveProfile(profile);
      router.replace("/");
    } catch (err) {
      showError((err as Error).message);
    }
  }

  function showError(msg: string) {
    if (Platform.OS === "web") window.alert(msg);
    else Alert.alert("Hmm", msg);
    if (phase === "submitting") setPhase("review");
    else if (phase === "recording") setPhase("idle");
  }

  async function onTryDemo() {
    await enterDemoMode();
    router.replace("/");
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      style={{ backgroundColor: theme.colors.bg }}
    >
      <View style={{ alignSelf: "center", marginTop: 0 }}>
        <Fabric rows={hello} width={width} label="The name Sona, knitted" />
      </View>
      <View style={styles.head}>
        <Text style={styles.eyebrow}>
          {isRecalibrate ? "Checking in again" : "Getting to know you"}
        </Text>
        <Text style={styles.title}>
          {isRecalibrate ? "Listen again." : "Sona knits your voice."}
        </Text>
        <Text style={styles.lede}>
          {isRecalibrate
            ? "Ten takes in. Let's hear how you sound now."
            : "Every half second you speak becomes a stitch. Its color is your pitch, and a pause leaves a gap. Speak flat and it comes out plain. Talk for a minute to cast on, and Sona coaches you from there."}
        </Text>
      </View>

      <View style={styles.promptCard}>
        <Text style={styles.promptEyebrow}>Talk about this</Text>
        <Text style={styles.promptText}>{PROMPT}</Text>
      </View>

      {phase === "idle" ? (
        <View style={styles.actions}>
          <Button title="Start recording" size="lg" onPress={onStart} />
          <Text style={styles.fineprint}>
            Your microphone will turn on. Take your time, and stop whenever you like.
          </Text>
          {!isRecalibrate ? <InterviewCard /> : null}
          {!isRecalibrate ? (
            <View style={styles.demoBox}>
              <View>
                <Text style={styles.demoTitle}>Just want to look around?</Text>
                <Text style={styles.demoBody}>
                  Skip calibration and explore the app with pre-loaded demo data.
                </Text>
              </View>
              <Pressable onPress={onTryDemo} style={styles.demoLink}>
                <Text style={styles.demoLinkText}>Try demo mode →</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}

      {phase === "recording" ? (
        <LiveKnit stitches={live} elapsed={elapsed} hint="Watch it grow. About a minute is plenty." onStop={onStop} />
      ) : null}

      {phase === "review" || phase === "submitting" ? (
        <View style={styles.review}>
          <Text style={styles.eyebrowSmall}>What I heard</Text>
          <TextInput
            value={transcript}
            onChangeText={setTranscript}
            multiline
            placeholder="(speech recognition will fill this in — you can edit)"
            placeholderTextColor={theme.colors.inkFaint}
            style={styles.textarea}
          />
          <Button
            size="lg"
            title={phase === "submitting" ? "Reading you…" : "Read me"}
            onPress={onSubmit}
            loading={phase === "submitting"}
            disabled={!transcript.trim()}
          />
          {phase === "review" ? (
            <Pressable onPress={onStart} style={styles.redo}>
              <Text style={styles.redoText}>← Record again</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

function baselineFromMetrics(m: SpeechMetrics) {
  const p = m.prosody;
  return {
    pitchMedianHz: p?.pitchMedianHz ?? 0,
    pitchRangeSemitones: p?.pitchRangeSemitones ?? 0,
    pitchVariation: p?.pitchVariation ?? 0,
    loudnessDynamics: p?.loudnessDynamics ?? 0,
    wordsPerMinute: m.wordsPerMinute,
    fillerRate: m.fillerCount / Math.max(m.durationSeconds / 60, 0.1),
  };
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 22,
    paddingTop: 0,
    paddingBottom: 60,
    gap: 24,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  head: {
    gap: 8,
  },
  eyebrow: {
    fontFamily: theme.font.label,
    fontSize: 13,
    color: theme.colors.inkFaint,
    fontWeight: "700",
  },
  eyebrowSmall: {
    fontFamily: theme.font.label,
    fontSize: 13,
    color: theme.colors.inkFaint,
    fontWeight: "700",
    marginBottom: 6,
  },
  title: {
    fontFamily: theme.font.display,
    color: theme.colors.ink,
    fontSize: 40,
    fontWeight: "700",
    lineHeight: 44,
  },
  lede: {
    fontFamily: theme.font.body,
    color: theme.colors.inkDim,
    fontSize: 15,
    lineHeight: 23,
    marginTop: 6,
  },
  promptCard: {
    paddingVertical: 16,
    borderTopWidth: 1.5,
    borderColor: theme.colors.ink,
  },
  promptEyebrow: {
    fontFamily: theme.font.label,
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.accent,
    marginBottom: 8,
  },
  promptText: {
    fontFamily: theme.font.display,
    fontSize: 18,
    lineHeight: 26,
    color: theme.colors.ink,
    fontWeight: "500",
  },
  actions: {
    gap: 12,
  },
  fineprint: {
    fontFamily: theme.font.body,
    color: theme.colors.inkFaint,
    fontSize: 13,
    textAlign: "center",
  },
  review: {
    gap: 12,
  },
  textarea: {
    fontFamily: theme.font.body,
    backgroundColor: theme.colors.bg,
    color: theme.colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    lineHeight: 20,
    minHeight: 160,
    borderWidth: 1,
    borderColor: theme.colors.ink,
    borderRadius: theme.radius.sm,
    textAlignVertical: "top",
  },
  redo: {
    alignSelf: "center",
    paddingVertical: 8,
  },
  redoText: {
    fontFamily: theme.font.body,
    fontSize: 13,
    color: theme.colors.inkDim,
  },
  demoBox: {
    marginTop: 16,
    paddingVertical: 16,
    borderTopWidth: 1.5,
    borderColor: theme.colors.ink,
    gap: 10,
  },
  demoTitle: {
    fontFamily: theme.font.display,
    fontSize: 14,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  demoBody: {
    fontFamily: theme.font.body,
    fontSize: 13,
    color: theme.colors.inkDim,
    marginTop: 2,
    lineHeight: 18,
  },
  demoLink: {
    alignSelf: "flex-start",
    paddingVertical: 4,
  },
  demoLinkText: {
    fontFamily: theme.font.body,
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.accent,
  },
});
