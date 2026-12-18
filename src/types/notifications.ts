/** O que o usuário quer receber no celular (`users.settings.notifications`). Horários em "HH:mm", no fuso do perfil. */
export interface NotificationPreferences {
  /** Tarefas com horário, na hora marcada */
  tasks: boolean
  /** Eventos da agenda, `events_minutes_before` antes */
  events: boolean
  events_minutes_before: number
  morning_summary: boolean
  morning_summary_time: string
  /** "Fechar o dia" */
  evening_review: boolean
  evening_review_time: string
  weekly_review: boolean
  /** 0 = domingo … 6 = sábado */
  weekly_review_day: number
  weekly_review_time: string
}

export interface NotificationSettings {
  preferences: NotificationPreferences
  /** Aparelhos com notificações ligadas nesta conta */
  devices: number
  /** O servidor tem as chaves de envio (VAPID) */
  configured: boolean
}

/** `PushSubscription.toJSON()` do navegador */
export interface PushSubscriptionPayload {
  endpoint: string
  keys: { p256dh: string; auth: string }
}
