import { useKeepAwake } from "expo-keep-awake";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import {
  useRepos,
  type TreinoBloco,
  type TreinoBlocoExercicio,
  type TreinoCompleto,
  type UltimaCarga,
} from "@/db";
import { SeletorExercicios } from "@/features/fichas/SeletorExercicios";
import { PADRAO_BLOCO } from "@/features/fichas/validacao";
import { useAppTheme } from "@/theme";

import { BlocoTreino, type AcoesBlocoTreino } from "./BlocoTreino";
import { ajustarCarga, ajustarReps, formatarCarga, lerCarga } from "./carga";
import { chaveSerie, progresso, proximaPendente, rotuloSerie } from "./execucao";
import type { Rascunho } from "./LinhaSerie";
import { referenciaSerie } from "./referencia";
import { iniciaDescanso } from "./timer";
import { TimerDescanso } from "./TimerDescanso";
import { useTimer } from "./TimerProvider";

/** Onde os exercícios escolhidos no seletor vão parar. */
type Destino = { tipo: "novoBloco" } | { tipo: "bloco"; blocoId: number } | null;

const novoExercicio = (exercicioId: number) => ({
  exercicioId,
  repsMin: PADRAO_BLOCO.repsMin,
  repsMax: PADRAO_BLOCO.repsMax,
});

/** Volta para a aba Treinar (de onde a tela do treino é aberta). */
function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

/** Conjunto das séries já registradas no treino (chaves `chaveSerie`). */
function seriesFeitas(t: TreinoCompleto): Set<string> {
  const s = new Set<string>();
  for (const b of t.blocos) {
    for (const e of b.exercicios) for (const x of e.series) s.add(chaveSerie(e.id, x.numero));
  }
  return s;
}

/**
 * Tela do treino em andamento: blocos em ordem, séries na ordem de execução
 * (alternando num composto), marcar/desmarcar série (salva na hora), alterar o
 * treino do dia, finalizar e descartar. Marcar série dispara o timer de
 * descanso (num composto, só ao fim da rodada); a tela fica ligada enquanto aberta.
 */
