import { Platform } from "react-native";

export const theme = {
  colors: {
    bg: "#24372F",
    surface: "#2E4539",
    surfaceAlt: "#385244",
    surfaceHi: "#456252",
    border: "#3F5B4C",
    borderHi: "#5F7F6C",
    ink: "#FDF3DF",
    inkDim: "#D3DCC9",
    inkFaint: "#AABBA9",
    accent: "#F7CD7F",
    accentDeep: "#FFDD9C",
    accentMuted: "rgba(247, 205, 127, 0.14)",
    danger: "#F4AFA3",
    good: "#B5DBA0",
    onAccent: "#3A2A12",
    videoBg: "#000000",
    // Compatibility aliases for older screens
    rule: "#3F5B4C",
    ruleSoft: "#385244",
    text: "#FDF3DF",
    textDim: "#D3DCC9",
    accentDim: "#FFDD9C",
    onInk: "#FDF3DF",
  },
  radius: {
    none: 0,
    sm: 14,
    md: 22,
    lg: 28,
  },
  font: {
    display: Platform.select({
      ios: "System",
      android: "sans-serif-medium",
      default: 'Nunito, ui-rounded, "SF Pro Rounded", system-ui, sans-serif',
    })!,
    body: Platform.select({
      ios: "System",
      android: "sans-serif",
      default: 'Nunito, ui-rounded, "SF Pro Rounded", system-ui, sans-serif',
    })!,
    // Numbers and small labels. Same family: monospace made it feel like a console.
    label: Platform.select({
      ios: "System",
      android: "sans-serif",
      default: 'Nunito, ui-rounded, "SF Pro Rounded", system-ui, sans-serif',
    })!,
  },
  spacing: (n: number) => n * 4,
} as const;

export type Theme = typeof theme;
