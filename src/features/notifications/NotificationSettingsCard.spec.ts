import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import NotificationSettingsCard from './components/NotificationSettingsCard.vue'
import { keyBytes } from './utils/pushDevice'
import { notificationsApi } from '@/services/api/notifications'
import { useAuthStore } from '@/stores/auth'
import type { NotificationSettings } from '@/types/notifications'
import type { User } from '@/types/auth'

vi.mock('@/services/api/notifications', () => ({
  notificationsApi: {
    publicKey: vi.fn(),
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
    test: vi.fn(),
    settings: vi.fn(),
    updatePreferences: vi.fn(),
  },
}))

const PUBLIC_KEY = 'BN9CtA-chave_publica'

function settings(over: Partial<NotificationSettings> = {}): NotificationSettings {
  return {
    preferences: {
      tasks: true,
      events: true,
      events_minutes_before: 15,
      morning_summary: false,
      morning_summary_time: '07:30',
      evening_review: true,
      evening_review_time: '21:00',
      weekly_review: true,
      weekly_review_day: 0,
      weekly_review_time: '18:00',
    },
    devices: 1,
    configured: true,
    ...over,
  }
}

// ── Navegador falso: service worker, PushManager e Notification ──
const subscription = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/este-aparelho',
  options: { applicationServerKey: null as ArrayBuffer | null },
  toJSON: () => ({ endpoint: subscription.endpoint, keys: { p256dh: 'p256', auth: 'auth' } }),
  unsubscribe: vi.fn(),
}
let current: typeof subscription | null = null
const pushManager = { getSubscription: vi.fn(), subscribe: vi.fn() }
const registration = { pushManager }
const notification = { permission: 'default' as NotificationPermission, requestPermission: vi.fn() }

function browser({ push = true } = {}) {
  current = null
  notification.permission = 'default'
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistration: vi.fn(async () => registration),
      ready: Promise.resolve(registration),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
  })
  Object.assign(window, { Notification: notification })
  if (push) Object.assign(window, { PushManager: class {} })
  pushManager.getSubscription.mockImplementation(async () => current)
  pushManager.subscribe.mockImplementation(async (options: { applicationServerKey: Uint8Array }) => {
    subscription.options.applicationServerKey = options.applicationServerKey.buffer as ArrayBuffer
    return (current = subscription)
  })
  subscription.unsubscribe.mockImplementation(async () => ((current = null), true))
  notification.requestPermission.mockImplementation(async () => (notification.permission = 'granted'))
}

async function open(modules: Record<string, boolean> = {}) {
  useAuthStore().user = { name: 'Ana', settings: { modules } } as unknown as User
  const wrapper = mount(NotificationSettingsCard)
  await flushPromises()
  return wrapper
}

const button = (wrapper: Awaited<ReturnType<typeof open>>, text: string) => {
  const found = wrapper.findAll('button').find((b) => b.text().trim() === text)
  if (!found) throw new Error(`botão "${text}" não encontrado`)
  return found
}
const switchOf = (wrapper: Awaited<ReturnType<typeof open>>, label: string) =>
  wrapper.get(`[role="switch"][aria-label="${label}"]`)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
  browser()
  // Um objeto novo a cada chamada, como numa resposta de verdade
  vi.mocked(notificationsApi.settings).mockImplementation(async () => settings())
  vi.mocked(notificationsApi.publicKey).mockResolvedValue({ public_key: PUBLIC_KEY, configured: true })
  vi.mocked(notificationsApi.subscribe).mockResolvedValue({ id: 's1', devices: 2 })
  vi.mocked(notificationsApi.unsubscribe).mockResolvedValue(undefined)
  vi.mocked(notificationsApi.updatePreferences).mockImplementation(async (changes) => {
    const base = settings()
    return { ...base, preferences: { ...base.preferences, ...changes } }
  })
})

