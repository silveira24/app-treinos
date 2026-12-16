# Roadmap — v1

App pessoal de registro de musculação, 100% offline, rodando no celular Android via Expo Go.

## Objetivo da v1

Montar **fichas** de treino e, na academia, **iniciar uma ficha** e registrar série por série (reps e carga), com a carga da última vez como referência, **timer de descanso** automático e suporte a **exercícios compostos** (bi-set/tri-set: exercícios feitos juntos, com séries alternadas). Treinos finalizados ficam no **histórico**.

## Decisões de escopo

| Tema | Decisão |
|---|---|
| Tipo de treino | Só musculação (séries × reps × carga) |
| Estrutura | Fichas como modelo; o treino do dia pode ser alterado sem mudar a ficha |
| Registro | Durante o treino, série por série |
| Compostos | Exercícios podem ser agrupados num bloco e feitos com séries alternadas |
| Reps alvo | Faixa com mínimo e máximo (ex.: 8–12) por exercício |
| Catálogo | Começa com ~30 exercícios comuns cadastrados (editáveis) |
| Treino interrompido | Cada série é salva ao ser marcada; ao reabrir o app, o treino em andamento é retomado |
| Unidade | Só kg, passo de 0,5 |
| Timer | Funciona com o app aberto; tela fica ligada durante o treino |

**Fora da v1:** gráficos de evolução, backup/exportação, cardio, recordes pessoais, alarme do timer com app em segundo plano, development build/APK.

## Modelo de dados

A unidade de uma ficha é o **bloco**. Um bloco com 1 exercício é um exercício normal; com 2 ou mais é um composto. Número de séries e descanso pertencem ao bloco (num composto, faz-se uma rodada A1 → B1, descansa, A2 → B2...). A faixa de reps pertence a cada exercício do bloco.

```
exercicios               id, nome, grupo_muscular

fichas                   id, nome
ficha_blocos             id, ficha_id, ordem, series, descanso_seg
ficha_bloco_exercicios   id, ficha_bloco_id, exercicio_id, ordem, reps_min, reps_max

treinos                  id, ficha_id (opcional), nome, inicio, fim (nulo = em andamento)
treino_blocos            id, treino_id, ordem, series, descanso_seg
treino_bloco_exercicios  id, treino_bloco_id, exercicio_id, ordem, reps_min, reps_max
series                   id, treino_bloco_exercicio_id, numero, reps, carga_kg, feita_em
```

- **Ficha é modelo:** iniciar um treino copia blocos e exercícios da ficha para `treino_blocos`/`treino_bloco_exercicios`. Mudar o treino do dia ou editar/apagar a ficha depois não afeta o histórico.
- **Última carga:** série mais recente do mesmo `exercicio_id` em treinos finalizados.
- **Treino em andamento:** treino com `fim` nulo (no máximo um por vez).

## Estratégia de testes

O agente que implementa precisa validar o trabalho sem depender de alguém abrir o app. Por isso há camadas de teste, cada uma pegando um tipo de erro:

| Camada | Ferramenta | O que pega | A partir de |
|---|---|---|---|
| Estática | `npx tsc --noEmit`, `npx expo lint` | Tipos, imports, erros de código | Fase 1 |
| Unitária / componentes | Jest (`jest-expo`) + React Native Testing Library | Lógica de domínio, renderização e interação das telas | Fase 1 |
| Banco | Jest + `better-sqlite3` (SQLite em memória no Node) | Schema, migrações, seed e consultas reais | Fase 2 |
| Bundle | Metro + requisição do bundle Android | O app inteiro compila para o celular | Fase 1 |
| Ponta a ponta | Emulador Android + `adb` + Maestro | Fluxos reais na tela, com prints | Fase 5 |
| Manual | Celular real via Expo Go | Sensação de uso | Fim de cada fase |

**Regras de arquitetura que viabilizam isso:**
- Lógica de domínio (ordem de execução de compostos, última carga, cálculo do timer, volume) em funções puras fora dos componentes.
- Telas não escrevem SQL: acessam dados por repositórios.
- Repositórios e migrações dependem de uma interface mínima de banco (executar, consultar, transação). No app ela é implementada com `expo-sqlite`; nos testes, com `better-sqlite3`.

**Checklist de pronto (toda tarefa):**
1. `npx tsc --noEmit` sem erros
2. `npx expo lint` sem erros
3. `npm test` passando, com testes novos para o comportamento adicionado
4. Bundle Android compila (subir o Metro e requisitar o bundle)
5. A partir da Fase 5: roteiros do Maestro relevantes passando no emulador

