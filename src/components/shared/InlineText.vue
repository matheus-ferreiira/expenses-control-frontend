<script setup lang="ts">
import { nextTick, ref } from 'vue'

/**
 * Título ou anotações de um item, editados no lugar: tocar no texto abre o campo, sair dele salva e Esc
 * desiste (sem fechar o sheet). Título vazio não é salvo; anotações vazias saem como `null`.
 * Use `:key` com o id do item para não levar o rascunho de um para outro.
 */
const props = defineProps<{
  value: string | null
  kind: 'title' | 'notes'
  maxlength?: number
  /** Item concluído: título riscado */
  done?: boolean
}>()

const emit = defineEmits<{ save: [value: string | null] }>()

const editing = ref(false)
const draft = ref('')
const input = ref<HTMLTextAreaElement | null>(null)

async function edit() {
  draft.value = props.value ?? ''
  editing.value = true
  await nextTick()
  input.value?.focus()
  input.value?.setSelectionRange(draft.value.length, draft.value.length)
}

function commit() {
  if (!editing.value) return
  editing.value = false
  const text = draft.value.trim()
  if (text === (props.value ?? '') || (props.kind === 'title' && !text)) return
  emit('save', text || null)
}

function onEnter(e: KeyboardEvent) {
  if (props.kind !== 'title') return
  e.preventDefault()
  commit()
}
</script>

<template>
  <textarea
    v-if="editing"
    ref="input"
    v-model="draft"
    :rows="kind === 'title' ? 2 : 4"
    :maxlength="maxlength"
    :aria-label="kind === 'title' ? 'Título' : 'Anotações'"
    :placeholder="kind === 'title' ? undefined : 'Anotações'"
    class="w-full rounded-lg bg-card px-3 text-foreground resize-none outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
    :class="kind === 'title' ? 'py-2 text-[18px] font-semibold leading-snug' : 'py-2.5 text-[14px] leading-relaxed'"
    @blur="commit"
    @keydown.enter="onEnter"
    @keydown.esc.stop.prevent="editing = false"
  />
  <button
    v-else-if="kind === 'title'"
    type="button"
    class="w-full text-left text-[18px] font-semibold leading-snug break-words hover:opacity-80 transition-opacity"
    :class="done ? 'line-through text-muted-foreground' : 'text-foreground'"
    :aria-label="`Editar título: ${value}`"
    @click="edit"
  >{{ value }}</button>
  <button
    v-else
    type="button"
    class="w-full text-left text-[14px] leading-relaxed text-muted-foreground whitespace-pre-line break-words hover:text-foreground transition-colors"
    :aria-label="value ? 'Editar anotações' : undefined"
    @click="edit"
  >{{ value || 'Adicionar anotações' }}</button>
</template>
