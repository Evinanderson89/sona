import { useMemo, useState } from "react";
import { View } from "react-native";
import { toRows } from "@sona/shared";
import { Fabric } from "./Fabric";

// One take as a piece of fabric. Its length is how long you spoke.
export function Swatch({ stitches, label, cols = 24 }: { stitches?: string; label: string; cols?: number }) {
  const [width, setWidth] = useState(0);
  const rows = useMemo(() => toRows(stitches ?? "", cols), [stitches, cols]);
  if (!stitches) return null;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ width: "100%" }}>
      {width ? <Fabric rows={rows} width={width} label={label} /> : null}
    </View>
  );
}
