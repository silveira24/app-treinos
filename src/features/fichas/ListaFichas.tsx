import { router } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos } from "@/db";
import { resumoFicha } from "@/features/blocos/formato";
import { BannerTreino } from "@/features/treino/BannerTreino";
import { useIniciarTreino } from "@/features/treino/useIniciarTreino";
import { tentar } from "@/lib/erros";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import { NomeFichaModal } from "./NomeFichaModal";

type Dialogo = "criar" | "treinoVazio" | null;

/**
 * Aba Treinar: treino em andamento (continuar), nova ficha, treino vazio e as
 * fichas como cartões. Tocar numa ficha abre o detalhe dela (iniciar, editar,
 * renomear, apagar).
 */
export function ListaFichas() {
  const { fichas, treinos } = useRepos();
  const { colors, spacing, radius } = useAppTheme();
  const iniciar = useIniciarTreino();
  const [dialogo, setDialogo] = useState<Dialogo>(null);

  // Recarrega ao voltar para a aba (ex.: depois de editar uma ficha).
  const { carga, tentarDeNovo } = useCarga(
    useCallback(async () => {
      const lista = await fichas.listarComResumo();
      const emAndamento = await treinos.buscarEmAndamento();
      return { lista, emAndamento };
    }, [fichas, treinos]),
  );

  async function salvarNome(nome: string) {
    const d = dialogo;
    setDialogo(null);
    if (d === "criar") {
      const r = await tentar(() => fichas.criar(nome));
      if (r.ok) router.push(`/ficha/${r.valor.id}`);
    } else if (d === "treinoVazio") {
      await iniciar.iniciarVazio(nome);
    }
  }

  async function treinoVazio() {
    if (await iniciar.podeIniciar()) setDialogo("treinoVazio");
  }

  if (carga.estado === "carregando") return <Carregando />;
  if (carga.estado === "erro") {
    return (
      <TelaErro
        titulo="Não foi possível carregar as fichas"
        erro={carga.erro}
        onTentarDeNovo={tentarDeNovo}
      />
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
            onPress={() => setDialogo("criar")}
          />
        </View>
        <View style={styles.flex}>
          <Botao testID="treino-vazio" label="+ Treino vazio" onPress={treinoVazio} />
        </View>
      </View>
      <FlatList
        style={styles.flex}
        data={lista}
        keyExtractor={(f) => String(f.id)}
        contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.md }}
        ListEmptyComponent={
          <EstadoVazio
            testID="fichas-vazio"
            titulo="Nenhuma ficha ainda"
            mensagem="Monte uma ficha com os exercícios do seu treino para iniciar com um toque na academia. Para treinar sem ficha, use “+ Treino vazio”."
            acao={{
              label: "Criar minha primeira ficha",
              testID: "vazio-criar-ficha",
              onPress: () => setDialogo("criar"),
            }}
          />
        }
        renderItem={({ item }) => (
          <Pressable
            testID={`ficha-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`Abrir ficha ${item.nome}`}
            onPress={() => router.push(`/ficha/${item.id}`)}
            style={({ pressed }) => [
              styles.linha,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: StyleSheet.hairlineWidth,
                borderRadius: radius.md,
                padding: spacing.md,
                gap: spacing.sm,
                minHeight: 64,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <View style={styles.flex}>
              <ThemedText variant="subtitle">{item.nome}</ThemedText>
              <ThemedText variant="caption" muted>
                {resumoFicha(item.tamanhosBlocos)}
              </ThemedText>
            </View>
            <ThemedText variant="title" muted accessible={false}>
              ›
            </ThemedText>
          </Pressable>
        )}
      />
      {dialogo === "criar" && (
        <NomeFichaModal titulo="Nova ficha" onCancelar={() => setDialogo(null)} onSalvar={salvarNome} />
      )}
      {dialogo === "treinoVazio" && (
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
