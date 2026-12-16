import { createContext, useContext, useMemo, type ReactNode } from "react";

import { createRepos, type Repos } from "./repos";
import type { Db } from "./types";

type Valor = { db: Db; repos: Repos };

const DbContext = createContext<Valor | null>(null);

/**
 * Disponibiliza um `Db` (e os repositórios ligados a ele) para as telas.
 * No app é usado pelo `DatabaseProvider`; nos testes, com better-sqlite3 ou um mock.
 */
export function ReposProvider({ db, children }: { db: Db; children: ReactNode }) {
  const valor = useMemo(() => ({ db, repos: createRepos(db) }), [db]);
  return <DbContext.Provider value={valor}>{children}</DbContext.Provider>;
}

function useValor(): Valor {
  const v = useContext(DbContext);
  if (!v) throw new Error("useDb/useRepos precisam estar dentro de <DatabaseProvider>.");
  return v;
}

/** Banco atual. Prefira `useRepos()` nas telas — telas não escrevem SQL. */
export function useDb(): Db {
  return useValor().db;
}

/** Repositórios tipados (exercicios, fichas, treinos). */
export function useRepos(): Repos {
  return useValor().repos;
}
