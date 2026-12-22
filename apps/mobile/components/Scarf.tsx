import { memo, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { toRows } from "@sona/shared";
import type { Band } from "../lib/scarf";
import { theme } from "../lib/theme";
import { YARN, Fabric, Fringe, Needle, useColumns, useScreenWidth } from "./Fabric";

export function Scarf({ bands }: { bands: Band[] }) {
  const width = useScreenWidth();
  const cols = useColumns(width);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View style={{ width }}>
      <Needle width={width} />
      {bands.map((b) => (
        <BandRow
          key={b.id}
          band={b}
          width={width}
          cols={cols}
          open={open === b.id}
          onPress={() => setOpen(open === b.id ? null : b.id)}
        />
      ))}
      <Fringe width={width} cols={cols} />
    </View>
  );
}

const BandRow = memo(function BandRow({
  band,
  width,
  cols,
  open,
  onPress,
}: {
  band: Band;
  width: number;
  cols: number;
  open: boolean;
  onPress: () => void;
}) {
  const rows = useMemo(() => {
    // Newest stitches nearest the needle. No voice recorded: plain undyed yarn.
    const voice = band.stitches ? toRows(band.stitches, cols).reverse() : ["w".repeat(cols)];
    return [...voice, "k".repeat(cols)];
  }, [band.stitches, cols]);
  const when = new Date(band.date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${when}: ${band.title}`}
      >
        <Fabric rows={rows} width={width} label={`Your voice, ${when}`} />
      </Pressable>
      {open ? (
        <View style={styles.note}>
          <Text style={styles.when}>
            {when}
            {band.stitches ? "" : " · typed or recorded before knitting, so no color"}
          </Text>
          <Text style={styles.title}>{band.title}</Text>
          {band.said ? <Text style={styles.said}>{band.said}</Text> : null}
        </View>
      ) : null}
    </>
  );
});

// How to read it. Small, and in the same yarn.
export function StitchKey() {
  return (
    <View style={styles.key}>
      <Text style={styles.keyText}>Low</Text>
      {[..."abcdefg"].map((c) => (
        <View key={c} style={{ width: 16, height: 16, backgroundColor: YARN[c][0] }} />
      ))}
      <Text style={styles.keyText}>High</Text>
      <Text style={[styles.keyText, { marginLeft: 10 }]}>A gap is a pause</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { backgroundColor: theme.colors.ink, paddingHorizontal: 22, paddingVertical: 18, gap: 6 },
  when: { fontFamily: theme.font.body, fontSize: 14, color: "#C9C5F7" },
  title: { fontFamily: theme.font.display, fontSize: 20, lineHeight: 25, fontWeight: "700", color: "#FFFFFF" },
  said: { fontFamily: theme.font.body, fontSize: 15, lineHeight: 22, color: "#FFFFFF", maxWidth: 680 },
  key: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4 },
  keyText: { fontFamily: theme.font.body, fontSize: 14, color: theme.colors.ink, marginHorizontal: 4 },
});
