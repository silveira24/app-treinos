import type { Db } from "./types";

export const GRUPOS_MUSCULARES = [
  "Peito",
  "Costas",
  "Ombros",
  "Bíceps",
  "Tríceps",
  "Quadríceps",
  "Posterior",
  "Glúteos",
  "Panturrilha",
  "Abdômen",
] as const;

export type GrupoMuscular = (typeof GRUPOS_MUSCULARES)[number];

export const EXERCICIOS_SEED: { nome: string; grupoMuscular: GrupoMuscular }[] = [
  { nome: "Supino reto com barra", grupoMuscular: "Peito" },
  { nome: "Supino inclinado com halteres", grupoMuscular: "Peito" },
  { nome: "Crucifixo com halteres", grupoMuscular: "Peito" },
  { nome: "Crossover na polia", grupoMuscular: "Peito" },
  { nome: "Puxada frontal", grupoMuscular: "Costas" },
  { nome: "Remada curvada com barra", grupoMuscular: "Costas" },
  { nome: "Remada baixa na polia", grupoMuscular: "Costas" },
  { nome: "Barra fixa", grupoMuscular: "Costas" },
  { nome: "Desenvolvimento com halteres", grupoMuscular: "Ombros" },
  { nome: "Elevação lateral", grupoMuscular: "Ombros" },
  { nome: "Elevação frontal", grupoMuscular: "Ombros" },
  { nome: "Crucifixo inverso", grupoMuscular: "Ombros" },
  { nome: "Rosca direta com barra", grupoMuscular: "Bíceps" },
  { nome: "Rosca alternada com halteres", grupoMuscular: "Bíceps" },
  { nome: "Rosca martelo", grupoMuscular: "Bíceps" },
  { nome: "Tríceps na polia (corda)", grupoMuscular: "Tríceps" },
  { nome: "Tríceps testa", grupoMuscular: "Tríceps" },
  { nome: "Tríceps francês", grupoMuscular: "Tríceps" },
  { nome: "Agachamento livre", grupoMuscular: "Quadríceps" },
  { nome: "Leg press 45°", grupoMuscular: "Quadríceps" },
  { nome: "Cadeira extensora", grupoMuscular: "Quadríceps" },
  { nome: "Afundo com halteres", grupoMuscular: "Quadríceps" },
  { nome: "Mesa flexora", grupoMuscular: "Posterior" },
  { nome: "Cadeira flexora", grupoMuscular: "Posterior" },
  { nome: "Stiff com barra", grupoMuscular: "Posterior" },
  { nome: "Elevação pélvica", grupoMuscular: "Glúteos" },
  { nome: "Cadeira abdutora", grupoMuscular: "Glúteos" },
  { nome: "Panturrilha em pé", grupoMuscular: "Panturrilha" },
  { nome: "Panturrilha sentado", grupoMuscular: "Panturrilha" },
  { nome: "Abdominal supra", grupoMuscular: "Abdômen" },
  { nome: "Prancha", grupoMuscular: "Abdômen" },
];

const SEED_KEY = "seed_exercicios_v1";

/**
 * Insere o catálogo inicial só na primeira execução. Um marcador em `app_meta`
 * garante que o seed não volta se o usuário apagar exercícios depois.
 * @returns `true` se inseriu, `false` se já tinha rodado.
 */
export async function seedExercicios(db: Db): Promise<boolean> {
  return db.transaction(async () => {
    const feito = await db.get<{ valor: string }>("SELECT valor FROM app_meta WHERE chave = ?", [
      SEED_KEY,
    ]);
    if (feito) return false;
    for (const e of EXERCICIOS_SEED) {
      await db.run("INSERT OR IGNORE INTO exercicios (nome, grupo_muscular) VALUES (?, ?)", [
        e.nome,
        e.grupoMuscular,
      ]);
    }
    await db.run("INSERT INTO app_meta (chave, valor) VALUES (?, ?)", [
      SEED_KEY,
      String(Date.now()),
    ]);
    return true;
  });
}
