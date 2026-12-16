import { Stack } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { useRepos } from "@/db";
import { confirmarDestrutivo } from "@/lib/confirmar";
import { tentar } from "@/lib/erros";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import { BlocoCard, type AcoesBloco } from "./BlocoCard";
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
  const [destino, setDestino] = useState<Destino>(null);

  // null = a ficha não existe.
  const { carga, recarregar, tentarDeNovo } = useCarga(
    useCallback(
      () => (Number.isInteger(fichaId) ? fichas.buscarCompleta(fichaId) : Promise.resolve(null)),
      [fichas, fichaId],
    ),
  );
  const ficha = carga.estado === "pronto" ? carga.dados : null;

  /** Roda uma alteração no banco, avisa se falhar e recarrega a ficha. */
  async function executar(acao: () => Promise<unknown>) {
    await tentar(acao);
    await recarregar();
  }

  const acoes: AcoesBloco = {
    atualizarBloco: (id, p) => executar(() => fichas.atualizarBloco(id, p)),
    moverBloco: (id, d) => executar(() => fichas.moverBloco(id, d)),
    removerBloco: (id) =>
      confirmarDestrutivo(
        "Remover bloco?",
        "Remover este bloco e seus exercícios da ficha?",
        () => executar(() => fichas.removerBloco(id)),
        "Remover",
      ),
    agruparComProximo: (id) => executar(() => fichas.agruparComProximo(id)),
    adicionarExercicio: (blocoId) => setDestino({ tipo: "bloco", blocoId }),
    atualizarExercicio: (id, faixa) => executar(() => fichas.atualizarExercicioDoBloco(id, faixa)),
    moverExercicio: (id, d) => executar(() => fichas.moverExercicioNoBloco(id, d)),
    removerExercicio: (id, nome) =>
      confirmarDestrutivo(
        "Remover exercício?",
        `Remover ${nome} deste bloco da ficha?`,
        () => executar(() => fichas.removerExercicioDoBloco(id)),
        "Remover",
      ),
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

  if (carga.estado === "carregando") return <Carregando />;
  if (carga.estado === "erro") {
    return <TelaErro titulo="Não foi possível abrir a ficha" erro={carga.erro} onTentarDeNovo={tentarDeNovo} />;
  }
  if (ficha === null) {
    return (
      <View style={{ padding: spacing.md }}>
        <EstadoVazio titulo="Ficha não encontrada." mensagem="Ela pode ter sido apagada. Volte para a aba Treinar." />
      </View>
    );
  }

  return (
    <>
      <Stack.Title>{ficha.nome}</Stack.Title>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={[styles.conteudo, { padding: spacing.md, gap: spacing.md }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {ficha.blocos.length === 0 && (
          <EstadoVazio
            testID="ficha-vazia"
            titulo="Ficha vazia"
            mensagem="Adicione o primeiro bloco com “+ Adicionar bloco”. Escolha 2 ou mais exercícios no mesmo bloco para montar um bi-set ou tri-set."
          />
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
