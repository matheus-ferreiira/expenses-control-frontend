# CLAUDE.md — Frontend (VaultOS, Vue 3)

## Assistente de rotina

`/assistant` → `pages/AssistantPage.vue`, propostas em `features/assistant/components/AssistantProposal.vue`.
Versão compacta para outras telas: `AssistantQuickPanel.vue` (usada na Hoje), que continua a conversa do dia.
API: `services/api/assistant.ts`; tipos: `types/assistant.ts`. Renderizar texto do modelo sem HTML.
Mostrar alterações/valores anteriores antes de **Aprovar selecionadas**. O cliente envia a confirmação e
os índices marcados, nunca ações. Reenvios preservam `request_id`; botões bloqueados durante solicitações.
A chave da OpenAI é exclusiva do backend. Sem chave, mostrar ativação pendente.

SPA + PWA do VaultOS: finanças pessoais (módulo principal), tarefas, hábitos, agenda, notas,
bookmarks, preços e compras. API em `../expenses-control-backend`.

## Regra de documentação (obrigatória)

**Todo commit atualiza a documentação que ficou desatualizada por ele, no mesmo commit.**
Antes de commitar, confira:

- `CLAUDE.md` (este arquivo) — estrutura, padrões, comandos
- `docs/design-system.md` — padrões visuais (sempre que a Visão Geral ou um padrão visual mudar)
- `docs/frontend-conventions.md` — convenções de código
- `README.md` — módulos, rotas, instalação
- `../README.md` e `../CLAUDE.md` (pasta principal, fora do Git) — quando mudar algo do workspace
- Se o commit também mexe no backend: docs do backend (`../expenses-control-backend/CLAUDE.md`, `README.md`, `docs/`)

## Referência de design: a tela Visão Geral

**A tela Visão Geral de Finanças (`/finance`, `src/pages/finance/FinancePage.vue`) é a referência
de design, organização e visual do projeto.** Telas novas ou refeitas seguem os padrões dela.
Não existe outro site de referência; menções antigas a outro site estão obsoletas.

Guia completo: **[`docs/design-system.md`](docs/design-system.md)**. Resumo:

- **Mobile primeiro**, cards empilhados (`space-y-3`); no desktop, grid
  `lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)]` (resumo à esquerda, lista à direita).
- **Card:** `bg-card rounded-lg p-4`, sem borda e sem sombra. **Caixa interna:** `rounded-md bg-muted px-3 py-2 text-[12px]`.
- **Título de seção:** `text-[11px] font-semibold uppercase tracking-widest text-muted-foreground`.
- **Valores:** `formatCurrency()` + `tabular-nums` + `whitespace-nowrap`; destaque `text-[20px] font-semibold`.
- **Cores:** fundo `#09090b` → card `#18181b` → muted `#27272a`; `primary` verde `#34d399` (ação, seleção,
  positivo); `destructive` `#FF6F5C`; `warning` `#F5A623`. Texto sobre `bg-primary` é `text-primary-foreground` (preto).
- **Seleção:** toggle segmentado `bg-muted p-1` com opção ativa `bg-primary/15 text-primary font-semibold`;
  pílulas ativas `bg-primary text-primary-foreground`.
- **Superfícies sólidas.** Transparência só para seleção suave (`bg-primary/15`), hover (`hover:bg-muted/50`),
  fundo de ícone de categoria (cor + alfa), parte prevista de barra (`opacity-40`) e desabilitado.
- **Borda só como divisor interno** (`border-b border-border`, `divide-y divide-border`).
- **Cor de módulo** (`accent-*`, `constants/modules.ts`) só em ícone/dot/gráfico, nunca em botão ou seleção.
- **Detalhes e filtros em bottom sheet** (`rounded-t-2xl`, alça, `px-5`, ações `h-11` no rodapé).
- **Números do backend**, nunca somados da lista paginada. Nada baseado em ritmo diário.
- Textos curtos em português do dia a dia ("Nas contas", "No fim do mês", "Sobrou", "A confirmar").

Valores de cor: só em `src/assets/styles/tokens.css` (o `base.css` não define cores).

### Componentes de referência

