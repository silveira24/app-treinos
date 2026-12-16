import { render, screen } from "@testing-library/react-native";

import { ReposProvider } from "@/db/ReposProvider";
import type { Db } from "@/db/types";
import { EXERCICIOS_SEED } from "@/db/seed";
import { createTestDb, type TestDb } from "@/db/testing/betterSqliteDb";
import { ContagemExercicios, textoContagem } from "@/features/exercicios/ContagemExercicios";

describe("ContagemExercicios", () => {
  let db: TestDb;
  afterEach(() => db?.close());

  it("mostra a contagem do seed vinda do banco real (better-sqlite3)", async () => {
    db = await createTestDb();
    await render(
      <ReposProvider db={db}>
        <ContagemExercicios />
      </ReposProvider>,
    );
    expect(
      await screen.findByText(`${EXERCICIOS_SEED.length} exercícios cadastrados`),
    ).toBeOnTheScreen();
  });

  it("funciona com um Db mockado", async () => {
    const mock: Db = {
      run: jest.fn(),
      all: jest.fn(),
      exec: jest.fn(),
      transaction: jest.fn(),
      get: jest.fn().mockResolvedValue({ total: 1 }),
    } as unknown as Db;
    await render(
      <ReposProvider db={mock}>
        <ContagemExercicios />
      </ReposProvider>,
    );
    expect(await screen.findByText("1 exercício cadastrado")).toBeOnTheScreen();
  });

  it("formata singular e plural", () => {
    expect(textoContagem(0)).toBe("0 exercícios cadastrados");
    expect(textoContagem(1)).toBe("1 exercício cadastrado");
    expect(textoContagem(31)).toBe("31 exercícios cadastrados");
  });
});
