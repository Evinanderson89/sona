import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import type {
  Breakthrough,
  JournalEntry,
  UserProfile,
} from "@sona/shared";
import { Button } from "../../components/Button";
import { Scarf, StitchKey } from "../../components/Scarf";
import { InterviewCard } from "../../components/InterviewCard";
import { Thumbnail } from "../../components/Thumbnail";
import { theme } from "../../lib/theme";
import { api, type BudgetStatus } from "../../lib/api";
import { loadScarf, type Band } from "../../lib/scarf";
import {
  getProfile,
  listBreakthroughs,
  listJournal,
} from "../../lib/storage";
import { exitDemoMode, isDemoActive } from "../../lib/demo";

interface Clip {
  url: string;
  title: string;
  duration: string;
}

const LIBRARY: Clip[] = [
  { url: "https://www.youtube.com/watch?v=ZXsQAXx_ao0", title: "Shia LaBeouf — Just Do It", duration: "1:00" },
  { url: "https://www.youtube.com/watch?v=owGykVbfgUE", title: "Old Spice — The Man", duration: "0:32" },
  { url: "https://www.youtube.com/watch?v=_OBlgSz8sSM", title: "Charlie Bit My Finger", duration: "0:56" },
  { url: "https://www.youtube.com/watch?v=txqiwrbYGrs", title: "David After Dentist", duration: "1:58" },
  { url: "https://www.youtube.com/watch?v=wKbU8B-QVZk", title: "I Can't Believe You've Done This", duration: "0:23" },
  { url: "https://www.youtube.com/watch?v=2zfqw8nhUwA", title: "Apple — 1984", duration: "1:01" },
  { url: "https://www.youtube.com/watch?v=KgzQuE1pR1w", title: "Bill Hicks — It's Just A Ride", duration: "2:30" },
  { url: "https://www.youtube.com/watch?v=wupToqz1e2g", title: "Carl Sagan — Pale Blue Dot", duration: "3:30" },
];

const DRIFT_THRESHOLD = 10;

