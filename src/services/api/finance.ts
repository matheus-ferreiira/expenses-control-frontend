import { client, unwrap, unwrapPaginated } from './client'
import { API_ENDPOINTS } from '@/constants/api'
import type { ApiResponse, PaginatedResponse } from '@/types/api'
import type {
  BalanceObservation,
  CategoryBreakdownItem,
  BankAccount,
  Budget,
  BudgetPlan,
  CardOverview,
  CardStatementDetail,
  BalanceProjection,
  HistoricalBalance,
  CreditCard,
  CreateBudgetDTO,
  CreateGoalDTO,
  FinanceGoal,
  FinanceSummary,
  Transaction,
  TransactionCategory,
  TransactionTag,
  UpdateBudgetDTO,
  UpdateGoalDTO,
  CreateTransactionPayload,
  UpdateTransactionPayload,
  TransactionFilters,
} from '@/types/finance'

export const financeApi = {
  accounts: {
    balanceAt: (id: string, date: string) => client.get<ApiResponse<{ balance_cents: number | null; status: string }>>(`${API_ENDPOINTS.FINANCE.ACCOUNT_DETAIL(id)}/balance-at`, { params: { date } }).then(unwrap),
    observeBalance: (id: string, payload: { date: string; balance: string; evidence: string }) => client.post<ApiResponse<{ observed_cents: number; calculated_cents: number | null; difference_cents: number | null; opening_created: boolean }>>(`${API_ENDPOINTS.FINANCE.ACCOUNT_DETAIL(id)}/balance-observations`, payload).then(unwrap),
    /** Histórico de conferências da conta, mais recente primeiro */
    /** What came in and went out of each account in the month (cash, as the bank statement shows) */
    movements: (year: number, month: number) =>
      client.get<ApiResponse<{ account_id: string; in: number; out: number }[]>>(`${API_ENDPOINTS.FINANCE.ACCOUNTS}/movements`, { params: { year, month } }).then(unwrap),
    balanceObservations: (id: string) => client.get<ApiResponse<BalanceObservation[]>>(`${API_ENDPOINTS.FINANCE.ACCOUNT_DETAIL(id)}/balance-observations`).then(unwrap),
    list: () =>
      client.get<ApiResponse<BankAccount[]>>(API_ENDPOINTS.FINANCE.ACCOUNTS).then(unwrap),

    get: (id: string) =>
      client
        .get<ApiResponse<BankAccount>>(API_ENDPOINTS.FINANCE.ACCOUNT_DETAIL(id))
        .then(unwrap),

    create: (payload: Omit<BankAccount, 'id' | 'created_at'>) =>
      client
        .post<ApiResponse<BankAccount>>(API_ENDPOINTS.FINANCE.ACCOUNTS, payload)
        .then(unwrap),

    update: (id: string, payload: Partial<Omit<BankAccount, 'id' | 'created_at'>>) =>
      client
        .patch<ApiResponse<BankAccount>>(API_ENDPOINTS.FINANCE.ACCOUNT_DETAIL(id), payload)
        .then(unwrap),

    delete: (id: string) =>
      client
        .delete<ApiResponse<null>>(API_ENDPOINTS.FINANCE.ACCOUNT_DETAIL(id))
        .then(unwrap),
  },

  cards: {
    statement: (id: string, cycle: string) =>
      client
        .get<ApiResponse<CardStatementDetail>>(`${API_ENDPOINTS.FINANCE.CARD_DETAIL(id)}/statement`, { params: { cycle } })
        .then(unwrap),

    /** Faturas a pagar, fatura aberta, próximas faturas e limite disponível real */
    overview: (id: string) =>
      client
        .get<ApiResponse<CardOverview>>(`${API_ENDPOINTS.FINANCE.CARD_DETAIL(id)}/overview`)
        .then(unwrap),
    list: () =>
      client.get<ApiResponse<CreditCard[]>>(API_ENDPOINTS.FINANCE.CARDS).then(unwrap),

    get: (id: string) =>
      client
        .get<ApiResponse<CreditCard>>(API_ENDPOINTS.FINANCE.CARD_DETAIL(id))
        .then(unwrap),

    create: (payload: Omit<CreditCard, 'id' | 'created_at'>) =>
      client
        .post<ApiResponse<CreditCard>>(API_ENDPOINTS.FINANCE.CARDS, payload)
        .then(unwrap),

    update: (id: string, payload: Partial<Omit<CreditCard, 'id' | 'created_at'>>) =>
      client
        .patch<ApiResponse<CreditCard>>(API_ENDPOINTS.FINANCE.CARD_DETAIL(id), payload)
        .then(unwrap),

    delete: (id: string) =>
      client
        .delete<ApiResponse<null>>(API_ENDPOINTS.FINANCE.CARD_DETAIL(id))
        .then(unwrap),

    /** Paga a fatura do mês (transfer conta → cartão, marcada com statement_month) */
    payStatement: (
      id: string,
      payload: { account_id: string; amount: number; statement_month: string; payment_date?: string; payment_reference?: string },
    ) =>
      client
        .post<ApiResponse<Transaction>>(`${API_ENDPOINTS.FINANCE.CARD_DETAIL(id)}/pay-statement`, payload)
        .then(unwrap),

    /** Todos os pagamentos feitos à fatura do mês (pode ser paga em partes) */
    getStatementPayments: (id: string, statementMonth: string) =>
      client
        .get<ApiResponse<Transaction[]>>(`${API_ENDPOINTS.FINANCE.CARD_DETAIL(id)}/statement-payment`, {
          params: { statement_month: statementMonth },
        })
        .then(unwrap),
  },

  transactions: {
    list: (filters?: TransactionFilters) =>
      client
        .get<PaginatedResponse<Transaction>>(API_ENDPOINTS.FINANCE.TRANSACTIONS, {
          params: filters,
        })
        .then(unwrapPaginated),

    get: (id: string) =>
      client
        .get<ApiResponse<Transaction>>(API_ENDPOINTS.FINANCE.TRANSACTION_DETAIL(id))
        .then(unwrap),

    create: (payload: CreateTransactionPayload) =>
      client
        .post<ApiResponse<Transaction | Transaction[]>>(API_ENDPOINTS.FINANCE.TRANSACTIONS, payload)
        .then(unwrap),

    update: (id: string, payload: UpdateTransactionPayload) =>
      client
        .put<ApiResponse<Transaction>>(API_ENDPOINTS.FINANCE.TRANSACTION_DETAIL(id), payload)
        .then(unwrap),

    /** Confirma com o que de fato aconteceu; sem payload, usa a previsão (só se já venceu) */
    confirm: (id: string, payload: { amount?: number; date?: string } = {}) =>
      client
        .patch<ApiResponse<Transaction>>(
          `${API_ENDPOINTS.FINANCE.TRANSACTION_DETAIL(id)}/confirm`,
          payload,
        )
        .then(unwrap),

    /** Confirma várias pendentes já vencidas de uma vez; as futuras são ignoradas pela API */
    confirmBatch: (ids: string[]) =>
      client
        .patch<ApiResponse<Transaction[]>>(
          `${API_ENDPOINTS.FINANCE.TRANSACTIONS}/confirm-batch`,
          { ids },
        )
        .then(unwrap),

    /** Em séries fixas: "this_only" (padrão) ou "this_and_future"; o que já foi pago nunca é apagado junto */
    delete: (id: string, scope?: 'this_only' | 'this_and_future') =>
      client
        .delete<ApiResponse<null>>(API_ENDPOINTS.FINANCE.TRANSACTION_DETAIL(id), { params: scope ? { scope } : undefined })
        .then(unwrap),
  },

  categories: {
    list: () =>
      client
        .get<ApiResponse<TransactionCategory[]>>(API_ENDPOINTS.FINANCE.CATEGORIES)
        .then(unwrap),

    create: (payload: Omit<TransactionCategory, 'id' | 'user_id' | 'created_at'>) =>
      client
        .post<ApiResponse<TransactionCategory>>(API_ENDPOINTS.FINANCE.CATEGORIES, payload)
        .then(unwrap),

    update: (id: string, payload: Partial<TransactionCategory>) =>
      client
        .put<ApiResponse<TransactionCategory>>(
          API_ENDPOINTS.FINANCE.CATEGORY_DETAIL(id),
          payload,
        )
        .then(unwrap),

    delete: (id: string) =>
      client
        .delete<ApiResponse<null>>(API_ENDPOINTS.FINANCE.CATEGORY_DETAIL(id))
        .then(unwrap),
  },

  tags: {
    list: () =>
      client
        .get<ApiResponse<TransactionTag[]>>(API_ENDPOINTS.FINANCE.TAGS)
        .then(unwrap),

    create: (payload: Pick<TransactionTag, 'name' | 'color'>) =>
      client
        .post<ApiResponse<TransactionTag>>(API_ENDPOINTS.FINANCE.TAGS, payload)
        .then(unwrap),

    update: (id: string, payload: Partial<Pick<TransactionTag, 'name' | 'color'>>) =>
      client
        .put<ApiResponse<TransactionTag>>(API_ENDPOINTS.FINANCE.TAG_DETAIL(id), payload)
        .then(unwrap),

    delete: (id: string) =>
      client
        .delete<ApiResponse<null>>(API_ENDPOINTS.FINANCE.TAG_DETAIL(id))
        .then(unwrap),
  },

  budgets: {
    get: (month: number, year: number) =>
      client
        .get<ApiResponse<Budget | null>>(API_ENDPOINTS.FINANCE.BUDGETS, { params: { month, year } })
        .then(unwrap),

    getPrevious: (month: number, year: number) =>
      client
        .get<ApiResponse<Budget | null>>(API_ENDPOINTS.FINANCE.BUDGET_PREVIOUS, { params: { month, year } })
        .then(unwrap),

    /** O mês como um plano só: entra − contas fixas − dia a dia = sobra (existe também sem orçamento) */
    plan: (month: number, year: number) =>
      client
        .get<ApiResponse<BudgetPlan>>(API_ENDPOINTS.FINANCE.BUDGET_PLAN, { params: { month, year } })
        .then(unwrap),

    create: (data: CreateBudgetDTO) =>
      client.post<ApiResponse<Budget>>(API_ENDPOINTS.FINANCE.BUDGETS, data).then(unwrap),

    update: (id: string, data: UpdateBudgetDTO) =>
      client.put<ApiResponse<Budget>>(API_ENDPOINTS.FINANCE.BUDGET_DETAIL(id), data).then(unwrap),

    delete: (id: string) =>
      client.delete<ApiResponse<null>>(API_ENDPOINTS.FINANCE.BUDGET_DETAIL(id)).then(unwrap),
  },

  goals: {
    list: () =>
      client.get<ApiResponse<FinanceGoal[]>>(API_ENDPOINTS.FINANCE.FINANCE_GOALS).then(unwrap),

    create: (data: CreateGoalDTO) =>
      client.post<ApiResponse<FinanceGoal & { create_recurring_transaction: boolean }>>(
        API_ENDPOINTS.FINANCE.FINANCE_GOALS,
        data,
      ).then(unwrap),

    update: (id: string, data: UpdateGoalDTO) =>
      client.put<ApiResponse<FinanceGoal>>(API_ENDPOINTS.FINANCE.FINANCE_GOAL_DETAIL(id), data).then(unwrap),

    complete: (id: string) =>
      client.post<ApiResponse<FinanceGoal>>(API_ENDPOINTS.FINANCE.FINANCE_GOAL_COMPLETE(id), {}).then(unwrap),

    delete: (id: string) =>
      client.delete<ApiResponse<null>>(API_ENDPOINTS.FINANCE.FINANCE_GOAL_DETAIL(id)).then(unwrap),
  },

  getHistoricalBalance: (year: number, month: number) =>
    client
      .get<ApiResponse<HistoricalBalance>>(
        API_ENDPOINTS.FINANCE.BALANCE_HISTORICAL,
        { params: { year, month } },
      )
      .then(unwrap),

  /** Saldo no fim deste mês e dos próximos (padrão 6), só com o agendado e com o dia a dia do orçamento */
  getBalanceProjection: (months?: number) =>
    client
      .get<ApiResponse<BalanceProjection>>(API_ENDPOINTS.FINANCE.BALANCE_PROJECTION, {
        params: months ? { months } : undefined,
      })
      .then(unwrap),

  reports: (params?: { month?: string; year?: number }) =>
    client
      .get<ApiResponse<FinanceSummary>>(API_ENDPOINTS.FINANCE.REPORTS, { params })
      .then(unwrap),

  monthlyReport: (year: number, month: number) =>
    client
      .get<ApiResponse<{
        year: number
        month: number
        income: number
        expenses: number
        /** Guardado no mês (aportes em metas + o que foi para as caixinhas) — poupança, não gasto */
        saved: number
        /** Líquido transferido para as caixinhas no mês */
        reserved?: number
        balance: number
        pending_income: number
        pending_expenses: number
        pending_saved: number
        /** Previsões do mês ainda não confirmadas (num mês fechado: as que ficaram para trás) */
        pending_count: number
        transactions_count: number
        /** Maior despesa confirmada do mês (pela parte própria), ou null */
        largest_expense: { id: string; description: string; amount: number; transaction_date: string; category: string | null } | null
        expenses_by_category: CategoryBreakdownItem[]
        income_by_category: CategoryBreakdownItem[]
        /** O previsto por categoria, à parte do que já aconteceu */
        pending_expenses_by_category: CategoryBreakdownItem[]
        pending_income_by_category: CategoryBreakdownItem[]
      }>>(API_ENDPOINTS.FINANCE.REPORTS_MONTHLY, { params: { year, month } })
      .then(unwrap),

  /** status 'all' traz também as previstas da categoria (padrão: só confirmadas) */
  categoryTransactions: (params: { year: number; month: number; type: 'income' | 'expense'; category_id: string | null; page?: number; status?: 'confirmed' | 'all' }) =>
    client
      .get<PaginatedResponse<Transaction>>(API_ENDPOINTS.FINANCE.REPORTS_CATEGORY_TRANSACTIONS, { params })
      .then(unwrapPaginated),

  /** Receitas e despesas por dia ou mês, com a mesma política econômica do relatório mensal */
  reportSeries: (startDate: string, endDate: string, group: 'day' | 'month') =>
    client
      .get<ApiResponse<Array<{ period: string; income: number; expenses: number }>>>(API_ENDPOINTS.FINANCE.REPORTS_SERIES, {
        params: { start_date: startDate, end_date: endDate, group },
      })
      .then(unwrap),

  /** Gasto por categoria entre duas datas (confirmado, parte própria), do maior para o menor */
  reportCategories: (startDate: string, endDate: string) =>
    client
      .get<ApiResponse<Array<{ category_id: string | null; category: string; color: string; total: number }>>>(API_ENDPOINTS.FINANCE.REPORTS_CATEGORIES, {
        params: { start_date: startDate, end_date: endDate },
      })
      .then(unwrap),

  yearlyReport: (year: number) =>
    client
      .get<ApiResponse<{
        year: number
        months: Array<{
          month: number
          income: number
          expenses: number
          saved: number
          balance: number
          pending_income: number
          pending_expenses: number
          pending_count: number
        }>
      }>>(API_ENDPOINTS.FINANCE.REPORTS_YEARLY, { params: { year } })
      .then(unwrap),
}
