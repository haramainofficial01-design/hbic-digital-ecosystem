import { NativeGlassSurface } from "./NativeGlassSurface";
import { Ionicons } from "@expo/vector-icons";
import type { PropsWithChildren } from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { Text } from "../i18n/LocalizedText";
import { radii, spacing } from "../theme/theme";
import { useAppTheme } from "../theme/ThemeProvider";
import { useAppLanguage } from "../i18n/LanguageProvider";

type IconName = keyof typeof Ionicons.glyphMap;

interface AppButtonProps extends PropsWithChildren {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  icon?: IconName;
  style?: ViewStyle;
  disabled?: boolean;
  accessibilityHint?: string;
}

export function AppButton({ label, onPress, variant = "primary", icon, style, disabled = false, accessibilityHint }: AppButtonProps) {
  const { theme } = useAppTheme();
  const { translate } = useAppLanguage();
  const isSecondary = variant === "secondary" || variant === "ghost";
  const backgroundColor =
    variant === "danger"
      ? theme.colors.danger
      : variant === "secondary"
        ? "transparent"
        : variant === "ghost"
          ? "transparent"
          : theme.colors.tint;
  const borderColor = variant === "ghost" ? "transparent" : theme.colors.borderStrong;
  const labelColor = isSecondary ? theme.colors.text : variant === "danger" ? theme.colors.onDanger : theme.colors.onTint;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={translate(label)}
      accessibilityHint={accessibilityHint ? translate(accessibilityHint) : undefined}
      accessibilityState={{ disabled }}
      disabled={disabled}
      android_ripple={{ color: theme.colors.borderStrong, borderless: false }}
      onPress={onPress}
      onAccessibilityTap={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor, borderColor },
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style
      ]}
    >
      {variant === "secondary" && <View pointerEvents="none" style={StyleSheet.absoluteFill}><NativeGlassSurface style={{flex:1,borderRadius:radii.lg}} /></View>}
      <View style={styles.content}>
        {icon ? <Ionicons name={icon} size={18} color={labelColor} /> : null}
        <Text style={[styles.label, { color: labelColor }]}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radii.lg,
    overflow: "hidden",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: 13
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    maxWidth: "100%",
    flexWrap: "wrap"
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9
  },
  disabled: {
    opacity: 0.5
  },
  label: {
    fontWeight: "700",
    fontSize: 15,
    lineHeight: 20,
    textAlign: "center",
    flexShrink: 1
  }
});
