import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetThisDevice, keyBytes, subscribeDevice, syncThisDevice } from './pushDevice'
import { usePushNotifications } from '../composables/usePushNotifications'
import { notificationsApi } from '@/services/api/notifications'

vi.mock('@/services/api/notifications', () => ({
  notificationsApi: { subscribe: vi.fn(), unsubscribe: vi.fn() },
}))
const push = vi.fn()
vi.mock('vue-router', async (original) => ({
  ...(await original<typeof import('vue-router')>()),
  useRouter: () => ({ push }),
}))

const listeners: ((event: MessageEvent) => void)[] = []
function makeSubscription(key: number[]) {
  return {
    endpoint: 'https://fcm.googleapis.com/fcm/send/aparelho',
    options: { applicationServerKey: new Uint8Array(key).buffer },
    toJSON: () => ({ keys: { p256dh: 'p', auth: 'a' } }),
    unsubscribe: vi.fn(async () => true),
  }
}
let current: ReturnType<typeof makeSubscription> | null
const pushManager = { getSubscription: vi.fn(async () => current), subscribe: vi.fn() }

beforeEach(() => {
  vi.clearAllMocks()
  listeners.length = 0
  current = null
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistration: async () => ({ pushManager }),
      ready: Promise.resolve({ pushManager }),
      addEventListener: (_: string, fn: (event: MessageEvent) => void) => listeners.push(fn),
      removeEventListener: vi.fn(),
    },
  })
  Object.assign(window, { PushManager: class {}, Notification: { permission: 'granted' } })
  vi.mocked(notificationsApi.subscribe).mockResolvedValue({ id: 's', devices: 1 })
  vi.mocked(notificationsApi.unsubscribe).mockResolvedValue(undefined)
})

afterEach(() => {
  Reflect.deleteProperty(window, 'PushManager')
  Reflect.deleteProperty(window, 'Notification')
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('este aparelho', () => {
  it('reads the base64url public key', () => {
    expect([...keyBytes('AQID_-8')]).toEqual([1, 2, 3, 255, 239])
  })

  it('subscribes again when the saved subscription used another server key', async () => {
    const old = makeSubscription([9, 9])
    current = old
    pushManager.subscribe.mockResolvedValue(makeSubscription([1, 2, 3]))

    await subscribeDevice('AQID')
    expect(old.unsubscribe).toHaveBeenCalled()
    expect(pushManager.subscribe).toHaveBeenCalledOnce()

    current = makeSubscription([1, 2, 3])
    pushManager.subscribe.mockClear()
    expect(await subscribeDevice('AQID')).toBe(current)
    expect(pushManager.subscribe).not.toHaveBeenCalled()
  })

  it('sends the subscription again when the app opens, only with permission', async () => {
    current = makeSubscription([1])
    await syncThisDevice()
    expect(notificationsApi.subscribe).toHaveBeenCalledWith({
      endpoint: current.endpoint,
      keys: { p256dh: 'p', auth: 'a' },
    })

    vi.mocked(notificationsApi.subscribe).mockClear()
    Object.assign(window, { Notification: { permission: 'default' } })
    await syncThisDevice()
    expect(notificationsApi.subscribe).not.toHaveBeenCalled()
  })

  it('forgets the device on the server and in the browser when leaving the account', async () => {
    const subscription = makeSubscription([1])
    current = subscription
    vi.mocked(notificationsApi.unsubscribe).mockRejectedValueOnce(new Error('offline'))

    await forgetThisDevice()

    expect(notificationsApi.unsubscribe).toHaveBeenCalledWith(subscription.endpoint)
    expect(subscription.unsubscribe).toHaveBeenCalled()
  })

  it('opens the screen a tapped notification asks for, never another site', async () => {
    mount(defineComponent({ setup: () => (usePushNotifications(), () => h('div')) }))
    await flushPromises()
    const send = (data: unknown) => listeners.forEach((fn) => fn(new MessageEvent('message', { data })))

    send({ type: 'vaultos:open', url: '/tasks?task=t1' })
    send({ type: 'vaultos:open', url: '//evil.test/x' })
    send({ type: 'vaultos:open', url: 'https://evil.test/' })
    send({ type: 'outra-coisa', url: '/finance' })

    expect(push.mock.calls).toEqual([['/tasks?task=t1']])
  })
})
