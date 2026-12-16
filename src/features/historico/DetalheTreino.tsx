import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import { useRepos, type TreinoCompleto } from "@/db";
import { formatarCarga } from "@/features/treino/carga";
import { useAppTheme } from "@/theme";

import { agruparParaExibicao, volume, type BlocoExibicao } from "./agrupamento";
import { formatarDataHora, formatarDuracao, formatarQtdSeries, formatarVolume } from "./formato";

/** Detalhe de um treino do histórico: resumo, blocos (compostos agrupados) e séries. */
export function DetalheTreino({ id }: { id: number }) {
  const { treinos } = useRepos();
  const { spacing } = useAppTheme();
  // undefined = carregando; null = não encontrado.
  const [treino, setTreino] = useState<TreinoCompleto | null | undefined>(undefined);

  useEffect(() => {
    let ativo = true;
    (Number.isInteger(id) ? treinos.buscarCompleto(id) : Promise.resolve(null)).then((t) => {
      if (ativo) setTreino(t);
    });
    return () => {
      ativo = false;
    };
  }, [id, treinos]);

  const blocos = useMemo(() => (treino ? agruparParaExibicao(treino.blocos) : []), [treino]);

  if (treino === undefined) return <ThemedText muted>Carregando…</ThemedText>;
  if (treino === null) return <ThemedText muted>Treino não encontrado.</ThemedText>;

  const todasSeries = treino.blocos.flatMap((b) => b.exercicios.flatMap((e) => e.series));

  function confirmarApagar(t: TreinoCompleto) {
    Alert.alert("Apagar treino?", `Apagar "${t.nome}" do histórico? Isso não pode ser desfeito.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Apagar",
        style: "destructive",
        onPress: async () => {
          try {
            await treinos.apagar(t.id);
            router.back();
          } catch (e) {
            Alert.alert("Não deu certo", e instanceof Error ? e.message : String(e));
          }
        },
      },
    ]);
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

      {blocos.length === 0 && <ThemedText muted>Nenhum exercício neste treino.</ThemedText>}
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
