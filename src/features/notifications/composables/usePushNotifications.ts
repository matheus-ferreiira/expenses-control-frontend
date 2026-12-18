import { onBeforeUnmount, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { syncThisDevice } from '../utils/pushDevice'

/** Endereço dentro do app; nunca outro site */
const appPath = (url: unknown): url is string =>
  typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')

/**
 * Para a área logada (AppLayout): ao abrir, sincroniza a inscrição deste aparelho; e, quando uma notificação é
 * tocada com o app já aberto, o service worker pede a tela (`vaultos:open`) e o app troca sem recarregar.
 */
export function usePushNotifications() {
  const router = useRouter()

  function onMessage(event: MessageEvent) {
    const data = event.data as { type?: string; url?: unknown } | null
    if (data?.type === 'vaultos:open' && appPath(data.url)) void router.push(data.url)
  }

  onMounted(() => {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.addEventListener('message', onMessage)
    syncThisDevice().catch(() => {
      // Sem rede agora: a próxima abertura tenta de novo
    })
  })
  onBeforeUnmount(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.removeEventListener('message', onMessage)
  })
}
