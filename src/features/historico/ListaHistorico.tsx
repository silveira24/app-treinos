import { router } from "expo-router";
import { useCallback } from "react";
import { FlatList, Pressable, StyleSheet } from "react-native";

import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos } from "@/db";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import { formatarDataHora, formatarDuracao, formatarQtdSeries, formatarVolume } from "./formato";

/** Aba Histórico: treinos finalizados, mais recentes primeiro. Toque abre o detalhe. */
export function ListaHistorico() {
  const { treinos } = useRepos();
  const { colors, spacing, radius } = useAppTheme();
  // Recarrega ao voltar para a aba (ex.: depois de finalizar ou apagar um treino).
  const { carga, tentarDeNovo } = useCarga(
    useCallback(() => treinos.listarHistorico(), [treinos]),
  );

  if (carga.estado === "carregando") return <Carregando />;
  if (carga.estado === "erro") {
    return (
      <TelaErro titulo="Não foi possível carregar o histórico" erro={carga.erro} onTentarDeNovo={tentarDeNovo} />
    );
  }
  const lista = carga.dados;

  return (
    <FlatList
      testID="lista-historico"
      style={styles.flex}
      data={lista}
      keyExtractor={(t) => String(t.id)}
      contentContainerStyle={{ gap: spacing.sm }}
      ListEmptyComponent={
        <EstadoVazio
          testID="historico-vazio"
          titulo="Nenhum treino finalizado ainda."
          mensagem="Inicie um treino na aba Treinar; ao finalizar, ele aparece aqui com duração e volume."
          acao={{ label: "Ir para Treinar", testID: "ir-para-treinar", onPress: () => router.navigate("/") }}
        />
      }
      renderItem={({ item }) => (
        <Pressable
          testID={`historico-item-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={`Ver treino ${item.nome}`}
          onPress={() => router.push(`/historico/${item.id}`)}
          style={({ pressed }) => ({
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: StyleSheet.hairlineWidth,
            borderRadius: radius.md,
            padding: spacing.md,
            gap: spacing.xs,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <ThemedText variant="caption" muted>
            {formatarDataHora(item.inicio)}
          </ThemedText>
          <ThemedText variant="subtitle">{item.nome}</ThemedText>
          <ThemedText testID={`historico-resumo-${item.id}`}>
            {`${formatarDuracao(item.duracaoMs)} · ${formatarVolume(item.volumeKg)} · ${formatarQtdSeries(item.totalSeries)}`}
          </ThemedText>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
