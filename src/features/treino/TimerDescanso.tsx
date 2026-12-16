import { StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

import { AJUSTE_SEG, formatarTempo, restante } from "./timer";
import { useAgora, useTimer } from "./TimerProvider";

/**
 * Timer de descanso (mm:ss) com pausar/retomar, −15 s, +15 s e pular.
 * Só aparece enquanto há um descanso rodando ou pausado.
 */
export function TimerDescanso() {
  const { estado, pausar, retomar, pular, ajustar } = useTimer();
  const { colors, spacing } = useAppTheme();
  const agora = useAgora(estado.fase === "rodando");

  if (estado.fase === "parado") return null;
  const pausado = estado.fase === "pausado";
  // Limita ao total: no primeiro render após iniciar, `agora` pode estar um pouco atrasado.
  const ms = Math.min(restante(estado, agora), estado.totalMs);
  const tempo = formatarTempo(ms);

  return (
    <View
      testID="timer"
      accessibilityLabel={`Descanso ${tempo}${pausado ? " (pausado)" : ""}`}
      style={{ gap: spacing.xs }}
    >
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <ThemedText variant="caption" muted>
          {pausado ? "Descanso pausado" : "Descanso"}
        </ThemedText>
        <ThemedText
          testID="timer-restante"
          style={[styles.tempo, { color: pausado ? colors.textMuted : colors.primary }]}
        >
          {tempo}
        </ThemedText>
      </View>
      {/* Controles numa linha própria, com a largura dividida: alvos grandes para usar com uma mão. */}
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <View style={styles.flex}>
          <Botao
            testID="timer-menos15"
            label={`−${AJUSTE_SEG}`}
            accessibilityLabel={`Menos ${AJUSTE_SEG} segundos`}
            pequeno
            onPress={() => ajustar(-AJUSTE_SEG)}
          />
        </View>
        <View style={styles.flex}>
          <Botao
            testID="timer-mais15"
            label={`+${AJUSTE_SEG}`}
            accessibilityLabel={`Mais ${AJUSTE_SEG} segundos`}
            pequeno
            onPress={() => ajustar(AJUSTE_SEG)}
          />
        </View>
        <View style={styles.flex}>
          <Botao
            testID="timer-pausar"
            label={pausado ? "Retomar" : "Pausar"}
            pequeno
            onPress={pausado ? retomar : pausar}
          />
        </View>
        <View style={styles.flex}>
          <Botao testID="timer-pular" label="Pular" pequeno onPress={pular} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: "row", alignItems: "center" },
  flex: { flex: 1 },
  tempo: { fontSize: 40, lineHeight: 46, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
