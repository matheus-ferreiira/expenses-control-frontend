<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, CheckCheck, X, Clock3 } from 'lucide-vue-next'
import type { AssistantMessage } from '@/types/assistant'
import {
  actionResult,
  actionTitle,
  entityLabels,
  isApplied,
  operationLabels,
  proposalRows,
} from '../utils/proposal'

const props = defineProps<{ message: AssistantMessage; busy: boolean }>()
/** `approve` carries the chosen indexes of the saved proposal; the actions never leave the server. */
const emit = defineEmits<{ approve: [selected: number[]]; reject: [] }>()

const actions = computed(() => props.message.actions ?? [])
const expired = computed(
  () => !!props.message.expires_at && new Date(props.message.expires_at).getTime() <= Date.now(),
)
const reviewing = computed(() => props.message.status === 'pending' && !expired.value)

// Every item starts checked; a new proposal resets the choice.
const selected = ref<number[]>([])
watch(
  () => [props.message.id, actions.value.length] as const,
  () => {
    selected.value = actions.value.map((_, index) => index)
  },
  { immediate: true },
)
const allSelected = computed(() => selected.value.length === actions.value.length)
function toggle(index: number) {
  selected.value = selected.value.includes(index)
    ? selected.value.filter((item) => item !== index)
    : [...selected.value, index].sort((a, b) => a - b)
}
function toggleAll() {
  selected.value = allSelected.value ? [] : actions.value.map((_, index) => index)
}
function approve() {
  if (selected.value.length) emit('approve', [...selected.value])
}

const appliedCount = computed(
  () => actions.value.filter((_, index) => isApplied(actionResult(props.message, index))).length,
)
const status = computed(() => {
  if (props.message.status === 'applied')
    return appliedCount.value < actions.value.length
      ? `Aplicado em parte · ${appliedCount.value} de ${actions.value.length}`
      : 'Plano aplicado'
  return {
    rejected: 'Proposta descartada',
    superseded: 'Substituída por uma nova resposta',
    pending: expired.value ? 'Proposta expirada — peça um novo plano' : 'Escolha o que aplicar',
  }[props.message.status ?? 'pending']
})
const deletesSelected = computed(() =>
  selected.value.some((index) => actions.value[index]?.operation === 'delete'),
)
const timezone = computed(() => actions.value.find((action) => action.timezone)?.timezone)
const routes = { task: '/tasks', habit: '/habits', event: '/calendar' }
const routeLabels = { task: 'tarefas', habit: 'hábitos', event: 'agenda' }
const resultEntities = computed(() => [
  ...new Set(
    (props.message.results ?? []).filter((result) => isApplied(result)).map((r) => r.entity),
  ),
])
</script>

<template>
  <section class="mt-4 space-y-3" aria-label="Proposta de alterações">
    <div class="flex items-center justify-between gap-3">
      <p
        class="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
        role="status"
      >
        <CheckCheck v-if="message.status === 'applied'" class="size-4 text-primary" />
        <Clock3 v-else class="size-4" />
        {{ status }}
      </p>
      <button
        v-if="reviewing && actions.length > 1"
        type="button"
        :disabled="busy"
        class="h-8 shrink-0 px-1 text-[12px] font-medium text-primary disabled:opacity-40"
        @click="toggleAll"
      >
        {{ allSelected ? 'Desmarcar todas' : 'Marcar todas' }}
      </button>
    </div>

    <div
      v-for="(action, index) in actions"
      :key="index"
      class="rounded-md bg-muted px-3 py-2"
      data-test="proposal-action"
    >
      <component
        :is="reviewing ? 'label' : 'div'"
        class="flex items-start gap-3 text-[13px] font-medium leading-6"
        :class="reviewing ? 'cursor-pointer' : ''"
      >
        <input
          v-if="reviewing"
          type="checkbox"
          class="mt-1 size-4 shrink-0 accent-[hsl(var(--primary))]"
          :checked="selected.includes(index)"
          :disabled="busy"
          @change="toggle(index)"
        />
        <span
          class="min-w-0 flex-1 break-words"
          :class="{ 'text-muted-foreground': reviewing && !selected.includes(index) }"
        >
          <span :class="action.operation === 'delete' ? 'text-destructive' : 'text-primary'">{{
            operationLabels[action.operation]
          }}</span>
          {{ entityLabels[action.entity].toLowerCase() }} · {{ actionTitle(action) }}
        </span>
        <span
          v-if="message.status === 'applied'"
          class="shrink-0 text-[11px] font-medium leading-6"
          :class="
            isApplied(actionResult(message, index)) ? 'text-primary' : 'text-muted-foreground'
          "
        >
          {{ isApplied(actionResult(message, index)) ? 'Aplicado' : 'Ficou de fora' }}
        </span>
      </component>
      <dl
        v-if="proposalRows(action).length"
        class="mt-1 space-y-2 text-[12px]"
        :class="{ 'pl-7': reviewing }"
      >
        <div
          v-for="row in proposalRows(action)"
          :key="row.key"
          class="grid grid-cols-[88px_minmax(0,1fr)] gap-2"
        >
          <dt class="text-muted-foreground">{{ row.label }}</dt>
          <dd class="whitespace-pre-wrap break-words">
            <span
              v-if="row.before !== null && row.before !== row.value"
              class="block text-muted-foreground"
              >Antes: {{ row.before }}</span
            >
            {{ row.value }}
          </dd>
        </div>
      </dl>
    </div>

    <p v-if="timezone" class="text-[11px] text-muted-foreground">Horários em {{ timezone }}</p>

    <template v-if="reviewing">
      <p class="text-[12px] text-muted-foreground">
        {{ selected.length }} de {{ actions.length }} selecionadas. Só os itens marcados entram no
        app.
      </p>
      <p v-if="deletesSelected" class="text-[12px] text-destructive">
        Os itens marcados para excluir serão apagados.
      </p>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          :disabled="busy || !selected.length"
          class="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-[14px] font-medium text-primary-foreground disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary"
          @click="approve"
        >
          <Check class="size-4" /> Aprovar selecionadas
        </button>
        <button
          type="button"
          :disabled="busy"
          class="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-muted px-4 text-[14px] font-medium disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary"
          @click="$emit('reject')"
        >
          <X class="size-4" /> Descartar
        </button>
      </div>
      <p class="text-[12px] text-muted-foreground">
        Quer mudar algo? Escreva o ajuste no chat antes de aprovar.
      </p>
    </template>
    <div v-if="message.status === 'applied'" class="flex flex-wrap gap-3">
      <RouterLink
        v-for="entity in resultEntities"
        :key="entity"
        :to="routes[entity]"
        class="text-[13px] font-medium text-primary underline underline-offset-4"
        >Ver {{ routeLabels[entity] }}</RouterLink
      >
    </div>
  </section>
</template>
