import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, FlatList, Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useRepos, type Ficha, type Treino } from "@/db";
import { BannerTreino } from "@/features/treino/BannerTreino";
import { useAppTheme } from "@/theme";

import { Botao } from "@/components/Botao";
import { NomeFichaModal } from "./NomeFichaModal";

type Dialogo = { tipo: "criar" } | { tipo: "renomear"; ficha: Ficha } | { tipo: "treinoVazio" } | null;

/**
 * Aba Treinar: treino em andamento (continuar), iniciar treino (de uma ficha ou
 * vazio) e a lista de fichas (criar, renomear, apagar, abrir para editar).
 */
export function ListaFichas() {
  const { fichas, treinos } = useRepos();
  const { colors, spacing, radius } = useAppTheme();
  const [lista, setLista] = useState<Ficha[] | null>(null);
  const [emAndamento, setEmAndamento] = useState<Treino | null>(null);
  const [dialogo, setDialogo] = useState<Dialogo>(null);

  const recarregar = useCallback(async () => {
    setLista(await fichas.listar());
    setEmAndamento(await treinos.buscarEmAndamento());
  }, [fichas, treinos]);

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
    } else if (d.tipo === "treinoVazio") {
      await executar(async () => {
        await treinos.iniciarVazio(nome);
        router.push("/treino");
      });
    } else {
      await executar(() => fichas.renomear(d.ficha.id, nome));
    }
  }

  /**
   * Só um treino em andamento por vez: se já houver um, oferece continuar
   * em vez de iniciar outro. Retorna `true` se pode iniciar.
   */
  async function podeIniciar(): Promise<boolean> {
    const atual = await treinos.buscarEmAndamento();
    if (!atual) return true;
    Alert.alert(
      "Treino em andamento",
      `"${atual.nome}" ainda está em andamento. Continue ou finalize antes de iniciar outro.`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Continuar treino", onPress: () => router.push("/treino") },
      ],
    );
    return false;
  }

  async function iniciarDeFicha(ficha: Ficha) {
    if (!(await podeIniciar())) return;
    await executar(async () => {
      await treinos.iniciarDeFicha(ficha.id);
      router.push("/treino");
    });
  }

  async function iniciarVazio() {
    if (await podeIniciar()) setDialogo({ tipo: "treinoVazio" });
  }

  function confirmarApagar(ficha: Ficha) {
    Alert.alert("Apagar ficha", `Apagar "${ficha.nome}"? Os treinos já feitos continuam no histórico.`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Apagar", style: "destructive", onPress: () => executar(() => fichas.apagar(ficha.id)) },
    ]);
  }

  return (
    <View style={[styles.flex, { gap: spacing.md }]}>
      {emAndamento && <BannerTreino treino={emAndamento} />}
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <View style={styles.flex}>
          <Botao
            testID="nova-ficha"
            label="+ Nova ficha"
            variante="primario"
            onPress={() => setDialogo({ tipo: "criar" })}
          />
        </View>
        <View style={styles.flex}>
          <Botao testID="treino-vazio" label="+ Treino vazio" onPress={iniciarVazio} />
        </View>
      </View>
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
                <Botao
                  testID={`iniciar-${item.id}`}
                  label="Iniciar treino"
                  pequeno
                  variante="primario"
                  accessibilityLabel={`Iniciar treino ${item.nome}`}
                  onPress={() => iniciarDeFicha(item)}
                />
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
      {dialogo && dialogo.tipo !== "treinoVazio" && (
        <NomeFichaModal
          titulo={dialogo.tipo === "criar" ? "Nova ficha" : "Renomear ficha"}
          valorInicial={dialogo.tipo === "renomear" ? dialogo.ficha.nome : ""}
          onCancelar={() => setDialogo(null)}
          onSalvar={salvarNome}
        />
      )}
      {dialogo?.tipo === "treinoVazio" && (
        <NomeFichaModal
          titulo="Treino vazio"
          rotuloCampo="Nome do treino"
          placeholder="Ex.: Treino livre"
          valorInicial="Treino livre"
          rotuloSalvar="Iniciar"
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
