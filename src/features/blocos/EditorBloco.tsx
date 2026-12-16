import { router, Stack } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import type { FaixaDoExercicio } from "@/db";
import { podeMover, tipoBloco } from "@/features/fichas/ordem";
import { validarParametros, validarReps } from "@/features/fichas/validacao";
import { letraExercicio } from "@/features/treino/execucao";
import { confirmarDestrutivo } from "@/lib/confirmar";
import { tentar } from "@/lib/erros";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import { CamposParametros, CamposReps, type RascunhoParametros, type RascunhoReps } from "./CamposBloco";
import { formatarDescanso, registrosPerdidos, textoSeries } from "./formato";
import { useFonteBlocos, type BlocoEditavel, type Contexto, type ExercicioEditavel } from "./fontes";
import { abrirSeletor } from "./navegacao";

/** O que foi digitado e ainda não salvo (o resto vem do banco). */
type Rascunho = { parametros?: RascunhoParametros; reps: Record<number, RascunhoReps> };

const repsDe = (e: ExercicioEditavel): RascunhoReps => ({ min: String(e.repsMin), max: String(e.repsMax) });

/**
 * Edição de um bloco (da ficha ou do treino em andamento): séries, descanso e
 * reps de cada exercício, gravados juntos no "Salvar" (sair sem salvar descarta).
 * Ações de estrutura (mover/separar/remover exercício, mover/remover bloco,
 * adicionar ao composto) valem na hora, com confirmação quando apagam algo.
 */
