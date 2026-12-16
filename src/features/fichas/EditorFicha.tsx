import { Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useRepos, type FichaCompleta } from "@/db";
import { useAppTheme } from "@/theme";

import { BlocoCard, type AcoesBloco } from "./BlocoCard";
import { Botao } from "@/components/Botao";
import { SeletorExercicios } from "./SeletorExercicios";
import { PADRAO_BLOCO } from "./validacao";

/** Onde os exercícios escolhidos no seletor vão parar. */
type Destino = { tipo: "novoBloco" } | { tipo: "bloco"; blocoId: number } | null;

const novoExercicio = (exercicioId: number) => ({
  exercicioId,
  repsMin: PADRAO_BLOCO.repsMin,
  repsMax: PADRAO_BLOCO.repsMax,
});

/** Edição de uma ficha: blocos em ordem, compostos, séries, descanso e reps. */
export function EditorFicha({ fichaId }: { fichaId: number }) {
  const { fichas } = useRepos();
  const { colors, spacing } = useAppTheme();
  // undefined = carregando; null = não existe.
  const [ficha, setFicha] = useState<FichaCompleta | null | undefined>(undefined);
  const [destino, setDestino] = useState<Destino>(null);

  const recarregar = useCallback(async () => {
    setFicha(Number.isInteger(fichaId) ? await fichas.buscarCompleta(fichaId) : null);
  }, [fichas, fichaId]);

  useFocusEffect(
    useCallback(() => {
      recarregar();
    }, [recarregar]),
  );

  /** Roda uma alteração no banco, mostra erro se falhar e recarrega a ficha. */
  async function executar(acao: () => Promise<unknown>) {
    try {
      await acao();
    } catch (e) {
      Alert.alert("Não deu certo", e instanceof Error ? e.message : String(e));
    }
    await recarregar();
  }

  const acoes: AcoesBloco = {
    atualizarBloco: (id, p) => executar(() => fichas.atualizarBloco(id, p)),
    moverBloco: (id, d) => executar(() => fichas.moverBloco(id, d)),
    removerBloco: (id) =>
      Alert.alert("Remover bloco", "Remover este bloco e seus exercícios?", [
        { text: "Cancelar", style: "cancel" },
        { text: "Remover", style: "destructive", onPress: () => executar(() => fichas.removerBloco(id)) },
      ]),
    agruparComProximo: (id) => executar(() => fichas.agruparComProximo(id)),
    adicionarExercicio: (blocoId) => setDestino({ tipo: "bloco", blocoId }),
    atualizarExercicio: (id, faixa) => executar(() => fichas.atualizarExercicioDoBloco(id, faixa)),
    moverExercicio: (id, d) => executar(() => fichas.moverExercicioNoBloco(id, d)),
    removerExercicio: (id) => executar(() => fichas.removerExercicioDoBloco(id)),
    desagrupar: (id) => executar(() => fichas.desagruparExercicio(id)),
  };

  async function adicionarEscolhidos(ids: number[]) {
    const d = destino;
    setDestino(null);
    if (!d || !ficha) return;
    await executar(async () => {
      if (d.tipo === "novoBloco") {
        await fichas.adicionarBloco(ficha.id, {
          series: PADRAO_BLOCO.series,
          descansoSeg: PADRAO_BLOCO.descansoSeg,
          exercicios: ids.map(novoExercicio),
        });
      } else {
        for (const id of ids) await fichas.adicionarExercicioAoBloco(d.blocoId, novoExercicio(id));
      }
    });
  }

  if (ficha === undefined) return <ThemedText muted>Carregando…</ThemedText>;
  if (ficha === null) return <ThemedText muted>Ficha não encontrada.</ThemedText>;

  return (
    <>
      <Stack.Title>{ficha.nome}</Stack.Title>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={[styles.conteudo, { padding: spacing.md, gap: spacing.md }]}
        keyboardShouldPersistTaps="handled"
      >
        {ficha.blocos.length === 0 && (
          <ThemedText muted>Ficha vazia. Adicione o primeiro bloco de exercícios.</ThemedText>
        )}
        {ficha.blocos.map((b, i) => (
          <BlocoCard
            // A chave inclui séries/descanso para reiniciar os campos quando o banco muda.
            key={`${b.id}:${b.series}:${b.descansoSeg}`}
            bloco={b}
            indice={i}
            total={ficha.blocos.length}
            acoes={acoes}
          />
        ))}
        <Botao
          testID="ficha-adicionar-bloco"
          label="+ Adicionar bloco"
          variante="primario"
          onPress={() => setDestino({ tipo: "novoBloco" })}
        />
      </ScrollView>
      {destino && (
        <SeletorExercicios
          titulo={destino.tipo === "novoBloco" ? "Novo bloco" : "Adicionar ao bloco"}
          onCancelar={() => setDestino(null)}
          onConfirmar={adicionarEscolhidos}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  conteudo: { paddingBottom: 48 },
});