export function TelaTreino() {
  useKeepAwake();
  const { treinos } = useRepos();
  const timer = useTimer();
  const { colors, spacing } = useAppTheme();
  // undefined = carregando; null = nenhum treino em andamento.
  const [treino, setTreino] = useState<TreinoCompleto | null | undefined>(undefined);
  const [ultimas, setUltimas] = useState<ReadonlyMap<number, UltimaCarga | null>>(new Map());
  const [rascunhos, setRascunhos] = useState<Record<string, Rascunho>>({});
  const [destino, setDestino] = useState<Destino>(null);
  const [ocupado, setOcupado] = useState(false);
  // A última carga vem de treinos finalizados: não muda durante o treino, então guardamos.
  const cacheUltimas = useRef(new Map<number, UltimaCarga | null>());

  const recarregar = useCallback(async () => {
    const t = await treinos.buscarEmAndamento();
    const completo = t ? await treinos.buscarCompleto(t.id) : null;
    if (completo) {
      const ids = new Set(completo.blocos.flatMap((b) => b.exercicios.map((e) => e.exercicioId)));
      for (const id of ids) {
        if (!cacheUltimas.current.has(id)) cacheUltimas.current.set(id, await treinos.ultimaCarga(id));
      }
      setUltimas(new Map(cacheUltimas.current));
    }
    setTreino(completo);
  }, [treinos]);

  useFocusEffect(
    useCallback(() => {
      recarregar();
    }, [recarregar]),
  );

  /** Roda uma alteração no banco, mostra erro se falhar e recarrega o treino. */
  async function executar(acao: () => Promise<unknown>) {
    setOcupado(true);
    try {
      await acao();
    } catch (e) {
      Alert.alert("Não deu certo", e instanceof Error ? e.message : String(e));
    }
    await recarregar();
    setOcupado(false);
  }

  if (treino === undefined) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background, padding: spacing.md }]}>
        <ThemedText muted>Carregando…</ThemedText>
      </View>
    );
  }
  if (treino === null) {
    return (
      <View
        style={[styles.flex, { backgroundColor: colors.background, padding: spacing.md, gap: spacing.md }]}
      >
        <ThemedText muted>Nenhum treino em andamento.</ThemedText>
        <Botao label="Voltar" onPress={voltar} />
      </View>
    );
  }

  const t = treino;
  const feitas = seriesFeitas(t);
  const proxima = proximaPendente(t.blocos, feitas);
  const prog = progresso(t.blocos, feitas);

  /** Valores mostrados numa série ainda não feita: o rascunho, ou a referência. */
  function valores(e: TreinoBlocoExercicio, numero: number): Rascunho {
    const r = rascunhos[chaveSerie(e.id, numero)];
    if (r) return r;
    const u = ultimas.get(e.exercicioId) ?? null;
    const ref = referenciaSerie({
      repsMin: e.repsMin,
      repsMax: e.repsMax,
      ultima: u,
      feitasNoTreino: e.series,
      numero,
    });
    return { reps: ref.reps, cargaTexto: formatarCarga(ref.cargaKg) };
  }

  function mudarRascunho(e: TreinoBlocoExercicio, numero: number, f: (r: Rascunho) => Rascunho) {
    const atual = valores(e, numero);
    setRascunhos((rs) => ({ ...rs, [chaveSerie(e.id, numero)]: f(rs[chaveSerie(e.id, numero)] ?? atual) }));
  }

  function textoProxima(): string {
    if (!proxima) return prog.total === 0 ? "Treino vazio" : "Todas as séries feitas!";
    const b = t.blocos[proxima.blocoIndice];
    const e = b.exercicios[proxima.exercicioIndice];
    return `Próxima: ${rotuloSerie(proxima.exercicioIndice, proxima.numero)} · ${e.exercicioNome}`;
  }

  const acoes: AcoesBlocoTreino = {
    valores,
    ajustarReps: (e, n, d) => mudarRascunho(e, n, (r) => ({ ...r, reps: ajustarReps(r.reps, d) })),
    ajustarCarga: (e, n, passos) =>
      mudarRascunho(e, n, (r) => ({
        ...r,
        cargaTexto: formatarCarga(ajustarCarga(lerCarga(r.cargaTexto) ?? 0, passos)),
      })),
    digitarCarga: (e, n, texto) => mudarRascunho(e, n, (r) => ({ ...r, cargaTexto: texto })),
    confirmarCarga: (e, n) =>
      mudarRascunho(e, n, (r) => {
        const kg = lerCarga(r.cargaTexto);
        return kg === null ? r : { ...r, cargaTexto: formatarCarga(kg) };
      }),
    alternarSerie: (e, numero) => {
      const feita = e.series.find((s) => s.numero === numero);
      const chave = chaveSerie(e.id, numero);
      if (feita) {
        // Ao desmarcar, os valores voltam para o campo para ajustar e marcar de novo.
        setRascunhos((rs) => ({
          ...rs,
          [chave]: { reps: feita.reps, cargaTexto: formatarCarga(feita.cargaKg) },
        }));
        executar(() => treinos.apagarSerie(feita.id));
        return;
      }
      const v = valores(e, numero);
      const cargaKg = lerCarga(v.cargaTexto);
      if (cargaKg === null) {
        Alert.alert("Carga inválida", "Informe a carga em kg (ex.: 20 ou 12,5).");
        return;
      }
      executar(async () => {
        await treinos.registrarSerie({ treinoBlocoExercicioId: e.id, numero, reps: v.reps, cargaKg });
        const bloco = t.blocos.find((b) => b.exercicios.some((x) => x.id === e.id));
        if (bloco && iniciaDescanso(bloco, e.id, numero)) timer.iniciar(bloco.descansoSeg);
        setRascunhos((rs) => {
          const resto = { ...rs };
          delete resto[chave];
          return resto;
        });
      });
    },
    adicionarSerie: (b) => executar(() => treinos.adicionarSerie(b.id)),
    removerSerie: (b) => {
      const perde = b.exercicios.some((e) => e.series.some((s) => s.numero === b.series));
      const remover = () => executar(() => treinos.removerSerie(b.id));
      if (!perde) return remover();
      Alert.alert("Remover série", "A última série já foi registrada. Remover mesmo assim?", [
        { text: "Cancelar", style: "cancel" },
        { text: "Remover", style: "destructive", onPress: remover },
      ]);
    },
    adicionarExercicio: (b) => setDestino({ tipo: "bloco", blocoId: b.id }),
    removerExercicio: (e) => {
      const remover = () => executar(() => treinos.removerExercicioDoBloco(e.id));
      if (e.series.length === 0) return remover();
      Alert.alert("Remover exercício", `Remover ${e.exercicioNome} e as séries registradas dele?`, [
        { text: "Cancelar", style: "cancel" },
        { text: "Remover", style: "destructive", onPress: remover },
      ]);
    },
    removerBloco: (b) =>
      Alert.alert("Remover bloco", "Remover este bloco do treino de hoje? A ficha não muda.", [
        { text: "Cancelar", style: "cancel" },
        { text: "Remover", style: "destructive", onPress: () => executar(() => treinos.removerBloco(b.id)) },
      ]),
  };

  async function adicionarEscolhidos(ids: number[]) {
    const d = destino;
    setDestino(null);
    if (!d) return;
    await executar(async () => {
      if (d.tipo === "novoBloco") {
        await treinos.adicionarBloco(t.id, {
          series: PADRAO_BLOCO.series,
          descansoSeg: PADRAO_BLOCO.descansoSeg,
          exercicios: ids.map(novoExercicio),
        });
      } else {
        for (const id of ids) await treinos.adicionarExercicioAoBloco(d.blocoId, novoExercicio(id));
      }
    });
  }

  function confirmarFinalizar() {
    const pendentes = prog.total - prog.feitas;
    const detalhe =
      prog.feitas === 0
        ? "Nenhuma série foi registrada."
        : `${prog.feitas} de ${prog.total} séries feitas${pendentes > 0 ? ` (${pendentes} pendentes)` : ""}.`;
    Alert.alert("Finalizar treino?", `${detalhe} O treino vai para o histórico.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Finalizar",
        onPress: async () => {
          await executar(() => treinos.finalizar(t.id));
          timer.pular();
          voltar();
        },
      },
    ]);
  }

  function confirmarDescartar() {
    Alert.alert("Descartar treino?", "O treino e as séries registradas serão apagados.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Descartar",
        style: "destructive",
        onPress: async () => {
          await executar(() => treinos.apagar(t.id));
          timer.pular();
          voltar();
        },
      },
    ]);
  }

  return (
    <>
      <Stack.Title>{t.nome}</Stack.Title>
      <View testID="tela-treino" style={[styles.flex, { backgroundColor: colors.background }]}>
        {/* Resumo fixo no topo: sempre mostra o timer de descanso, a próxima série e o progresso. */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            borderBottomWidth: StyleSheet.hairlineWidth,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            gap: spacing.xs,
          }}
        >
          <TimerDescanso />
          <ThemedText testID="proxima-serie" style={{ color: colors.primary, fontWeight: "600" }}>
            {textoProxima()}
          </ThemedText>
          <ThemedText variant="caption" muted testID="progresso">
            Séries feitas: {prog.feitas}/{prog.total}
          </ThemedText>
        </View>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.conteudo, { padding: spacing.md, gap: spacing.md }]}
          keyboardShouldPersistTaps="handled"
        >
          {t.blocos.length === 0 && (
            <ThemedText muted>Treino sem exercícios. Adicione o primeiro bloco.</ThemedText>
          )}
          {t.blocos.map((b: TreinoBloco, i) => (
            <BlocoTreino
              key={b.id}
              bloco={b}
              indice={i}
              proxima={proxima}
              ultimas={ultimas}
              ocupado={ocupado}
              acoes={acoes}
            />
          ))}

          <Botao
            testID="adicionar-bloco"
            label="+ Adicionar bloco"
            onPress={() => setDestino({ tipo: "novoBloco" })}
          />
          <Botao
            testID="finalizar-treino"
            label="Finalizar treino"
            variante="primario"
            disabled={ocupado}
            onPress={confirmarFinalizar}
          />
          <Botao
            testID="descartar-treino"
            label="Descartar treino"
            variante="perigo"
            disabled={ocupado}
            onPress={confirmarDescartar}
          />
        </ScrollView>
      </View>
      {destino && (
        <SeletorExercicios
          titulo={destino.tipo === "novoBloco" ? "Novo bloco" : "Adicionar ao bloco"}
          onCancelar={() => setDestino(null)}
          onConfirmar={adicionarEscolhidos}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  conteudo: { paddingBottom: 48 },
});
