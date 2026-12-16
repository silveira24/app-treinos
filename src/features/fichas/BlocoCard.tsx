import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import type { FaixaReps, FichaBloco, FichaBlocoExercicio, ParametrosBloco } from "@/db";
import { useAppTheme } from "@/theme";

import { CampoNumero } from "./CampoNumero";
import { podeMover, tipoBloco, type Direcao } from "./ordem";
import { validarDescanso, validarReps, validarSeries } from "./validacao";

export type AcoesBloco = {
  atualizarBloco: (blocoId: number, p: ParametrosBloco) => void;
  moverBloco: (blocoId: number, direcao: Direcao) => void;
  removerBloco: (blocoId: number) => void;
  agruparComProximo: (blocoId: number) => void;
  adicionarExercicio: (blocoId: number) => void;
  atualizarExercicio: (blocoExercicioId: number, faixa: FaixaReps) => void;
  moverExercicio: (blocoExercicioId: number, direcao: Direcao) => void;
  removerExercicio: (blocoExercicioId: number, nome: string) => void;
  desagrupar: (blocoExercicioId: number) => void;
};

type Props = {
  bloco: FichaBloco;
  /** Posição (0, 1, 2...) e total de blocos, para os botões de mover/agrupar. */
  indice: number;
  total: number;
  acoes: AcoesBloco;
};

const LETRAS = "ABCDEFGHIJ";

/** Cartão de um bloco da ficha: séries, descanso e os exercícios com faixa de reps. */
export function BlocoCard({ bloco, indice, total, acoes }: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const n = indice + 1;
  const tipo = tipoBloco(bloco.exercicios.length);
  const composto = tipo !== null;

  const [series, setSeries] = useState(String(bloco.series));
  const [descanso, setDescanso] = useState(String(bloco.descansoSeg));
  const [erro, setErro] = useState<string | null>(null);

  function salvarParametros() {
    const s = validarSeries(series);
    const d = validarDescanso(descanso);
    if (!s.ok || !d.ok) {
      setErro(!s.ok ? s.erro : !d.ok ? d.erro : null);
      return;
    }
    setErro(null);
    if (s.valor !== bloco.series || d.valor !== bloco.descansoSeg) {
      acoes.atualizarBloco(bloco.id, { series: s.valor, descansoSeg: d.valor });
    }
  }

  return (
    <View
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
          label="↑"
          pequeno
          accessibilityLabel={`Subir bloco ${n}`}
          disabled={!podeMover(total, indice, -1)}
          onPress={() => acoes.moverBloco(bloco.id, -1)}
        />
        <Botao
          label="↓"
          pequeno
          accessibilityLabel={`Descer bloco ${n}`}
          disabled={!podeMover(total, indice, 1)}
          onPress={() => acoes.moverBloco(bloco.id, 1)}
        />
        <Botao
          label="Remover"
          pequeno
          variante="perigo"
          accessibilityLabel={`Remover bloco ${n}`}
          onPress={() => acoes.removerBloco(bloco.id)}
        />
      </View>

      <View style={[styles.linha, { gap: spacing.md }]}>
        <CampoNumero
          rotulo="Séries"
          accessibilityLabel={`Séries do bloco ${n}`}
          valor={series}
          onChange={setSeries}
          onConfirmar={salvarParametros}
        />
        <CampoNumero
          rotulo="Descanso (s)"
          accessibilityLabel={`Descanso do bloco ${n}`}
          valor={descanso}
          onChange={setDescanso}
          onConfirmar={salvarParametros}
        />
      </View>
      {erro && <ThemedText style={{ color: colors.danger }}>{erro}</ThemedText>}

      {bloco.exercicios.map((e, i) => (
        <LinhaExercicio
          // A chave inclui a faixa para reiniciar os campos quando o banco muda.
          key={`${e.id}:${e.repsMin}:${e.repsMax}`}
          exercicio={e}
          rotulo={composto ? `${LETRAS[i] ?? i + 1}. ` : ""}
          indice={i}
          total={bloco.exercicios.length}
          composto={composto}
          acoes={acoes}
        />
      ))}

      <View style={[styles.linha, { gap: spacing.sm, flexWrap: "wrap" }]}>
        <Botao
          label="+ Exercício"
          pequeno
          accessibilityLabel={`Adicionar exercício ao bloco ${n}`}
          onPress={() => acoes.adicionarExercicio(bloco.id)}
        />
        {indice < total - 1 && (
          <Botao
            label="Agrupar com o próximo"
            pequeno
            accessibilityLabel={`Agrupar bloco ${n} com o próximo`}
            onPress={() => acoes.agruparComProximo(bloco.id)}
          />
        )}
      </View>
    </View>
  );
}

function LinhaExercicio({
  exercicio: e,
  rotulo,
  indice,
  total,
  composto,
  acoes,
}: {
  exercicio: FichaBlocoExercicio;
  rotulo: string;
  indice: number;
  total: number;
  composto: boolean;
  acoes: AcoesBloco;
}) {
  const { colors, spacing } = useAppTheme();
  const [min, setMin] = useState(String(e.repsMin));
  const [max, setMax] = useState(String(e.repsMax));
  const [erro, setErro] = useState<string | null>(null);

  function salvar() {
    const r = validarReps(min, max);
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    setErro(null);
    if (r.valor.repsMin !== e.repsMin || r.valor.repsMax !== e.repsMax) {
      acoes.atualizarExercicio(e.id, r.valor);
    }
  }

  return (
    <View
      style={{
        borderTopColor: colors.border,
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: spacing.sm,
        gap: spacing.xs,
      }}
    >
      <View style={[styles.linha, { gap: spacing.xs }]}>
        <ThemedText style={styles.flex}>
          {rotulo}
          {e.exercicioNome}
        </ThemedText>
        <Botao
          label="✕"
          pequeno
          variante="perigo"
          accessibilityLabel={`Remover ${e.exercicioNome}`}
          onPress={() => acoes.removerExercicio(e.id, e.exercicioNome)}
        />
      </View>
      {/* Num composto, os controles ficam numa linha própria: alvos de toque grandes sem espremer o nome. */}
      {composto && (
        <View style={[styles.linha, { gap: spacing.xs }]}>
          <Botao
            label="↑"
            pequeno
            accessibilityLabel={`Subir ${e.exercicioNome}`}
            disabled={!podeMover(total, indice, -1)}
            onPress={() => acoes.moverExercicio(e.id, -1)}
          />
          <Botao
            label="↓"
            pequeno
            accessibilityLabel={`Descer ${e.exercicioNome}`}
            disabled={!podeMover(total, indice, 1)}
            onPress={() => acoes.moverExercicio(e.id, 1)}
          />
          <Botao
            label="Separar"
            pequeno
            accessibilityLabel={`Separar ${e.exercicioNome}`}
            onPress={() => acoes.desagrupar(e.id)}
          />
        </View>
      )}
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <CampoNumero
          rotulo="Reps mín."
          accessibilityLabel={`Reps mínimas de ${e.exercicioNome}`}
          valor={min}
          onChange={setMin}
          onConfirmar={salvar}
        />
        <ThemedText muted style={{ marginTop: spacing.lg }}>
          –
        </ThemedText>
        <CampoNumero
          rotulo="Reps máx."
          accessibilityLabel={`Reps máximas de ${e.exercicioNome}`}
          valor={max}
          onChange={setMax}
          onConfirmar={salvar}
        />
      </View>
      {erro && <ThemedText style={{ color: colors.danger }}>{erro}</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center" },
});
