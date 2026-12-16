import { Pressable, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import type { TreinoBloco, TreinoBlocoExercicio, UltimaCarga } from "@/db";
import { tipoBloco } from "@/features/fichas/ordem";
import { useAppTheme } from "@/theme";

import { formatarCarga } from "./carga";
import { ControlesSerie, type Rascunho } from "./ControlesSerie";
import { letraExercicio, rotuloSerie, type PassoExecucao } from "./execucao";
import { formatarFaixa } from "./referencia";

type Props = {
  bloco: TreinoBloco;
  indice: number;
  totalBlocos: number;
  /** Série da vez neste bloco; `null` se o bloco já está completo. */
  passo: PassoExecucao | null;
  ultimas: ReadonlyMap<number, UltimaCarga | null>;
  /** Valores da série da vez (rascunho ou referência). */
  valores: Rascunho | null;
  ocupado: boolean;
  /** Se existe outro bloco com séries pendentes para onde ir. */
  temProximo: boolean;
  onReps: (delta: number) => void;
  onCarga: (passos: number) => void;
  onCargaTexto: (texto: string) => void;
  onCargaConfirmar: () => void;
  onConcluir: () => void;
  onDesmarcar: (e: TreinoBlocoExercicio, numero: number) => void;
  onEditar: () => void;
  onPular: () => void;
};

function textoUltima(u: UltimaCarga | null | undefined): string {
  if (u === undefined) return "Última: …";
  if (u === null) return "Última: primeira vez";
  return `Última: ${formatarCarga(u.cargaKg)} kg × ${u.reps}`;
}

/**
 * O bloco em execução: só o exercício da vez (num composto, alterna A → B → A),
 * as bolinhas das séries (tocar numa feita desfaz), reps/carga e concluir/pular.
 */
export function ExercicioAtual(p: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const { bloco, passo } = p;
  const n = p.indice + 1;
  const tipo = tipoBloco(bloco.exercicios.length);
  const composto = tipo !== null;
  const atual = passo ? bloco.exercicios[passo.exercicioIndice] : null;
  const parceiros = atual ? bloco.exercicios.filter((e) => e.id !== atual.id) : [];

  return (
    <View
      testID={`bloco-${n}`}
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: radius.md,
        padding: spacing.md,
        gap: spacing.md,
      }}
    >
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <ThemedText variant="caption" muted style={styles.flex} testID="posicao-bloco">
          Exercício {n} de {p.totalBlocos}
          {tipo ? ` · ${tipo}` : ""}
        </ThemedText>
        <Pressable
          testID="editar-bloco"
          accessibilityRole="button"
          accessibilityLabel={`Editar bloco ${n} do treino`}
          hitSlop={12}
          onPress={p.onEditar}
        >
          <ThemedText variant="caption" style={{ color: colors.primary, fontWeight: "600" }}>
            Editar bloco
          </ThemedText>
        </Pressable>
      </View>

      {atual && passo ? (
        <View style={{ gap: spacing.xs }}>
          <ThemedText variant="title" testID="exercicio-atual">
            {composto ? `${letraExercicio(passo.exercicioIndice)}. ` : ""}
            {atual.exercicioNome}
          </ThemedText>
          {parceiros.length > 0 && (
            <ThemedText variant="caption" muted>
              {tipo} com{" "}
              {parceiros
                .map((e) => `${letraExercicio(bloco.exercicios.indexOf(e))}. ${e.exercicioNome}`)
                .join(", ")}
            </ThemedText>
          )}
          <ThemedText muted testID="alvo-ultima">
            Alvo {formatarFaixa(atual.repsMin, atual.repsMax)} reps · {textoUltima(p.ultimas.get(atual.exercicioId))}
          </ThemedText>
        </View>
      ) : (
        <View style={{ gap: spacing.xs }} testID="bloco-completo">
          <ThemedText variant="title">
            {bloco.exercicios.map((e) => e.exercicioNome).join(" + ") || "Bloco vazio"}
          </ThemedText>
          <ThemedText style={{ color: colors.primary, fontWeight: "600" }}>
            ✓ Todas as séries deste exercício feitas
          </ThemedText>
        </View>
      )}

      {/* Bolinhas: uma linha por exercício do bloco. */}
      <View style={{ gap: spacing.xs }}>
        {passo && (
          <ThemedText style={{ fontWeight: "600" }} testID="serie-atual">
            Série {passo.numero} de {bloco.series}
          </ThemedText>
        )}
        {bloco.exercicios.map((e, ei) => (
          <View key={e.id} style={[styles.linha, { gap: spacing.sm }]}>
            {composto && (
              <ThemedText muted style={styles.letra}>
                {letraExercicio(ei)}
              </ThemedText>
            )}
            {Array.from({ length: bloco.series }, (_, i) => i + 1).map((numero) => {
              const feita = e.series.find((s) => s.numero === numero);
              const daVez = passo?.treinoBlocoExercicioId === e.id && passo.numero === numero;
              const rotulo = rotuloSerie(ei, numero);
              const nome = composto ? `${rotulo} · ${e.exercicioNome}` : `Série ${numero}`;
              return (
                <Pressable
                  key={numero}
                  testID={`bolinha-b${n}-${rotulo}`}
                  accessibilityRole={feita ? "button" : undefined}
                  accessibilityLabel={
                    feita
                      ? `Desfazer ${nome}: ${feita.reps} reps × ${formatarCarga(feita.cargaKg)} kg`
                      : `${nome}${daVez ? " (atual)" : " (pendente)"}`
                  }
                  disabled={!feita || p.ocupado}
                  hitSlop={6}
                  onPress={() => p.onDesmarcar(e, numero)}
                  style={[
                    styles.bolinha,
                    {
                      backgroundColor: feita ? colors.primary : "transparent",
                      borderColor: feita || daVez ? colors.primary : colors.border,
                      borderWidth: daVez ? 3 : 1.5,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    style={{ color: feita ? colors.onPrimary : colors.text, fontWeight: "700" }}
                  >
                    {feita ? "✓" : numero}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {atual && passo && p.valores && (
        <>
          <ControlesSerie
            valores={p.valores}
            nome={atual.exercicioNome}
            onReps={p.onReps}
            onCarga={p.onCarga}
            onCargaTexto={p.onCargaTexto}
            onCargaConfirmar={p.onCargaConfirmar}
          />
          <Pressable
            testID="concluir-serie"
            accessibilityRole="button"
            accessibilityLabel={`Concluir série ${passo.numero} de ${atual.exercicioNome}`}
            accessibilityState={{ disabled: p.ocupado }}
            disabled={p.ocupado}
            onPress={p.onConcluir}
            style={({ pressed }) => [
              styles.concluir,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.md,
                opacity: p.ocupado ? 0.4 : pressed ? 0.7 : 1,
              },
            ]}
          >
            <ThemedText variant="subtitle" style={{ color: colors.onPrimary, fontWeight: "700" }}>
              ✓ Concluir série
            </ThemedText>
          </Pressable>
        </>
      )}

      <Botao
        testID="pular-exercicio"
        label={passo ? "Pular exercício →" : "Próximo exercício →"}
        variante={passo ? "secundario" : "primario"}
        disabled={!p.temProximo || p.ocupado}
        onPress={p.onPular}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  letra: { width: 16, fontWeight: "700" },
  bolinha: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  concluir: { minHeight: 64, alignItems: "center", justifyContent: "center" },
});
