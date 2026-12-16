import { router, Stack } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import DraggableFlatList, { ScaleDecorator } from "react-native-draggable-flatlist";

import { Botao } from "@/components/Botao";
import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos, type FichaBloco } from "@/db";
import { CartaoBloco } from "@/features/blocos/CartaoBloco";
import { resumoFicha } from "@/features/blocos/formato";
import { abrirEdicaoBloco, abrirSeletor } from "@/features/blocos/navegacao";
import { useIniciarTreino } from "@/features/treino/useIniciarTreino";
import { confirmarDestrutivo } from "@/lib/confirmar";
import { tentar } from "@/lib/erros";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import { NomeFichaModal } from "./NomeFichaModal";

/**
 * Detalhe da ficha: "Iniciar treino" no topo, os blocos como cartões somente
 * leitura (tocar edita; segurar e arrastar reordena; "+ Composto" junta um
 * exercício ao bloco), "+ Adicionar exercício" e, no fim, renomear/apagar.
 */
export function DetalheFicha({ fichaId }: { fichaId: number }) {
  const { fichas } = useRepos();
  const { colors, spacing } = useAppTheme();
  const iniciar = useIniciarTreino();
  const [renomeando, setRenomeando] = useState(false);
  // Ordem mostrada enquanto a nova ordem (arrastada) é gravada, para não "pular" de volta.
  const [ordemLocal, setOrdemLocal] = useState<FichaBloco[] | null>(null);

  // null = a ficha não existe.
  const { carga, recarregar, tentarDeNovo } = useCarga(
    useCallback(
      () => (Number.isInteger(fichaId) ? fichas.buscarCompleta(fichaId) : Promise.resolve(null)),
      [fichas, fichaId],
    ),
  );

  if (carga.estado === "carregando") return <Carregando />;
  if (carga.estado === "erro") {
    return (
      <TelaErro titulo="Não foi possível abrir a ficha" erro={carga.erro} onTentarDeNovo={tentarDeNovo} />
    );
  }
  const ficha = carga.dados;
  if (ficha === null) {
    return (
      <View style={{ padding: spacing.md }}>
        <EstadoVazio
          titulo="Ficha não encontrada."
          mensagem="Ela pode ter sido apagada. Volte para a aba Treinar."
        />
      </View>
    );
  }
  const blocos = ordemLocal ?? ficha.blocos;

  async function reordenar(nova: FichaBloco[]) {
    setOrdemLocal(nova);
    await tentar(() =>
      fichas.reordenarBlocos(
        fichaId,
        nova.map((b) => b.id),
      ),
    );
    await recarregar();
    setOrdemLocal(null);
  }

  async function renomear(nome: string) {
    setRenomeando(false);
    await tentar(() => fichas.renomear(fichaId, nome));
    await recarregar();
  }

  function confirmarApagar() {
    confirmarDestrutivo(
      "Apagar ficha?",
      `Apagar "${ficha!.nome}"? Os treinos já feitos continuam no histórico.`,
      async () => {
        const r = await tentar(() => fichas.apagar(fichaId));
        if (r.ok) router.back();
      },
    );
  }

  const cabecalho = (
    <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
      <Botao
        testID="iniciar-treino"
        label="▶ Iniciar treino"
        variante="primario"
        grande
        accessibilityLabel={`Iniciar treino ${ficha.nome}`}
        disabled={ficha.blocos.length === 0}
        onPress={() => iniciar.iniciarDeFicha(fichaId)}
      />
      <ThemedText variant="caption" muted testID="resumo-ficha">
        {resumoFicha(ficha.blocos.map((b) => b.exercicios.length))}
        {ficha.blocos.length > 1 ? " · Segure e arraste para reordenar" : ""}
      </ThemedText>
      {ficha.blocos.length === 0 && (
        <EstadoVazio
          testID="ficha-vazia"
          titulo="Ficha vazia"
          mensagem="Adicione o primeiro exercício com “+ Adicionar exercício”. Para um bi-set ou tri-set, use “+ Composto” no cartão do exercício."
        />
      )}
    </View>
  );

  const rodape = (
    <View style={{ gap: spacing.md, marginTop: spacing.md }}>
      <Botao
        testID="ficha-adicionar-exercicio"
        label="+ Adicionar exercício"
        variante={ficha.blocos.length === 0 ? "primario" : "secundario"}
        onPress={() => abrirSeletor({ contexto: "ficha", donoId: fichaId })}
      />
      <View
        style={[
          styles.linha,
          {
            gap: spacing.sm,
            borderTopColor: colors.border,
            borderTopWidth: StyleSheet.hairlineWidth,
            paddingTop: spacing.md,
          },
        ]}
      >
        <View style={styles.flex}>
          <Botao testID="renomear-ficha" label="Renomear ficha" pequeno onPress={() => setRenomeando(true)} />
        </View>
        <View style={styles.flex}>
          <Botao
            testID="apagar-ficha"
            label="Apagar ficha"
            pequeno
            variante="perigo"
            onPress={confirmarApagar}
          />
        </View>
      </View>
    </View>
  );

  return (
    <>
      <Stack.Title>{ficha.nome}</Stack.Title>
      <View testID="tela-ficha" style={[styles.flex, { backgroundColor: colors.background }]}>
        <DraggableFlatList
          data={blocos}
          keyExtractor={(b) => String(b.id)}
          containerStyle={styles.flex}
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}
          ListHeaderComponent={cabecalho}
          ListFooterComponent={rodape}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          onDragEnd={({ data, from, to }) => {
            if (from !== to) reordenar(data);
          }}
          renderItem={({ item, drag, isActive, getIndex }) => {
            const numero = (getIndex() ?? 0) + 1;
            return (
              <ScaleDecorator activeScale={1.03}>
                <CartaoBloco
                  bloco={item}
                  numero={numero}
                  ativo={isActive}
                  onPress={() => abrirEdicaoBloco("ficha", item.id)}
                  onLongPress={drag}
                  onComposto={() => abrirSeletor({ contexto: "ficha", donoId: fichaId, blocoId: item.id })}
                />
              </ScaleDecorator>
            );
          }}
        />
      </View>
      {renomeando && (
        <NomeFichaModal
          titulo="Renomear ficha"
          valorInicial={ficha.nome}
          onCancelar={() => setRenomeando(false)}
          onSalvar={renomear}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center" },
});