| Se criar | Ler primeiro |
|---|---|
| Página com cards de resumo + lista | `src/pages/finance/FinancePage.vue` |
| Card com métricas | `src/features/finance/components/MonthSummaryCard.vue` |
| Card com lista e ação rápida | `src/features/finance/components/PendingThisWeekCard.vue` |
| Lista compacta (top N + "Ver todas") | `src/features/finance/components/CategoryBreakdownList.vue` |
| Lista agrupada / linha de item | `src/features/finance/components/TransactionList.vue`, `TransactionCard.vue` |
| Sheet de filtros | sheet "Filtros" em `FinancePage.vue` |
| Sheet de detalhe | `src/features/finance/components/TransactionDetailSheet.vue`, `BalanceDetailSheet.vue` |
| Formulário em sheet | `src/features/finance/components/TransactionFormDialog.vue`, `CreditCardFormDialog.vue` |
| Cabeçalho de página | `src/components/shared/PageHeader.vue` (`compact-mobile`) |

O antigo `TransactionSummaryCard.vue` foi removido; o card de métricas de referência é o `MonthSummaryCard.vue`.

## Stack

- **Vue 3.5** (`<script setup lang="ts">`) | **TypeScript 5.9** | **Pinia 3** (Setup API) | **Vue Router 4**
- Build: **Vite 7** + **@tailwindcss/vite** (Tailwind CSS v4) + **vite-plugin-pwa** (app instalável "VaultOS")
- UI: **shadcn-vue** (reka-ui) em `components/ui` | Ícones: **lucide-vue-next** | Toasts: **vue-sonner**
- Formulários: **vee-validate + zod** | Gráficos: **chart.js + vue-chartjs** | Drag: **vue-draggable-plus**
- HTTP: **Axios** com envelope unwrapping
- Testes: Vitest + Vue Test Utils + Cypress | Lint: ESLint + Prettier

## Estrutura

```
src/
├── assets/styles/
│   ├── tokens.css          Valores de cor/raio/motion (CSS custom properties, HSL)
│   └── base.css            Entrada do Tailwind v4: @theme inline + utilitários (col-label, num, animações)
├── components/
│   ├── ui/                 shadcn-vue (npx shadcn-vue@latest add <name>)
│   └── shared/             AppSidebar, CommandPalette, QuickAddDialog, PageHeader, AppPageContainer,
│                           AppBreadcrumbs, SectionHeader, EmptyState, LoadingState, ConfirmDialog, ChoiceSheet,
│                           FieldsCard, InlineText, AppSwitch, pickers…
├── composables/            useToast, useDebounce, usePagination, useKeyboardShortcut, usePwaUpdate,
│                           useTransactionFormLauncher, useUserToday
├── constants/              routes.ts (ROUTES), api.ts (API_ENDPOINTS), modules.ts (ícone + cor por módulo)
├── features/<módulo>/      components/, composables/, types/, utils/, views/ — código de cada módulo
│                           (auth, bookmarks, calendar, dashboard, finance, habits, notes, notifications,
│                           prices, purchases, reports, tasks)
├── layouts/                AuthLayout, AppLayout (sidebar desktop + barra inferior mobile + "+" global)
├── lib/                    utils.ts (cn), icons.ts (findIcon)
├── pages/                  Páginas roteáveis (finance/, prices/, tasks/, habits/, calendar/, notes/,
│                           purchases/, auth/, DashboardPage, AssistantPage, BookmarksPage, ReportsPage,
│                           SettingsPage)
├── router/                 index.ts, guards.ts, routes/auth.ts, routes/app.ts
├── services/api/           client.ts (axios + Bearer + 401 + unwrap) e um arquivo por domínio
├── stores/                 Pinia por domínio (finance, tasks, habits, calendar, notes, bookmarks, prices…)
├── types/                  Interfaces espelhando o backend
└── utils/                  date.ts, currency.ts (formatCurrency BRL), color.ts, apiError.ts (firstApiError)
```

### Módulo Finanças (principal)

| Tela | Rota | Página |
|---|---|---|
| **Visão Geral** (referência de design) | `/finance` | `pages/finance/FinancePage.vue` |
| Contas | `/finance/accounts` | `AccountsPage.vue` |
| Cartões | `/finance/cards` | `CardsPage.vue` |
| Bancos conectados (Pluggy) | `/finance/connections` | `BankConnectionsPage.vue` |
| A lançar (do banco) | `/finance/connections/review` | `BankReviewPage.vue` |
| Orçamento | `/finance/budget` | `BudgetPage.vue` |
| Metas | `/finance/goals` | `GoalsPage.vue` |
| Categorias | `/finance/categories` | `CategoriesPage.vue` |
| Relatórios (mensal / anual) | `/finance/reports`, `/finance/reports/yearly` | `MonthlyReportPage.vue`, `YearlyReportPage.vue` |

