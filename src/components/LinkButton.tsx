import { useRouter, type Href } from "expo-router";
import { Pressable, StyleSheet } from "react-native";

import { useAppTheme } from "@/theme";

import { ALVO_MINIMO } from "./Botao";
import { ThemedText } from "./ThemedText";

/**
 * Botão que navega para uma rota do Expo Router.
 *
 * Usa `router.push` no `onPress` em vez de `<Link asChild>`: no Android o `Link`
 * descarta o `style` em forma de função do `Pressable`, e o botão ficava sem fundo
 * (texto branco sobre fundo claro, invisível).
 */
export function LinkButton({ href, label }: { href: Href; label: string }) {
  const router = useRouter();
  const { colors, spacing, radius } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(href)}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.primary,
          padding: spacing.md,
          borderRadius: radius.md,
          minHeight: ALVO_MINIMO,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <ThemedText variant="subtitle" style={{ color: colors.onPrimary }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: "center", justifyContent: "center" },
});
