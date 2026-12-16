import type { Exercicio } from "@/db/repos";
import {
  agruparPorGrupo,
  filtrarExercicios,
  mensagemErroAoSalvar,
  normalizar,
  secoesDoCatalogo,
  validarExercicio,
} from "@/features/exercicios/catalogo";

let proximoId = 1;
const ex = (nome: string, grupoMuscular: string): Exercicio => ({
  id: proximoId++,
  nome,
  grupoMuscular,
});

const LISTA = [
  ex("Tríceps testa", "Tríceps"),
  ex("Supino reto", "Peito"),
  ex("Rosca direta", "Bíceps"),
  ex("Crucifixo", "Peito"),
  ex("Tríceps na polia", "Tríceps"),
  ex("Puxada frontal", "Costas"),
];

describe("normalizar", () => {
  it("remove acentos, maiúsculas e espaços nas pontas", () => {
    expect(normalizar("  Tríceps Francês ")).toBe("triceps frances");
    expect(normalizar("ABDÔMEN")).toBe("abdomen");
  });
});

describe("filtrarExercicios", () => {
  it("retorna tudo com busca vazia ou só espaços", () => {
    expect(filtrarExercicios(LISTA, "")).toBe(LISTA);
    expect(filtrarExercicios(LISTA, "   ")).toBe(LISTA);
  });

  it("ignora maiúsculas e acentos, nos dois lados", () => {
    expect(filtrarExercicios(LISTA, "TRICEPS").map((e) => e.nome)).toEqual([
      "Tríceps testa",
      "Tríceps na polia",
    ]);
    expect(filtrarExercicios(LISTA, "tríc").length).toBe(2);
  });

  it("acha trechos no meio do nome", () => {
    expect(filtrarExercicios(LISTA, "reto").map((e) => e.nome)).toEqual(["Supino reto"]);
    expect(filtrarExercicios(LISTA, "xyz")).toEqual([]);
  });
});

describe("agruparPorGrupo", () => {
  it("segue a ordem de GRUPOS_MUSCULARES e ordena nomes dentro do grupo", () => {
    const secoes = agruparPorGrupo(LISTA);
    expect(secoes.map((s) => s.title)).toEqual(["Peito", "Costas", "Bíceps", "Tríceps"]);
    expect(secoes[0].data.map((e) => e.nome)).toEqual(["Crucifixo", "Supino reto"]);
    expect(secoes[3].data.map((e) => e.nome)).toEqual(["Tríceps na polia", "Tríceps testa"]);
  });

  it("põe grupos desconhecidos no fim, em ordem alfabética", () => {
    const secoes = agruparPorGrupo([
      ex("Burpee", "Funcional"),
      ex("Corrida", "Cardio"),
      ex("Prancha", "Abdômen"),
    ]);
    expect(secoes.map((s) => s.title)).toEqual(["Abdômen", "Cardio", "Funcional"]);
  });

  it("lista vazia não gera seções", () => {
    expect(agruparPorGrupo([])).toEqual([]);
  });

  it("não altera a lista original", () => {
    const copia = [...LISTA];
    agruparPorGrupo(LISTA);
    expect(LISTA).toEqual(copia);
  });
});

describe("secoesDoCatalogo", () => {
  it("filtra e depois agrupa, sem seções vazias", () => {
    const secoes = secoesDoCatalogo(LISTA, "tri");
    expect(secoes).toEqual([
      { title: "Tríceps", data: [expect.objectContaining({ nome: "Tríceps na polia" }), expect.objectContaining({ nome: "Tríceps testa" })] },
    ]);
  });
});

describe("validarExercicio", () => {
  it("exige nome e grupo", () => {
    expect(validarExercicio({ nome: "  ", grupoMuscular: "Peito" })).toBe(
      "Informe o nome do exercício.",
    );
    expect(validarExercicio({ nome: "Supino", grupoMuscular: "" })).toBe(
      "Escolha o grupo muscular.",
    );
    expect(validarExercicio({ nome: "Supino", grupoMuscular: "Peito" })).toBeNull();
  });
});

describe("mensagemErroAoSalvar", () => {
  it("traduz erro de nome repetido", () => {
    const erro = new Error("UNIQUE constraint failed: exercicios.nome");
    expect(mensagemErroAoSalvar(erro, " Supino ")).toBe('Já existe um exercício chamado "Supino".');
  });

  it("usa mensagem genérica para outros erros", () => {
    expect(mensagemErroAoSalvar(new Error("disk I/O error"), "x")).toMatch(/Não foi possível salvar/);
    expect(mensagemErroAoSalvar("estranho", "x")).toMatch(/Não foi possível salvar/);
  });
});
