import {
  ajustar,
  formatarDuracao,
  formatarTempo,
  iniciaDescanso,
  iniciar,
  pausar,
  pular,
  restante,
  retomar,
  terminou,
  TIMER_PARADO,
  type EstadoTimer,
} from "@/features/treino/timer";

/** Relógio simulado: o tempo só anda quando o teste manda (jest fake timers). */
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(1_000_000);
});
afterEach(() => jest.useRealTimers());

const agora = () => Date.now();
const passar = (ms: number) => jest.advanceTimersByTime(ms);

describe("timer de descanso", () => {
  it("guarda o horário de término e calcula o restante pelo relógio", () => {
    const t = iniciar(90, agora());
    expect(t).toEqual({ fase: "rodando", terminaEm: 1_090_000, totalMs: 90_000 });
    expect(restante(t, agora())).toBe(90_000);
    passar(30_000);
    expect(restante(t, agora())).toBe(60_000);
    expect(terminou(t, agora())).toBe(false);
    passar(60_000);
    expect(restante(t, agora())).toBe(0);
    expect(terminou(t, agora())).toBe(true);
    passar(5_000);
    expect(restante(t, agora())).toBe(0); // nunca negativo
  });

  it("não atrasa mesmo sem ticks: só o horário importa", () => {
    const t = iniciar(60, agora());
    passar(59_999); // ninguém "contou" nada no meio
    expect(formatarTempo(restante(t, agora()))).toBe("00:01");
    passar(1);
    expect(terminou(t, agora())).toBe(true);
  });

  it("descanso zero não inicia", () => {
    expect(iniciar(0, agora())).toBe(TIMER_PARADO);
  });

  it("pausa guardando o restante e retoma de onde parou", () => {
    let t: EstadoTimer = iniciar(90, agora());
    passar(20_000);
    t = pausar(t, agora());
    expect(t).toEqual({ fase: "pausado", restanteMs: 70_000, totalMs: 90_000 });
    passar(300_000); // pausado, o tempo não corre
    expect(restante(t, agora())).toBe(70_000);
    expect(terminou(t, agora())).toBe(false);
    t = retomar(t, agora());
    expect(t.fase).toBe("rodando");
    passar(10_000);
    expect(restante(t, agora())).toBe(60_000);
    // Pausar/retomar no estado errado não muda nada.
    expect(retomar(t, agora())).toBe(t);
    expect(pausar(TIMER_PARADO, agora())).toBe(TIMER_PARADO);
  });

  it("ajusta ±15 s rodando e pausado, sem ficar negativo", () => {
    let t: EstadoTimer = iniciar(60, agora());
    t = ajustar(t, 15, agora());
    expect(restante(t, agora())).toBe(75_000);
    t = ajustar(t, -15, agora());
    t = ajustar(t, -15, agora());
    expect(restante(t, agora())).toBe(45_000);
    passar(40_000);
    t = ajustar(t, -15, agora());
    expect(restante(t, agora())).toBe(0);
    expect(terminou(t, agora())).toBe(true);

    let p: EstadoTimer = pausar(iniciar(30, agora()), agora());
    p = ajustar(p, 15, agora());
    expect(restante(p, agora())).toBe(45_000);
    p = ajustar(p, -60, agora());
    expect(restante(p, agora())).toBe(0);
    expect(ajustar(TIMER_PARADO, 15, agora())).toBe(TIMER_PARADO);
  });

  it("pular para o timer", () => {
    expect(pular()).toEqual({ fase: "parado" });
    expect(restante(pular(), agora())).toBe(0);
  });

  it("formata mm:ss arredondando para cima", () => {
    expect(formatarTempo(90_000)).toBe("01:30");
    expect(formatarTempo(1_200)).toBe("00:02");
    expect(formatarTempo(0)).toBe("00:00");
    expect(formatarTempo(-5)).toBe("00:00");
    expect(formatarTempo(600_000)).toBe("10:00");
  });
});

describe("quando marcar série inicia o descanso", () => {
  const normal = { series: 3, exercicios: [{ id: 1 }] };
  const biset = { series: 2, exercicios: [{ id: 10 }, { id: 11 }] };
  const triset = { series: 2, exercicios: [{ id: 20 }, { id: 21 }, { id: 22 }] };

  it("num bloco normal, toda série inicia", () => {
    expect([1, 2, 3].map((n) => iniciaDescanso(normal, 1, n))).toEqual([true, true, true]);
  });

  it("num composto, só ao fim da rodada", () => {
    expect(iniciaDescanso(biset, 10, 1)).toBe(false); // A1
    expect(iniciaDescanso(biset, 11, 1)).toBe(true); // B1
    expect(iniciaDescanso(biset, 10, 2)).toBe(false); // A2
    expect(iniciaDescanso(biset, 11, 2)).toBe(true); // B2 (fim do bloco)
    expect(iniciaDescanso(triset, 21, 1)).toBe(false); // B1
    expect(iniciaDescanso(triset, 22, 1)).toBe(true); // C1
  });

  it("série que não é do bloco não inicia", () => {
    expect(iniciaDescanso(biset, 99, 1)).toBe(false);
  });
});

describe("formatarDuracao", () => {
  it("mm:ss abaixo de 1 h e h:mm:ss depois, arredondando para baixo", () => {
    expect(formatarDuracao(0)).toBe("00:00");
    expect(formatarDuracao(59_900)).toBe("00:59");
    expect(formatarDuracao(23 * 60_000 + 41_000)).toBe("23:41");
    expect(formatarDuracao(3_600_000 + 5 * 60_000 + 7_000)).toBe("1:05:07");
    expect(formatarDuracao(-5)).toBe("00:00");
  });
});
