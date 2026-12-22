import { createElement, useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  compareRatings,
  type InterviewAnswer,
  type RedoVerdict,
} from "@sona/shared";
import { loadAudio } from "../lib/audio";
import { theme } from "../lib/theme";

export function DateField({
  value,
  onChange,
  min,
}: {
  value: string;
  onChange: (v: string) => void;
  min: string;
}) {
  if (Platform.OS === "web") {
    return createElement("input", {
      type: "date",
      value,
      min,
      "aria-label": "Interview date",
      onChange: (e: { target: { value: string } }) => onChange(e.target.value),
      style: {
        ...StyleSheet.flatten(ui.input),
        padding: "12px 14px",
        borderStyle: "solid",
        colorScheme: "dark",
        boxSizing: "border-box",
        width: "100%",
      },
    });
  }
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder="YYYY-MM-DD"
      placeholderTextColor={theme.colors.inkFaint}
      style={ui.input}
      accessibilityLabel="Interview date"
    />
  );
}

export function PlayButton({ id, label }: { id: string; label: string }) {
  const [state, setState] = useState<"idle" | "playing" | "missing">("idle");
  const playing = useRef<{ el: HTMLAudioElement; url: string } | null>(null);

  function stop() {
    if (!playing.current) return;
    playing.current.el.pause();
    URL.revokeObjectURL(playing.current.url);
    playing.current = null;
  }
  useEffect(() => stop, []);

  async function toggle() {
    if (playing.current) {
      stop();
      setState("idle");
      return;
    }
    const blob = await loadAudio(id);
    if (!blob) return setState("missing");
    const url = URL.createObjectURL(blob);
    const el = new window.Audio(url);
    playing.current = { el, url };
    el.onended = () => {
      stop();
      setState("idle");
    };
    try {
      await el.play();
      setState("playing");
    } catch {
      stop();
      setState("missing");
    }
  }

  if (state === "missing")
    return <Text style={ui.small}>Recording isn't available</Text>;
  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={`${state === "playing" ? "Stop" : "Play"} ${label}`}
      style={ui.play}
    >
      <Text style={ui.link}>{state === "playing" ? "■ Stop" : "▶ Listen"}</Text>
    </Pressable>
  );
}

export function Comparison({
  before,
  after,
  verdict,
}: {
  before: InterviewAnswer;
  after: InterviewAnswer;
  verdict: RedoVerdict;
}) {
  const wide = useWindowDimensions().width >= 640;
  const rows = compareRatings(before.rating, after.rating).map((r) => ({
    label: r.label,
    from: String(r.before),
    to: String(r.after),
    diff: r.after - r.before,
  }));
  if (before.metrics && after.metrics) {
    const rate = (a: InterviewAnswer) =>
      a.metrics!.fillerCount / Math.max(a.metrics!.durationSeconds / 60, 0.1);
    rows.push({
      label: "Fillers / min",
      from: rate(before).toFixed(1),
      to: rate(after).toFixed(1),
      diff: Math.round((rate(before) - rate(after)) * 10) / 10,
    });
  }
  return (
    <View style={{ gap: 14 }}>
      <Text style={ui.question}>{before.question}</Text>
      <View style={ui.callout}>
        <Text style={ui.eyebrowAccent}>
          {verdict.fixLanded ? "THE FIX LANDED" : "NOT THERE YET"}
        </Text>
        <Text style={ui.body}>{verdict.whatChanged}</Text>
      </View>
      <View>
        {rows.map((r) => (
          <View key={r.label} style={ui.compareRow}>
            <Text style={[ui.small, { flex: 1 }]}>{r.label}</Text>
            <Text style={ui.compareValue}>
              {r.from} → {r.to}
            </Text>
            <Text
              style={[
                ui.compareTag,
                r.diff > 0 && { color: theme.colors.good },
                r.diff < 0 && { color: theme.colors.danger },
              ]}
            >
              {r.diff > 0 ? "better" : r.diff < 0 ? "worse" : "same"}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: wide ? "row" : "column", gap: 10 }}>
        {(
          [
            ["First attempt", before],
            ["Second attempt", after],
          ] as const
        ).map(([label, a]) => (
          <View key={label} style={[ui.card, wide && { flex: 1 }]}>
            <Text style={ui.eyebrow}>{label}</Text>
            <Text style={ui.quote}>{a.transcript}</Text>
            {a.hasAudio ? <PlayButton id={a.id} label={label.toLowerCase()} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

export const ui = StyleSheet.create({
  container: {
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 60,
    gap: 22,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  group: { gap: 10 },
  eyebrow: {
    fontFamily: theme.font.mono,
    fontSize: 11,
    color: theme.colors.inkDim,
    letterSpacing: 1.2,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  eyebrowAccent: {
    fontFamily: theme.font.mono,
    fontSize: 11,
    color: theme.colors.accent,
    letterSpacing: 1.2,
    fontWeight: "700",
  },
  title: {
    fontFamily: theme.font.display,
    color: theme.colors.ink,
    fontSize: 32,
    fontWeight: "600",
    letterSpacing: -0.8,
  },
  heading: {
    fontFamily: theme.font.display,
    color: theme.colors.ink,
    fontSize: 20,
    fontWeight: "600",
    letterSpacing: -0.4,
  },
  question: {
    fontFamily: theme.font.display,
    fontSize: 22,
    lineHeight: 30,
    color: theme.colors.ink,
    fontWeight: "500",
    letterSpacing: -0.4,
  },
  body: {
    fontFamily: theme.font.body,
    color: theme.colors.ink,
    fontSize: 15,
    lineHeight: 22,
  },
  dim: {
    fontFamily: theme.font.body,
    color: theme.colors.inkDim,
    fontSize: 14,
    lineHeight: 21,
  },
  small: {
    fontFamily: theme.font.body,
    color: theme.colors.inkDim,
    fontSize: 13,
    lineHeight: 19,
  },
  quote: {
    fontFamily: theme.font.body,
    color: theme.colors.inkDim,
    fontSize: 14,
    lineHeight: 21,
  },
  link: {
    fontFamily: theme.font.body,
    color: theme.colors.accent,
    fontSize: 14,
    fontWeight: "600",
  },
  error: {
    fontFamily: theme.font.body,
    color: theme.colors.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  card: {
    padding: 16,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 8,
  },
  callout: {
    padding: 16,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accentMuted,
    gap: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  input: {
    fontFamily: theme.font.body,
    backgroundColor: theme.colors.surface,
    color: theme.colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
  },
  textarea: { minHeight: 120, lineHeight: 22, textAlignVertical: "top" },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  chipOn: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentMuted,
  },
  play: { alignSelf: "flex-start", paddingVertical: 8 },
  compareRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  compareValue: {
    fontFamily: theme.font.mono,
    color: theme.colors.ink,
    fontSize: 14,
  },
  compareTag: {
    fontFamily: theme.font.body,
    color: theme.colors.inkDim,
    fontSize: 13,
    width: 48,
    textAlign: "right",
  },
});
