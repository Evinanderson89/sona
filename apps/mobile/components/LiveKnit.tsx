import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { toRows } from "@sona/shared";
import { theme } from "../lib/theme";
import { Button } from "./Button";
import { Fabric, Needle } from "./Fabric";

const COLS = 24;

// What you see while you talk: the take growing on the needle, newest row on top.
export function LiveKnit({
  stitches,
  elapsed,
  hint,
  warning,
  onStop,
  stopping,
}: {
  stitches: string;
  elapsed: number;
  hint: string;
  warning?: string;
  onStop: () => void;
  stopping?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const rows = useMemo(() => [...toRows(stitches, COLS, "y").reverse(), "k".repeat(COLS)], [stitches]);
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.time}>
          {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
        </Text>
        <Button title="Stop" variant="danger" onPress={onStop} loading={stopping} />
      </View>
      <Text style={[styles.hint, warning ? { color: theme.colors.danger } : null]} accessibilityLiveRegion="polite">
        {warning ?? hint}
      </Text>
      <View style={styles.work} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width ? <Needle width={width} /> : null}
        {width ? (
          <Fabric rows={rows} width={width} label="Your voice, being knitted as you speak" />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: theme.colors.sun, padding: 18, gap: 10 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  time: {
    fontFamily: theme.font.display,
    fontSize: 44,
    fontWeight: "800",
    color: theme.colors.ink,
    fontVariant: ["tabular-nums"],
  },
  hint: { fontFamily: theme.font.body, fontSize: 15, lineHeight: 21, color: theme.colors.ink },
  work: { minHeight: 150 },
});
