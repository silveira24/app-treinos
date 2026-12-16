import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import type { Treino } from "@/db";
import { useAppTheme } from "@/theme";

/** Cartão "Treino em andamento — continuar" mostrado no topo da aba Treinar. */
export function BannerTreino({ treino }: { treino: Treino }) {
  const { colors, spacing, radius } = useAppTheme();
  return (
    <View
      testID="banner-treino"
      style={[
        styles.linha,
        {
          backgroundColor: colors.surface,
          borderColor: colors.primary,
          borderWidth: 2,
          borderRadius: radius.md,
          padding: spacing.md,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={styles.flex}>
        <ThemedText variant="caption" style={{ color: colors.primary, fontWeight: "600" }}>
          Treino em andamento
        </ThemedText>
        <ThemedText variant="subtitle">{treino.nome}</ThemedText>
      </View>
      <Botao
        testID="continuar-treino"
        label="Continuar"
        variante="primario"
        accessibilityLabel={`Continuar treino ${treino.nome}`}
        onPress={() => router.push("/treino")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center" },
});
