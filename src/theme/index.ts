import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { useColorScheme } from "react-native";

import { darkColors, lightColors, type ColorPalette } from "./colors";
import { radius, spacing, typography } from "./tokens";

export { darkColors, lightColors, radius, spacing, typography };
export type { ColorPalette };
export type { TypographyVariant } from "./tokens";

/** Retorna as cores do tema atual (claro ou escuro, conforme o sistema). */
export function useAppTheme() {
  const isDark = useColorScheme() === "dark";
  return {
    isDark,
    colors: isDark ? darkColors : lightColors,
    spacing,
    radius,
    typography,
  };
}

/** Tema do React Navigation (cabeçalhos, abas) derivado da nossa paleta. */
export function navigationTheme(isDark: boolean): Theme {
  const base = isDark ? DarkTheme : DefaultTheme;
  const c = isDark ? darkColors : lightColors;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: c.primary,
      background: c.background,
      card: c.surface,
      text: c.text,
      border: c.border,
      notification: c.danger,
    },
  };
}
