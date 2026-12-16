import { mover, type Direcao } from "../../features/fichas/ordem";
import type { Db } from "../types";
import type { FaixaDoExercicio, FaixaReps, NovoBloco, NovoBlocoExercicio, ParametrosBloco } from "./fichas";

/** Datas em epoch ms (`Date.now()`). `fim` nulo = treino em andamento. */
export type Treino = {
  id: number;
  fichaId: number | null;
  nome: string;
  inicio: number;
  fim: number | null;
};

export type Serie = {
  id: number;
  treinoBlocoExercicioId: number;
  numero: number;
  reps: number;
  cargaKg: number;
  feitaEm: number;
};

export type TreinoBlocoExercicio = {
  id: number;
  exercicioId: number;
  exercicioNome: string;
  ordem: number;
  repsMin: number;
  repsMax: number;
  series: Serie[];
};

export type TreinoBloco = {
  id: number;
  ordem: number;
  series: number;
  descansoSeg: number;
  exercicios: TreinoBlocoExercicio[];
};

export type TreinoCompleto = Treino & { blocos: TreinoBloco[] };

/** Um bloco com a posição dele no treino (para a tela de edição do bloco). */
export type BlocoDoTreino = { treinoId: number; indice: number; total: number; bloco: TreinoBloco };

export type NovaSerie = {
  treinoBlocoExercicioId: number;
  numero: number;
  reps: number;
  cargaKg: number;
  feitaEm?: number;
};

/** Linha da lista do histórico: treino finalizado com totais agregados. */
export type ItemHistorico = {
  id: number;
  nome: string;
  fichaId: number | null;
  inicio: number;
  fim: number;
  /** `fim − inicio` em ms. */
  duracaoMs: number;
  /** Σ reps × carga das séries feitas (0 se não houver séries). */
  volumeKg: number;
  totalSeries: number;
};

export type UltimaCarga = { cargaKg: number; reps: number; feitaEm: number; treinoId: number };

type TreinoRow = { id: number; ficha_id: number | null; nome: string; inicio: number; fim: number | null };
type SerieRow = {
  id: number;
  treino_bloco_exercicio_id: number;
  numero: number;
  reps: number;
  carga_kg: number;
  feita_em: number;
};

const toTreino = (r: TreinoRow): Treino => ({
  id: r.id,
  fichaId: r.ficha_id,
  nome: r.nome,
  inicio: r.inicio,
  fim: r.fim,
});
const toSerie = (r: SerieRow): Serie => ({
  id: r.id,
  treinoBlocoExercicioId: r.treino_bloco_exercicio_id,
  numero: r.numero,
  reps: r.reps,
  cargaKg: r.carga_kg,
  feitaEm: r.feita_em,
});

const TREINO_COLS = "id, ficha_id, nome, inicio, fim";

export class TreinoEmAndamentoError extends Error {
  constructor() {
    super("Já existe um treino em andamento.");
    this.name = "TreinoEmAndamentoError";
  }
}

