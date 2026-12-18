import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AssistantQuickPanel from './AssistantQuickPanel.vue'
import { assistantApi } from '@/services/api/assistant'
import type { AssistantMessage } from '@/types/assistant'

vi.mock('@/services/api/assistant', () => ({
  assistantApi: {
    status: vi.fn(),
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    send: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
  },
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { timezone: 'America/Sao_Paulo' } }),
}))

const proposal: AssistantMessage = {
  id: 'reply',
  role: 'assistant',
  content: 'Seu dia: estudar às 19h.',
  status: 'pending',
  created_at: '2026-11-18T12:00:00Z',
  expires_at: '2099-01-01T00:00:00Z',
  results: null,
  actions: [
    {
      entity: 'task',
      operation: 'update',
      id: 't1',
      data: { due_time: '19:00' },
      before: { title: 'Estudar' },
    },
    { entity: 'task', operation: 'complete', id: 't2', data: {}, before: { title: 'Pagar luz' } },
  ],
}

const mountPanel = (props: { suggested?: string } = {}) =>
  mount(AssistantQuickPanel, {
    props,
    global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
  })

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(assistantApi.status).mockResolvedValue({ configured: true })
  vi.mocked(assistantApi.list).mockResolvedValue({ items: [], has_more: false })
  vi.mocked(assistantApi.create).mockResolvedValue({
    id: 'new',
    title: 'Nova conversa',
    updated_at: '',
  })
  vi.mocked(assistantApi.send).mockResolvedValue(proposal)
})

describe('AssistantQuickPanel', () => {
  it('sends a shortcut, shows the reply and approves only the selected items', async () => {
    const wrapper = mountPanel()
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Planejar meu dia')!
      .trigger('click')
    await flushPromises()

    expect(assistantApi.create).toHaveBeenCalledOnce()
    expect(assistantApi.send).toHaveBeenCalledWith(
      'new',
      expect.objectContaining({ message: 'Planejar meu dia', request_id: expect.any(String) }),
    )
    expect(wrapper.text()).toContain('Seu dia: estudar às 19h.')

    vi.mocked(assistantApi.approve).mockResolvedValue({ ...proposal, status: 'applied' })
    await wrapper.findAll('input[type="checkbox"]')[1]!.setValue(false)
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Aprovar selecionadas'))!
      .trigger('click')
    await flushPromises()
    expect(assistantApi.approve).toHaveBeenCalledWith('new', 'reply', [0])
    expect(wrapper.emitted('applied')).toHaveLength(1)
  })

  it('highlights the shortcut a reminder suggested until it is sent', async () => {
    const wrapper = mountPanel({ suggested: 'Fechar o dia' })
    await flushPromises()
    const chip = () => wrapper.findAll('button').find((b) => b.text() === 'Fechar o dia')!

    expect(chip().classes()).toContain('bg-primary')
    expect(wrapper.text()).toContain('Do lembrete: toque em “Fechar o dia”')
    expect(wrapper.findAll('button').find((b) => b.text() === 'Planejar meu dia')!.classes()).not.toContain('bg-primary')

    await chip().trigger('click')
    await flushPromises()
    expect(assistantApi.send).toHaveBeenCalledWith('new', expect.objectContaining({ message: 'Fechar o dia' }))
    expect(chip().classes()).not.toContain('bg-primary')
    expect(wrapper.text()).not.toContain('Do lembrete')
  })

  it("continues today's conversation and keeps the request ID when retrying", async () => {
    vi.mocked(assistantApi.list).mockResolvedValue({
      items: [{ id: 'today', title: 'Hoje', created_at: new Date().toISOString(), updated_at: '' }],
      has_more: false,
    })
    vi.mocked(assistantApi.get).mockResolvedValue({
      id: 'today',
      title: 'Hoje',
      updated_at: '',
      messages: [],
    })
    vi.mocked(assistantApi.send).mockRejectedValueOnce(new Error('offline'))
    const wrapper = mountPanel()
    await flushPromises()
    await wrapper.get('input[type="text"]').setValue('Organize minha tarde')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Tente novamente')
    expect((wrapper.get('input[type="text"]').element as HTMLInputElement).value).toBe(
      'Organize minha tarde',
    )

    await wrapper.get('form').trigger('submit')
    await flushPromises()
    const [first, second] = vi.mocked(assistantApi.send).mock.calls
    expect(first![0]).toBe('today')
    expect(second![1].request_id).toBe(first![1].request_id)
    expect(assistantApi.create).not.toHaveBeenCalled()
    expect((wrapper.get('input[type="text"]').element as HTMLInputElement).value).toBe('')
  })

  it("shows a pending proposal left in today's conversation", async () => {
    vi.mocked(assistantApi.list).mockResolvedValue({
      items: [{ id: 'today', title: 'Hoje', created_at: new Date().toISOString(), updated_at: '' }],
      has_more: false,
    })
    vi.mocked(assistantApi.get).mockResolvedValue({
      id: 'today',
      title: 'Hoje',
      updated_at: '',
      messages: [
        {
          ...proposal,
          id: 'question',
          role: 'user',
          content: 'Fechar o dia',
          actions: null,
          status: null,
        },
        proposal,
      ],
    })
    const wrapper = mountPanel()
    await flushPromises()
    expect(wrapper.text()).toContain('Você: Fechar o dia')
    expect(wrapper.text()).toContain('Aprovar selecionadas')
  })

  it('explains when the assistant is not configured', async () => {
    vi.mocked(assistantApi.status).mockResolvedValue({ configured: false })
    const wrapper = mountPanel()
    await flushPromises()
    expect(wrapper.text()).toContain('O assistente ainda não foi ativado')
    expect(wrapper.find('input').exists()).toBe(false)
    expect(assistantApi.list).not.toHaveBeenCalled()
  })
})
