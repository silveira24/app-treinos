import { Link, type Href } from "expo-router";
import { Pressable, StyleSheet } from "react-native";

import { useAppTheme } from "@/theme";

import { ThemedText } from "./ThemedText";

/** Botão que navega para uma rota do Expo Router. */
export function LinkButton({ href, label }: { href: Href; label: string }) {
  const { colors, spacing, radius } = useAppTheme();
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: colors.primary,
            padding: spacing.md,
            borderRadius: radius.md,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <ThemedText variant="subtitle" style={{ color: colors.onPrimary }}>
          {label}
        </ThemedText>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: "center" },
});
