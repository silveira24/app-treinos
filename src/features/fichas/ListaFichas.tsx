import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, FlatList, Pressable, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos, type Ficha } from "@/db";
import { BannerTreino } from "@/features/treino/BannerTreino";
import { confirmarDestrutivo } from "@/lib/confirmar";
import { tentar } from "@/lib/erros";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import { NomeFichaModal } from "./NomeFichaModal";

type Dialogo = { tipo: "criar" } | { tipo: "renomear"; ficha: Ficha } | { tipo: "treinoVazio" } | null;

/**
 * Aba Treinar: treino em andamento (continuar), iniciar treino (de uma ficha ou
 * vazio) e a lista de fichas (criar, renomear, apagar, abrir para editar).
 */
export function ListaFichas() {
  const { fichas, treinos } = useRepos();
  const { colors, spacing, radius } = useAppTheme();
  const [dialogo, setDialogo] = useState<Dialogo>(null);

  // Recarrega ao voltar para a aba (ex.: depois de editar uma ficha).
  const { carga, recarregar, tentarDeNovo } = useCarga(
    useCallback(async () => {
      const lista = await fichas.listar();
      const emAndamento = await treinos.buscarEmAndamento();
      return { lista, emAndamento };
    }, [fichas, treinos]),
  );

  /** Roda uma alteração no banco, avisa se falhar e recarrega a lista. */
  async function executar(acao: () => Promise<unknown>) {
    await tentar(acao);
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
    const r = await tentar(() => treinos.buscarEmAndamento());
    if (!r.ok) return false;
    const atual = r.valor;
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
    confirmarDestrutivo(
      "Apagar ficha?",
      `Apagar "${ficha.nome}"? Os treinos já feitos continuam no histórico.`,
      () => executar(() => fichas.apagar(ficha.id)),
    );
  }

  if (carga.estado === "carregando") return <Carregando />;
  if (carga.estado === "erro") {
    return (
      <TelaErro titulo="Não foi possível carregar as fichas" erro={carga.erro} onTentarDeNovo={tentarDeNovo} />
    );
  }
  const { lista, emAndamento } = carga.dados;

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
      <FlatList
          style={styles.flex}
          data={lista}
          keyExtractor={(f) => String(f.id)}
          contentContainerStyle={{ gap: spacing.sm }}
          ListEmptyComponent={
            <EstadoVazio
              testID="fichas-vazio"
              titulo="Nenhuma ficha ainda"
              mensagem="Monte uma ficha com os exercícios do seu treino para iniciar com um toque na academia. Para treinar sem ficha, use “+ Treino vazio”."
              acao={{
                label: "Criar minha primeira ficha",
                testID: "vazio-criar-ficha",
                onPress: () => setDialogo({ tipo: "criar" }),
              }}
            />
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
