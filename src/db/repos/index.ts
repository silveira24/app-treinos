import type { Db } from "../types";
import { exerciciosRepo } from "./exercicios";
import { fichasRepo } from "./fichas";
import { treinosRepo } from "./treinos";

export * from "./exercicios";
export * from "./fichas";
export * from "./treinos";

/** Todos os repositórios ligados ao mesmo banco. */
export function createRepos(db: Db) {
  return {
    exercicios: exerciciosRepo(db),
    fichas: fichasRepo(db),
    treinos: treinosRepo(db),
  };
}

export type Repos = ReturnType<typeof createRepos>;
