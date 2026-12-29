# VaultOS — Frontend

## Assistente

`/assistant` (menu **Assistente**) oferece chat com histórico, data de planejamento e propostas
revisáveis para tarefas, hábitos e agenda. **Aprovar e aplicar** executa; escrever no chat permite
revisar. Disponível no menu mobile e na busca. A chave da OpenAI fica exclusivamente no backend;
ativação em [`docs/ASSISTANT.md` do backend](../expenses-control-backend/docs/ASSISTANT.md).

SPA Vue 3 (instalável como PWA) para finanças pessoais, tarefas, hábitos, agenda, notas, bookmarks,
preços e compras. Consome a API Laravel de [`../expenses-control-backend`](../expenses-control-backend/README.md).

**Referência de design:** a tela **Visão Geral** de Finanças (`/finance`). Veja
[`docs/design-system.md`](docs/design-system.md).

## Stack

| Tecnologia | Versão |
|-----------|--------|
| Vue | ^3.5 |
| TypeScript | ~5.9 |
| Vite | ^7 (+ vite-plugin-pwa) |
| Tailwind CSS | v4 (@tailwindcss/vite) |
| shadcn-vue / reka-ui | ^2.9 |
| Pinia | ^3.0 |
| Vue Router | ^4.6 |
| Chart.js / vue-chartjs | ^4.5 / ^5.3 |
| Vitest | ^4.0 |
| Cypress | ^15.8 |

## Pré-requisitos

- Node.js `^20.19` ou `>=22.12`
- Backend rodando (local: `http://localhost:8001`, ver `../README.md`)

## Instalação e execução

```bash
npm install
# .env.local → VITE_API_URL=http://localhost:8001
npm run dev -- --host localhost --port 5176 --strictPort
```

Acesse `http://localhost:5176/login`.

## Variáveis de Ambiente

| Arquivo | `VITE_API_URL` | Uso |
|---|---|---|
| `.env.local` | `http://localhost:8001` | desenvolvimento (tem prioridade no `npm run dev`) |
| `.env` | `https://vault-api.matheus-dev.com` | build de produção |

`VITE_API_URL` é só o host; os caminhos da API (`src/constants/api.ts`) já incluem `/api/v1`.

## Comandos

```bash
npm run dev            # Servidor de desenvolvimento (Vite)
npm run build          # type-check + build de produção
npm run preview        # Preview do build
npm run test:unit      # Testes unitários (Vitest)
npm run test:e2e       # Testes E2E (Cypress + build)
npm run test:e2e:dev   # Testes E2E em desenvolvimento
npm run type-check     # vue-tsc
npm run lint           # ESLint com auto-fix
npm run format         # Prettier
```

## Arquitetura

```
src/
├── assets/styles/     tokens.css (cores) + base.css (Tailwind v4)
├── components/
│   ├── ui/            shadcn-vue
│   └── shared/        App shell e componentes comuns (PageHeader, AppPageContainer, sheets…)
├── composables/       Lógica reutilizável (toast, atalhos, PWA, paginação…)
├── constants/         Rotas, endpoints e identidade dos módulos
├── features/<módulo>/ Componentes, composables, tipos e utils de cada módulo
├── layouts/           AppLayout, AuthLayout
├── pages/             Páginas roteáveis
├── router/            Vue Router + guards
├── services/api/      Integração com o backend
├── stores/            Pinia stores por domínio
├── types/             Interfaces TypeScript
└── utils/             Datas, moeda, cor
```

Detalhes e padrões: [`CLAUDE.md`](CLAUDE.md) e [`docs/frontend-conventions.md`](docs/frontend-conventions.md).

## Módulos

| Módulo | Rota | Descrição |
|--------|------|-----------|
| Auth | `/login`, `/forgot-password`, `/reset-password` | Autenticação (e-mail/senha e Google). Cadastro fechado no backend; `/register` mostra o aviso |
| Hoje (Dashboard) | `/dashboard` | O dia pronto pelo backend: o que vem agora, assistente, agenda de hoje, tarefas atrasadas e sem horário (concluir, passar para amanhã), hábitos (se o módulo estiver ligado), contas a pagar em 7 dias e resumo de finanças. Os lembretes "Fechar o dia" e "Revisão da semana" abrem aqui com o atalho do assistente em destaque |
| **Finanças** | `/finance` | **Visão Geral** (mês, saldo, a confirmar, cartões, próximos meses, categorias, transações) |
| | `/finance/accounts` | Contas (disponível e guardado, conferência de saldo) |
| | `/finance/cards` | Cartões, faturas e limite |
| | `/finance/connections` | Bancos conectados (Pluggy/MeuPluggy): saldos e transações lidos do banco, ligação de cada conta a uma conta do app |
| | `/finance/connections/review` | A lançar: o que o banco mostra e ainda não está no app, com sugestão; entra só com aprovação |
| | `/finance/budget` | Orçamento do mês: entra − contas fixas − dia a dia = sobra (`?month=AAAA-MM`) |
| | `/finance/goals` | Metas financeiras |
| | `/finance/categories` | Categorias |
| | `/finance/reports`, `/finance/reports/yearly` | Relatório mensal e anual |
| Tarefas | `/tasks` | Abas por prazo (todas, hoje, próximas, atrasadas, concluídas), filtro por lista, rotinas que se repetem (com histórico) e subtarefas; tudo se edita no detalhe |
| Hábitos | `/habits` | Todo dia, dias fixos ou N vezes por semana ou mês; marca hoje ou um dia que passou, com sequência, calendário e arquivados. Vem oculto: ligue em Configurações |
| Agenda | `/calendar` | Eventos por semana, mês ou lista; eventos que se repetem, mudando ou excluindo só um dia ou toda a série; arrastar para outro dia (desktop) |
| Relatórios | `/reports` | Produtividade e comparativos. Incompleta: fora do menu e da busca (só por link) |
| Preços | `/prices`, `/prices/records`, `/prices/products`, `/prices/purchases` | Histórico de preços e patrimônio |
| Compras | `/purchases` | Lista e sessões de compra |
| Notas | `/notes` | Lista e editor lado a lado (no celular, um de cada vez); listas Todas, Favoritas, Fixadas, Arquivadas e por tag; busca no título e no texto; salva sozinha. Vem oculto: ligue em Configurações |
| Bookmarks | `/bookmarks` | Coleções de links |
| Configurações | `/settings` | Perfil, senha, lembretes no celular (ligar neste aparelho, testar, o que lembrar e quando), módulos e tema |

## Padrões de Código

- `<script setup lang="ts">` em todos os componentes
- Composition API + composables para lógica reutilizável
- Pinia stores com Setup API
- Tipagem estrita — sem `any`
- Prettier: single quotes, 100 chars, sem ponto e vírgula
- Todo commit atualiza a documentação afetada (ver `CLAUDE.md`)