`/finance/transactions` redireciona para a Visão Geral (a antiga tela Transações foi fundida nela).
No mobile, `FinanceSubNav` dá acesso a todas as telas do módulo em 1 toque; no desktop, a sidebar.

Conceitos usados nas telas:
- **Disponível × Guardado:** contas do tipo `investment` são reserva (caixinhas). Ficam fora de "Nas contas"
  e do saldo previsto, e aparecem à parte como "Guardado" (`store.availableBalance` / `store.reserveBalance`).
- **Modo do mês** (`past` / `current` / `future`): muda rótulos, cards visíveis e cálculos da Visão Geral.
- **Pendente × confirmado:** previsões (`status: pending`) são confirmadas com valor e data reais
  ("Paguei / Recebi", `ConfirmTransactionSheet`). Na lista, ficam no bloco "A confirmar" (aberto, no topo,
  com o botão ✓ na linha) e cada linha diz a situação: "Pago", "Recebido", "A pagar · 30/12", "Atrasada · 2 dias".
  Saída em vermelho com `−`, entrada em verde com `+`, transferência em cinza.
- **Previsões nos relatórios:** nunca somadas ao que aconteceu. Mês/ano em andamento: "a receber"/"a pagar" e o
  resultado previsto à parte; categorias com a parte prevista clara (`withForecastCategories`); futuro inteiro como
  previsão; previsões de meses passados viram aviso (`yearMonthRows`) com atalho para
  `/finance?month=AAAA-MM&filter=pending` (a Visão Geral abre o mês na aba "A confirmar").
- **Compra no cartão** não é "paga" sozinha: a linha mostra a fatura em que cai ("Fatura de jan", campo
  `card_cycle` da API, mês de vencimento) e não tem ✓. Dentro da fatura (`CardStatementSheet`, `in-statement`) isso some.
- **Cartões:** fatura a pagar, fatura aberta e limite livre vêm de `GET /finance/cards/{id}/overview`.
- **Saldo no fim do mês:** `GET /finance/balance/historical` (saldo + previstos − faturas que vencem até lá).
- **Orçamento** (`BudgetPage`, `GET /finance/budgets/plan`, `store.budgetPlan`): o mês como um plano só, entra − contas
  fixas − dia a dia = sobra. Entra = receitas do mês; contas fixas = séries e parcelas do mês (conta ou cartão), vindas do
  agendado; o orçamento gravado guarda só os limites do dia a dia, que não cobrem as fixas. Sem valor base. Compra no
  cartão conta no mês da compra. `/finance/budget?month=AAAA-MM` abre um mês. A Visão Geral lê o mesmo plano para o
  aviso de limite passado (não usa `monthly_limit`).
- **Próximos meses** (`UpcomingMonthsCard`, só no mês atual): `GET /finance/balance/projection`. Um número por mês,
  "Nas contas" no fim dele, com tudo (agendado, faturas e o dia a dia do Orçamento; sem orçamento, só o agendado). Os
  números vêm prontos; tocar num mês abre o Orçamento daquele mês.
- **Bancos conectados:** cópia do que o banco informa via Pluggy/MeuPluggy (`services/api/bankConnections.ts`,
  `types/bankConnections.ts`). Cada conta do banco é ligada a uma conta/cartão do app; o que falta aparece em
  **A lançar** com sugestão e só entra no app quando o usuário aprova (card "Do banco" na Visão Geral). O widget
  (`pluggy-connect-sdk`, carregado sob demanda em `usePluggyConnect.ts`) recebe só um connect token do
  backend; credenciais da Pluggy nunca vão para o frontend. Guia: `../expenses-control-backend/docs/BANK_SYNC.md`.

### Navegação e módulos ocultáveis

Hoje, Assistente, Finanças e Configurações sempre aparecem. Agenda, Tarefas e Compras vêm ligados; Preços, Hábitos, Notas
e Bookmarks vêm ocultos (`TOGGLEABLE_MODULES` em `constants/modules.ts`; o backend repete o padrão em `User::MODULE_DEFAULTS`).
A escolha fica em `user.settings.modules` e só esconde: nada é apagado.

- Módulo oculto some do menu (`AppSidebar`), da busca (`CommandPalette`), do "+" (`QuickAddDialog`), dos atalhos "G + tecla"
  (`useKeyboardShortcut`) e da 2ª aba da barra inferior (Agenda, senão Tarefas, Compras ou Assistente). Item novo em qualquer
  desses lugares leva `module`.