## Fases

Cada fase termina com algo visível no celular. Executar em ordem; só avançar quando o critério de pronto for atendido.

### Fase 0 — Setup ✅
Expo SDK 58 + TypeScript + Expo Router rodando no celular pelo Expo Go.

### Fase 1 — Navegação e estrutura ✅
- Organizar `src/`: `app/` (só telas), `components/`, `db/`, `features/` (ou similar)
- Abas inferiores: **Treinar**, **Histórico**, **Exercícios**, com telas placeholder
- Rotas fora das abas (placeholders): editar ficha, treino em andamento, detalhe do histórico
- Tema básico (cores, espaçamentos, tipografia) e suporte a modo escuro
- Configurar Jest (`jest-expo` + React Native Testing Library) e o script `npm test`
- Script de verificação do bundle Android (para o checklist de pronto)
- Primeiro teste de componente (ex.: as abas renderizam)

**Pronto quando:** dá para navegar por todas as telas vazias no celular e o checklist de pronto passa.
**Aprende:** Expo Router (layouts, `Tabs`, `Stack`, rotas dinâmicas), estrutura de projeto, testes com Jest.

**Implementado:** abas Treinar/Histórico/Exercícios em `src/app/(tabs)/`, rotas `ficha/[id]`, `treino` e `historico/[id]` no Stack raiz; tema claro/escuro em `src/theme/`; componentes base em `src/components/`; teste de navegação com `renderRouter` em `src/__tests__/`. Verificação: `npx tsc --noEmit`, `npx expo lint`, `npm test`, `npm run check:bundle`.
Teste manual no celular: pendente (usuário).

### Fase 2 — Banco de dados ✅
- Instalar `expo-sqlite` (com `npx expo install`)
- Sistema de migrações versionado (versão do schema guardada no próprio banco)
- Criar o schema acima, com chaves estrangeiras e índices
- Seed com ~30 exercícios na primeira execução
- Camada de acesso a dados (funções/repositórios tipados por tabela) — telas não escrevem SQL direto
- Interface mínima de banco com duas implementações: `expo-sqlite` (app) e `better-sqlite3` (testes, banco em memória)
- Testes de migração (banco vazio → versão atual), seed e repositórios

**Pronto quando:** o app abre, cria o banco e mostra a contagem de exercícios do seed numa tela; migrações e repositórios cobertos por testes.
**Aprende:** SQLite no celular, migrações, modelagem relacional, async no React, inversão de dependência.

**Implementado:** interface `Db` em `src/db/types.ts` (expo-sqlite: `src/db/expoDb.ts`; better-sqlite3 para testes: `src/db/testing/betterSqliteDb.ts`); migrações versionadas por `PRAGMA user_version` em `src/db/migrations.ts`; seed de 31 exercícios (uma vez, marcador em `app_meta`) em `src/db/seed.ts`; repositórios `exercicios`/`fichas`/`treinos` em `src/db/repos/`; `DatabaseProvider` + `useRepos()` em `src/db/`, ligado em `src/app/_layout.tsx`; aba Exercícios mostra a contagem. Datas em INTEGER epoch ms (`Date.now()`); ids `INTEGER PRIMARY KEY`. Testes de banco em `src/__tests__/db/`.
Teste manual no celular: pendente (usuário).

### Fase 3 — Catálogo de exercícios ✅
- Lista agrupada por grupo muscular, com busca
- Criar, editar e apagar exercício (bloquear apagar se usado em ficha/histórico, ou avisar)

**Pronto quando:** o CRUD de exercícios funciona e persiste após fechar o app.
**Aprende:** listas performáticas (`FlatList`/`SectionList`), formulários, validação.

**Implementado:** aba Exercícios com `SectionList` agrupada por grupo muscular, busca sem acento/maiúsculas e recarga com `useFocusEffect` (`src/features/exercicios/ListaExercicios.tsx`); formulário modal `src/app/exercicio/[id].tsx` (`novo` cria) com validação, aviso de nome duplicado e apagar bloqueado se em ficha/histórico; lógica pura em `src/features/exercicios/catalogo.ts`. Testes em `src/__tests__/exercicios/`. Correção pós-v1: o botão "Novo exercício" e os itens da lista ficavam sem fundo no Android (`<Link asChild>` descartava o `style` em função do `Pressable`); agora navegam com `router.push`. Roteiro `.maestro/07-novo-exercicio.yaml` cobre o cadastro.
Teste manual no celular: pendente (usuário).

