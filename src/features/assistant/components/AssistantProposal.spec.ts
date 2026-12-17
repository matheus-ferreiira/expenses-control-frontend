import { config, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AssistantProposal from './AssistantProposal.vue'
import type { AssistantMessage } from '@/types/assistant'

config.global.stubs = { RouterLink: true }

const message: AssistantMessage = {
  id: 'proposal',
  role: 'assistant',
  content: 'Confira',
  status: 'pending',
  expires_at: '2099-01-01T00:00:00Z',
  created_at: '2026-11-17T00:00:00Z',
  results: null,
  actions: [
    {
      entity: 'task',
      operation: 'update',
      id: 'task',
      data: { due_time: '09:00', due_date: '2026-11-18' },
      before: { title: 'Estudar', due_time: '08:00', due_date: '2026-11-18' },
    },
    {
      entity: 'task',
      operation: 'complete',
      id: 'done',
      data: {},
      before: { title: 'Pagar boleto' },
    },
    {
      entity: 'habit',
      operation: 'log',
      id: 'habit',
      data: { completed_date: '2026-11-17' },
      before: { name: 'Ler' },
    },
  ],
}

const approveButton = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('button').find((button) => button.text().includes('Aprovar selecionadas'))!

describe('AssistantProposal', () => {
  it('shows concrete changes and only requests approval after the user clicks', async () => {
    const wrapper = mount(AssistantProposal, { props: { message, busy: false } })
    expect(wrapper.text()).toContain('Antes: 08:00')
    expect(wrapper.text()).toContain('09:00')
    expect(wrapper.text()).toContain('18/11/2026')
    expect(wrapper.text()).toContain('Concluir tarefa · Pagar boleto')
    expect(wrapper.text()).toContain('Marcar hábito · Ler')
    expect(wrapper.text()).toContain('17/11/2026')
    expect(wrapper.emitted('approve')).toBeUndefined()
    await approveButton(wrapper).trigger('click')
    expect(wrapper.emitted('approve')).toEqual([[[0, 1, 2]]])
  })

  it('starts with every item checked and approves only the selected ones', async () => {
    const wrapper = mount(AssistantProposal, { props: { message, busy: false } })
    const boxes = wrapper.findAll('input[type="checkbox"]')
    expect(boxes).toHaveLength(3)
    expect(boxes.every((box) => (box.element as HTMLInputElement).checked)).toBe(true)
    expect(wrapper.text()).toContain('3 de 3 selecionadas')

    await boxes[1]!.setValue(false)
    expect(wrapper.text()).toContain('2 de 3 selecionadas')
    await approveButton(wrapper).trigger('click')
    expect(wrapper.emitted('approve')).toEqual([[[0, 2]]])
  })

  it('cannot approve an empty selection and can check everything again', async () => {
    const wrapper = mount(AssistantProposal, { props: { message, busy: false } })
    const toggleAll = () => wrapper.findAll('button').find((b) => b.text().includes('todas'))!
    await toggleAll().trigger('click')
    expect(wrapper.text()).toContain('0 de 3 selecionadas')
    expect(approveButton(wrapper).attributes('disabled')).toBeDefined()
    await approveButton(wrapper).trigger('click')
    expect(wrapper.emitted('approve')).toBeUndefined()
    await toggleAll().trigger('click')
    expect(wrapper.text()).toContain('3 de 3 selecionadas')
  })

  it('disables confirmation and selection while a request is in progress', () => {
    const wrapper = mount(AssistantProposal, { props: { message, busy: true } })
    expect(
      wrapper.findAll('button').every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
    expect(
      wrapper.findAll('input').every((input) => input.attributes('disabled') !== undefined),
    ).toBe(true)
  })

  it.each(['applied', 'rejected', 'superseded'] as const)(
    'does not offer confirmation for %s plans',
    (status) => {
      const wrapper = mount(AssistantProposal, {
        props: { message: { ...message, status }, busy: false },
      })
      expect(wrapper.findAll('button')).toHaveLength(0)
      expect(wrapper.findAll('input')).toHaveLength(0)
    },
  )

  it('reports which items were applied and which were left out', () => {
    const wrapper = mount(AssistantProposal, {
      props: {
        message: {
          ...message,
          status: 'applied',
          results: [
            { index: 0, entity: 'task', operation: 'update', id: 'task', status: 'applied' },
            { index: 1, entity: 'task', operation: 'complete', id: 'done', status: 'skipped' },
            { index: 2, entity: 'habit', operation: 'log', id: 'habit', status: 'applied' },
          ],
        },
        busy: false,
      },
    })
    expect(wrapper.text()).toContain('Aplicado em parte · 2 de 3')
    const rows = wrapper.findAll('[data-test="proposal-action"]')
    expect(rows[0]!.text()).toContain('Aplicado')
    expect(rows[1]!.text()).toContain('Ficou de fora')
  })

  it('treats results saved before per-item approval as applied', () => {
    const wrapper = mount(AssistantProposal, {
      props: {
        message: {
          ...message,
          status: 'applied',
          results: [
            { entity: 'task', operation: 'update', id: 'task' },
            { entity: 'task', operation: 'complete', id: 'done' },
            { entity: 'habit', operation: 'log', id: 'habit' },
          ],
        },
        busy: false,
      },
    })
    expect(wrapper.text()).toContain('Plano aplicado')
    expect(wrapper.text()).not.toContain('Ficou de fora')
  })

  it('does not offer approval for expired plans', () => {
    const wrapper = mount(AssistantProposal, {
      props: { message: { ...message, expires_at: '2000-01-01T00:00:00Z' }, busy: false },
    })
    expect(wrapper.text()).toContain('expirada')
    expect(wrapper.findAll('button')).toHaveLength(0)
  })

  it('renders model content as text and marks selected deletions', async () => {
    const wrapper = mount(AssistantProposal, {
      props: {
        message: {
          ...message,
          actions: [
            {
              entity: 'task',
              operation: 'delete',
              id: 'task',
              data: {},
              before: { title: '<script>alert(1)</script>' },
            },
          ],
        },
        busy: false,
      },
    })
    expect(wrapper.find('script').exists()).toBe(false)
    expect(wrapper.text()).toContain('serão apagados')
    expect(wrapper.text()).toContain('<script>alert(1)</script>')
    await wrapper.find('input[type="checkbox"]').setValue(false)
    expect(wrapper.text()).not.toContain('serão apagados')
  })
})
