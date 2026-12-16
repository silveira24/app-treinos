import { act, fireEvent, render } from "@testing-library/react-native";
import { Text } from "react-native";

import { DatabaseProvider } from "@/db/DatabaseProvider";

// jest.mock é içado para antes dos imports pelo babel-jest.

// Simula o SQLiteProvider do expo-sqlite: na 1ª montagem falha ao abrir o banco
// (chamando onError, como o provider real faz); nas seguintes, abre normalmente.
let mockMontagens = 0;
jest.mock("expo-sqlite", () => {
  const { useEffect, useState } = jest.requireActual("react");
  return {
    SQLiteProvider: ({ children, onError }: { children: React.ReactNode; onError: (e: Error) => void }) => {
      const [falhou] = useState(() => ++mockMontagens === 1);
      const [aberto, setAberto] = useState(false);
      useEffect(() => {
        if (!falhou) setAberto(true);
      }, [falhou]);
      if (falhou) {
        onError(new Error("unable to open database file"));
        return null;
      }
      return aberto ? children : null;
    },
    useSQLiteContext: () => ({}),
  };
});
jest.mock("@/db/expoDb", () => ({ createExpoDb: () => ({}) }));


beforeEach(() => {
  mockMontagens = 0;
  jest.useFakeTimers();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("DatabaseProvider", () => {
  it("se o banco não abre, mostra tela de erro; Tentar de novo reabre e mostra o app", async () => {
    const r = await render(
      <DatabaseProvider>
        <Text>App pronto</Text>
      </DatabaseProvider>,
    );
    await act(async () => {
      jest.runOnlyPendingTimers();
    });

    expect(r.getByText("Não foi possível abrir os dados")).toBeOnTheScreen();
    expect(r.getByText(/Detalhe: unable to open database file/)).toBeOnTheScreen();
    expect(r.queryByText("App pronto")).toBeNull();

    await fireEvent.press(r.getByRole("button", { name: "Tentar de novo" }));
    expect(await r.findByText("App pronto")).toBeOnTheScreen();
    expect(r.queryByText("Abrindo seus dados…")).toBeNull();
    expect(mockMontagens).toBe(2);
  });
});