- A rota leva `meta.module`: aberta por link com o módulo oculto, `router/guards.ts` avisa e manda para Hoje.
- `meta.handlesNewKey`: a página cria o próprio item com N (Tarefas, Agenda, Hábitos, Notas); nas outras, N abre o "+".
- Um só ponto de corte (`lg`): abaixo dele, barra superior (`h-11`) + barra inferior (64px) com "+" e "Mais"; a partir dele,
  sidebar. Tela que ocupa a altura toda desconta as duas barras abaixo de `lg` (ver `NotesPage.vue`).
- `/vault` (Cofre) não existe mais; `/reports` está incompleta e fica fora do menu e da busca (só por link).

### Hoje (`/dashboard`)

`pages/DashboardPage.vue` + `features/dashboard/`. A tela inteira vem de **uma** chamada, `GET /dashboard`
(`types/dashboard.ts`): datas, contagens, próximo item e valores já calculados no fuso do usuário. Não montar
nada no navegador a partir de outras listas.

- `useDashboard`: ações rápidas (concluir/reabrir, "Amanhã", hábito) chamam a API do módulo e recarregam o dia
  sem piscar; também recarrega ao voltar para o app e quando algo é criado pelo "+" global.
- `AssistantQuickPanel` (de `features/assistant`) fica na tela; aprovar uma proposta recarrega o dia.
  "Abrir conversa" leva a `/assistant?conversation=<id>`.
- Módulo oculto em Configurações não aparece: o backend já omite os dados (`habits: null`, tarefas e eventos vazios).
- `/dashboard?ritual=evening|weekly` (lembretes "Fechar o dia" e "Revisão da semana") destaca o atalho do assistente e
  tira o `ritual` do endereço. Nada vai para o assistente sem o toque.

### Agenda (`/calendar`)

`pages/calendar/CalendarPage.vue` + `features/calendar/`. Semana, Mês e Lista no desktop; Lista e Mês (bolinhas + dia
escolhido, `CalendarMonthCompact`) no celular.

- A API devolve **ocorrências**: `id` é da ocorrência, `event_id` é o evento guardado. Editar e excluir usam
  `event_id`; num evento que se repete, com `{ scope, occurrence_date }`.
- `CalendarEventSheet` (regras em `useEventForm`) pergunta "Só este dia" ou "Toda a série" ao salvar e excluir. Mudar a
  própria repetição vale sempre para a série. Arrastar no mês muda só o dia arrastado.
- Colocar eventos nos dias por `start_day`/`end_day`; horas pelo fuso do perfil (`useUserTimeZone`, helpers `zoned*`),
  nunca pelo fuso do navegador nem pela data UTC.
- O store guarda períodos já buscados e refaz a busca depois de cada mudança; não alterar a lista na mão.
- `/calendar?event=<id da ocorrência>` abre o evento (Hoje e lembretes). Com a tela já aberta, o link novo volta para hoje
  antes de procurar o evento.

### Tarefas (`/tasks`)

`pages/tasks/TasksPage.vue` + `features/tasks/`. Aba (`?view=`) e lista (`?list=<id>` ou `none`) ficam na URL;
`/tasks?task=<id>` abre a tarefa (Hoje e lembretes; também com a tela já aberta).

- O store carrega **todas** as tarefas em aberto (página a página) e só as 100 concluídas mais recentes + as de hoje.
  O que cada aba mostra e os grupos saem de `tasksInView`/`groupTasks` (`utils/taskHelpers.ts`), também para os contadores.
- `TaskFieldsCard` edita data, horário, repetição, lista, prioridade e tempo: é o mesmo cartão em `TaskCreateSheet` e em
  `TaskDetailSheet` (lá com `autosave`). Campo novo da tarefa entra nele.
- Limpar um campo é mandar `null`; `undefined` some do JSON e o backend mantém o valor antigo.
- Concluir e reabrir só por `store.completeTask`/`reopenTask`/`toggleComplete`. O "Desfazer" do aviso reabre também as
  subtarefas que a conclusão fechou (`reopenTask(id, subtaskIds)`).
- Excluir tarefa que se repete pergunta "Só esta" ou "Toda a rotina". A regra de repetição vale para a rotina inteira.
- Só **listas** agrupam tarefas (`TaskListsPanel`). Labels e tags existem na API, mas não aparecem na interface.

