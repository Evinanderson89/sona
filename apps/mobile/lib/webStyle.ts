import { Platform } from "react-native";
import { Asset } from "expo-asset";
import { theme } from "./theme";

// The typeface is one variable font, so it needs a weight range that expo-font can't
// declare. Phones use their system font.
if (Platform.OS === "web" && typeof document !== "undefined") {
  const font = Asset.fromModule(require("../assets/fonts/SchibstedGrotesk.woff2")).uri;
  const style = document.createElement("style");
  style.textContent = `
@font-face{font-family:"Schibsted Grotesk";src:url("${font}") format("woff2");font-weight:400 900;font-display:swap}
html,body{background:${theme.colors.bg};color-scheme:light}
:focus-visible{outline:3px solid ${theme.colors.ink}!important;outline-offset:2px}`;
  document.head.appendChild(style);
}
