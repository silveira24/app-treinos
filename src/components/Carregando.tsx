import { ActivityIndicator, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

/** Indicador de carregamento padrão das telas. */
export function Carregando({ texto = "Carregando…" }: { texto?: string }) {
  const { colors, spacing } = useAppTheme();
  return (
    <View
      testID="carregando"
      style={[styles.centro, { padding: spacing.md, gap: spacing.sm }]}
      accessibilityLabel={texto}
    >
      <ActivityIndicator color={colors.primary} />
      <ThemedText muted>{texto}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  centro: { alignItems: "center", justifyContent: "center" },
});
