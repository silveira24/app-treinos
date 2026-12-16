#!/usr/bin/env node
/**
 * Verifica se o bundle Android do app compila, sem precisar de celular.
 *
 * 1. Sobe o Metro (`expo start`) em modo CI/offline numa porta livre.
 * 2. Pede o manifesto como se fosse um app Android e lê dele a URL do bundle.
 * 3. Baixa o bundle e confere HTTP 200 e ausência de erro.
 * 4. Derruba o Metro (sempre, mesmo em caso de falha).
 *
 * Uso: npm run check:bundle   (porta opcional: CHECK_BUNDLE_PORT=8099)
 */
const { spawn } = require("node:child_process");
const path = require("node:path");

const PORT = Number(process.env.CHECK_BUNDLE_PORT ?? 8099);
const BASE = `http://127.0.0.1:${PORT}`;
const START_TIMEOUT_MS = 120_000;
const BUNDLE_TIMEOUT_MS = 600_000;

const root = path.resolve(__dirname, "..");
let metro;
let metroLog = "";

function log(msg) {
  console.log(`[check-bundle] ${msg}`);
}

function startMetro() {
  metro = spawn("npx", ["expo", "start", "--port", String(PORT), "--offline"], {
    cwd: root,
    env: { ...process.env, CI: "1", EXPO_NO_TELEMETRY: "1", BROWSER: "none" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true, // cria um grupo de processos para derrubar o Metro inteiro depois
  });
  const collect = (chunk) => {
    metroLog += chunk.toString();
    if (metroLog.length > 200_000) metroLog = metroLog.slice(-100_000);
  };
  metro.stdout.on("data", collect);
  metro.stderr.on("data", collect);
}

function stopMetro() {
  if (!metro || metro.exitCode !== null) return;
  try {
    process.kill(-metro.pid, "SIGTERM");
  } catch {
    // já encerrado
  }
}

async function waitForMetro() {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (metro.exitCode !== null) throw new Error(`Metro encerrou com código ${metro.exitCode}`);
    try {
      const res = await fetch(`${BASE}/status`);
      if ((await res.text()).includes("packager-status:running")) return;
    } catch {
      // ainda subindo
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Tempo esgotado esperando o Metro subir");
}

async function getBundleUrl() {
  const res = await fetch(`${BASE}/`, {
    headers: { "expo-platform": "android", accept: "application/expo+json,application/json" },
  });
  if (!res.ok) throw new Error(`Manifesto respondeu HTTP ${res.status}`);
  const text = await res.text();
  let manifest;
  try {
    manifest = JSON.parse(text);
  } catch {
    // o manifesto pode vir em multipart; extrai o primeiro JSON
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Manifesto em formato inesperado");
    manifest = JSON.parse(match[0]);
  }
  const url = manifest?.launchAsset?.url ?? manifest?.bundleUrl;
  if (!url) throw new Error("Manifesto sem URL do bundle");
  // A URL pode usar o IP da rede; trocamos para localhost.
  const parsed = new URL(url);
  return `${BASE}${parsed.pathname}${parsed.search}`;
}

async function checkBundle(url) {
  log(`Requisitando ${url}`);
  const res = await fetch(url, { signal: AbortSignal.timeout(BUNDLE_TIMEOUT_MS) });
  const body = await res.text();
  if (res.status !== 200) {
    throw new Error(`Bundle respondeu HTTP ${res.status}:\n${body.slice(0, 3000)}`);
  }
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("javascript")) {
    throw new Error(`Content-Type inesperado (${contentType}):\n${body.slice(0, 3000)}`);
  }
  if (/"type":\s*"(TransformError|UnableToResolveError|SyntaxError|NotFoundError)"/.test(body.slice(0, 5000))) {
    throw new Error(`Bundle contém erro:\n${body.slice(0, 3000)}`);
  }
  log(`Bundle OK (${(body.length / 1024 / 1024).toFixed(2)} MB)`);
}

async function main() {
  log(`Subindo o Metro na porta ${PORT}...`);
  startMetro();
  await waitForMetro();
  log("Metro no ar");
  const url = await getBundleUrl();
  await checkBundle(url);
}

process.on("SIGINT", () => {
  stopMetro();
  process.exit(130);
});

main()
  .then(() => {
    stopMetro();
    log("Sucesso: o bundle Android compila.");
    process.exit(0);
  })
  .catch((err) => {
    stopMetro();
    console.error(`[check-bundle] FALHOU: ${err.message}`);
    console.error("[check-bundle] Últimas linhas do Metro:\n" + metroLog.split("\n").slice(-40).join("\n"));
    process.exit(1);
  });
