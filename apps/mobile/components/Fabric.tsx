import { memo, useMemo } from "react";
import { View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { theme } from "../lib/theme";

// Each yarn has a lit left leg and a shaded right leg.
export const YARN: Record<string, [string, string]> = {
  a: ["#12A08A", "#0B8372"],
  b: ["#4259E8", "#3142BE"],
  c: ["#9C96F2", "#7F78DB"],
  d: ["#FAB9D3", "#EE9CBE"],
  e: ["#FF8F70", "#EE7453"],
  f: ["#EE4327", "#CB3018"],
  g: ["#FFF7E6", "#F0DFBF"],
  w: ["#D9D4E4", "#C6C0D5"],
  k: ["#2B2583", "#1E1A5E"],
  y: ["#FFD04F", "#F0B92E"],
};
const W = 10;
const H = 8;

// Screen width in stitches: chunky on a phone, still readable on a desktop.
export function useColumns(width: number): number {
  return width < 640 ? 30 : 60;
}

export const Fabric = memo(function Fabric({
  rows,
  width,
  label,
  backing = "#15113F",
}: {
  rows: string[];
  width: number;
  label: string;
  backing?: string;
}) {
  const cols = rows[0]?.length ?? 0;
  // One path per yarn and leg keeps thousands of stitches cheap to draw.
  const paths = useMemo(() => {
    const legs: Record<string, [string, string]> = {};
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const yarn = row[x];
        if (!YARN[yarn]) continue;
        const leg = (legs[yarn] ??= ["", ""]);
        leg[0] += `M${x * W + 2.1} ${y * H - 0.6}l2.2 8.2`;
        leg[1] += `M${x * W + 7.9} ${y * H - 0.6}l-2.2 8.2`;
      }
    });
    return Object.entries(legs);
  }, [rows]);
  if (!cols) return null;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      // Whole pixels, so stacked bands meet without a hairline.
      style={{ width, height: Math.round((width * rows.length * H) / (cols * W)) }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${cols * W} ${rows.length * H}`} preserveAspectRatio="none">
        <Rect width={cols * W} height={rows.length * H} fill={backing} />
        {paths.map(([yarn, legs]) =>
          legs.map((d, i) => (
            <Path
              key={yarn + i}
              d={d}
              stroke={YARN[yarn][i]}
              strokeWidth={4.7}
              strokeLinecap="round"
              fill="none"
            />
          )),
        )}
      </Svg>
    </View>
  );
});

export function Needle({ width }: { width: number }) {
  const h = 26;
  return (
    <View style={{ height: h, marginBottom: -7, zIndex: 1 }} aria-hidden>
      <Svg width={width} height={h}>
        <Path d={`M22 13H${width - 34}L${width - 6} 13`} stroke={theme.colors.accent} strokeWidth={9} strokeLinecap="round" />
        <Path d={`M22 10.5H${width - 34}`} stroke="#FF8F70" strokeWidth={2} strokeLinecap="round" />
        <Circle cx={15} cy={13} r={11} fill="#1E1A5E" />
        <Circle cx={12} cy={9.5} r={3} fill="#4259E8" />
      </Svg>
    </View>
  );
}

export function Fringe({ width, cols }: { width: number; cols: number }) {
  const step = width / (cols / 2);
  let d = "";
  for (let i = 0; i < cols / 2; i++) {
    const x = step * (i + 0.5);
    const sway = ((i * 7) % 5) - 2;
    d += `M${x} -4q${sway} 18 ${sway * 1.6} ${34 + ((i * 5) % 7)}`;
  }
  return (
    <View style={{ height: 48 }} aria-hidden>
      <Svg width={width} height={48}>
        <Path d={d} stroke="#1E1A5E" strokeWidth={Math.min(5, step * 0.3)} strokeLinecap="round" fill="none" />
      </Svg>
    </View>
  );
}

export function useScreenWidth() {
  return useWindowDimensions().width;
}
