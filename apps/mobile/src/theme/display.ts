import { Platform } from "react-native";

// Pair the website's Georgia headings with native text and Arabic fallbacks.
export const displayFace = Platform?.OS === "ios" ? "Georgia" : "serif";
