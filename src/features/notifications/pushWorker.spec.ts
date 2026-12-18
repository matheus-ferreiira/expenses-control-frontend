import { beforeEach, describe, expect, it, vi } from 'vitest'
import source from '../../../public/push-sw.js?raw'

/* `public/push-sw.js` roda no service worker: aqui ele recebe um `self` falso. */

type Listener = (event: Record<string, unknown>) => void

function loadWorker(windows: { url: string; focus: () => Promise<void>; postMessage: (m: unknown) => void }[] = []) {
  const listeners: Record<string, Listener> = {}
  const worker = {
    location: { origin: 'https://app.test' },
    registration: { showNotification: vi.fn(async () => undefined) },
    clients: { matchAll: vi.fn(async () => windows), openWindow: vi.fn(async () => null) },
    addEventListener: (type: string, listener: Listener) => (listeners[type] = listener),
  }
  const fetch = vi.fn()
  new Function('self', 'fetch', source)(worker, fetch)

  /** Dispara o evento e espera o que ele pediu para esperar */
  async function dispatch(type: string, event: Record<string, unknown>) {
    let pending: Promise<unknown> | undefined
    listeners[type]!({ ...event, waitUntil: (p: Promise<unknown>) => (pending = p) })
    await pending
  }
  return { worker, fetch, dispatch }
}

const reminder = {
  title: 'Ligar para o banco',
  body: 'Tarefa para as 14:00',
  tag: 'task-t1',
  url: '/tasks?task=t1',
  actions: [
    { action: 'complete', title: 'Concluir', url: 'https://api.test/api/v1/push/actions/tasks/t1/complete?signature=x' },
    { action: 'snooze', title: 'Adiar 1h', url: 'https://api.test/api/v1/push/actions/tasks/t1/snooze?signature=y' },
  ],
}
const pushData = (message: unknown) => ({
  data: { json: () => message, text: () => JSON.stringify(message) },
})

function clickedNotification(data: unknown = { url: reminder.url, actions: reminder.actions }) {
  return { title: reminder.title, tag: reminder.tag, data, close: vi.fn() }
}

beforeEach(() => vi.restoreAllMocks())

describe('push-sw.js', () => {
  it('shows the reminder with its buttons and keeps where a tap goes', async () => {
    const { worker, dispatch } = loadWorker()
    await dispatch('push', pushData(reminder))

    expect(worker.registration.showNotification).toHaveBeenCalledWith(
      'Ligar para o banco',
      expect.objectContaining({
        body: 'Tarefa para as 14:00',
        tag: 'task-t1',
        renotify: true,
        icon: '/icons/pwa-192x192.png',
        badge: '/icons/badge-96x96.png',
        actions: [
          { action: 'complete', title: 'Concluir' },
          { action: 'snooze', title: 'Adiar 1h' },
        ],
        data: { url: '/tasks?task=t1', actions: reminder.actions },
      }),
    )
  })

  it('shows plain text when the message is not JSON', async () => {
    const { worker, dispatch } = loadWorker()
    await dispatch('push', {
      data: {
        json: () => {
          throw new SyntaxError('not json')
        },
        text: () => 'Oi',
      },
    })

    expect(worker.registration.showNotification).toHaveBeenCalledWith(
      'VaultOS',
      expect.objectContaining({ body: 'Oi', actions: [], data: { url: '/', actions: [] } }),
    )
  })

  it('takes the open app to the screen, or opens the app when it is closed', async () => {
    const open = { url: 'https://app.test/dashboard', focus: vi.fn(async () => undefined), postMessage: vi.fn() }
    const other = { url: 'https://outro.site/', focus: vi.fn(async () => undefined), postMessage: vi.fn() }
    const running = loadWorker([other, open])
    const notification = clickedNotification()
    await running.dispatch('notificationclick', { notification, action: '' })

    expect(notification.close).toHaveBeenCalled()
    expect(open.focus).toHaveBeenCalled()
    expect(open.postMessage).toHaveBeenCalledWith({ type: 'vaultos:open', url: '/tasks?task=t1' })
    expect(other.postMessage).not.toHaveBeenCalled()

    const closed = loadWorker([])
    await closed.dispatch('notificationclick', { notification: clickedNotification(), action: '' })
    expect(closed.worker.clients.openWindow).toHaveBeenCalledWith('/tasks?task=t1')
  })

  it('"Concluir" calls the signed link without opening the app', async () => {
    const { worker, fetch, dispatch } = loadWorker()
    fetch.mockResolvedValue({ ok: true })
    const notification = clickedNotification()
    await dispatch('notificationclick', { notification, action: 'complete' })

    expect(notification.close).toHaveBeenCalled()
    expect(fetch).toHaveBeenCalledWith(reminder.actions[0]!.url, { method: 'POST' })
    expect(worker.clients.openWindow).not.toHaveBeenCalled()
    expect(worker.registration.showNotification).not.toHaveBeenCalled()
  })

  it('brings the reminder back when a button fails, opening the task on tap', async () => {
    const { worker, fetch, dispatch } = loadWorker()
    fetch.mockResolvedValueOnce({ ok: false, status: 403 }).mockRejectedValueOnce(new TypeError('offline'))

    await dispatch('notificationclick', { notification: clickedNotification(), action: 'snooze' })
    await dispatch('notificationclick', { notification: clickedNotification(), action: 'complete' })

    const calls = worker.registration.showNotification.mock.calls as unknown as [string, { body: string; data: unknown }][]
    expect(calls.map(([, options]) => options.body)).toEqual([
      'Não deu para adiar. Toque para abrir a tarefa.',
      'Não deu para concluir. Toque para abrir a tarefa.',
    ])
    expect(calls[0]![1].data).toEqual({ url: '/tasks?task=t1', actions: [] })
  })
})
