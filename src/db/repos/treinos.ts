import type { Db } from "../types";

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

export type NovaSerie = {
  treinoBlocoExercicioId: number;
  numero: number;
  reps: number;
  cargaKg: number;
  feitaEm?: number;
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

  return {
    buscarPorId,
    buscarEmAndamento,

    /**
     * Inicia um treino copiando blocos e exercícios da ficha. Mudanças posteriores
     * na ficha não afetam o treino. Lança `TreinoEmAndamentoError` se já houver um.
     */
    iniciarDeFicha(fichaId: number, agora = Date.now()): Promise<Treino> {
      return db.transaction(async () => {
        const ficha = await db.get<{ nome: string }>("SELECT nome FROM fichas WHERE id = ?", [
          fichaId,
        ]);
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

    async buscarCompleto(id: number): Promise<TreinoCompleto | null> {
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
      return r
        ? { cargaKg: r.carga_kg, reps: r.reps, feitaEm: r.feita_em, treinoId: r.treino_id }
        : null;
    },
  };
}

export type TreinosRepo = ReturnType<typeof treinosRepo>;