### Fase 4 — Fichas ✅
- Aba Treinar lista as fichas; criar, renomear, apagar
- Editar ficha: adicionar blocos, escolher exercício(s) do catálogo, definir séries, descanso e reps mín–máx por exercício
- Agrupar/desagrupar exercícios em composto
- Reordenar blocos e exercícios dentro do bloco

**Pronto quando:** dá para montar as suas fichas reais, incluindo compostos.
**Aprende:** formulários aninhados, estado de edição, modais/seletores.

**Implementado:** aba Treinar lista fichas (criar/renomear com modal de nome, apagar com confirmação; "Iniciar treino" desabilitado até a Fase 5); edição em `src/app/ficha/[id].tsx` com componentes em `src/features/fichas/` (blocos, seletor de exercícios com busca e seleção múltipla, séries/descanso/reps validados ao sair do campo, agrupar/separar, subir/descer, remover); novas operações transacionais no repo `fichas` mantendo `ordem` contígua; lógica pura em `ordem.ts`/`validacao.ts`/`busca.ts` com testes.
**Revisão de UX (pós-v1):** a aba Treinar mostra só cartões tocáveis (nome + resumo "5 exercícios · 1 bi-set"); a ficha (`src/app/ficha/[id].tsx` → `DetalheFicha`) tem "Iniciar treino" no topo, renomear/apagar no fim e os blocos como cartões somente leitura (`CartaoBloco`: "3 × 8–12 · descanso 1:30"), reordenáveis segurando e arrastando (`react-native-draggable-flatlist`, `fichas.reordenarBlocos`). Adicionar: "+ Adicionar exercício" → seletor de toque único (`/bloco/escolher`) → detalhe com séries, descanso (m:ss, ±15 s) e reps (`/bloco/novo`) → Salvar; "+ Composto" no cartão faz o mesmo só com reps. Tocar no cartão abre a edição do bloco (`/bloco/[blocoId]`, `EditorBloco`, Salvar explícito; mover/separar/remover exercício, remover bloco). Telas compartilhadas com o treino em `src/features/blocos/`. Roteiros Maestro `08-editar-ficha.yaml` e arrastar (`scripts/e2e-arrastar.sh`).
Teste manual no celular: pendente (usuário).

### Fase 5 — Treino em andamento (núcleo do app) ✅
- Iniciar treino a partir de uma ficha (copia a estrutura) ou vazio
- Tela do treino: blocos em ordem; em compostos, a ordem de execução alterna entre os exercícios
- Cada série mostra a faixa de reps alvo e a última carga usada; reps/carga já pré-preenchidos com a referência
- Marcar série → salva no banco imediatamente
- Alterar o treino do dia: adicionar/remover bloco ou exercício, adicionar/remover série
- Finalizar treino (grava `fim`) ou descartar
- Retomar treino em andamento ao reabrir o app
- Testes unitários da ordem de execução (normal e composto) e da escolha da última carga
- **Infra de ponta a ponta:** instalar Android SDK (command-line tools), emulador e Maestro; abrir o app no emulador via Expo Go e `adb`
- Roteiros Maestro: iniciar treino a partir de ficha, marcar séries de um composto, finalizar; fechar o app no meio e retomar

**Pronto quando:** dá para fazer um treino completo, fechar o app no meio e retomar sem perder nada — validado pelos roteiros do Maestro e no celular.
**Aprende:** estado complexo de tela, transações no banco, ciclo de vida do app, testes de ponta a ponta.

