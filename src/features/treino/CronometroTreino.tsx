import { StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

import { formatarDuracao } from "./timer";
import { useAgora } from "./TimerProvider";

/**
 * Tempo total do treino até agora. Vem do horário de início salvo no banco
 * (não de um contador), então continua certo ao fechar e retomar o app.
 */
export function CronometroTreino({ inicio }: { inicio: number }) {
  const { colors } = useAppTheme();
  const agora = useAgora(true, 1000);
  const tempo = formatarDuracao(agora - inicio);
  return (
    <View accessible accessibilityLabel={`Tempo de treino ${tempo}`} style={styles.coluna}>
      <ThemedText variant="caption" muted>
        Tempo de treino
      </ThemedText>
      <ThemedText testID="cronometro" style={[styles.tempo, { color: colors.text }]}>
        {tempo}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  coluna: { flexShrink: 1 },
  tempo: { fontSize: 22, lineHeight: 28, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
