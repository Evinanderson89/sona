import { View, StyleSheet, ViewStyle } from "react-native";
import { theme } from "../lib/theme";

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
  variant?: "default" | "raised" | "outline";
}

export function Card({ children, style, variant = "default" }: Props) {
  return (
    <View
      style={[
        styles.card,
        variant === "default" && styles.default,
        variant === "raised" && styles.raised,
        variant === "outline" && styles.outline,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 18, borderTopWidth: 1.5, borderColor: theme.colors.ink },
  default: {},
  raised: {},
  outline: {},
});