export default function ProfileScreen() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [breakthroughs, setBreakthroughs] = useState<Breakthrough[]>([]);
  const [loading, setLoading] = useState(true);
  const [bands, setBands] = useState<Band[]>([]);
  const [demo, setDemo] = useState(false);
  const [budget, setBudget] = useState<BudgetStatus | null>(null);

  const load = useCallback(async () => {
    const [p, j, b, d, s] = await Promise.all([
      getProfile(),
      listJournal(),
      listBreakthroughs(),
      isDemoActive(),
      loadScarf(),
    ]);
    setBands(s);
    setProfile(p);
    setJournal(j);
    setBreakthroughs(b);
    setDemo(d);
    setLoading(false);
    if (!p) router.replace("/calibrate");
    // Budget call is best-effort — API might be down
    api.budget().then(setBudget).catch(() => {});
  }, []);

  async function leaveDemo() {
    await exitDemoMode();
    setDemo(false);
    router.replace("/calibrate");
  }

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { load(); }, [load]);

  if (loading || !profile) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color={theme.colors.accent} />
      </View>
    );
  }

  const driftReady = profile.takesSinceCalibration >= DRIFT_THRESHOLD;
  const todayClip = pickClipForDate(new Date());
  const todayCue = profile.growthEdges[0] ?? "Open with an image, not a fact.";

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      style={{ backgroundColor: theme.colors.bg }}
    >
      <View style={styles.top}>
        {demo ? (
          <View style={styles.demoBar}>
            <Text style={styles.demoText}>Demo, with a sample voice</Text>
            <Pressable accessibilityRole="button" onPress={leaveDemo} style={styles.demoExit}>
              <Text style={[styles.demoText, styles.demoExitText]}>Leave demo</Text>
            </Pressable>
          </View>
        ) : null}
        <Text style={styles.cue}>{todayCue}</Text>
        <View style={styles.today}>
          <Thumbnail url={todayClip.url} duration={todayClip.duration} size="sm" />
          <Text style={styles.clip}>Try it while you describe {todayClip.title}.</Text>
        </View>
        <Button
          size="lg"
          title="Start today's row"
          onPress={() =>
            router.push({
              pathname: "/practice",
              params: { url: todayClip.url, constraint: todayCue },
            })
          }
        />
      </View>

      <Scarf bands={bands} />
      <View style={styles.key}>
        <StitchKey />
        <Text style={styles.keyNote}>
          {bands.length === 1 ? "One take so far" : `${bands.length} takes so far`}, newest at the
          needle. Tap one to see what you said.
        </Text>
      </View>

      <View style={styles.rest}>
      <InterviewCard />

      {driftReady ? (
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/calibrate",
              params: { recalibrate: "1" },
            })
          }
          style={({ hovered, pressed }: any) => [
            styles.drift,
            (hovered || pressed) && { borderColor: theme.colors.accent },
          ]}
        >
          <View style={styles.driftDot} />
          <View style={{ flex: 1 }}>
            <Text style={styles.driftLabel}>Recalibrate</Text>
            <Text style={styles.driftBody}>
              Ten takes in. Let's hear how you sound now.
            </Text>
          </View>
          <Text style={styles.driftArrow}>→</Text>
        </Pressable>
      ) : null}

      {/* SONIC FOOTPRINT */}
      <Section title={profile.archetypeName} subtitle={profile.archetypeDescription}>
        <View style={styles.footprint}>
          <Gauge
            label="Warmth"
            value={warmthScoreFromJournal(journal)}
            max={10}
            unit="/10"
            zone={[6, 10]}
          />
          <Gauge
            label="Pacing"
            value={profile.baseline.wordsPerMinute}
            max={220}
            unit="wpm"
            zone={[130, 150]}
          />
          <Gauge
            label="Expressiveness"
            value={profile.baseline.pitchRangeSemitones}
            max={16}
            unit="st"
            zone={[6, 14]}
          />
        </View>
      </Section>

      {/* BREAKTHROUGHS */}
      <Section title="Breakthroughs" subtitle="Little wins worth keeping">
        {breakthroughs.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              Nothing yet. Record a take and small wins will land here.
            </Text>
          </View>
        ) : (
          <View style={styles.btList}>
            {breakthroughs.slice(0, 5).map((b, i) => (
              <View key={b.takeId + b.type} style={[styles.bt, i === 0 && styles.btFirst]}>
                <View style={styles.btTagRow}>
                  <View style={styles.btTag}>
                    <Text style={styles.btTagText}>{b.type}</Text>
                  </View>
                  <Text style={styles.btDate}>{formatDate(b.createdAt)}</Text>
                </View>
                <Text style={styles.btTitle}>{b.title}</Text>
                <Text style={styles.btDetail}>{b.detail}</Text>
              </View>
            ))}
          </View>
        )}
      </Section>

      {/* LIBRARY */}
      <Section title="Library" subtitle="All clips">
        <View style={styles.libList}>
          {LIBRARY.map((c) => (
            <Pressable
              key={c.url}
              onPress={() =>
                router.push({ pathname: "/practice", params: { url: c.url } })
              }
              style={({ hovered, pressed }: any) => [
                styles.libRow,
                (hovered || pressed) && { backgroundColor: theme.colors.surfaceAlt },
              ]}
            >
              <Thumbnail url={c.url} duration={c.duration} size="sm" />
              <Text style={styles.libTitle} numberOfLines={1}>
                {c.title}
              </Text>
              <Text style={styles.libArrow}>→</Text>
            </Pressable>
          ))}
        </View>
      </Section>

      <Section title="Working on" subtitle="Three gentle nudges, just for you">
        {profile.growthEdges.map((edge, i) => (
          <View key={i} style={styles.edge}>
            <Text style={styles.edgeNum}>{String(i + 1).padStart(2, "0")}</Text>
            <Text style={styles.edgeText}>{edge}</Text>
          </View>
        ))}
      </Section>

      {budget ? <BudgetFooter budget={budget} /> : null}
      </View>
    </ScrollView>
  );
}

