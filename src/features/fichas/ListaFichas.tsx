import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, FlatList, Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useRepos, type Ficha } from "@/db";
import { useAppTheme } from "@/theme";

import { Botao } from "./Botao";
import { NomeFichaModal } from "./NomeFichaModal";

type Dialogo = { tipo: "criar" } | { tipo: "renomear"; ficha: Ficha } | null;

/** Lista de fichas da aba Treinar: criar, renomear, apagar e abrir para editar. */
export function ListaFichas() {
  const { fichas } = useRepos();
  const { colors, spacing, radius } = useAppTheme();
  const [lista, setLista] = useState<Ficha[] | null>(null);
  const [dialogo, setDialogo] = useState<Dialogo>(null);

  const recarregar = useCallback(async () => {
    setLista(await fichas.listar());
  }, [fichas]);

  // Recarrega ao voltar para a aba (ex.: depois de editar uma ficha).
  useFocusEffect(
    useCallback(() => {
      recarregar();
    }, [recarregar]),
  );

  async function executar(acao: () => Promise<unknown>) {
    try {
      await acao();
    } catch (e) {
      Alert.alert("Não deu certo", e instanceof Error ? e.message : String(e));
    }
    await recarregar();
  }

  async function salvarNome(nome: string) {
    const d = dialogo;
    setDialogo(null);
    if (!d) return;
    if (d.tipo === "criar") {
      await executar(async () => {
        const nova = await fichas.criar(nome);
        router.push(`/ficha/${nova.id}`);
      });
    } else {
      await executar(() => fichas.renomear(d.ficha.id, nome));
    }
  }

  function confirmarApagar(ficha: Ficha) {
    Alert.alert("Apagar ficha", `Apagar "${ficha.nome}"? Os treinos já feitos continuam no histórico.`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Apagar", style: "destructive", onPress: () => executar(() => fichas.apagar(ficha.id)) },
    ]);
  }

  return (
    <View style={[styles.flex, { gap: spacing.md }]}>
      <Botao label="+ Nova ficha" variante="primario" onPress={() => setDialogo({ tipo: "criar" })} />
      {lista === null ? (
        <ThemedText muted>Carregando…</ThemedText>
      ) : (
        <FlatList
          style={styles.flex}
          data={lista}
          keyExtractor={(f) => String(f.id)}
          contentContainerStyle={{ gap: spacing.sm }}
          ListEmptyComponent={
            <ThemedText muted>Nenhuma ficha ainda. Crie a primeira com “Nova ficha”.</ThemedText>
          }
          renderItem={({ item }) => (
            <View
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: StyleSheet.hairlineWidth,
                borderRadius: radius.md,
                padding: spacing.md,
                gap: spacing.sm,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Editar ficha ${item.nome}`}
                onPress={() => router.push(`/ficha/${item.id}`)}
              >
                <ThemedText variant="subtitle">{item.nome}</ThemedText>
                <ThemedText variant="caption" muted>
                  Toque para editar
                </ThemedText>
              </Pressable>
              <View style={[styles.linha, { gap: spacing.sm }]}>
                {/* Fase 5: iniciar treino a partir da ficha. */}
                <Botao label="Iniciar treino" pequeno disabled accessibilityHint="Em breve" />
                <View style={styles.flex} />
                <Botao
                  label="Renomear"
                  pequeno
                  accessibilityLabel={`Renomear ${item.nome}`}
                  onPress={() => setDialogo({ tipo: "renomear", ficha: item })}
                />
                <Botao
                  label="Apagar"
                  pequeno
                  variante="perigo"
                  accessibilityLabel={`Apagar ${item.nome}`}
                  onPress={() => confirmarApagar(item)}
                />
              </View>
            </View>
          )}
        />
      )}
      {dialogo && (
        <NomeFichaModal
          titulo={dialogo.tipo === "criar" ? "Nova ficha" : "Renomear ficha"}
          valorInicial={dialogo.tipo === "renomear" ? dialogo.ficha.nome : ""}
          onCancelar={() => setDialogo(null)}
          onSalvar={salvarNome}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center" },
});
