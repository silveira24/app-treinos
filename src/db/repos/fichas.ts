import {
  agruparComProximo as agruparGrupos,
  desagrupar,
  inserirDepois,
  mesmosItens,
  mover,
  type Direcao,
} from "../../features/fichas/ordem";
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

/** Ficha na lista da aba Treinar: nº de exercícios de cada bloco, na ordem. */
export type FichaResumo = Ficha & { tamanhosBlocos: number[] };

/** Um bloco com a posição dele na ficha (para a tela de edição do bloco). */
export type BlocoDaFicha = { fichaId: number; indice: number; total: number; bloco: FichaBloco };

export type NovoBlocoExercicio = { exercicioId: number; repsMin: number; repsMax: number };
export type ParametrosBloco = { series: number; descansoSeg: number };
export type FaixaReps = { repsMin: number; repsMax: number };
/** Faixa de reps de um exercício do bloco (pelo id da linha do bloco). */
export type FaixaDoExercicio = FaixaReps & { id: number };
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
  // ---- auxiliares (sempre chamados dentro de transação) ----

  async function blocoOuErro(blocoId: number): Promise<BlocoRow> {
    const b = await db.get<BlocoRow>(
      "SELECT id, ficha_id, ordem, series, descanso_seg FROM ficha_blocos WHERE id = ?",
      [blocoId],
    );
    if (!b) throw new Error(`Bloco ${blocoId} não encontrado.`);
    return b;
  }

  async function exercicioDoBlocoOuErro(
    blocoExercicioId: number,
  ): Promise<{ id: number; ficha_bloco_id: number }> {
    const e = await db.get<{ id: number; ficha_bloco_id: number }>(
      "SELECT id, ficha_bloco_id FROM ficha_bloco_exercicios WHERE id = ?",
      [blocoExercicioId],
    );
    if (!e) throw new Error(`Exercício do bloco ${blocoExercicioId} não encontrado.`);
    return e;
  }

  async function idsBlocos(fichaId: number): Promise<number[]> {
    const rows = await db.all<{ id: number }>(
      "SELECT id FROM ficha_blocos WHERE ficha_id = ? ORDER BY ordem, id",
      [fichaId],
    );
    return rows.map((r) => r.id);
  }

  async function idsExercicios(blocoId: number): Promise<number[]> {
    const rows = await db.all<{ id: number }>(
      "SELECT id FROM ficha_bloco_exercicios WHERE ficha_bloco_id = ? ORDER BY ordem, id",
      [blocoId],
    );
    return rows.map((r) => r.id);
  }

  /** Grava `ordem` = posição na lista (0, 1, 2...), mantendo a ordem contígua. */
  async function gravarOrdemBlocos(ids: number[]): Promise<void> {
    for (const [i, id] of ids.entries()) {
      await db.run("UPDATE ficha_blocos SET ordem = ? WHERE id = ?", [i, id]);
    }
  }

  /** Põe os exercícios no bloco, com `ordem` = posição na lista. */
  async function gravarExerciciosDoBloco(blocoId: number, ids: number[]): Promise<void> {
    for (const [i, id] of ids.entries()) {
      await db.run("UPDATE ficha_bloco_exercicios SET ficha_bloco_id = ?, ordem = ? WHERE id = ?", [
        blocoId,
        i,
        id,
      ]);
    }
  }

  async function apagarBlocoERenumerar(bloco: BlocoRow): Promise<void> {
    await db.run("DELETE FROM ficha_blocos WHERE id = ?", [bloco.id]);
    await gravarOrdemBlocos(await idsBlocos(bloco.ficha_id));
  }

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

  async function atualizarBloco(blocoId: number, p: ParametrosBloco): Promise<void> {
    const r = await db.run("UPDATE ficha_blocos SET series = ?, descanso_seg = ? WHERE id = ?", [
      p.series,
      p.descansoSeg,
      blocoId,
    ]);
    if (r.changes === 0) throw new Error(`Bloco ${blocoId} não encontrado.`);
  }

  async function atualizarExercicioDoBloco(blocoExercicioId: number, faixa: FaixaReps): Promise<void> {
    const r = await db.run("UPDATE ficha_bloco_exercicios SET reps_min = ?, reps_max = ? WHERE id = ?", [
      faixa.repsMin,
      faixa.repsMax,
      blocoExercicioId,
    ]);
    if (r.changes === 0) throw new Error(`Exercício do bloco ${blocoExercicioId} não encontrado.`);
  }

  return {
    listar(): Promise<Ficha[]> {
      return db.all<Ficha>("SELECT id, nome FROM fichas ORDER BY nome COLLATE NOCASE, id");
    },

    /** Fichas (ordem alfabética) com o tamanho de cada bloco, para o resumo do cartão. */
    async listarComResumo(): Promise<FichaResumo[]> {
      const fichas = await db.all<Ficha>("SELECT id, nome FROM fichas ORDER BY nome COLLATE NOCASE, id");
      const blocos = await db.all<{ ficha_id: number; n: number }>(
        `SELECT fb.ficha_id, COUNT(fbe.id) AS n
           FROM ficha_blocos fb
           LEFT JOIN ficha_bloco_exercicios fbe ON fbe.ficha_bloco_id = fb.id
          GROUP BY fb.id
          ORDER BY fb.ficha_id, fb.ordem, fb.id`,
      );
      return fichas.map((f) => ({
        ...f,
        tamanhosBlocos: blocos.filter((b) => b.ficha_id === f.id).map((b) => b.n),
      }));
    },

    /** Um bloco com a posição dele na ficha, ou `null` se não existir. */
    async buscarBloco(blocoId: number): Promise<BlocoDaFicha | null> {
      const b = await db.get<{ ficha_id: number }>("SELECT ficha_id FROM ficha_blocos WHERE id = ?", [
        blocoId,
      ]);
      if (!b) return null;
      const blocos = await listarBlocos(b.ficha_id);
      const indice = blocos.findIndex((x) => x.id === blocoId);
      return { fichaId: b.ficha_id, indice, total: blocos.length, bloco: blocos[indice] };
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

    /** Remove o bloco (e seus exercícios, CASCADE) e renumera os demais. */
    removerBloco(blocoId: number): Promise<void> {
      return db.transaction(async () => {
        await apagarBlocoERenumerar(await blocoOuErro(blocoId));
      });
    },

    /** Altera séries e descanso do bloco. */
    atualizarBloco,

    /**
     * Salva de uma vez (numa transação) séries/descanso do bloco e a faixa de
     * reps dos exercícios dele — o "Salvar" da tela de edição do bloco.
     */
    salvarBloco(blocoId: number, p: ParametrosBloco, faixas: FaixaDoExercicio[]): Promise<void> {
      return db.transaction(async () => {
        await atualizarBloco(blocoId, p);
        const ids = await idsExercicios(blocoId);
        for (const f of faixas) {
          if (!ids.includes(f.id)) throw new Error(`Exercício ${f.id} não é deste bloco.`);
          await atualizarExercicioDoBloco(f.id, f);
        }
      });
    },

    /**
     * Grava a nova ordem dos blocos da ficha (ex.: depois de arrastar na lista).
     * `idsNaOrdem` precisa ter exatamente os blocos da ficha; a ordem fica 0..n-1.
     */
    reordenarBlocos(fichaId: number, idsNaOrdem: number[]): Promise<void> {
      return db.transaction(async () => {
        if (!mesmosItens(await idsBlocos(fichaId), idsNaOrdem)) {
          throw new Error("A nova ordem não corresponde aos blocos da ficha.");
        }
        await gravarOrdemBlocos(idsNaOrdem);
      });
    },

    /** Troca o bloco de lugar com o vizinho (-1 = sobe, +1 = desce). */
    moverBloco(blocoId: number, direcao: Direcao): Promise<void> {
      return db.transaction(async () => {
        const bloco = await blocoOuErro(blocoId);
        const ids = await idsBlocos(bloco.ficha_id);
        await gravarOrdemBlocos(mover(ids, ids.indexOf(blocoId), direcao));
      });
    },

    /** Adiciona um exercício no fim do bloco (bloco com 2+ vira composto). Retorna o id. */
    adicionarExercicioAoBloco(blocoId: number, ex: NovoBlocoExercicio): Promise<number> {
      return db.transaction(async () => {
        await blocoOuErro(blocoId);
        const ordem = (await idsExercicios(blocoId)).length;
        const r = await db.run(
          `INSERT INTO ficha_bloco_exercicios
             (ficha_bloco_id, exercicio_id, ordem, reps_min, reps_max) VALUES (?, ?, ?, ?, ?)`,
          [blocoId, ex.exercicioId, ordem, ex.repsMin, ex.repsMax],
        );
        return r.lastInsertRowId;
      });
    },

    /** Altera a faixa de reps de um exercício do bloco. */
    atualizarExercicioDoBloco,

    /** Remove o exercício do bloco. Se era o único, o bloco inteiro é removido. */
    removerExercicioDoBloco(blocoExercicioId: number): Promise<void> {
      return db.transaction(async () => {
        const ex = await exercicioDoBlocoOuErro(blocoExercicioId);
        const ids = await idsExercicios(ex.ficha_bloco_id);
        if (ids.length === 1) {
          await apagarBlocoERenumerar(await blocoOuErro(ex.ficha_bloco_id));
          return;
        }
        await db.run("DELETE FROM ficha_bloco_exercicios WHERE id = ?", [blocoExercicioId]);
        await gravarExerciciosDoBloco(
          ex.ficha_bloco_id,
          ids.filter((id) => id !== blocoExercicioId),
        );
      });
    },

    /** Troca o exercício de lugar com o vizinho dentro do bloco (-1 = sobe, +1 = desce). */
    moverExercicioNoBloco(blocoExercicioId: number, direcao: Direcao): Promise<void> {
      return db.transaction(async () => {
        const ex = await exercicioDoBlocoOuErro(blocoExercicioId);
        const ids = await idsExercicios(ex.ficha_bloco_id);
        await gravarExerciciosDoBloco(ex.ficha_bloco_id, mover(ids, ids.indexOf(blocoExercicioId), direcao));
      });
    },

    /**
     * Junta o bloco com o seguinte, formando um composto. Os exercícios do seguinte
     * vão para o fim; séries e descanso do primeiro são mantidos.
     */
    agruparComProximo(blocoId: number): Promise<void> {
      return db.transaction(async () => {
        const bloco = await blocoOuErro(blocoId);
        const ids = await idsBlocos(bloco.ficha_id);
        const proximo = ids[ids.indexOf(blocoId) + 1];
        if (proximo === undefined) throw new Error("Não há bloco seguinte para agrupar.");
        const [juntos] = agruparGrupos([await idsExercicios(blocoId), await idsExercicios(proximo)], 0);
        await gravarExerciciosDoBloco(blocoId, juntos);
        await apagarBlocoERenumerar(await blocoOuErro(proximo));
      });
    },

    /**
     * Separa um exercício de um bloco composto num bloco próprio, logo depois
     * do original (com as mesmas séries e descanso). Retorna o id do novo bloco.
     */
    desagruparExercicio(blocoExercicioId: number): Promise<number> {
      return db.transaction(async () => {
        const ex = await exercicioDoBlocoOuErro(blocoExercicioId);
        const bloco = await blocoOuErro(ex.ficha_bloco_id);
        const exs = await idsExercicios(bloco.id);
        if (exs.length < 2) throw new Error("Só dá para separar exercício de bloco composto.");
        const [resto, separado] = desagrupar([exs], 0, exs.indexOf(blocoExercicioId));
        const blocos = await idsBlocos(bloco.ficha_id);
        const r = await db.run(
          "INSERT INTO ficha_blocos (ficha_id, ordem, series, descanso_seg) VALUES (?, ?, ?, ?)",
          [bloco.ficha_id, blocos.length, bloco.series, bloco.descanso_seg],
        );
        const novoId = r.lastInsertRowId;
        await gravarExerciciosDoBloco(novoId, separado);
        await gravarExerciciosDoBloco(bloco.id, resto);
        await gravarOrdemBlocos(inserirDepois(blocos, blocos.indexOf(bloco.id), novoId));
        return novoId;
      });
    },
  };
}

export type FichasRepo = ReturnType<typeof fichasRepo>;