afterEach(() => {
  Reflect.deleteProperty(window, 'PushManager')
  Reflect.deleteProperty(window, 'Notification')
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('Lembretes em Configurações', () => {
  it('explains that the server has no keys yet and offers nothing to turn on', async () => {
    vi.mocked(notificationsApi.settings).mockResolvedValue(settings({ configured: false }))
    const wrapper = await open()

    expect(wrapper.text()).toContain('ainda não foram ativadas no servidor')
    expect(wrapper.text()).not.toContain('Ligar')
    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
  })

  it('turns this device on: asks permission, subscribes with the server key and saves it', async () => {
    const wrapper = await open()
    expect(wrapper.text()).toContain('Desligado')

    await button(wrapper, 'Ligar').trigger('click')
    await flushPromises()

    expect(notification.requestPermission).toHaveBeenCalled()
    const options = pushManager.subscribe.mock.calls[0]![0] as { userVisibleOnly: boolean; applicationServerKey: Uint8Array }
    expect(options.userVisibleOnly).toBe(true)
    expect([...options.applicationServerKey]).toEqual([...keyBytes(PUBLIC_KEY)])
    expect(notificationsApi.subscribe).toHaveBeenCalledWith({
      endpoint: subscription.endpoint,
      keys: { p256dh: 'p256', auth: 'auth' },
    })
    expect(wrapper.text()).toContain('2 aparelhos recebem os lembretes')
    expect(wrapper.text()).toContain('Enviar teste')
  })

  it('keeps it off when the permission is dismissed, and explains a block', async () => {
    notification.requestPermission.mockResolvedValueOnce('default')
    const wrapper = await open()
    await button(wrapper, 'Ligar').trigger('click')
    await flushPromises()
    expect(pushManager.subscribe).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Desligado')

    notification.requestPermission.mockResolvedValueOnce('denied')
    await button(wrapper, 'Ligar').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Bloqueadas neste navegador')
    expect(wrapper.text()).not.toContain('Ligar')
  })

  it('says when the browser cannot receive notifications', async () => {
    browser({ push: false })
    Reflect.deleteProperty(window, 'PushManager')
    const wrapper = await open()

    expect(wrapper.text()).toContain('Este navegador não recebe notificações')
  })

  it('sends a test and turns this device off on the server and in the browser', async () => {
    current = subscription
    notification.permission = 'granted'
    vi.mocked(notificationsApi.test).mockResolvedValue({ sent: 1, devices: 1, message: 'Notificação enviada' })
    const wrapper = await open()
    expect(wrapper.text()).toContain('Ligado. Os lembretes chegam aqui.')

    await button(wrapper, 'Enviar teste').trigger('click')
    await flushPromises()
    expect(notificationsApi.test).toHaveBeenCalledOnce()

    await button(wrapper, 'Desligar').trigger('click')
    await flushPromises()
    expect(notificationsApi.unsubscribe).toHaveBeenCalledWith(subscription.endpoint)
    expect(subscription.unsubscribe).toHaveBeenCalled()
    expect(notificationsApi.settings).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('Desligado')
  })

  it('saves one reminder at a time and leaves out the ones of hidden modules', async () => {
    const wrapper = await open({ tasks: false })

    expect(wrapper.text()).not.toContain('Tarefas com horário')
    expect(wrapper.text()).toContain('Eventos da agenda')
    expect(switchOf(wrapper, 'Resumo da manhã').attributes('aria-checked')).toBe('false')

    await switchOf(wrapper, 'Resumo da manhã').trigger('click')
    await flushPromises()

    expect(notificationsApi.updatePreferences).toHaveBeenCalledWith({ morning_summary: true })
    expect(switchOf(wrapper, 'Resumo da manhã').attributes('aria-checked')).toBe('true')
  })

  it('changes the time, the weekday and the minutes before in place', async () => {
    const wrapper = await open()

    await wrapper.findAll('button').find((b) => b.text().includes('Fechar o dia'))!.trigger('click')
    const time = wrapper.get('input[type="time"]')
    expect((time.element as HTMLInputElement).value).toBe('21:00')
    expect(button(wrapper, 'Salvar').attributes('disabled')).toBeDefined()
    await time.setValue('22:15')
    await button(wrapper, 'Salvar').trigger('click')
    await flushPromises()
    expect(notificationsApi.updatePreferences).toHaveBeenLastCalledWith({ evening_review_time: '22:15' })
    expect(wrapper.text()).toContain('Às 22:15')

    await wrapper.findAll('button').find((b) => b.text().includes('Revisão da semana'))!.trigger('click')
    await wrapper.get('button[aria-label="Segunda"]').trigger('click')
    await flushPromises()
    expect(notificationsApi.updatePreferences).toHaveBeenLastCalledWith({ weekly_review_day: 1 })
    expect(wrapper.text()).toContain('Segunda às 18:00')

    await wrapper.findAll('button').find((b) => b.text().includes('Eventos da agenda'))!.trigger('click')
    await button(wrapper, '30 min').trigger('click')
    await flushPromises()
    expect(notificationsApi.updatePreferences).toHaveBeenLastCalledWith({ events_minutes_before: 30 })
  })

  it('saves quick changes one at a time and keeps all of them', async () => {
    const calls: Record<string, unknown>[] = []
    let finish: () => void = () => {}
    vi.mocked(notificationsApi.updatePreferences).mockImplementation((changes) => {
      calls.push(changes)
      const base = settings()
      const reply = { ...base, preferences: { ...base.preferences, ...changes } }
      return calls.length === 1 ? new Promise((done) => (finish = () => done(reply))) : Promise.resolve(reply)
    })
    const wrapper = await open()

    await switchOf(wrapper, 'Resumo da manhã').trigger('click')
    await switchOf(wrapper, 'Fechar o dia').trigger('click')
    await flushPromises()
    // A segunda espera a primeira; a tela já mostra as duas
    expect(calls).toEqual([{ morning_summary: true }])
    expect(switchOf(wrapper, 'Resumo da manhã').attributes('aria-checked')).toBe('true')
    expect(switchOf(wrapper, 'Fechar o dia').attributes('aria-checked')).toBe('false')

    finish()
    await flushPromises()
    expect(calls).toEqual([{ morning_summary: true }, { evening_review: false }])
    expect(switchOf(wrapper, 'Fechar o dia').attributes('aria-checked')).toBe('false')
  })

  it('puts the switch back when saving fails', async () => {
    vi.mocked(notificationsApi.updatePreferences).mockRejectedValueOnce(new Error('offline'))
    const wrapper = await open()

    await switchOf(wrapper, 'Fechar o dia').trigger('click')
    await flushPromises()

    expect(switchOf(wrapper, 'Fechar o dia').attributes('aria-checked')).toBe('true')
  })
})
