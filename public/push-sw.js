/*
 * Lembretes no celular (web push). O service worker gerado pelo vite-plugin-pwa importa este arquivo
 * (vite.config.ts → workbox.importScripts). JavaScript puro: roda no service worker, fora do Vite.
 *
 * A mensagem vem do backend (ReminderService): { title, body, tag, url, actions?: [{ action, title, url }] }.
 * - Tocar na notificação abre `url` no app (ou leva a janela aberta até lá).
 * - Os botões ("Concluir", "Adiar 1h") fazem POST num link assinado da API: o service worker não tem o
 *   token da sessão, o próprio link autoriza. Se falhar, a notificação volta avisando.
 */
const VAULTOS_ICON = '/icons/pwa-192x192.png'
const VAULTOS_BADGE = '/icons/badge-96x96.png'

const vaultosPush = {
  /** Lê a mensagem do push; texto puro vira o corpo. */
  read(data) {
    if (!data) return {}
    try {
      const message = data.json()
      return message && typeof message === 'object' ? message : {}
    } catch {
      return { body: data.text() }
    }
  },

  show(message) {
    const actions = Array.isArray(message.actions)
      ? message.actions.filter((a) => a && a.action && a.title && a.url)
      : []
    return self.registration.showNotification(message.title || 'VaultOS', {
      body: message.body || '',
      tag: message.tag || undefined,
      // Um lembrete adiado volta com a mesma tag: precisa tocar de novo
      renotify: Boolean(message.tag),
      icon: VAULTOS_ICON,
      badge: VAULTOS_BADGE,
      timestamp: Date.now(),
      data: { url: message.url || '/', actions },
      actions: actions.map(({ action, title }) => ({ action, title })),
    })
  },

  handlePush(event) {
    return vaultosPush.show(vaultosPush.read(event.data))
  },

  handleClick(event) {
    const notification = event.notification
    const data = notification.data || {}
    notification.close()
    const action = event.action && (data.actions || []).find((a) => a.action === event.action)
    return action ? vaultosPush.runAction(action, notification, data) : vaultosPush.open(data.url || '/')
  },

  async runAction(action, notification, data) {
    try {
      const response = await fetch(action.url, { method: 'POST' })
      if (!response.ok) throw new Error(String(response.status))
    } catch {
      const verb = action.action === 'complete' ? 'concluir' : 'adiar'
      await self.registration.showNotification(notification.title || 'VaultOS', {
        body: `Não deu para ${verb}. Toque para abrir a tarefa.`,
        tag: notification.tag || undefined,
        icon: VAULTOS_ICON,
        badge: VAULTOS_BADGE,
        data: { url: data.url || '/', actions: [] },
      })
    }
  },

  /** Usa a janela do app que já está aberta (o app troca de tela sozinho); sem nenhuma, abre uma. */
  async open(url) {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const client = windows.find((w) => new URL(w.url).origin === self.location.origin)
    if (!client) return self.clients.openWindow(url)
    try {
      await client.focus()
    } catch {
      // Sem o toque do usuário o navegador não deixa focar: a troca de tela vale mesmo assim
    }
    client.postMessage({ type: 'vaultos:open', url })
  },
}

self.vaultosPush = vaultosPush
self.addEventListener('push', (event) => event.waitUntil(vaultosPush.handlePush(event)))
self.addEventListener('notificationclick', (event) => event.waitUntil(vaultosPush.handleClick(event)))
