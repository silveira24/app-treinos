import { router, Stack } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos } from "@/db";
import { tipoBloco } from "@/features/fichas/ordem";
import { PADRAO_BLOCO, validarParametros, validarReps } from "@/features/fichas/validacao";
import { letraExercicio } from "@/features/treino/execucao";
import { tentar } from "@/lib/erros";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import { CamposParametros, CamposReps, type RascunhoParametros, type RascunhoReps } from "./CamposBloco";
import { formatarDescanso, textoDescanso, textoSeries } from "./formato";
import { useFonteBlocos, type Contexto } from "./fontes";

type Props = { contexto: Contexto; donoId: number; exercicioId: number; blocoId?: number };

/**
 * Detalhe do exercício escolhido no seletor, antes de entrar na ficha/treino.
 * Bloco novo: séries, descanso e reps. Junto de um bloco (composto): só reps
 * (séries e descanso são do bloco e aparecem como informação).
 * "Salvar" grava e volta para a tela de onde o seletor foi aberto.
 */
export function NovoExercicio({ contexto, donoId, exercicioId, blocoId }: Props) {
  const { exercicios } = useRepos();
  const fonte = useFonteBlocos(contexto);
  const { colors, spacing, radius } = useAppTheme();
  const [parametros, setParametros] = useState<RascunhoParametros>({
    series: String(PADRAO_BLOCO.series),
    descanso: formatarDescanso(PADRAO_BLOCO.descansoSeg),
  });
  const [reps, setReps] = useState<RascunhoReps>({
    min: String(PADRAO_BLOCO.repsMin),
    max: String(PADRAO_BLOCO.repsMax),
  });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const { carga, tentarDeNovo } = useCarga(
    useCallback(async () => {
      const exercicio = await exercicios.buscarPorId(exercicioId);
      const bloco = blocoId !== undefined ? await fonte.buscarBloco(blocoId) : null;
      return { exercicio, bloco };
    }, [exercicios, fonte, exercicioId, blocoId]),
  );

  if (carga.estado === "carregando") return <Carregando />;
  if (carga.estado === "erro") {
    return (
      <TelaErro titulo="Não foi possível abrir o exercício" erro={carga.erro} onTentarDeNovo={tentarDeNovo} />
    );
  }
  const { exercicio, bloco } = carga.dados;
  if (!exercicio || (blocoId !== undefined && !bloco)) {
    return (
      <View style={{ padding: spacing.md }}>
        <EstadoVazio
          titulo={exercicio ? "Bloco não encontrado." : "Exercício não encontrado."}
          mensagem="Ele pode ter sido apagado."
          acao={{ label: "Voltar", onPress: () => router.back() }}
        />
      </View>
    );
  }
  const junto = bloco !== null;

  async function salvar() {
    const r = validarReps(reps.min, reps.max);
    if (!r.ok) return setErro(r.erro);
    const novo = { exercicioId, ...r.valor };
    if (bloco) {
      setErro(null);
      setSalvando(true);
      const ok = await tentar(() => fonte.adicionarExercicioAoBloco(bloco.id, novo));
      setSalvando(false);
      if (ok.ok) router.dismiss(2);
      return;
    }
    const p = validarParametros(parametros.series, parametros.descanso);
    if (!p.ok) return setErro(p.erro);
    setErro(null);
    setSalvando(true);
    const ok = await tentar(() => fonte.adicionarBloco(donoId, { ...p.valor, exercicios: [novo] }));
    setSalvando(false);
    // Fecha o detalhe e o seletor: volta para a ficha (ou treino/edição do bloco).
    if (ok.ok) router.dismiss(2);
  }

  const caixa = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
  } as const;

  return (
    <>
      <Stack.Title>{junto ? "Adicionar ao composto" : "Novo exercício"}</Stack.Title>
      <ScrollView
        testID="tela-novo-exercicio"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <View>
          <ThemedText variant="title">{exercicio.nome}</ThemedText>
          <ThemedText muted>{exercicio.grupoMuscular}</ThemedText>
        </View>

        {bloco ? (
          <View style={caixa} testID="info-composto">
            <ThemedText style={{ fontWeight: "600" }}>
              Junto com o bloco {bloco.indice + 1} · vira{" "}
              {tipoBloco(bloco.exercicios.length + 1)?.toLowerCase()}
            </ThemedText>
            {bloco.exercicios.map((e, i) => (
              <ThemedText key={e.id} muted>
                {letraExercicio(i)}. {e.exercicioNome}
              </ThemedText>
            ))}
            <ThemedText muted>
              Séries e descanso do bloco: {textoSeries(bloco.series)} · {textoDescanso(bloco.descansoSeg)}
            </ThemedText>
          </View>
        ) : (
          <View style={caixa}>
            <CamposParametros valor={parametros} onChange={setParametros} />
          </View>
        )}

        <View style={caixa}>
          <ThemedText style={{ fontWeight: "600" }}>Repetições</ThemedText>
          <CamposReps nome={exercicio.nome} valor={reps} onChange={setReps} idTeste="novo" />
        </View>

        {erro && (
          <ThemedText testID="erro-novo" style={{ color: colors.danger }}>
            {erro}
          </ThemedText>
        )}
        <Botao
          testID="salvar-exercicio"
          label={junto ? "Adicionar ao composto" : "Salvar"}
          variante="primario"
          disabled={salvando}
          onPress={salvar}
        />
      </ScrollView>
    </>
  );
}
