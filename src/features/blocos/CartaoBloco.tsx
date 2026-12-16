import { Pressable, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import { tipoBloco } from "@/features/fichas/ordem";
import { letraExercicio } from "@/features/treino/execucao";
import { formatarFaixa } from "@/features/treino/referencia";
import { useAppTheme } from "@/theme";

import { resumoBloco } from "./formato";

type Props = {
  bloco: {
    series: number;
    descansoSeg: number;
    exercicios: readonly { id: number; exercicioNome: string; repsMin: number; repsMax: number }[];
  };
  /** Número do bloco na lista (1, 2, 3...). */
  numero: number;
  /** Tocar no cartão: abre a edição do bloco. */
  onPress: () => void;
  /** Segurar o cartão (ex.: começar a arrastar). */
  onLongPress?: () => void;
  /** "+ Composto": adicionar um exercício junto com este. */
  onComposto: () => void;
  /** Cartão sendo arrastado. */
  ativo?: boolean;
};

/**
 * Cartão somente leitura de um bloco da ficha: nome(s), séries × reps e descanso.
 * Não tem campos: tocar abre a tela de edição do bloco.
 */
export function CartaoBloco({ bloco, numero, onPress, onLongPress, onComposto, ativo = false }: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const tipo = tipoBloco(bloco.exercicios.length);
  const composto = tipo !== null;
  const nomes = bloco.exercicios.map((e) => e.exercicioNome).join(" + ");

  return (
    <Pressable
      testID={`bloco-${numero}`}
      accessibilityRole="button"
      accessibilityLabel={`Editar bloco ${numero}: ${nomes}`}
      accessibilityHint="Toque para editar. Segure e arraste para reordenar."
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={250}
      style={({ pressed }) => ({
        backgroundColor: colors.surface,
        borderColor: ativo || composto ? colors.primary : colors.border,
        borderWidth: ativo ? 2 : composto ? 1.5 : StyleSheet.hairlineWidth,
        borderRadius: radius.md,
        padding: spacing.md,
        gap: spacing.sm,
        opacity: pressed && !ativo ? 0.8 : 1,
        elevation: ativo ? 6 : 0,
      })}
    >
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <View style={[styles.flex, { gap: spacing.xs }]}>
          <ThemedText
            variant="caption"
            muted
            style={composto ? { color: colors.primary, fontWeight: "600" } : null}
          >
            Bloco {numero}
            {tipo ? ` · ${tipo}` : ""}
          </ThemedText>
          {composto ? (
            bloco.exercicios.map((e, i) => (
              <View key={e.id} style={[styles.linha, { gap: spacing.sm }]}>
                <ThemedText style={styles.flex}>
                  {letraExercicio(i)}. {e.exercicioNome}
                </ThemedText>
                <ThemedText muted>{formatarFaixa(e.repsMin, e.repsMax)}</ThemedText>
              </View>
            ))
          ) : (
            <ThemedText variant="subtitle">{bloco.exercicios[0]?.exercicioNome}</ThemedText>
          )}
        </View>
        <ThemedText variant="title" muted accessible={false}>
          ›
        </ThemedText>
      </View>
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <ThemedText muted testID={`resumo-bloco-${numero}`} style={styles.flex}>
          {resumoBloco(bloco)}
        </ThemedText>
        <Botao
          testID={`composto-${numero}`}
          label="+ Composto"
          pequeno
          accessibilityLabel={`Adicionar exercício junto com o bloco ${numero}`}
          onPress={onComposto}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center" },
});
