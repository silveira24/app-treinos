import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useRepos, type ItemHistorico } from "@/db";
import { useAppTheme } from "@/theme";

import { formatarDataHora, formatarDuracao, formatarQtdSeries, formatarVolume } from "./formato";

/** Aba Histórico: treinos finalizados, mais recentes primeiro. Toque abre o detalhe. */
export function ListaHistorico() {
  const { treinos } = useRepos();
  const { colors, spacing, radius } = useAppTheme();
  const [lista, setLista] = useState<ItemHistorico[] | null>(null);

  // Recarrega ao voltar para a aba (ex.: depois de finalizar ou apagar um treino).
  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      treinos.listarHistorico().then((itens) => {
        if (ativo) setLista(itens);
      });
      return () => {
        ativo = false;
      };
    }, [treinos]),
  );

  if (lista === null) return <ThemedText muted>Carregando…</ThemedText>;

  return (
    <FlatList
      testID="lista-historico"
      style={styles.flex}
      data={lista}
      keyExtractor={(t) => String(t.id)}
      contentContainerStyle={{ gap: spacing.sm }}
      ListEmptyComponent={
        <View testID="historico-vazio" style={{ gap: spacing.xs }}>
          <ThemedText variant="subtitle">Nenhum treino finalizado ainda.</ThemedText>
          <ThemedText muted>Inicie um treino na aba Treinar; ao finalizar, ele aparece aqui.</ThemedText>
        </View>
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
