import { router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, SectionList, StyleSheet, TextInput, View } from "react-native";

import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { LinkButton } from "@/components/LinkButton";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos } from "@/db";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import { secoesDoCatalogo } from "./catalogo";
import { textoContagem } from "./ContagemExercicios";

/** Catálogo: busca + lista agrupada por grupo muscular. Recarrega sempre que a tela ganha foco. */
export function ListaExercicios() {
  const { exercicios } = useRepos();
  const { colors, spacing, radius, typography } = useAppTheme();
  const [busca, setBusca] = useState("");

  // Recarrega ao abrir a aba e ao voltar para ela (ex.: depois de salvar no formulário).
  const { carga, tentarDeNovo } = useCarga(
    useCallback(() => exercicios.listar(), [exercicios]),
  );
  const lista = carga.estado === "pronto" ? carga.dados : null;

  const secoes = useMemo(() => secoesDoCatalogo(lista ?? [], busca), [lista, busca]);

  if (carga.estado === "carregando") return <Carregando />;
  if (carga.estado === "erro") {
    return (
      <TelaErro titulo="Não foi possível carregar o catálogo" erro={carga.erro} onTentarDeNovo={tentarDeNovo} />
    );
  }
  if (lista === null) return null;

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
            minHeight: 48,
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
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/exercicio/[id]", params: { id: String(item.id) } })}
            style={({ pressed }) => ({
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderBottomWidth: StyleSheet.hairlineWidth,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.md,
              minHeight: 48,
              justifyContent: "center",
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <ThemedText>{item.nome}</ThemedText>
          </Pressable>
        )}
        ListEmptyComponent={
          busca.trim() ? (
            <EstadoVazio
              testID="catalogo-sem-resultado"
              titulo="Nenhum exercício encontrado."
              mensagem={`Nada corresponde a “${busca.trim()}”. Confira a grafia, busque pelo grupo muscular ou cadastre em “Novo exercício”.`}
              acao={{ label: "Limpar busca", testID: "limpar-busca", onPress: () => setBusca("") }}
            />
          ) : (
            <EstadoVazio
              testID="catalogo-vazio"
              titulo="Nenhum exercício cadastrado."
              mensagem="Cadastre os exercícios que você faz para montar suas fichas."
              acao={{ label: "Cadastrar exercício", onPress: () => router.push("/exercicio/novo") }}
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