### Hábitos (`/habits`)

`pages/habits/HabitsPage.vue` + `features/habits/`. Módulo oculto por padrão (o usuário liga em Configurações).
`/habits?habit=<id>` abre o hábito (usado pela Hoje).

- Sequência, percentual, "é para hoje" e andamento da semana vêm prontos da API (`current_streak` + `streak_unit`,
  `due_today`, `period_done`/`period_target`). A tela não recalcula: depois de marcar, usa o hábito que volta na resposta.
- `schedule` (não `frequency`) diz como ler a regra: todo dia, dias fixos, N vezes por semana ou por mês. A regra é salva
  inteira (`toHabitPayload`), para não sobrar dia da semana de uma regra antiga.
- Marcar um dia é sempre `store.setDay(id, data, feito)` (na tela, `useHabitDay`): mudanças no mesmo hábito vão uma de cada
  vez e só a última resposta troca o que está na tela.
- "Hoje" é o do fuso do perfil (`useUserToday`), e a tela busca tudo de novo ao voltar para o app: o dia pode ter virado.
- `HabitItem` mostra os últimos 7 dias; `HabitMonthCalendar` marca os mais antigos (até 2 anos, `GET heatmap`). Antes de
  `start_date` não dá para marcar: mude "Começou em".
- `HabitFieldsCard` é o mesmo cartão em `HabitCreateSheet` e em `HabitDetailSheet` (lá com `autosave`). `category` existe na
  API, mas não aparece na interface.

### Notas (`/notes`)

`pages/notes/NotesPage.vue` + `features/notes/`. Módulo oculto por padrão. Tela de edição em painéis que ocupa a altura toda:
no celular, lista e editor se revezam; a partir de `md`, lista e editor lado a lado (listas e tags num bottom sheet); a partir
de `xl`, também a coluna de listas e tags.

- A lista vem paginada do backend (`GET /notes`, 30 por vez) com os números de cada lista e tag em `meta.counts`; não contar
  na tela. Mudanças locais passam por `applyNote` no store, que acerta lista, números e editor.
- `useNoteAutosave` salva título e texto 600 ms depois da última tecla, uma gravação por vez; trocar de nota, voltar, sair da
  tela ou do app (`visibilitychange`/`pagehide`) salva na hora.
- Nova nota (botão ou N) entra na lista em uso (favorita, fixada ou com a tag). `/notes?new=1` ("Nova nota" no "+" e na busca)
  cria uma nota simples em "Todas" e tira o `new` do endereço.
- Tags num bottom sheet: pílulas que põem e tiram na hora e um campo para criar (nome repetido usa a tag que já existe).
  Ainda não dá para renomear nem apagar tag pela tela.

### Lembretes no celular (Configurações)

`features/notifications/` + `public/push-sw.js`. Backend e regras: `../expenses-control-backend/docs/NOTIFICATIONS.md`.

- `NotificationSettingsCard` (seção Lembretes de `SettingsPage`): "Este aparelho" liga, testa e desliga o navegador em uso;
  "O que lembrar" vale para a conta. As mudanças aparecem na hora e vão ao servidor uma de cada vez (ele regrava o bloco
  todo). Lembretes de módulo oculto não aparecem.
- `utils/pushDevice.ts`: permissão, inscrição com a chave pública do servidor (refeita se a chave mudou), `syncThisDevice`
  (o `AppLayout` reenvia a inscrição ao abrir) e `forgetThisDevice` (no logout, antes de apagar o token).
- `public/push-sw.js` é JavaScript puro importado pelo service worker gerado (`workbox.importScripts` no `vite.config.ts`):
  mostra a notificação, faz POST nos botões (link assinado, sem token) e, ao tocar, abre a tela. Com o app aberto, manda
  `{ type: 'vaultos:open', url }` e `usePushNotifications` troca a rota (só caminhos do app). Teste: `pushWorker.spec.ts`.
- No `npm run dev` não há service worker: teste com `npm run build` + `npx vite preview --port 5176`. O Chromium sem janela do
  Playwright responde "denied" para notificações; use `channel: 'chromium'`.

## Path Aliases

```typescript
'@' → src/   '@ui' → src/components/ui/   '@shared' → src/components/shared/
'@composables' '@stores' '@services' '@types' '@utils' '@layouts' '@pages' '@constants' '@lib'
```

## Padrões de código

