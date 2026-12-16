import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import type { TreinoBloco } from "@/db";
import { tipoBloco } from "@/features/fichas/ordem";
import { useAppTheme } from "@/theme";

import { progressoDoBloco } from "./execucao";

type Props = {
  blocos: TreinoBloco[];
  feitas: ReadonlySet<string>;
  atualIndice: number;
  onEscolher: (indice: number) => void;
  onFechar: () => void;
  onAdicionar: () => void;
  onDescartar: () => void;
};

/**
 * Folha (sobe de baixo) com todos os exercícios do treino e o progresso de cada
 * um: tocar num deles vai para a tela dele. No fim, adicionar exercício e descartar.
 */
export function FolhaExercicios(p: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={p.onFechar}>
      <View style={styles.fundo}>
        {/* Toque fora da folha fecha. */}
        <Pressable
          style={styles.flex}
          accessibilityRole="button"
          accessibilityLabel="Fechar lista de exercícios"
          onPress={p.onFechar}
        />
        <View
          testID="folha-exercicios"
          style={[
            styles.folha,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.md,
              borderTopRightRadius: radius.md,
              padding: spacing.md,
              paddingBottom: spacing.md + insets.bottom,
              gap: spacing.sm,
            },
          ]}
        >
          <View style={[styles.linha, { gap: spacing.sm }]}>
            <ThemedText variant="subtitle" style={styles.flex}>
              Exercícios do treino
            </ThemedText>
            <Botao label="Fechar" pequeno testID="fechar-folha" onPress={p.onFechar} />
          </View>
          <ScrollView contentContainerStyle={{ gap: spacing.xs }}>
            {p.blocos.map((b, i) => {
              const prog = progressoDoBloco(b, p.feitas);
              const completo = prog.total > 0 && prog.feitas === prog.total;
              const atual = i === p.atualIndice;
              const tipo = tipoBloco(b.exercicios.length);
              const nomes = b.exercicios.map((e) => e.exercicioNome).join(" + ");
              return (
                <Pressable
                  key={b.id}
                  testID={`ir-bloco-${i + 1}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Ir para ${nomes}, ${prog.feitas} de ${prog.total} séries`}
                  accessibilityState={{ selected: atual }}
                  onPress={() => p.onEscolher(i)}
                  style={({ pressed }) => [
                    styles.linha,
                    {
                      gap: spacing.sm,
                      minHeight: 56,
                      paddingHorizontal: spacing.sm,
                      borderRadius: radius.sm,
                      borderWidth: atual ? 2 : StyleSheet.hairlineWidth,
                      borderColor: atual ? colors.primary : colors.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <ThemedText muted style={styles.numero}>
                    {i + 1}.
                  </ThemedText>
                  <View style={styles.flex}>
                    <ThemedText style={{ fontWeight: atual ? "700" : "400" }} numberOfLines={2}>
                      {nomes || "Bloco vazio"}
                    </ThemedText>
                    {tipo && (
                      <ThemedText variant="caption" muted>
                        {tipo}
                      </ThemedText>
                    )}
                  </View>
                  <ThemedText
                    testID={`progresso-bloco-${i + 1}`}
                    style={{ color: completo ? colors.primary : colors.textMuted, fontWeight: "600" }}
                  >
                    {prog.feitas}/{prog.total}
                    {completo ? " ✓" : ""}
                  </ThemedText>
                </Pressable>
              );
            })}
            <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
              <Botao testID="adicionar-exercicio" label="+ Adicionar exercício" onPress={p.onAdicionar} />
              <Botao testID="descartar-treino" label="Descartar treino" variante="perigo" onPress={p.onDescartar} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  flex: { flex: 1 },
  folha: { maxHeight: "80%" },
  linha: { flexDirection: "row", alignItems: "center" },
  numero: { width: 24 },
});