**Implementado:** aba Treinar com "Iniciar treino" (copia a ficha), "+ Treino vazio" (nome), cartão "Treino em andamento — Continuar" e alerta de continuar em vez de iniciar outro; ao abrir o app com treino em andamento, vai direto para `/treino` (uma vez por abertura, `RetomadaProvider`). Tela `src/app/treino.tsx` → `src/features/treino/TelaTreino.tsx`: resumo fixo (próxima série, progresso), séries na ordem de execução (composto alterna A1 → B1 → A2), destaque da próxima, alvo e última carga, reps/carga pré-preenchidos, −/+ (carga em passos de 0,5; campo com teclado decimal e vírgula), marcar/desmarcar salva/apaga na hora; alterar o treino do dia (bloco, exercício, série) com novos métodos transacionais no repo `treinos`; finalizar/descartar com confirmação. Lógica pura em `execucao.ts`/`referencia.ts`/`carga.ts`. `Botao` movido para `src/components/`; corrigida a lista do seletor de exercícios que sumia com o teclado aberto no Android. E2E: roteiros Maestro em `.maestro/` (iniciar, composto, finalizar, fechar e retomar) rodados por `npm run e2e` (`scripts/e2e.sh`: sobe emulador headless e Metro se preciso, `adb reverse`, Maestro no Expo Go, prints em `e2e-artifacts/prints/`, derruba o que subiu; `E2E_KEEP=1` mantém no ar; aceita um roteiro como argumento).
**Revisão de UX (pós-v1):** o treino em andamento só tem os campos de registro (reps/carga/marcar); cada bloco tem "Editar", que abre a mesma tela de edição do bloco (`/bloco/[blocoId]?contexto=treino`: séries — confirmando se apagar séries registradas —, descanso, reps, mover/remover exercício, mover/remover bloco, "+ Adicionar exercício ao composto"); "+ Adicionar exercício" no fim usa o seletor → detalhe. Novos métodos transacionais no repo `treinos` (`buscarBloco`, `atualizarBloco`, `atualizarExercicioDoBloco`, `salvarBloco`, `moverBloco`, `moverExercicioNoBloco`) sem mexer na ficha. Finalizar/descartar volta para a aba Treinar (`router.dismissTo("/")`).
**Tela de um exercício por vez (pós-v1):** o treino mostra só o bloco atual (`ExercicioAtual`) e, nele, só a série da vez (num composto alterna A → B; descanso no fim da rodada): reps/carga grandes (`ControlesSerie`), "✓ Concluir série" (salva e inicia o descanso) e bolinhas das séries (tocar numa feita desfaz, com confirmação). Ao terminar as séries do bloco vai sozinho para o próximo bloco pendente; "Pular exercício" e a folha "Exercícios · N/M séries" (`FolhaExercicios`: progresso por bloco, "+ Adicionar exercício", "Descartar treino") levam a qualquer bloco. Topo: cronômetro do tempo total (`CronometroTreino`, a partir de `treinos.inicio`) e timer de descanso; "Finalizar" no cabeçalho (`Stack.Toolbar`). Lógica pura nova: `proximaDoBloco`, `progressoDoBloco`, `proximoBlocoPendente` (`execucao.ts`) e `formatarDuracao` (`timer.ts`). Roteiros Maestro 01–06 atualizados.
Teste manual no celular: pendente (usuário).

### Fase 6 — Timer de descanso ✅
- Ao marcar uma série, inicia contagem com o descanso do bloco (num composto, só ao fim da rodada)
- Mostrar o timer sempre visível; pausar, pular, ±15 s
- Vibrar ao terminar (com o app aberto)
- Manter a tela ligada durante o treino (`expo-keep-awake`)
- Timer baseado no horário de término (não em contagem de ticks), para não atrasar
- Testes do cálculo do timer com relógio simulado (fake timers) e roteiro Maestro do disparo automático

**Pronto quando:** o timer dispara sozinho e acerta o tempo mesmo trocando de tela.
**Aprende:** timers no React, efeitos, APIs do dispositivo (vibração, keep-awake).

**Implementado:** lógica pura em `src/features/treino/timer.ts` (estado parado/rodando/pausado com `terminaEm`; iniciar, pausar guardando o restante, retomar, pular, ±15 s, `restante(agora)`, `terminou(agora)`, mm:ss e `iniciaDescanso`: num composto só ao fim da rodada); `TimerProvider` no layout raiz (o timer sobrevive a troca de tela/aba; agenda o fim pelo horário e vibra com `Vibration` do RN); `TimerDescanso` no resumo fixo da tela do treino (testIDs `timer`, `timer-restante`, `timer-pausar`, `timer-pular`, `timer-mais15`, `timer-menos15`); marcar série dispara com o `descansoSeg` do bloco (desmarcar não); finalizar/descartar para o timer; `useKeepAwake` (`expo-keep-awake`) na tela do treino. Testes com relógio simulado (`timer-test.ts`, `timer-tela-test.tsx`) e roteiro Maestro `.maestro/05-timer.yaml`. Timer não é persistido: fechar o app zera o descanso.
Teste manual no celular: pendente (usuário).

### Fase 7 — Histórico ✅
- Lista de treinos finalizados (data, ficha, duração, volume total)
- Detalhe do treino com todas as séries, compostos agrupados
- Apagar um treino do histórico

