import { Platform } from "react-native";

export const theme = {
  colors: {
    bg: "#FFFFFF",
    surface: "#FDE6EE",
    surfaceAlt: "#FAD6E3",
    surfaceHi: "#F6C5D7",
    border: "#F3C3D5",
    borderHi: "#1E1A5E",
    ink: "#1E1A5E",
    inkDim: "#4A4584",
    inkFaint: "#5F5A92",
    accent: "#CB2D16",
    accentDeep: "#A92310",
    accentMuted: "#FFE6A3",
    danger: "#B32412",
    good: "#1C7048",
    sun: "#FFC933",
    onAccent: "#FFFFFF",
    videoBg: "#000000",
    // Compatibility aliases for older screens
    rule: "#F3C3D5",
    ruleSoft: "#FAD6E3",
    text: "#1E1A5E",
    textDim: "#4A4584",
    accentDim: "#A92310",
    onInk: "#FFFFFF",
  },
  radius: {
    none: 0,
    sm: 3,
    md: 4,
    lg: 6,
  },
  font: {
    display: Platform.select({
      ios: "System",
      android: "sans-serif-medium",
      default: '"Schibsted Grotesk", system-ui, sans-serif',
    })!,
    body: Platform.select({
      ios: "System",
      android: "sans-serif",
      default: '"Schibsted Grotesk", system-ui, sans-serif',
    })!,
    label: Platform.select({
      ios: "System",
      android: "sans-serif",
      default: '"Schibsted Grotesk", system-ui, sans-serif',
    })!,
  },
  spacing: (n: number) => n * 4,
} as const;

export type Theme = typeof theme;
