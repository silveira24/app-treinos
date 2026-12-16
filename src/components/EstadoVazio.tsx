import { StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

type Props = {
  titulo: string;
  /** Explica o que fazer a seguir. */
  mensagem?: string;
  /** Ação sugerida (ex.: "Criar ficha"). */
  acao?: { label: string; onPress: () => void; testID?: string };
  testID?: string;
};

/** Estado vazio padrão das listas: título, dica e uma ação sugerida opcional. */
export function EstadoVazio({ titulo, mensagem, acao, testID }: Props) {
  const { colors, spacing, radius } = useAppTheme();
  return (
    <View
      testID={testID}
      style={[
        styles.caixa,
        {
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.lg,
          gap: spacing.sm,
        },
      ]}
    >
      <ThemedText variant="subtitle" style={styles.centro}>
        {titulo}
      </ThemedText>
      {mensagem ? (
        <ThemedText muted style={styles.centro}>
          {mensagem}
        </ThemedText>
      ) : null}
      {acao ? (
        <View style={{ marginTop: spacing.xs }}>
          <Botao testID={acao.testID} label={acao.label} variante="primario" onPress={acao.onPress} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: { borderWidth: 1, borderStyle: "dashed", alignItems: "stretch" },
  centro: { textAlign: "center" },
});
