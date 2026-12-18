import { client, unwrap } from './client'
import { API_ENDPOINTS } from '@/constants/api'
import type { ApiResponse } from '@/types/api'
import type {
  NotificationPreferences,
  NotificationSettings,
  PushSubscriptionPayload,
} from '@/types/notifications'

const N = API_ENDPOINTS.NOTIFICATIONS

/** Lembretes no celular: inscrição deste aparelho (web push) e o que lembrar. */
export const notificationsApi = {
  publicKey: () =>
    client
      .get<ApiResponse<{ public_key: string | null; configured: boolean }>>(N.PUBLIC_KEY)
      .then(unwrap),

  /** Liga as notificações neste aparelho (ou passa o aparelho para a conta que está entrando). */
  subscribe: (subscription: PushSubscriptionPayload) =>
    client
      .post<ApiResponse<{ id: string; devices: number }>>(N.SUBSCRIPTIONS, subscription)
      .then(unwrap),

  unsubscribe: (endpoint: string) =>
    client.delete(N.SUBSCRIPTIONS, { data: { endpoint } }).then(() => undefined),

  test: () =>
    client
      .post<ApiResponse<{ sent: number; devices: number }>>(N.TEST)
      .then((r) => ({ ...unwrap(r), message: r.data.message })),

  settings: () => client.get<ApiResponse<NotificationSettings>>(N.PREFERENCES).then(unwrap),

  /** Muda só o que vier; devolve tudo de novo */
  updatePreferences: (changes: Partial<NotificationPreferences>) =>
    client.put<ApiResponse<NotificationSettings>>(N.PREFERENCES, changes).then(unwrap),
}
