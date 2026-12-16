import type { Db } from "../types";

export type Exercicio = { id: number; nome: string; grupoMuscular: string };
export type NovoExercicio = { nome: string; grupoMuscular: string };

type Row = { id: number; nome: string; grupo_muscular: string };
const toExercicio = (r: Row): Exercicio => ({
  id: r.id,
  nome: r.nome,
  grupoMuscular: r.grupo_muscular,
});

export function exerciciosRepo(db: Db) {
  return {
    async listar(): Promise<Exercicio[]> {
      const rows = await db.all<Row>(
        "SELECT id, nome, grupo_muscular FROM exercicios ORDER BY grupo_muscular, nome",
      );
      return rows.map(toExercicio);
    },

    async buscarPorId(id: number): Promise<Exercicio | null> {
      const r = await db.get<Row>("SELECT id, nome, grupo_muscular FROM exercicios WHERE id = ?", [
        id,
      ]);
      return r ? toExercicio(r) : null;
    },

    async contar(): Promise<number> {
      const r = await db.get<{ total: number }>("SELECT COUNT(*) AS total FROM exercicios");
      return r?.total ?? 0;
    },

    async criar(dados: NovoExercicio): Promise<Exercicio> {
      const nome = dados.nome.trim();
      const grupoMuscular = dados.grupoMuscular.trim();
      const r = await db.run("INSERT INTO exercicios (nome, grupo_muscular) VALUES (?, ?)", [
        nome,
        grupoMuscular,
      ]);
      return { id: r.lastInsertRowId, nome, grupoMuscular };
    },

    async atualizar(id: number, dados: NovoExercicio): Promise<void> {
      await db.run("UPDATE exercicios SET nome = ?, grupo_muscular = ? WHERE id = ?", [
        dados.nome.trim(),
        dados.grupoMuscular.trim(),
        id,
      ]);
    },

    /** Se o exercício aparece em alguma ficha ou treino (não pode ser apagado). */
    async estaEmUso(id: number): Promise<boolean> {
      const r = await db.get<{ usado: number }>(
        `SELECT EXISTS (SELECT 1 FROM ficha_bloco_exercicios WHERE exercicio_id = ?)
             OR EXISTS (SELECT 1 FROM treino_bloco_exercicios WHERE exercicio_id = ?) AS usado`,
        [id, id],
      );
      return r?.usado === 1;
    },

    /** Apaga o exercício. Lança erro de FK se ele estiver em ficha ou treino. */
    async apagar(id: number): Promise<void> {
      await db.run("DELETE FROM exercicios WHERE id = ?", [id]);
    },
  };
}

export type ExerciciosRepo = ReturnType<typeof exerciciosRepo>;