export function treinosRepo(db: Db) {
  async function buscarEmAndamento(): Promise<Treino | null> {
    const r = await db.get<TreinoRow>(
      `SELECT ${TREINO_COLS} FROM treinos WHERE fim IS NULL ORDER BY inicio DESC LIMIT 1`,
    );
    return r ? toTreino(r) : null;
  }

  async function inserirTreino(fichaId: number | null, nome: string, inicio: number) {
    if (await buscarEmAndamento()) throw new TreinoEmAndamentoError();
    const r = await db.run("INSERT INTO treinos (ficha_id, nome, inicio) VALUES (?, ?, ?)", [
      fichaId,
      nome.trim(),
      inicio,
    ]);
    return r.lastInsertRowId;
  }

  async function buscarPorId(id: number): Promise<Treino | null> {
    const r = await db.get<TreinoRow>(`SELECT ${TREINO_COLS} FROM treinos WHERE id = ?`, [id]);
    return r ? toTreino(r) : null;
  }

  // ---- auxiliares da edição do treino do dia (sempre dentro de transação) ----

  type TreinoBlocoRow = { id: number; treino_id: number; series: number };

  async function treinoBlocoOuErro(blocoId: number): Promise<TreinoBlocoRow> {
    const b = await db.get<TreinoBlocoRow>("SELECT id, treino_id, series FROM treino_blocos WHERE id = ?", [
      blocoId,
    ]);
    if (!b) throw new Error(`Bloco do treino ${blocoId} não encontrado.`);
    return b;
  }

  /** Renumera `ordem` dos blocos do treino (0, 1, 2...) mantendo a ordem atual. */
  async function renumerarBlocos(treinoId: number): Promise<void> {
    const rows = await db.all<{ id: number }>(
      "SELECT id FROM treino_blocos WHERE treino_id = ? ORDER BY ordem, id",
      [treinoId],
    );
    for (const [i, r] of rows.entries()) {
      await db.run("UPDATE treino_blocos SET ordem = ? WHERE id = ?", [i, r.id]);
    }
  }

  async function renumerarExercicios(blocoId: number): Promise<number[]> {
    const rows = await db.all<{ id: number }>(
      "SELECT id FROM treino_bloco_exercicios WHERE treino_bloco_id = ? ORDER BY ordem, id",
      [blocoId],
    );
    for (const [i, r] of rows.entries()) {
      await db.run("UPDATE treino_bloco_exercicios SET ordem = ? WHERE id = ?", [i, r.id]);
    }
    return rows.map((r) => r.id);
  }

  async function apagarBloco(bloco: TreinoBlocoRow): Promise<void> {
    await db.run("DELETE FROM treino_blocos WHERE id = ?", [bloco.id]);
    await renumerarBlocos(bloco.treino_id);
  }

  async function inserirExercicio(blocoId: number, ordem: number, e: NovoBlocoExercicio) {
    const r = await db.run(
      `INSERT INTO treino_bloco_exercicios
         (treino_bloco_id, exercicio_id, ordem, reps_min, reps_max) VALUES (?, ?, ?, ?, ?)`,
      [blocoId, e.exercicioId, ordem, e.repsMin, e.repsMax],
    );
    return r.lastInsertRowId;
  }

  async function idsBlocos(treinoId: number): Promise<number[]> {
    const rows = await db.all<{ id: number }>(
      "SELECT id FROM treino_blocos WHERE treino_id = ? ORDER BY ordem, id",
      [treinoId],
    );
    return rows.map((r) => r.id);
  }

  async function exercicioDoTreinoOuErro(id: number): Promise<{ treino_bloco_id: number }> {
    const ex = await db.get<{ treino_bloco_id: number }>(
      "SELECT treino_bloco_id FROM treino_bloco_exercicios WHERE id = ?",
      [id],
    );
    if (!ex) throw new Error(`Exercício do treino ${id} não encontrado.`);
    return ex;
  }

  /**
   * Altera séries e descanso do bloco. Se as séries diminuírem, os registros das
   * séries que deixaram de existir são apagados (a tela confirma antes).
   */
  async function atualizarBloco(blocoId: number, p: ParametrosBloco): Promise<void> {
    if (p.series < 1) throw new Error("O bloco precisa de pelo menos 1 série.");
    await db.transaction(async () => {
      await treinoBlocoOuErro(blocoId);
      await db.run("UPDATE treino_blocos SET series = ?, descanso_seg = ? WHERE id = ?", [
        p.series,
        p.descansoSeg,
        blocoId,
      ]);
      await db.run(
        `DELETE FROM series WHERE numero > ? AND treino_bloco_exercicio_id IN
           (SELECT id FROM treino_bloco_exercicios WHERE treino_bloco_id = ?)`,
        [p.series, blocoId],
      );
    });
  }

  async function atualizarExercicioDoBloco(id: number, faixa: FaixaReps): Promise<void> {
    const r = await db.run("UPDATE treino_bloco_exercicios SET reps_min = ?, reps_max = ? WHERE id = ?", [
      faixa.repsMin,
      faixa.repsMax,
      id,
    ]);
    if (r.changes === 0) throw new Error(`Exercício do treino ${id} não encontrado.`);
  }

  async function buscarCompleto(id: number): Promise<TreinoCompleto | null> {
    const treino = await buscarPorId(id);
    if (!treino) return null;
    const blocos = await db.all<{ id: number; ordem: number; series: number; descanso_seg: number }>(
      "SELECT id, ordem, series, descanso_seg FROM treino_blocos WHERE treino_id = ? ORDER BY ordem, id",
      [id],
    );
    const exs = await db.all<{
      id: number;
      treino_bloco_id: number;
      exercicio_id: number;
      exercicio_nome: string;
      ordem: number;
      reps_min: number;
      reps_max: number;
    }>(
      `SELECT tbe.id, tbe.treino_bloco_id, tbe.exercicio_id, e.nome AS exercicio_nome,
              tbe.ordem, tbe.reps_min, tbe.reps_max
         FROM treino_bloco_exercicios tbe
         JOIN treino_blocos tb ON tb.id = tbe.treino_bloco_id
         JOIN exercicios e ON e.id = tbe.exercicio_id
        WHERE tb.treino_id = ?
        ORDER BY tbe.ordem, tbe.id`,
      [id],
    );
    const series = await db.all<SerieRow>(
      `SELECT s.id, s.treino_bloco_exercicio_id, s.numero, s.reps, s.carga_kg, s.feita_em
         FROM series s
         JOIN treino_bloco_exercicios tbe ON tbe.id = s.treino_bloco_exercicio_id
         JOIN treino_blocos tb ON tb.id = tbe.treino_bloco_id
        WHERE tb.treino_id = ?
        ORDER BY s.numero`,
      [id],
    );
    return {
      ...treino,
      blocos: blocos.map((b) => ({
        id: b.id,
        ordem: b.ordem,
        series: b.series,
        descansoSeg: b.descanso_seg,
        exercicios: exs
          .filter((e) => e.treino_bloco_id === b.id)
          .map((e) => ({
            id: e.id,
            exercicioId: e.exercicio_id,
            exercicioNome: e.exercicio_nome,
            ordem: e.ordem,
            repsMin: e.reps_min,
            repsMax: e.reps_max,
            series: series.filter((s) => s.treino_bloco_exercicio_id === e.id).map(toSerie),
          })),
      })),
    };
  }

  return {
    buscarPorId,
    buscarEmAndamento,
    buscarCompleto,

    /** Um bloco do treino com a posição dele, ou `null` se não existir. */
    async buscarBloco(blocoId: number): Promise<BlocoDoTreino | null> {
      const b = await db.get<{ treino_id: number }>("SELECT treino_id FROM treino_blocos WHERE id = ?", [
        blocoId,
      ]);
      if (!b) return null;
      const t = await buscarCompleto(b.treino_id);
      if (!t) return null;
      const indice = t.blocos.findIndex((x) => x.id === blocoId);
      return { treinoId: t.id, indice, total: t.blocos.length, bloco: t.blocos[indice] };
    },

    atualizarBloco,

    /** Altera a faixa de reps de um exercício do treino (a ficha não muda). */
    atualizarExercicioDoBloco,

    /**
     * Salva de uma vez (numa transação) séries/descanso do bloco e a faixa de
     * reps dos exercícios — o "Salvar" da tela de edição do bloco do treino.
     */
    salvarBloco(blocoId: number, p: ParametrosBloco, faixas: FaixaDoExercicio[]): Promise<void> {
      return db.transaction(async () => {
        await atualizarBloco(blocoId, p);
        const ids = await renumerarExercicios(blocoId);
        for (const f of faixas) {
          if (!ids.includes(f.id)) throw new Error(`Exercício ${f.id} não é deste bloco.`);
          await atualizarExercicioDoBloco(f.id, f);
        }
      });
    },

    /** Troca o bloco de lugar com o vizinho no treino (-1 = sobe, +1 = desce). */
    moverBloco(blocoId: number, direcao: Direcao): Promise<void> {
      return db.transaction(async () => {
        const bloco = await treinoBlocoOuErro(blocoId);
        const ids = await idsBlocos(bloco.treino_id);
        for (const [i, id] of mover(ids, ids.indexOf(blocoId), direcao).entries()) {
          await db.run("UPDATE treino_blocos SET ordem = ? WHERE id = ?", [i, id]);
        }
      });
    },

    /** Troca o exercício de lugar com o vizinho dentro do bloco do treino. */
    moverExercicioNoBloco(id: number, direcao: Direcao): Promise<void> {
      return db.transaction(async () => {
        const ex = await exercicioDoTreinoOuErro(id);
        const ids = await renumerarExercicios(ex.treino_bloco_id);
        for (const [i, x] of mover(ids, ids.indexOf(id), direcao).entries()) {
          await db.run("UPDATE treino_bloco_exercicios SET ordem = ? WHERE id = ?", [i, x]);
        }
      });
    },

    // ---- alterar o treino do dia (não mexe na ficha de origem) ----

    /** Adiciona um bloco no fim do treino. Retorna o id do bloco. */
    adicionarBloco(treinoId: number, bloco: NovoBloco): Promise<number> {
      if (bloco.exercicios.length === 0) {
        return Promise.reject(new Error("Bloco precisa de pelo menos um exercício."));
      }
      return db.transaction(async () => {
        if (!(await buscarPorId(treinoId))) throw new Error(`Treino ${treinoId} não encontrado.`);
        const prox = await db.get<{ ordem: number }>(
          "SELECT COALESCE(MAX(ordem) + 1, 0) AS ordem FROM treino_blocos WHERE treino_id = ?",
          [treinoId],
        );
        const r = await db.run(
          "INSERT INTO treino_blocos (treino_id, ordem, series, descanso_seg) VALUES (?, ?, ?, ?)",
          [treinoId, prox?.ordem ?? 0, bloco.series, bloco.descansoSeg],
        );
        for (const [i, e] of bloco.exercicios.entries()) {
          await inserirExercicio(r.lastInsertRowId, i, e);
        }
        return r.lastInsertRowId;
      });
    },

    /** Remove o bloco (com exercícios e séries feitas) e renumera os demais. */
    removerBloco(blocoId: number): Promise<void> {
      return db.transaction(async () => {
        await apagarBloco(await treinoBlocoOuErro(blocoId));
      });
    },

    /** Adiciona um exercício no fim do bloco (2+ vira composto). Retorna o id. */
    adicionarExercicioAoBloco(blocoId: number, ex: NovoBlocoExercicio): Promise<number> {
      return db.transaction(async () => {
        await treinoBlocoOuErro(blocoId);
        const ordem = (await renumerarExercicios(blocoId)).length;
        return inserirExercicio(blocoId, ordem, ex);
      });
    },

    /**
     * Remove o exercício do bloco (e as séries dele). Se era o único, o bloco
     * inteiro é removido.
     */
    removerExercicioDoBloco(treinoBlocoExercicioId: number): Promise<void> {
      return db.transaction(async () => {
        const ex = await exercicioDoTreinoOuErro(treinoBlocoExercicioId);
        const bloco = await treinoBlocoOuErro(ex.treino_bloco_id);
        const ids = await renumerarExercicios(bloco.id);
        if (ids.length === 1) {
          await apagarBloco(bloco);
          return;
        }
        await db.run("DELETE FROM treino_bloco_exercicios WHERE id = ?", [treinoBlocoExercicioId]);
        await renumerarExercicios(bloco.id);
      });
    },

    /** Mais uma série no bloco (para todos os exercícios dele). Retorna o novo total. */
    adicionarSerie(blocoId: number): Promise<number> {
      return db.transaction(async () => {
        const bloco = await treinoBlocoOuErro(blocoId);
        const novo = bloco.series + 1;
        await db.run("UPDATE treino_blocos SET series = ? WHERE id = ?", [novo, blocoId]);
        return novo;
      });
    },

    /**
     * Uma série a menos no bloco: apaga a última (inclusive se já registrada).
     * Mantém pelo menos 1. Retorna o novo total.
     */
    removerSerie(blocoId: number): Promise<number> {
      return db.transaction(async () => {
        const bloco = await treinoBlocoOuErro(blocoId);
        if (bloco.series <= 1) throw new Error("O bloco precisa de pelo menos 1 série.");
        const novo = bloco.series - 1;
        await db.run("UPDATE treino_blocos SET series = ? WHERE id = ?", [novo, blocoId]);
        await db.run(
          `DELETE FROM series WHERE numero > ? AND treino_bloco_exercicio_id IN
             (SELECT id FROM treino_bloco_exercicios WHERE treino_bloco_id = ?)`,
          [novo, blocoId],
        );
        return novo;
      });
    },

    /**
     * Inicia um treino copiando blocos e exercícios da ficha. Mudanças posteriores
     * na ficha não afetam o treino. Lança `TreinoEmAndamentoError` se já houver um.
     */
    iniciarDeFicha(fichaId: number, agora = Date.now()): Promise<Treino> {
      return db.transaction(async () => {
        const ficha = await db.get<{ nome: string }>("SELECT nome FROM fichas WHERE id = ?", [fichaId]);
        if (!ficha) throw new Error(`Ficha ${fichaId} não encontrada.`);
        const treinoId = await inserirTreino(fichaId, ficha.nome, agora);

        const blocos = await db.all<{ id: number; ordem: number; series: number; descanso_seg: number }>(
          "SELECT id, ordem, series, descanso_seg FROM ficha_blocos WHERE ficha_id = ? ORDER BY ordem, id",
          [fichaId],
        );
        for (const b of blocos) {
          const r = await db.run(
            "INSERT INTO treino_blocos (treino_id, ordem, series, descanso_seg) VALUES (?, ?, ?, ?)",
            [treinoId, b.ordem, b.series, b.descanso_seg],
          );
          await db.run(
            `INSERT INTO treino_bloco_exercicios
               (treino_bloco_id, exercicio_id, ordem, reps_min, reps_max)
             SELECT ?, exercicio_id, ordem, reps_min, reps_max
               FROM ficha_bloco_exercicios WHERE ficha_bloco_id = ? ORDER BY ordem, id`,
            [r.lastInsertRowId, b.id],
          );
        }
        return (await buscarPorId(treinoId))!;
      });
    },

    /** Inicia um treino sem ficha (blocos adicionados depois). */
    iniciarVazio(nome: string, agora = Date.now()): Promise<Treino> {
      return db.transaction(async () => {
        const id = await inserirTreino(null, nome, agora);
        return (await buscarPorId(id))!;
      });
    },

    /**
     * Registra (ou corrige) a série `numero` de um exercício do treino.
     * Se a série já existir, atualiza reps/carga/horário.
     */
    async registrarSerie(s: NovaSerie): Promise<Serie> {
      const feitaEm = s.feitaEm ?? Date.now();
      await db.run(
        `INSERT INTO series (treino_bloco_exercicio_id, numero, reps, carga_kg, feita_em)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (treino_bloco_exercicio_id, numero)
         DO UPDATE SET reps = excluded.reps, carga_kg = excluded.carga_kg, feita_em = excluded.feita_em`,
        [s.treinoBlocoExercicioId, s.numero, s.reps, s.cargaKg, feitaEm],
      );
      const r = await db.get<SerieRow>(
        `SELECT id, treino_bloco_exercicio_id, numero, reps, carga_kg, feita_em
           FROM series WHERE treino_bloco_exercicio_id = ? AND numero = ?`,
        [s.treinoBlocoExercicioId, s.numero],
      );
      return toSerie(r!);
    },

    async apagarSerie(id: number): Promise<void> {
      await db.run("DELETE FROM series WHERE id = ?", [id]);
    },

    /** Grava `fim` no treino em andamento. */
    async finalizar(id: number, agora = Date.now()): Promise<void> {
      const r = await db.run("UPDATE treinos SET fim = ? WHERE id = ? AND fim IS NULL", [agora, id]);
      if (r.changes === 0) throw new Error(`Treino ${id} não está em andamento.`);
    },

    /** Apaga o treino com blocos, exercícios e séries (CASCADE). */
    async apagar(id: number): Promise<void> {
      await db.run("DELETE FROM treinos WHERE id = ?", [id]);
    },

    async listarFinalizados(): Promise<Treino[]> {
      const rows = await db.all<TreinoRow>(
        `SELECT ${TREINO_COLS} FROM treinos WHERE fim IS NOT NULL ORDER BY inicio DESC`,
      );
      return rows.map(toTreino);
    },

    /**
     * Treinos finalizados com volume e nº de séries, mais recentes primeiro.
     * LEFT JOIN para incluir treinos sem séries (volume 0).
     */
    async listarHistorico(): Promise<ItemHistorico[]> {
      const rows = await db.all<{
        id: number;
        nome: string;
        ficha_id: number | null;
        inicio: number;
        fim: number;
        volume_kg: number;
        total_series: number;
      }>(
        `SELECT t.id, t.nome, t.ficha_id, t.inicio, t.fim,
                COALESCE(SUM(s.reps * s.carga_kg), 0) AS volume_kg,
                COUNT(s.id) AS total_series
           FROM treinos t
           LEFT JOIN treino_blocos tb ON tb.treino_id = t.id
           LEFT JOIN treino_bloco_exercicios tbe ON tbe.treino_bloco_id = tb.id
           LEFT JOIN series s ON s.treino_bloco_exercicio_id = tbe.id
          WHERE t.fim IS NOT NULL
          GROUP BY t.id
          ORDER BY t.inicio DESC, t.id DESC`,
      );
      return rows.map((r) => ({
        id: r.id,
        nome: r.nome,
        fichaId: r.ficha_id,
        inicio: r.inicio,
        fim: r.fim,
        duracaoMs: r.fim - r.inicio,
        volumeKg: r.volume_kg,
        totalSeries: r.total_series,
      }));
    },

    /** Série mais recente do exercício em treinos finalizados (referência de carga). */
    async ultimaCarga(exercicioId: number): Promise<UltimaCarga | null> {
      const r = await db.get<{ carga_kg: number; reps: number; feita_em: number; treino_id: number }>(
        `SELECT s.carga_kg, s.reps, s.feita_em, t.id AS treino_id
           FROM series s
           JOIN treino_bloco_exercicios tbe ON tbe.id = s.treino_bloco_exercicio_id
           JOIN treino_blocos tb ON tb.id = tbe.treino_bloco_id
           JOIN treinos t ON t.id = tb.treino_id
          WHERE tbe.exercicio_id = ? AND t.fim IS NOT NULL
          ORDER BY s.feita_em DESC, s.id DESC
          LIMIT 1`,
        [exercicioId],
      );
      return r ? { cargaKg: r.carga_kg, reps: r.reps, feitaEm: r.feita_em, treinoId: r.treino_id } : null;
    },
  };
}

export type TreinosRepo = ReturnType<typeof treinosRepo>;
