export type AssistantEntity = 'task' | 'habit' | 'event'
/** complete/reopen are task-only; log (check-in on a date) is habit-only. */
export type AssistantOperation = 'create' | 'update' | 'delete' | 'complete' | 'reopen' | 'log'
export type AssistantFields = Record<string, string | number | boolean | number[] | null>

export interface AssistantAction {
  entity: AssistantEntity
  operation: AssistantOperation
  id: string | null
  data: AssistantFields
  before: AssistantFields | null
  timezone?: string
}

/**
 * One result per action of an approved proposal. `index` and `status` exist since per-item approval;
 * older proposals stored only applied items, without them.
 */
export interface AssistantResult {
  index?: number
  entity: AssistantEntity
  operation: AssistantOperation
  id: string | null
  status?: 'applied' | 'skipped'
}

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  actions: AssistantAction[] | null
  status: 'pending' | 'applied' | 'rejected' | 'superseded' | null
  results: AssistantResult[] | null
  expires_at: string | null
  created_at: string
}

export interface AssistantConversation {
  id: string
  title: string
  created_at?: string
  updated_at: string
  messages?: AssistantMessage[]
}
