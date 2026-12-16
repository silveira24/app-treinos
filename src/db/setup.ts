import { migrate } from "./migrations";
import { seedExercicios } from "./seed";
import type { Db } from "./types";

/**
 * Prepara o banco ao abrir o app: liga chaves estrangeiras, aplica migrações
 * pendentes e o seed inicial. Idempotente.
 */
export async function prepararBanco(db: Db, opcoes: { seed?: boolean } = {}): Promise<void> {
  // foreign_keys vale por conexão e não pode mudar dentro de transação.
  await db.exec("PRAGMA foreign_keys = ON");
  await migrate(db);
  if (opcoes.seed !== false) await seedExercicios(db);
}
