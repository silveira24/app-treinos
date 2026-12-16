import { useKeepAwake } from "expo-keep-awake";
import { router, Stack } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos, type TreinoBlocoExercicio, type TreinoCompleto, type UltimaCarga } from "@/db";
import { abrirEdicaoBloco, abrirSeletor } from "@/features/blocos/navegacao";
import { confirmarDestrutivo } from "@/lib/confirmar";
import { tentar } from "@/lib/erros";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

import { ajustarCarga, ajustarReps, formatarCarga, lerCarga } from "./carga";
import type { Rascunho } from "./ControlesSerie";
import { CronometroTreino } from "./CronometroTreino";
import { ExercicioAtual } from "./ExercicioAtual";
import {
  chaveSerie,
  progresso,
  proximaDoBloco,
  proximaPendente,
  proximoBlocoPendente,
  rotuloSerie,
} from "./execucao";
import { FolhaExercicios } from "./FolhaExercicios";
import { referenciaSerie } from "./referencia";
import { iniciaDescanso } from "./timer";
import { TimerDescanso } from "./TimerDescanso";
import { useTimer } from "./TimerProvider";

/** Volta para a aba Treinar (fechando também o detalhe da ficha, se o treino foi aberto por ele). */
function voltar() {
  router.dismissTo("/");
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
 * Tela do treino em andamento: um exercício (bloco) por vez. Mostra só a série
 * da vez com reps/carga e "Concluir série" (salva na hora e inicia o descanso;
 * num composto, só ao fim da rodada). Ao terminar as séries do bloco, vai sozinha
 * para o próximo bloco pendente; "Pular exercício" e a folha "Exercícios" levam a
 * qualquer bloco. No topo, o tempo total do treino e o timer de descanso.
 * A tela fica ligada enquanto aberta.
 */
export function TelaTreino() {
  useKeepAwake();
  const { treinos } = useRepos();
  const timer = useTimer();
  const { colors, spacing } = useAppTheme();
  const [rascunhos, setRascunhos] = useState<Record<string, Rascunho>>({});
  const [ocupado, setOcupado] = useState(false);
  const [folhaAberta, setFolhaAberta] = useState(false);
  // Id (não índice) do bloco na tela: sobrevive a editar/reordenar/adicionar blocos.
  const [blocoAtualId, setBlocoAtualId] = useState<number | null>(null);
  // A última carga vem de treinos finalizados: não muda durante o treino, então guardamos.
  const cacheUltimas = useRef(new Map<number, UltimaCarga | null>());

  // null em `treino` = nenhum treino em andamento.
  const { carga, recarregar, tentarDeNovo } = useCarga(
    useCallback(async () => {
      const t = await treinos.buscarEmAndamento();
      const treino = t ? await treinos.buscarCompleto(t.id) : null;
      if (treino) {
        const ids = new Set(treino.blocos.flatMap((b) => b.exercicios.map((e) => e.exercicioId)));
        for (const id of ids) {
          if (!cacheUltimas.current.has(id)) cacheUltimas.current.set(id, await treinos.ultimaCarga(id));
        }
      }
      const ultimas: ReadonlyMap<number, UltimaCarga | null> = new Map(cacheUltimas.current);
      return { treino, ultimas };
    }, [treinos]),
  );

  /**
   * Roda uma alteração no banco, avisa se falhar e recarrega o treino.
   * Retorna `true` se a alteração deu certo.
   */
  async function executar(acao: () => Promise<unknown>): Promise<boolean> {
    setOcupado(true);
    const r = await tentar(acao);
    await recarregar();
    setOcupado(false);
    return r.ok;
  }

  if (carga.estado === "carregando") {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <Carregando />
      </View>
    );
  }
  if (carga.estado === "erro") {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TelaErro titulo="Não foi possível abrir o treino" erro={carga.erro} onTentarDeNovo={tentarDeNovo} />
      </View>
    );
  }
  if (carga.dados.treino === null) {
    return (
      <View
        style={[styles.flex, { backgroundColor: colors.background, padding: spacing.md, gap: spacing.md }]}
      >
        <EstadoVazio
          titulo="Nenhum treino em andamento."
          mensagem="Inicie um treino a partir de uma ficha (ou um treino vazio) na aba Treinar."
          acao={{ label: "Voltar", onPress: voltar }}
        />
      </View>
    );
  }

  const t = carga.dados.treino;
  const ultimas = carga.dados.ultimas;
  const feitas = seriesFeitas(t);
  const prog = progresso(t.blocos, feitas);
  const proximaGeral = proximaPendente(t.blocos, feitas);

  // Bloco na tela: o escolhido; senão (ao abrir/retomar, ou se ele sumiu) o da próxima série pendente.
  const escolhido = t.blocos.findIndex((b) => b.id === blocoAtualId);
  const indiceAtual = escolhido >= 0 ? escolhido : (proximaGeral?.blocoIndice ?? 0);
  const blocoAtual = t.blocos[indiceAtual] ?? null;
  const passo = blocoAtual ? proximaDoBloco(blocoAtual, indiceAtual, feitas) : null;
  const exercicioDaVez = blocoAtual && passo ? blocoAtual.exercicios[passo.exercicioIndice] : null;
  const indiceProximo = proximoBlocoPendente(t.blocos, indiceAtual, feitas);

  function irPara(indice: number | null) {
    if (indice === null) return;
    const b = t.blocos[indice];
    if (b) setBlocoAtualId(b.id);
  }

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

  /** Altera o rascunho da série da vez. */
  function mudarRascunho(f: (r: Rascunho) => Rascunho) {
    if (!exercicioDaVez || !passo) return;
    const chave = chaveSerie(exercicioDaVez.id, passo.numero);
    const atual = valores(exercicioDaVez, passo.numero);
    setRascunhos((rs) => ({ ...rs, [chave]: f(rs[chave] ?? atual) }));
  }

  function concluirSerie() {
    if (!blocoAtual || !exercicioDaVez || !passo) return;
    const e = exercicioDaVez;
    const numero = passo.numero;
    const chave = chaveSerie(e.id, numero);
    const v = valores(e, numero);
    const cargaKg = lerCarga(v.cargaTexto);
    if (cargaKg === null) {
      Alert.alert("Carga inválida", "Informe a carga em kg (ex.: 20 ou 12,5).");
      return;
    }
    const bloco = blocoAtual;
    const indice = indiceAtual;
    executar(async () => {
      await treinos.registrarSerie({ treinoBlocoExercicioId: e.id, numero, reps: v.reps, cargaKg });
      if (iniciaDescanso(bloco, e.id, numero)) timer.iniciar(bloco.descansoSeg);
      setRascunhos((rs) => {
        const resto = { ...rs };
        delete resto[chave];
        return resto;
      });
      // Terminou as séries deste bloco: vai para o próximo com pendências.
      // Se era a última do treino, fica neste bloco (e aparece "Todas as séries feitas!").
      const depois = new Set(feitas).add(chave);
      const seguinte = proximaDoBloco(bloco, indice, depois)
        ? null
        : proximoBlocoPendente(t.blocos, indice, depois);
      setBlocoAtualId(seguinte !== null ? t.blocos[seguinte].id : bloco.id);
    });
  }

  function desmarcar(e: TreinoBlocoExercicio, numero: number) {
    const feita = e.series.find((s) => s.numero === numero);
    if (!feita || !blocoAtual) return;
    const ei = blocoAtual.exercicios.findIndex((x) => x.id === e.id);
    const rotulo = blocoAtual.exercicios.length > 1 ? rotuloSerie(ei, numero) : `série ${numero}`;
    const blocoId = blocoAtual.id;
    confirmarDestrutivo(
      `Desfazer ${rotulo}?`,
      `${e.exercicioNome}: ${feita.reps} reps × ${formatarCarga(feita.cargaKg)} kg. A série volta a ficar pendente.`,
      () => {
        // Os valores voltam para os campos para ajustar e concluir de novo.
        setRascunhos((rs) => ({
          ...rs,
          [chaveSerie(e.id, numero)]: { reps: feita.reps, cargaTexto: formatarCarga(feita.cargaKg) },
        }));
        setBlocoAtualId(blocoId);
        return executar(() => treinos.apagarSerie(feita.id));
      },
      "Desfazer",
    );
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
          // Se der erro, fica na tela (o treino continua em andamento).
          if (!(await executar(() => treinos.finalizar(t.id)))) return;
          timer.pular();
          voltar();
        },
      },
    ]);
  }

  function confirmarDescartar() {
    setFolhaAberta(false);
    confirmarDestrutivo(
      "Descartar treino?",
      "O treino e as séries registradas serão apagados. Isso não pode ser desfeito.",
      async () => {
        if (!(await executar(() => treinos.apagar(t.id)))) return;
        timer.pular();
        voltar();
      },
      "Descartar",
    );
  }

  const tudoFeito = prog.total > 0 && prog.feitas === prog.total;

  return (
    <>
      <Stack.Title>{t.nome}</Stack.Title>
      <Stack.Toolbar placement="right" asChild>
        <Botao
          testID="finalizar-treino"
          label="Finalizar"
          pequeno
          disabled={ocupado}
          accessibilityLabel="Finalizar treino"
          onPress={confirmarFinalizar}
        />
      </Stack.Toolbar>
      <View testID="tela-treino" style={[styles.flex, { backgroundColor: colors.background }]}>
        {/* Faixa fixa no topo: tempo total, acesso à lista e o timer de descanso. */}
        <View
          style={{
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            borderBottomWidth: StyleSheet.hairlineWidth,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            gap: spacing.sm,
          }}
        >
          <View style={[styles.linha, { gap: spacing.sm }]}>
            <View style={styles.flex}>
              <CronometroTreino inicio={t.inicio} />
            </View>
            <Botao
              testID="abrir-exercicios"
              label={`Exercícios · ${prog.feitas}/${prog.total} séries`}
              accessibilityLabel={`Lista de exercícios, ${prog.feitas} de ${prog.total} séries feitas`}
              pequeno
              onPress={() => setFolhaAberta(true)}
            />
          </View>
          <TimerDescanso />
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
        >
          {tudoFeito && (
            <View testID="treino-completo" style={{ gap: spacing.sm }}>
              <ThemedText variant="subtitle" style={{ color: colors.primary }}>
                Todas as séries feitas!
              </ThemedText>
              <Botao
                testID="finalizar-treino-fim"
                label="Finalizar treino"
                variante="primario"
                disabled={ocupado}
                onPress={confirmarFinalizar}
              />
            </View>
          )}

          {blocoAtual ? (
            <ExercicioAtual
              key={blocoAtual.id}
              bloco={blocoAtual}
              indice={indiceAtual}
              totalBlocos={t.blocos.length}
              passo={passo}
              ultimas={ultimas}
              valores={exercicioDaVez && passo ? valores(exercicioDaVez, passo.numero) : null}
              ocupado={ocupado}
              temProximo={indiceProximo !== null}
              onReps={(d) => mudarRascunho((r) => ({ ...r, reps: ajustarReps(r.reps, d) }))}
              onCarga={(passos) =>
                mudarRascunho((r) => ({
                  ...r,
                  cargaTexto: formatarCarga(ajustarCarga(lerCarga(r.cargaTexto) ?? 0, passos)),
                }))
              }
              onCargaTexto={(texto) => mudarRascunho((r) => ({ ...r, cargaTexto: texto }))}
              onCargaConfirmar={() =>
                mudarRascunho((r) => {
                  const kg = lerCarga(r.cargaTexto);
                  return kg === null ? r : { ...r, cargaTexto: formatarCarga(kg) };
                })
              }
              onConcluir={concluirSerie}
              onDesmarcar={desmarcar}
              onEditar={() => abrirEdicaoBloco("treino", blocoAtual.id)}
              onPular={() => irPara(indiceProximo)}
            />
          ) : (
            <EstadoVazio
              testID="treino-sem-blocos"
              titulo="Treino sem exercícios"
              mensagem="Adicione o primeiro exercício para começar."
              acao={{ label: "+ Adicionar exercício", onPress: () => abrirSeletor({ contexto: "treino", donoId: t.id }) }}
            />
          )}
        </ScrollView>
      </View>

      {folhaAberta && (
        <FolhaExercicios
          blocos={t.blocos}
          feitas={feitas}
          atualIndice={indiceAtual}
          onEscolher={(i) => {
            irPara(i);
            setFolhaAberta(false);
          }}
          onFechar={() => setFolhaAberta(false)}
          onAdicionar={() => {
            setFolhaAberta(false);
            abrirSeletor({ contexto: "treino", donoId: t.id });
          }}
          onDescartar={confirmarDescartar}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center" },
});
