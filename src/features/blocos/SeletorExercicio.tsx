import { router, Stack } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";

import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos } from "@/db";
import { filtrarExercicios } from "@/features/fichas/busca";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import type { Contexto } from "./fontes";

type Props = { contexto: Contexto; donoId: number; blocoId?: number };

/**
 * Seletor de exercícios do catálogo (tela), com busca e seleção única: tocar
 * num exercício já abre a tela de detalhe para escolher séries, descanso e reps.
 */
export function SeletorExercicio({ contexto, donoId, blocoId }: Props) {
  const { exercicios } = useRepos();
  const { colors, spacing, radius } = useAppTheme();
  const [busca, setBusca] = useState("");
  const { carga, tentarDeNovo } = useCarga(useCallback(() => exercicios.listar(), [exercicios]));
  const filtrados = carga.estado === "pronto" ? filtrarExercicios(carga.dados, busca) : [];

  function escolher(exercicioId: number) {
    router.push({
      pathname: "/bloco/novo",
      params: {
        contexto,
        donoId: String(donoId),
        exercicioId: String(exercicioId),
        ...(blocoId !== undefined ? { blocoId: String(blocoId) } : {}),
      },
    });
  }

  return (
    <>
      <Stack.Title>{blocoId !== undefined ? "Adicionar ao composto" : "Adicionar exercício"}</Stack.Title>
      <View
        style={[styles.tela, { backgroundColor: colors.background, padding: spacing.md, gap: spacing.md }]}
      >
        <TextInput
          testID="buscar-exercicio"
          accessibilityLabel="Buscar exercício"
          placeholder="Buscar por nome ou grupo"
          placeholderTextColor={colors.textMuted}
          value={busca}
          onChangeText={setBusca}
          autoCorrect={false}
          style={{
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: radius.sm,
            paddingHorizontal: spacing.sm,
            minHeight: 48,
            fontSize: 16,
          }}
        />
        {carga.estado === "carregando" ? (
          <Carregando />
        ) : carga.estado === "erro" ? (
          <TelaErro
            titulo="Não foi possível carregar os exercícios"
            erro={carga.erro}
            onTentarDeNovo={tentarDeNovo}
          />
        ) : (
          <FlatList
            style={styles.tela}
            data={filtrados}
            keyExtractor={(e) => String(e.id)}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            ListEmptyComponent={
              <EstadoVazio
                testID="seletor-vazio"
                titulo="Nenhum exercício encontrado."
                mensagem={
                  busca.trim()
                    ? "Confira a grafia ou busque pelo grupo muscular. Exercícios novos são cadastrados na aba Exercícios."
                    : "O catálogo está vazio. Cadastre exercícios na aba Exercícios."
                }
                acao={busca.trim() ? { label: "Limpar busca", onPress: () => setBusca("") } : undefined}
              />
            }
            renderItem={({ item }) => (
              <Pressable
                testID={`exercicio-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={item.nome}
                onPress={() => escolher(item.id)}
                style={({ pressed }) => [
                  styles.item,
                  {
                    borderBottomColor: colors.border,
                    minHeight: 56,
                    paddingVertical: spacing.sm,
                    gap: spacing.sm,
                    opacity: pressed ? 0.6 : 1,
                  },
                ]}
              >
                <View style={styles.tela}>
                  <ThemedText>{item.nome}</ThemedText>
                  <ThemedText variant="caption" muted>
                    {item.grupoMuscular}
                  </ThemedText>
                </View>
                <ThemedText variant="title" muted accessible={false}>
                  ›
                </ThemedText>
              </Pressable>
            )}
          />
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1 },
  item: { flexDirection: "row", alignItems: "center", borderBottomWidth: StyleSheet.hairlineWidth },
});