export function EditorBloco({ contexto, blocoId }: { contexto: Contexto; blocoId: number }) {
  const fonte = useFonteBlocos(contexto);
  const { colors, spacing, radius } = useAppTheme();
  const noTreino = contexto === "treino";
  const [rascunho, setRascunho] = useState<Rascunho>({ reps: {} });
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const { carga, recarregar, tentarDeNovo } = useCarga(
    useCallback(
      () => (Number.isInteger(blocoId) ? fonte.buscarBloco(blocoId) : Promise.resolve(null)),
      [fonte, blocoId],
    ),
  );
  const bloco = carga.estado === "pronto" ? carga.dados : null;

  if (carga.estado === "carregando") return <Carregando />;
  if (carga.estado === "erro") {
    return (
      <TelaErro titulo="Não foi possível abrir o bloco" erro={carga.erro} onTentarDeNovo={tentarDeNovo} />
    );
  }
  if (!bloco) {
    return (
      <View style={{ padding: spacing.md }}>
        <EstadoVazio
          titulo="Bloco não encontrado."
          mensagem="Ele pode ter sido removido."
          acao={{ label: "Voltar", onPress: () => router.back() }}
        />
      </View>
    );
  }
  const b: BlocoEditavel = bloco;
  const parametros: RascunhoParametros = rascunho.parametros ?? {
    series: String(b.series),
    descanso: formatarDescanso(b.descansoSeg),
  };
  const repsDoExercicio = (e: ExercicioEditavel): RascunhoReps => rascunho.reps[e.id] ?? repsDe(e);
  const n = b.indice + 1;
  const tipo = tipoBloco(b.exercicios.length);
  const composto = tipo !== null;

  /** Ação de estrutura: grava na hora e recarrega. */
  async function executar(acao: () => Promise<unknown>) {
    setOcupado(true);
    await tentar(acao);
    await recarregar();
    setOcupado(false);
  }

  async function removerBlocoEVoltar() {
    setOcupado(true);
    const ok = await tentar(() => fonte.removerBloco(b.id));
    setOcupado(false);
    if (ok.ok) router.back();
  }

  function confirmarRemoverBloco() {
    confirmarDestrutivo(
      "Remover bloco?",
      noTreino
        ? "Remover este bloco do treino de hoje? As séries registradas nele serão apagadas. A ficha não muda."
        : "Remover este bloco e seus exercícios da ficha?",
      removerBlocoEVoltar,
      "Remover",
    );
  }

  function confirmarRemoverExercicio(e: ExercicioEditavel) {
    // O único exercício do bloco: remover o exercício é remover o bloco.
    if (b.exercicios.length === 1) return confirmarRemoverBloco();
    const registros = e.seriesFeitas.length > 0 ? " e as séries registradas dele" : "";
    confirmarDestrutivo(
      "Remover exercício?",
      noTreino
        ? `Remover ${e.exercicioNome}${registros} do treino de hoje? A ficha não muda.`
        : `Remover ${e.exercicioNome} deste bloco da ficha?`,
      () => executar(() => fonte.removerExercicio(e.id)),
      "Remover",
    );
  }

  async function salvar() {
    const p = validarParametros(parametros.series, parametros.descanso);
    if (!p.ok) return setErro(p.erro);
    const faixas: FaixaDoExercicio[] = [];
    for (const e of b.exercicios) {
      const reps = repsDoExercicio(e);
      const v = validarReps(reps.min, reps.max);
      if (!v.ok) return setErro(composto ? `${e.exercicioNome}: ${v.erro}` : v.erro);
      faixas.push({ id: e.id, ...v.valor });
    }
    setErro(null);
    const gravar = async () => {
      setOcupado(true);
      const ok = await tentar(() => fonte.salvarBloco(b.id, p.valor, faixas));
      setOcupado(false);
      if (ok.ok) router.back();
    };
    const perdidos = registrosPerdidos(b.exercicios, p.valor.series);
    if (perdidos === 0) return gravar();
    confirmarDestrutivo(
      "Remover séries?",
      `${perdidos === 1 ? "1 série já registrada será apagada" : `${perdidos} séries já registradas serão apagadas`} ao reduzir para ${textoSeries(p.valor.series)}. Salvar mesmo assim?`,
      gravar,
      "Salvar",
    );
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
      <Stack.Title>{`Bloco ${n}${tipo ? ` · ${tipo}` : ""}`}</Stack.Title>
      <ScrollView
        testID="tela-editar-bloco"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <View style={caixa}>
          <CamposParametros
            valor={parametros}
            onChange={(p) => setRascunho({ ...rascunho, parametros: p })}
          />
          {composto && (
            <ThemedText variant="caption" muted>
              Num {tipo?.toLowerCase()}, séries e descanso valem para todos os exercícios: faz-se uma rodada
              (A, B...) e descansa.
            </ThemedText>
          )}
        </View>

        {b.exercicios.map((e, i) => (
          <View key={e.id} style={caixa} testID={`exercicio-bloco-${letraExercicio(i)}`}>
            <View>
              <ThemedText variant="subtitle">
                {composto ? `${letraExercicio(i)}. ` : ""}
                {e.exercicioNome}
              </ThemedText>
              {e.seriesFeitas.length > 0 && (
                <ThemedText variant="caption" muted>
                  {e.seriesFeitas.length === 1
                    ? "1 série registrada hoje"
                    : `${e.seriesFeitas.length} séries registradas hoje`}
                </ThemedText>
              )}
            </View>
            <CamposReps
              nome={e.exercicioNome}
              idTeste={letraExercicio(i)}
              valor={repsDoExercicio(e)}
              onChange={(v) => setRascunho({ ...rascunho, reps: { ...rascunho.reps, [e.id]: v } })}
            />
            <View style={[styles.acoes, { gap: spacing.sm }]}>
              {composto && (
                <>
                  <Botao
                    label="↑ Mover para cima"
                    pequeno
                    accessibilityLabel={`Mover ${e.exercicioNome} para cima`}
                    disabled={ocupado || !podeMover(b.exercicios.length, i, -1)}
                    onPress={() => executar(() => fonte.moverExercicio(e.id, -1))}
                  />
                  <Botao
                    label="↓ Mover para baixo"
                    pequeno
                    accessibilityLabel={`Mover ${e.exercicioNome} para baixo`}
                    disabled={ocupado || !podeMover(b.exercicios.length, i, 1)}
                    onPress={() => executar(() => fonte.moverExercicio(e.id, 1))}
                  />
                  {fonte.desagrupar && (
                    <Botao
                      label="Separar do composto"
                      pequeno
                      accessibilityLabel={`Separar ${e.exercicioNome} do composto`}
                      disabled={ocupado}
                      onPress={() => executar(() => fonte.desagrupar!(e.id))}
                    />
                  )}
                </>
              )}
              <Botao
                label="Remover exercício"
                pequeno
                variante="perigo"
                accessibilityLabel={`Remover ${e.exercicioNome}`}
                disabled={ocupado}
                onPress={() => confirmarRemoverExercicio(e)}
              />
            </View>
          </View>
        ))}

        <Botao
          testID="adicionar-ao-composto"
          label="+ Adicionar exercício ao composto"
          disabled={ocupado}
          onPress={() => abrirSeletor({ contexto, donoId: b.donoId, blocoId: b.id })}
        />

        {fonte.moverBloco && b.total > 1 && (
          <View style={[styles.acoes, { gap: spacing.sm }]}>
            <Botao
              testID="subir-bloco"
              label="↑ Bloco para cima"
              pequeno
              disabled={ocupado || !podeMover(b.total, b.indice, -1)}
              onPress={() => executar(() => fonte.moverBloco!(b.id, -1))}
            />
            <Botao
              testID="descer-bloco"
              label="↓ Bloco para baixo"
              pequeno
              disabled={ocupado || !podeMover(b.total, b.indice, 1)}
              onPress={() => executar(() => fonte.moverBloco!(b.id, 1))}
            />
          </View>
        )}

        {erro && (
          <ThemedText testID="erro-bloco" style={{ color: colors.danger }}>
            {erro}
          </ThemedText>
        )}
        <Botao testID="salvar-bloco" label="Salvar" variante="primario" disabled={ocupado} onPress={salvar} />
        <Botao
          testID="remover-bloco"
          label="Remover bloco"
          variante="perigo"
          disabled={ocupado}
          onPress={confirmarRemoverBloco}
        />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  acoes: { flexDirection: "row", flexWrap: "wrap" },
});