**Pronto quando:** os treinos feitos aparecem com todos os dados corretos.
**Aprende:** consultas com agregação (`SUM`, `GROUP BY`), formatação de datas.

**Implementado:** aba Histórico (`src/features/historico/ListaHistorico.tsx`) lista os treinos finalizados, mais recentes primeiro, com data/hora, nome, duração, volume (Σ reps × carga) e nº de séries, recarregando ao focar e com estado vazio; consulta agregada `treinos.listarHistorico()` (LEFT JOIN + `SUM`/`COUNT`/`GROUP BY`, treino sem séries → volume 0). Detalhe `src/app/historico/[id].tsx` → `DetalheTreino.tsx`: resumo, blocos em ordem com compostos agrupados (Bi-set/Tri-set, exercícios A/B), séries (reps × carga) e volume por exercício; apagar com confirmação volta para a lista. Lógica pura em `formato.ts` (data/hora pt-BR sem `Intl`, duração "1h 05min", volume "1.234,5 kg") e `agrupamento.ts`, com testes; testes do repo e das telas em `src/__tests__/historico/` e `src/__tests__/db/treinos-historico-test.ts`. Roteiro Maestro `.maestro/06-historico.yaml` (suíte E2E completa 6/6 passando após o merge das Fases 6 e 7).
Teste manual no celular: pendente (usuário).

### Fase 8 — Uso real e polimento
- Usar o app em treinos reais por 1–2 semanas
- Ajustar o que atrapalhar na academia (tamanho de botões, teclado numérico, toques necessários) ✅
- Estados vazios, confirmações de ações destrutivas, tratamento de erros ✅

**Pronto quando:** o app substitui o seu método atual de registrar treinos.

**Implementado (polimento automatizável):** alvos de toque ≥ 48dp em todos os botões (`Botao` com `ALVO_MINIMO`; −/+ de reps/carga e "Marcar" maiores; controles do timer numa linha própria, largura dividida), números da série (24) e do timer (40) maiores, campos numéricos com 48dp, `number-pad`/`decimal-pad` e `selectTextOnFocus`; rolagem automática até a próxima série pendente quando ela sai da tela; `keyboardDismissMode`/`automaticallyAdjustKeyboardInsets` nas telas com campos. Componente `EstadoVazio` (título, dica e ação sugerida) em todas as listas: fichas, ficha sem blocos, treino sem blocos, catálogo vazio/sem resultado (limpar busca), seletor, histórico. Helper único `confirmarDestrutivo()` (`src/lib/confirmar.ts`) em todas as ações destrutivas (agora também remover exercício da ficha). Tratamento de erros: `tentar`/`comErro`/`avisarErro` (`src/lib/erros.ts`: loga e mostra alerta amigável em português, troca erro técnico do SQLite por texto genérico) em todos os handlers; hook `useCarga` (`src/lib/useCarga.ts`) com carregando/erro ("Tentar de novo") nas telas que carregam dados; `DatabaseProvider` sem Suspense, com tela de erro ao abrir o banco e "Tentar de novo"; `ErrorBoundary` na raiz (`src/app/_layout.tsx`). Corrigido: finalizar/descartar com erro voltava para a aba e parava o timer mesmo sem salvar. Testes em `src/__tests__/lib/erros-test.ts`, `src/__tests__/estados-erros-test.tsx` e `src/__tests__/db/database-provider-test.tsx`; suíte E2E 6/6.
**Pendente (usuário):** usar em treinos reais por 1–2 semanas, teste manual no celular de todas as fases, e ajustes que surgirem do uso.

## Pendências do usuário

- **Testes manuais no celular (Expo Go)** das Fases 1–8: navegar por todas as telas, montar fichas reais, fazer um treino completo (inclusive fechar e retomar), timer, histórico; conferir modo escuro e o tamanho dos botões na academia.
- **Uso real (Fase 8):** usar o app em treinos reais por 1–2 semanas e anotar o que atrapalhar; só então marcar a Fase 8 como ✅.
- **Opcional:** `sudo usermod -aG kvm $USER` (e sair/entrar na sessão) para o emulador rodar com aceleração fora da sessão gráfica — ver `~/Android/E2E-SETUP.md`.

## Depois da v1

Ideias para a v2, em ordem de valor provável: backup/exportação → gráficos de evolução → development build + APK instalado → alarme do timer em segundo plano → recordes pessoais.
