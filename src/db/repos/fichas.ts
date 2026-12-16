import type { Db } from "../types";

export type Ficha = { id: number; nome: string };

export type FichaBlocoExercicio = {
  id: number;
  exercicioId: number;
  exercicioNome: string;
  ordem: number;
  repsMin: number;
  repsMax: number;
};

export type FichaBloco = {
  id: number;
  fichaId: number;
  ordem: number;
  series: number;
  descansoSeg: number;
  exercicios: FichaBlocoExercicio[];
};

export type FichaCompleta = Ficha & { blocos: FichaBloco[] };

export type NovoBlocoExercicio = { exercicioId: number; repsMin: number; repsMax: number };
export type NovoBloco = {
  series: number;
  descansoSeg: number;
  /** 1 exercício = bloco normal; 2+ = composto (bi-set, tri-set). */
  exercicios: NovoBlocoExercicio[];
};

type BlocoRow = { id: number; ficha_id: number; ordem: number; series: number; descanso_seg: number };
type ExRow = {
  id: number;
  ficha_bloco_id: number;
  exercicio_id: number;
  exercicio_nome: string;
  ordem: number;
  reps_min: number;
  reps_max: number;
};

export function fichasRepo(db: Db) {
  async function listarBlocos(fichaId: number): Promise<FichaBloco[]> {
    const blocos = await db.all<BlocoRow>(
      `SELECT id, ficha_id, ordem, series, descanso_seg FROM ficha_blocos
        WHERE ficha_id = ? ORDER BY ordem, id`,
      [fichaId],
    );
    const exs = await db.all<ExRow>(
      `SELECT fbe.id, fbe.ficha_bloco_id, fbe.exercicio_id, e.nome AS exercicio_nome,
              fbe.ordem, fbe.reps_min, fbe.reps_max
         FROM ficha_bloco_exercicios fbe
         JOIN ficha_blocos fb ON fb.id = fbe.ficha_bloco_id
         JOIN exercicios e ON e.id = fbe.exercicio_id
        WHERE fb.ficha_id = ?
        ORDER BY fbe.ordem, fbe.id`,
      [fichaId],
    );
    return blocos.map((b) => ({
      id: b.id,
      fichaId: b.ficha_id,
      ordem: b.ordem,
      series: b.series,
      descansoSeg: b.descanso_seg,
      exercicios: exs
        .filter((e) => e.ficha_bloco_id === b.id)
        .map((e) => ({
          id: e.id,
          exercicioId: e.exercicio_id,
          exercicioNome: e.exercicio_nome,
          ordem: e.ordem,
          repsMin: e.reps_min,
          repsMax: e.reps_max,
        })),
    }));
  }

  return {
    listar(): Promise<Ficha[]> {
      return db.all<Ficha>("SELECT id, nome FROM fichas ORDER BY nome COLLATE NOCASE, id");
    },

    buscarPorId(id: number): Promise<Ficha | null> {
      return db.get<Ficha>("SELECT id, nome FROM fichas WHERE id = ?", [id]);
    },

    async buscarCompleta(id: number): Promise<FichaCompleta | null> {
      const ficha = await db.get<Ficha>("SELECT id, nome FROM fichas WHERE id = ?", [id]);
      if (!ficha) return null;
      return { ...ficha, blocos: await listarBlocos(id) };
    },

    async criar(nome: string): Promise<Ficha> {
      const n = nome.trim();
      const r = await db.run("INSERT INTO fichas (nome) VALUES (?)", [n]);
      return { id: r.lastInsertRowId, nome: n };
    },

    async renomear(id: number, nome: string): Promise<void> {
      await db.run("UPDATE fichas SET nome = ? WHERE id = ?", [nome.trim(), id]);
    },

    /** Apaga a ficha com blocos e exercícios (CASCADE). Treinos feitos ficam, com ficha_id nulo. */
    async apagar(id: number): Promise<void> {
      await db.run("DELETE FROM fichas WHERE id = ?", [id]);
    },

    listarBlocos,

    /** Adiciona um bloco no fim da ficha. Retorna o id do bloco. */
    adicionarBloco(fichaId: number, bloco: NovoBloco): Promise<number> {
      if (bloco.exercicios.length === 0) {
        return Promise.reject(new Error("Bloco precisa de pelo menos um exercício."));
      }
      return db.transaction(async () => {
        const prox = await db.get<{ ordem: number }>(
          "SELECT COALESCE(MAX(ordem) + 1, 0) AS ordem FROM ficha_blocos WHERE ficha_id = ?",
          [fichaId],
        );
        const r = await db.run(
          "INSERT INTO ficha_blocos (ficha_id, ordem, series, descanso_seg) VALUES (?, ?, ?, ?)",
          [fichaId, prox?.ordem ?? 0, bloco.series, bloco.descansoSeg],
        );
        const blocoId = r.lastInsertRowId;
        for (const [i, e] of bloco.exercicios.entries()) {
          await db.run(
            `INSERT INTO ficha_bloco_exercicios
               (ficha_bloco_id, exercicio_id, ordem, reps_min, reps_max) VALUES (?, ?, ?, ?, ?)`,
            [blocoId, e.exercicioId, i, e.repsMin, e.repsMax],
          );
        }
        return blocoId;
      });
    },

    async removerBloco(blocoId: number): Promise<void> {
      await db.run("DELETE FROM ficha_blocos WHERE id = ?", [blocoId]);
    },
  };
}

export type FichasRepo = ReturnType<typeof fichasRepo>;