function BudgetFooter({ budget }: { budget: BudgetStatus }) {
  const pct = Math.min(1, budget.spent / Math.max(budget.cap, 0.01));
  const warn = pct >= 0.8;
  const blocked = !budget.ok;
  return (
    <View style={styles.budget}>
      <View style={styles.budgetHead}>
        <Text style={styles.budgetLabel}>Claude spend</Text>
        <Text
          style={[
            styles.budgetValue,
            blocked && { color: theme.colors.danger },
            !blocked && warn && { color: theme.colors.accent },
          ]}
        >
          ${budget.spent.toFixed(2)} / ${budget.cap.toFixed(2)}
        </Text>
      </View>
      <View style={styles.budgetTrack}>
        <View
          style={[
            styles.budgetFill,
            {
              width: `${pct * 100}%`,
              backgroundColor: blocked
                ? theme.colors.danger
                : warn
                  ? theme.colors.accent
                  : theme.colors.inkFaint,
            },
          ]}
        />
      </View>
      <Text style={styles.budgetMeta}>
        {budget.callCount} calls · {blocked ? "cap reached, API refusing new calls" : `$${budget.remaining.toFixed(2)} remaining`}
      </Text>
    </View>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Gauge({
  label,
  value,
  max,
  unit,
  zone,
}: {
  label: string;
  value: number;
  max: number;
  unit: string;
  zone?: [number, number];
}) {
  const pct = Math.min(1, Math.max(0, value / max));
  const zoneStart = zone ? (zone[0] / max) * 100 : null;
  const zoneEnd = zone ? (zone[1] / max) * 100 : null;
  const inZone = zone ? value >= zone[0] && value <= zone[1] : false;
  return (
    <View style={styles.gauge}>
      <View style={styles.gaugeHead}>
        <Text style={styles.gaugeLabel}>{label}</Text>
        <Text style={styles.gaugeValue}>
          {Number.isFinite(value) ? value.toFixed(value < 10 ? 1 : 0) : "—"}
          <Text style={styles.gaugeUnit}>{unit}</Text>
        </Text>
      </View>
      <View style={styles.gaugeTrack}>
        {zoneStart !== null && zoneEnd !== null ? (
          <View
            style={[
              styles.gaugeZone,
              {
                left: `${zoneStart}%`,
                width: `${zoneEnd - zoneStart}%`,
              },
            ]}
          />
        ) : null}
        <View style={[styles.gaugeFill, { width: `${pct * 100}%` }]} />
        <View style={[styles.gaugePointer, { left: `${pct * 100}%` }]} />
      </View>
      <Text style={styles.gaugeMeta}>
        {zone ? (inZone ? "in zone" : `zone ${zone[0]}–${zone[1]} ${unit}`) : ""}
      </Text>
    </View>
  );
}

function warmthScoreFromJournal(journal: JournalEntry[]) {
  if (journal.length === 0) return 0;
  const last = journal.slice(0, 5);
  return (
    last.reduce((sum, e) => sum + (e.feedback.warmthScore || 0), 0) / last.length
  );
}

function pickClipForDate(d: Date): Clip {
  const dayKey = Math.floor(d.getTime() / (1000 * 60 * 60 * 24));
  return LIBRARY[dayKey % LIBRARY.length];
}

function shortDate(iso: string) {
  const d = new Date(iso);
  const diff = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (diff <= 0) return "today";
  if (diff === 1) return "1d ago";
  if (diff < 7) return `${diff}d ago`;
  if (diff < 30) return `${Math.floor(diff / 7)}w ago`;
  return `${Math.floor(diff / 30)}mo ago`;
}

function formatDate(iso: string) {
  return shortDate(iso);
}

const styles = StyleSheet.create({
  container: { backgroundColor: theme.colors.sun },
  top: { padding: 22, paddingTop: 26, paddingBottom: 30, gap: 18, maxWidth: 720, width: "100%", alignSelf: "center" },
  demoBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  demoText: { fontFamily: theme.font.body, fontSize: 14, color: theme.colors.ink },
  demoExit: { paddingVertical: 10 },
  demoExitText: { fontWeight: "700", textDecorationLine: "underline" },
  cue: {
    fontFamily: theme.font.display,
    fontSize: 38,
    lineHeight: 41,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: theme.colors.ink,
  },
  today: { flexDirection: "row", alignItems: "center", gap: 12 },
  clip: { flex: 1, fontFamily: theme.font.body, fontSize: 16, lineHeight: 22, color: theme.colors.ink },
  key: { padding: 22, paddingTop: 10, gap: 8, maxWidth: 720, width: "100%", alignSelf: "center" },
  keyNote: { fontFamily: theme.font.body, fontSize: 15, lineHeight: 21, color: theme.colors.ink },
  rest: {
    backgroundColor: theme.colors.bg,
    paddingHorizontal: 22,
    paddingTop: 36,
    paddingBottom: 80,
    gap: 40,
    width: "100%",
    maxWidth: 764,
    alignSelf: "center",
  },
  boot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.bg,
  },
  drift: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.accentMuted,
  },
  driftDot: {
    width: 8,
    height: 8,
    borderRadius: 10,
    backgroundColor: theme.colors.accent,
  },
  driftLabel: {
    fontFamily: theme.font.display,
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  driftBody: {
    fontFamily: theme.font.body,
    fontSize: 13,
    color: theme.colors.inkDim,
    marginTop: 2,
  },
  driftArrow: {
    fontFamily: theme.font.body,
    fontSize: 18,
    color: theme.colors.accent,
  },
  section: {
    gap: 14,
  },
  sectionHead: {
    gap: 2,
  },
  sectionTitle: {
    fontFamily: theme.font.display,
    color: theme.colors.ink,
    fontSize: 22,
    fontWeight: "700",
  },
  sectionSub: {
    fontFamily: theme.font.body,
    color: theme.colors.inkDim,
    fontSize: 13,
  },
  footprint: {
    gap: 16,
    paddingVertical: 16,
    borderTopWidth: 1.5,
    borderColor: theme.colors.ink,
  },
  gauge: {
    gap: 6,
  },
  gaugeHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  gaugeLabel: {
    fontFamily: theme.font.body,
    fontSize: 13,
    color: theme.colors.ink,
    fontWeight: "500",
  },
  gaugeValue: {
    fontFamily: theme.font.label,
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  gaugeUnit: {
    fontFamily: theme.font.label,
    fontSize: 13,
    color: theme.colors.inkFaint,
    fontWeight: "500",
    marginLeft: 2,
  },
  gaugeTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.surfaceHi,
    position: "relative",
    overflow: "hidden",
  },
  gaugeZone: {
    position: "absolute",
    top: 0,
    bottom: 0,
    backgroundColor: "#FFC933",
  },
  gaugeFill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: theme.colors.accent,
    opacity: 0.7,
  },
  gaugePointer: {
    position: "absolute",
    top: -2,
    bottom: -2,
    width: 2,
    backgroundColor: theme.colors.ink,
    marginLeft: -1,
    borderRadius: 1,
  },
  gaugeMeta: {
    fontFamily: theme.font.label,
    fontSize: 13,
    color: theme.colors.inkFaint,
  },
  empty: {
    paddingVertical: 16,
    borderTopWidth: 1.5,
    borderColor: theme.colors.ink,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: theme.font.body,
    color: theme.colors.inkDim,
    fontSize: 14,
    textAlign: "center",
  },
  btList: {
    borderTopWidth: 1.5,
    borderColor: theme.colors.ink,
  },
  bt: {
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: 6,
  },
  btFirst: {
    borderTopWidth: 0,
  },
  btTagRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  btTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: theme.colors.accentMuted,
  },
  btTagText: {
    fontFamily: theme.font.label,
    fontSize: 13,
    color: theme.colors.accent,
    fontWeight: "700",
  },
  btDate: {
    fontFamily: theme.font.label,
    fontSize: 13,
    color: theme.colors.inkFaint,
  },
  btTitle: {
    fontFamily: theme.font.display,
    fontSize: 16,
    color: theme.colors.ink,
    fontWeight: "700",
  },
  btDetail: {
    fontFamily: theme.font.body,
    fontSize: 13,
    color: theme.colors.inkDim,
    lineHeight: 19,
  },
  libList: {
    borderTopWidth: 1.5,
    borderColor: theme.colors.ink,
  },
  libRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  libTitle: {
    flex: 1,
    fontFamily: theme.font.body,
    fontSize: 14,
    color: theme.colors.ink,
    fontWeight: "500",
  },
  libArrow: {
    fontFamily: theme.font.body,
    fontSize: 16,
    color: theme.colors.inkFaint,
  },
  edge: {
    flexDirection: "row",
    gap: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  edgeNum: {
    fontFamily: theme.font.label,
    fontSize: 13,
    color: theme.colors.accent,
    fontWeight: "700",
    width: 24,
    paddingTop: 2,
  },
  edgeText: {
    flex: 1,
    fontFamily: theme.font.display,
    fontSize: 16,
    lineHeight: 22,
    color: theme.colors.ink,
    fontWeight: "500",
  },
  budget: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: 8,
  },
  budgetHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  budgetLabel: {
    fontFamily: theme.font.label,
    fontSize: 13,
    color: theme.colors.inkFaint,
    fontWeight: "700",
  },
  budgetValue: {
    fontFamily: theme.font.label,
    fontSize: 13,
    color: theme.colors.inkDim,
    fontWeight: "700",
  },
  budgetTrack: {
    height: 3,
    borderRadius: 1.5,
    backgroundColor: theme.colors.surface,
    overflow: "hidden",
  },
  budgetFill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
  },
  budgetMeta: {
    fontFamily: theme.font.body,
    fontSize: 13,
    color: theme.colors.inkFaint,
  },
});
