import { router } from "expo-router";
import { useCallback, useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos, type TreinoCompleto } from "@/db";
import { formatarCarga } from "@/features/treino/carga";
import { confirmarDestrutivo } from "@/lib/confirmar";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import { agruparParaExibicao, volume, type BlocoExibicao } from "./agrupamento";
import { formatarDataHora, formatarDuracao, formatarQtdSeries, formatarVolume } from "./formato";

/** Detalhe de um treino do histórico: resumo, blocos (compostos agrupados) e séries. */
export function DetalheTreino({ id }: { id: number }) {
  const { treinos } = useRepos();
  const { spacing } = useAppTheme();
  // null = não encontrado.
  const { carga, tentarDeNovo } = useCarga(
    useCallback(
      () => (Number.isInteger(id) ? treinos.buscarCompleto(id) : Promise.resolve(null)),
      [id, treinos],
    ),
  );
  const treino = carga.estado === "pronto" ? carga.dados : null;

  const blocos = useMemo(() => (treino ? agruparParaExibicao(treino.blocos) : []), [treino]);

  if (carga.estado === "carregando") return <Carregando />;
  if (carga.estado === "erro") {
    return <TelaErro titulo="Não foi possível abrir o treino" erro={carga.erro} onTentarDeNovo={tentarDeNovo} />;
  }
  if (treino === null) {
    return (
      <EstadoVazio
        titulo="Treino não encontrado."
        mensagem="Ele pode ter sido apagado. Volte para a lista do histórico."
        acao={{
          label: "Voltar",
          onPress: () => (router.canGoBack() ? router.back() : router.replace("/historico")),
        }}
      />
    );
  }

  const todasSeries = treino.blocos.flatMap((b) => b.exercicios.flatMap((e) => e.series));

  function confirmarApagar(t: TreinoCompleto) {
    confirmarDestrutivo(
      "Apagar treino?",
      `Apagar "${t.nome}" do histórico? Isso não pode ser desfeito.`,
      async () => {
        await treinos.apagar(t.id);
        router.back();
      },
    );
  }

  return (
    <ScrollView testID="detalhe-treino" contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.xl }}>
      <View style={{ gap: spacing.xs }}>
        <ThemedText variant="title">{treino.nome}</ThemedText>
        <ThemedText muted>{formatarDataHora(treino.inicio)}</ThemedText>
        {treino.fim === null ? (
          <ThemedText testID="detalhe-resumo">Em andamento</ThemedText>
        ) : (
          <ThemedText testID="detalhe-resumo">
            {`${formatarDuracao(treino.fim - treino.inicio)} · ${formatarVolume(volume(todasSeries))} · ${formatarQtdSeries(todasSeries.length)}`}
          </ThemedText>
        )}
      </View>

      {blocos.length === 0 && (
        <EstadoVazio titulo="Nenhum exercício neste treino." mensagem="Este treino foi finalizado sem blocos." />
      )}
      {blocos.map((b) => (
        <CartaoBloco key={b.id} bloco={b} />
      ))}

      <Botao
        testID="apagar-treino"
        label="Apagar treino"
        variante="perigo"
        accessibilityLabel={`Apagar treino ${treino.nome}`}
        onPress={() => confirmarApagar(treino)}
      />
    </ScrollView>
  );
}

function CartaoBloco({ bloco }: { bloco: BlocoExibicao }) {
  const { colors, spacing, radius } = useAppTheme();
  return (
    <View
      testID={`detalhe-bloco-${bloco.id}`}
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: radius.md,
        padding: spacing.md,
        gap: spacing.sm,
      }}
    >
      {bloco.rotulo && (
        <ThemedText variant="caption" style={{ color: colors.primary, fontWeight: "600" }}>
          {bloco.rotulo}
        </ThemedText>
      )}
      {bloco.exercicios.map((e) => (
        <View key={e.id} testID={`detalhe-exercicio-${e.id}`} style={{ gap: spacing.xs }}>
          <View style={styles.linha}>
            <ThemedText variant="subtitle" style={styles.flex}>
              {e.letra ? `${e.letra}. ${e.nome}` : e.nome}
            </ThemedText>
            <ThemedText variant="caption" muted testID={`volume-exercicio-${e.id}`}>
              {formatarVolume(e.volumeKg)}
            </ThemedText>
          </View>
          {e.series.length === 0 ? (
            <ThemedText variant="caption" muted>
              Nenhuma série feita.
            </ThemedText>
          ) : (
            e.series.map((s) => (
              <ThemedText key={s.id} testID={`serie-${s.id}`}>
                {`${e.letra ?? "Série "}${s.numero} — ${s.reps} × ${formatarCarga(s.cargaKg)} kg`}
              </ThemedText>
            ))
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center", gap: 8 },
});
