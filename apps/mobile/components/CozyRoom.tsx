import { View } from "react-native";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { theme } from "../lib/theme";

// A reading corner. The lamp is always on; the window follows the clock.
export function CozyRoom({ height = 220 }: { height?: number }) {
  const hour = new Date().getHours();
  const night = hour < 6 || hour >= 18;
  const sky = night ? ["#26406B", "#7B6A9B"] : ["#9CC9D8", "#F6DDB4"];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="A lamp-lit reading corner with an armchair, a mug and a sleeping cat"
      style={{ height, borderRadius: theme.radius.lg, overflow: "hidden" }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 680 260" preserveAspectRatio="xMidYMax slice">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky[0]} />
            <Stop offset="1" stopColor={sky[1]} />
          </LinearGradient>
          <RadialGradient id="glow" cx="470" cy="92" r="230" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFDf94" stopOpacity="0.6" />
            <Stop offset="0.45" stopColor="#F5C977" stopOpacity="0.2" />
            <Stop offset="1" stopColor="#F5C977" stopOpacity="0" />
          </RadialGradient>
          <ClipPath id="pane">
            <Rect x="186" y="26" width="120" height="132" rx="8" />
          </ClipPath>
        </Defs>

        {/* wall and floor */}
        <Rect width="680" height="260" fill="#3A5748" />
        <Rect y="212" width="680" height="48" fill="#7A5140" />
        <Rect y="208" width="680" height="7" fill="#2B4337" />

        {/* window */}
        <Rect x="178" y="18" width="136" height="148" rx="12" fill="#8C5F49" />
        <G clipPath="url(#pane)">
          <Rect x="186" y="26" width="120" height="132" fill="url(#sky)" />
          {night ? (
            <>
              <Circle cx="274" cy="54" r="13" fill="#FFF0C9" />
              <Circle cx="280" cy="50" r="11" fill="#385080" />
              {[
                [204, 44],
                [226, 66],
                [212, 88],
                [252, 82],
                [292, 88],
              ].map(([x, y]) => (
                <Circle key={x} cx={x} cy={y} r="1.6" fill="#FFF0C9" />
              ))}
            </>
          ) : (
            <Circle cx="272" cy="62" r="15" fill="#FFF3D0" />
          )}
          <Path d="M186 132q32-26 62-8t58-8v42H186z" fill={night ? "#35506A" : "#8FB08A"} />
          <Path d="M186 146q44-20 120-2v14H186z" fill={night ? "#294057" : "#6E9672"} />
        </G>
        <Path d="M246 26v132M186 92h120" stroke="#8C5F49" strokeWidth="6" />
        <Rect x="168" y="162" width="156" height="11" rx="5" fill="#A87458" />
        {/* curtains */}
        <Path d="M160 12h48c0 54-8 92-34 146h-14z" fill="#D98F86" />
        <Path d="M180 12c0 50-4 96-14 146h-6V12z" fill="#C2776F" />
        <Path d="M332 12h-48c0 54 8 92 34 146h14z" fill="#D98F86" />
        <Path d="M312 12c0 50 4 96 14 146h6V12z" fill="#C2776F" />
        <Rect x="148" y="7" width="196" height="8" rx="4" fill="#A87458" />

        {/* rug */}
        <Ellipse cx="386" cy="240" rx="206" ry="17" fill="#D98F86" />
        <Ellipse cx="386" cy="240" rx="178" ry="12" fill="#F0C2A8" />

        {/* lamp */}
        <Path d="M470 108v124" stroke="#5B3B30" strokeWidth="6" />
        <Ellipse cx="470" cy="233" rx="26" ry="6" fill="#5B3B30" />
        <Path d="M446 58h48l20 54h-88z" fill="#F9D58A" />
        <Path d="M480 58h14l20 54h-24z" fill="#EDBB66" />

        {/* armchair */}
        <Path d="M348 224v14M438 224v14" stroke="#5B3B30" strokeWidth="9" strokeLinecap="round" />
        <Rect x="344" y="104" width="98" height="104" rx="30" fill="#B8655E" />
        <Rect x="326" y="152" width="134" height="74" rx="24" fill="#C97A70" />
        <Rect x="350" y="160" width="86" height="34" rx="14" fill="#DC9A8C" />
        <Path d="M436 168q0-16 12-16t12 16v34q0 24-24 24z" fill="#B8655E" />
        {/* blanket */}
        <Path d="M332 150q22-9 42 0l6 62q-26 9-54 0z" fill="#F3E2B8" />
        <Path d="M331 170q24 8 46 0M329 190q26 8 49 0" stroke="#D9B871" strokeWidth="4" fill="none" />

        {/* side table and mug */}
        <Path d="M538 186l-9 50M588 186l9 50" stroke="#5B3B30" strokeWidth="6" strokeLinecap="round" />
        <Rect x="516" y="178" width="94" height="10" rx="5" fill="#A87458" />
        <Rect x="526" y="168" width="44" height="10" rx="3" fill="#7F9FA8" />
        <Rect x="530" y="159" width="38" height="9" rx="3" fill="#E9B65F" />
        <Path d="M604 156q13 0 13 9t-14 9" stroke="#F7EAD0" strokeWidth="4" fill="none" />
        <Path d="M580 150h26v20q0 8-8 8h-10q-8 0-8-8z" fill="#F7EAD0" />
        <Path
          d="M588 142q-6-8 0-15t0-15M599 142q-6-8 0-15t0-15"
          stroke="#F7EAD0"
          strokeOpacity="0.55"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />

        {/* cat, asleep on the rug */}
        <Path d="M222 236q-6-34 34-34 42 0 44 34z" fill="#E9A764" />
        <Path d="M298 234q-34 8-64 0" stroke="#CF8A48" strokeWidth="9" strokeLinecap="round" fill="none" />
        <Path d="M222 214l3-15 10 8h10l10-8 3 15q0 16-18 16t-18-16z" fill="#F0B677" />
        <Path d="M230 218q3 3 6 0M244 218q3 3 6 0" stroke="#5B3B30" strokeWidth="2" strokeLinecap="round" fill="none" />
        <Path d="M264 204l3 9M276 205l2 9" stroke="#CF8A48" strokeWidth="4" strokeLinecap="round" />

        {/* plant */}
        <Path d="M88 172C54 160 44 126 52 104c24 8 36 36 36 68zM90 172c-8-40 2-74 20-90 16 28 8 66-20 90zM92 172c10-30 30-44 52-44 0 26-22 44-52 44z" fill="#7FA77C" />
        <Path d="M62 172h56l-8 56q-20 5-40 0z" fill="#E9B65F" />
        <Path d="M96 172h22l-8 56q-8 2-14 2z" fill="#D29C46" />

        <Rect width="680" height="260" fill="url(#glow)" />
      </Svg>
    </View>
  );
}
