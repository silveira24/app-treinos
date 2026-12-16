import type { Ref } from "react";
import { StyleSheet, View, type HostInstance } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import type { TreinoBloco, TreinoBlocoExercicio, UltimaCarga } from "@/db";
import { tipoBloco } from "@/features/fichas/ordem";
import { useAppTheme } from "@/theme";

import { textoDescanso, textoSeries } from "@/features/blocos/formato";

import { formatarCarga } from "./carga";
import { chaveSerie, letraExercicio, ordemDoBloco, rotuloSerie, type PassoExecucao } from "./execucao";
import { LinhaSerie, type Rascunho } from "./LinhaSerie";
import { formatarFaixa } from "./referencia";

export type AcoesBlocoTreino = {
  valores: (e: TreinoBlocoExercicio, numero: number) => Rascunho;
  ajustarReps: (e: TreinoBlocoExercicio, numero: number, delta: number) => void;
  ajustarCarga: (e: TreinoBlocoExercicio, numero: number, passos: number) => void;
  digitarCarga: (e: TreinoBlocoExercicio, numero: number, texto: string) => void;
  confirmarCarga: (e: TreinoBlocoExercicio, numero: number) => void;
  alternarSerie: (e: TreinoBlocoExercicio, numero: number) => void;
  /** Abre a tela de edição do bloco (séries, descanso, reps, compostos). */
  editarBloco: (bloco: TreinoBloco) => void;
};

type Props = {
  bloco: TreinoBloco;
  indice: number;
  proxima: PassoExecucao | null;
  ultimas: ReadonlyMap<number, UltimaCarga | null>;
  ocupado: boolean;
  acoes: AcoesBlocoTreino;
  /** Ref entregue à linha da próxima série (para rolar a tela até ela). */
  alvoProxima?: Ref<HostInstance>;
};

function textoUltima(u: UltimaCarga | null | undefined): string {
  if (u === undefined) return "Última: …";
  if (u === null) return "Última: primeira vez";
  return `Última: ${formatarCarga(u.cargaKg)} kg × ${u.reps}`;
}

/** Um bloco do treino: exercícios (alvo e última carga) e as séries na ordem de execução. */
export function BlocoTreino({ bloco, indice, proxima, ultimas, ocupado, acoes, alvoProxima }: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const n = indice + 1;
  const tipo = tipoBloco(bloco.exercicios.length);
  const composto = tipo !== null;
  const passos = ordemDoBloco(bloco, indice);

  return (
    <View
      testID={`bloco-${n}`}
      accessibilityLabel={`Bloco ${n}`}
      style={{
        backgroundColor: colors.surface,
        borderColor: composto ? colors.primary : colors.border,
        borderWidth: composto ? 1.5 : StyleSheet.hairlineWidth,
        borderRadius: radius.md,
        padding: spacing.md,
        gap: spacing.sm,
      }}
    >
      <View style={[styles.linha, { gap: spacing.xs }]}>
        <ThemedText variant="subtitle" style={styles.flex}>
          Bloco {n}
          {tipo ? ` · ${tipo}` : ""}
        </ThemedText>
        <Botao
          label="Editar"
          pequeno
          testID={`editar-bloco-${n}`}
          accessibilityLabel={`Editar bloco ${n} do treino`}
          onPress={() => acoes.editarBloco(bloco)}
        />
      </View>
      <ThemedText variant="caption" muted testID={`series-bloco-${n}`}>
        {textoSeries(bloco.series)} · {textoDescanso(bloco.descansoSeg)}
      </ThemedText>

      {bloco.exercicios.map((e, i) => (
        <View key={e.id}>
          <ThemedText>
            {composto ? `${letraExercicio(i)}. ` : ""}
            {e.exercicioNome}
          </ThemedText>
          <ThemedText variant="caption" muted testID={`ultima-b${n}-${letraExercicio(i)}`}>
            Alvo {formatarFaixa(e.repsMin, e.repsMax)} reps · {textoUltima(ultimas.get(e.exercicioId))}
          </ThemedText>
        </View>
      ))}

      {passos.map((p) => {
        const e = bloco.exercicios[p.exercicioIndice];
        const rotulo = rotuloSerie(p.exercicioIndice, p.numero);
        const feita = e.series.find((s) => s.numero === p.numero) ?? null;
        const ehProxima =
          !!proxima &&
          chaveSerie(proxima.treinoBlocoExercicioId, proxima.numero) ===
            chaveSerie(p.treinoBlocoExercicioId, p.numero);
        return (
          <LinhaSerie
            key={chaveSerie(e.id, p.numero)}
            idTeste={`b${n}-${rotulo}`}
            titulo={composto ? `${rotulo} · ${e.exercicioNome}` : `Série ${p.numero}`}
            faixa={formatarFaixa(e.repsMin, e.repsMax)}
            feita={feita}
            proxima={ehProxima}
            valores={acoes.valores(e, p.numero)}
            ocupado={ocupado}
            onReps={(d) => acoes.ajustarReps(e, p.numero, d)}
            onCarga={(d) => acoes.ajustarCarga(e, p.numero, d)}
            onCargaTexto={(t) => acoes.digitarCarga(e, p.numero, t)}
            onCargaConfirmar={() => acoes.confirmarCarga(e, p.numero)}
            onAlternar={() => acoes.alternarSerie(e, p.numero)}
            alvoRolagem={ehProxima ? alvoProxima : undefined}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center" },
});
