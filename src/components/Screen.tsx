import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useAppTheme } from "@/theme";

/** Contêiner padrão de tela: fundo do tema e espaçamento interno. */
export function Screen({ children }: { children: ReactNode }) {
  const { colors, spacing } = useAppTheme();
  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, padding: spacing.md, gap: spacing.md },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