### Composition API (sempre `<script setup lang="ts">`)
```vue
<script setup lang="ts">
import { ref, computed } from 'vue'
import { useFinanceStore } from '@/stores/finance'

const store = useFinanceStore()
</script>
```

### Pinia Stores (Setup API)
```typescript
export const useTaskStore = defineStore('tasks', () => {
  const items = ref<Task[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetchAll() {
    loading.value = true
    try { items.value = await tasksApi.list() }
    catch { error.value = 'Erro ao carregar tarefas' }
    finally { loading.value = false }
  }

  return { items, loading, error, fetchAll }
})
```

### API Service Layer (com unwrap)
```typescript
export const tasksApi = {
  list: (filters?: TaskFilters) =>
    client.get<PaginatedResponse<Task>>(API_ENDPOINTS.TASKS.BASE, { params: filters }).then(unwrap),
  create: (payload: CreateTaskPayload) =>
    client.post<ApiResponse<Task>>(API_ENDPOINTS.TASKS.BASE, payload).then(unwrap),
}
```

### Respostas fora de ordem
Ao trocar de mês/filtro, ignore respostas antigas: guarde o valor pedido e só aplique o resultado se ele
ainda for o atual (ver `loadCurrentMonthSummary` em `FinancePage.vue`).

### Adicionando shadcn-vue components
```bash
npx shadcn-vue@latest add <nome>   # copiado para src/components/ui/ — adicionar ao barrel index.ts
```

### Nomenclatura
- Páginas: `PascalCase + Page` → `TasksPage.vue`
- Componentes: `PascalCase` → `TaskCard.vue`
- Composables: `use + camelCase` → `useToast.ts`
- Stores: arquivo `camelCase` (`tasks.ts`), função `use + PascalCase + Store` (`useTaskStore()`)
- Services: `camelCase + Api` → `tasksApi`
- Types: `PascalCase` → `interface Task {}`
- Constantes: `UPPER_SNAKE_CASE` → `ROUTES.TASKS`

## Comandos

```bash
npm run dev            # Vite (local: npm run dev -- --host localhost --port 5176 --strictPort)
npm run build          # type-check + build de produção
npm run preview        # preview do build
npm run test:unit      # Vitest
npm run test:e2e:dev   # Cypress em dev
# Teste de Finanças contra o backend local (porta 8001) e o dev server (5176):
#   env -u ELECTRON_RUN_AS_NODE npx cypress run --config baseUrl=http://localhost:5176 --spec cypress/e2e/finance.cy.ts
#   (dentro do VS Code a variável ELECTRON_RUN_AS_NODE quebra o Cypress: "bad option --smoke-test")
#   Usuário local: dev@vault.test (cadastro fechado: crie-o uma vez no banco local)
npm run lint           # ESLint + fix
npm run type-check     # vue-tsc
npm run format         # Prettier
```

## Variáveis de Ambiente

```env
# .env.local (desenvolvimento) — backend local
VITE_API_URL=http://localhost:8001
# .env (build de produção)
VITE_API_URL=https://vault-api.matheus-dev.com
```

`VITE_API_URL` é só o host: os caminhos em `constants/api.ts` já começam com `/api/v1`.

## Deploy

Imagem Docker (`Dockerfile`) com build Vite servido por nginx (`nginx.conf`). `nixpacks.toml` não é usado.
O PWA busca uma versão nova ao voltar para o app, ao ganhar foco, ao voltar a ficar online e a cada 5 minutos
(`usePwaUpdate`); a chamada à API nunca é cacheada. O nginx não guarda cache de nada que termina em `sw.js`
(`sw.js` e `push-sw.js`); o `push-sw.js` também está no precache, então mudá-lo muda o `sw.js`.

## Regras de Qualidade

- Sempre `lang="ts"` em `<script setup>`; nunca `any`
- Props: `defineProps<{...}>()` · Emits: `defineEmits<{ event: [payload: Type] }>()`
- Barrel exports em diretórios com vários arquivos
- Antes de commitar: `npm run type-check`, `npm run lint`, `npm run build`, `npm run test:unit`;
  mexeu numa tela de Finanças: rode também `cypress/e2e/finance.cy.ts` (ver Comandos)
  **e a documentação atualizada** (ver topo deste arquivo)

## Credenciais de Teste (Playwright)

Conta no banco **local** para validação visual:

```
Email:  dev@vault.test
Senha:  VaultDev2026!
Nome:   Playwright Dev
```

O `App.vue` chama `fetchMe()` no mount — token falso é limpo ao receber 401.
