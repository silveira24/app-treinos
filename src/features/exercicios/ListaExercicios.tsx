import { Link, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, SectionList, StyleSheet, TextInput, View } from "react-native";

import { LinkButton } from "@/components/LinkButton";
import { ThemedText } from "@/components/ThemedText";
import { useRepos, type Exercicio } from "@/db";
import { useAppTheme } from "@/theme";

import { secoesDoCatalogo } from "./catalogo";
import { textoContagem } from "./ContagemExercicios";

/** Catálogo: busca + lista agrupada por grupo muscular. Recarrega sempre que a tela ganha foco. */
export function ListaExercicios() {
  const { exercicios } = useRepos();
  const { colors, spacing, radius, typography } = useAppTheme();
  const [lista, setLista] = useState<Exercicio[] | null>(null);
  const [busca, setBusca] = useState("");

  // useFocusEffect roda ao abrir a aba e ao voltar para ela (ex.: depois de salvar no formulário).
  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      exercicios.listar().then((l) => {
        if (ativo) setLista(l);
      });
      return () => {
        ativo = false;
      };
    }, [exercicios]),
  );

  const secoes = useMemo(() => secoesDoCatalogo(lista ?? [], busca), [lista, busca]);

  if (lista === null) return <ThemedText muted>Carregando…</ThemedText>;

  return (
    <View style={[styles.flex, { gap: spacing.sm }]}>
      <ThemedText muted>{textoContagem(lista.length)}</ThemedText>
      <TextInput
        value={busca}
        onChangeText={setBusca}
        placeholder="Buscar exercício"
        placeholderTextColor={colors.textMuted}
        autoCorrect={false}
        clearButtonMode="while-editing"
        accessibilityLabel="Buscar exercício"
        style={[
          typography.body,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: StyleSheet.hairlineWidth,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          },
        ]}
      />
      <LinkButton href="/exercicio/novo" label="Novo exercício" />
      <SectionList
        style={styles.flex}
        sections={secoes}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled
        renderSectionHeader={({ section }) => (
          <View style={{ backgroundColor: colors.background, paddingVertical: spacing.xs }}>
            <ThemedText variant="subtitle">{section.title}</ThemedText>
          </View>
        )}
        renderItem={({ item }) => (
          <Link href={{ pathname: "/exercicio/[id]", params: { id: String(item.id) } }} asChild>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => ({
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.md,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <ThemedText>{item.nome}</ThemedText>
            </Pressable>
          </Link>
        )}
        ListEmptyComponent={
          <ThemedText muted style={{ paddingVertical: spacing.md }}>
            {busca.trim() ? "Nenhum exercício encontrado." : "Nenhum exercício cadastrado."}
          </ThemedText>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
