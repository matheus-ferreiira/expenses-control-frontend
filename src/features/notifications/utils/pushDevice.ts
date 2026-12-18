import { notificationsApi } from '@/services/api/notifications'
import type { PushSubscriptionPayload } from '@/types/notifications'

/**
 * Este navegador e as notificações (web push). O service worker do app (vite-plugin-pwa) recebe os lembretes;
 * o que ele faz com eles está em `public/push-sw.js`. No `npm run dev` não há service worker.
 */
export type PushSupport = 'supported' | 'needs-install' | 'unsupported'

export function pushSupport(): PushSupport {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'supported'
  // iPhone e iPad: só o app adicionado à tela de início recebe notificações
  const apple =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return apple ? 'needs-install' : 'unsupported'
}

export function notificationPermission(): NotificationPermission {
  return 'Notification' in window ? Notification.permission : 'denied'
}

/** A inscrição deste navegador, se houver */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== 'supported') return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

export function toPayload(subscription: PushSubscription): PushSubscriptionPayload {
  const { keys } = subscription.toJSON()
  return { endpoint: subscription.endpoint, keys: { p256dh: keys?.p256dh ?? '', auth: keys?.auth ?? '' } }
}

/** Chave pública do servidor (base64url) em bytes */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, '+')
    .replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
}

function sameKey(saved: ArrayBuffer | null, key: Uint8Array): boolean {
  if (!saved) return false
  const bytes = new Uint8Array(saved)
  return bytes.length === key.length && bytes.every((byte, i) => byte === key[i])
}

/** Na primeira visita o service worker ainda está instalando: espera um pouco por ele */
function readyRegistration(timeoutMs = 15_000): Promise<ServiceWorkerRegistration> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('service worker não ficou pronto')), timeoutMs),
    ),
  ])
}

/**
 * Inscreve este navegador com a chave do servidor (a permissão já foi dada). Uma inscrição feita com outra chave,
 * de quando o servidor usava outro par, é refeita: com ela nada chegaria.
 */
export async function subscribeDevice(publicKey: string): Promise<PushSubscription> {
  const registration = await readyRegistration()
  const key = keyBytes(publicKey)
  const existing = await registration.pushManager.getSubscription()
  if (existing && sameKey(existing.options.applicationServerKey, key)) return existing
  await existing?.unsubscribe()
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
}

/**
 * Ao abrir o app, manda de novo a inscrição deste aparelho: o servidor apaga as que pararam de funcionar, e o
 * aparelho passa para a conta que entrou nele.
 */
export async function syncThisDevice(): Promise<void> {
  if (notificationPermission() !== 'granted') return
  const subscription = await currentSubscription()
  if (subscription) await notificationsApi.subscribe(toPayload(subscription))
}

/** Ao sair da conta, este aparelho para de receber os lembretes dela (precisa do token: antes do logout). */
export async function forgetThisDevice(): Promise<void> {
  const subscription = await currentSubscription()
  if (!subscription) return
  await notificationsApi.unsubscribe(subscription.endpoint).catch(() => {})
  await subscription.unsubscribe()
}
