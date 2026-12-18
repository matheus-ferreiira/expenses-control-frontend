<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue'
import { isAxiosError } from 'axios'
import { ArrowUpRight, LoaderCircle, Send, Sparkles } from 'lucide-vue-next'
import AssistantProposal from './AssistantProposal.vue'
import { assistantApi } from '@/services/api/assistant'
import type { AssistantMessage } from '@/types/assistant'
import { useAuthStore } from '@/stores/auth'
import { ROUTES } from '@/constants/routes'

/**
 * Compact assistant card for any screen (e.g. "Hoje"). It uses the same API as /assistant:
 * continues today's conversation (or starts one), shows the reply and lets the user approve
 * the proposal right here. Self-contained: every prop is optional.
 */
const props = withDefaults(
  defineProps<{
    /** Planning date (YYYY-MM-DD). Defaults to today in the user's timezone. */
    date?: string
    title?: string
    /** Shortcut chips, sent as they are. Pass [] to hide them. */
    shortcuts?: string[]
    /** Shortcut to highlight (a reminder brought the user here); the highlight goes away once it is sent */
    suggested?: string
  }>(),
  {
    date: undefined,
    title: 'Assistente',
    suggested: undefined,
    shortcuts: () => [
      'Planejar meu dia',
      'Reprogramar atrasadas',
      'Fechar o dia',
      'Planejar a semana',
    ],
  },
)
const emit = defineEmits<{ applied: [message: AssistantMessage] }>()

const auth = useAuthStore()
const inputId = useId()
const configured = ref<boolean | null>(null)
const busy = ref(false)
const sending = ref(false)
const error = ref('')
const draft = ref('')
const question = ref('')
const conversationId = ref<string | null>(null)
const reply = ref<AssistantMessage | null>(null)
let retry: { conversation: string; message: string; date: string; request_id: string } | null = null

const highlighted = ref(props.suggested)
watch(
  () => props.suggested,
  (value) => (highlighted.value = value),
)

const timezone = computed(() => auth.user?.timezone || 'America/Sao_Paulo')
function localDate(value: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone.value,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value)
}
const today = () => localDate(new Date())
const planningDate = computed(() => props.date ?? today())
const conversationLink = computed(() => ({
  name: ROUTES.ASSISTANT,
  query: conversationId.value ? { conversation: conversationId.value } : undefined,
}))

function report(cause: unknown) {
  if (isAxiosError(cause) && cause.response?.status === 503) configured.value = false
  error.value = isAxiosError(cause)
    ? (cause.response?.data?.message ??
      'Não foi possível conectar. Confira sua conexão e tente novamente.')
    : 'Não foi possível concluir. Tente novamente.'
}

/** Today's conversation (created today in the user's timezone), if there is one. */
async function findToday(): Promise<string | null> {
  const { items } = await assistantApi.list(1)
  const day = today()
  return (
    items.find((item) => item.created_at && localDate(new Date(item.created_at)) === day)?.id ??
    null
  )
}

async function load() {
  error.value = ''
  configured.value = null
  try {
    configured.value = (await assistantApi.status()).configured
    if (!configured.value) return
    conversationId.value = await findToday()
    if (!conversationId.value) return
    // A proposal still waiting for approval stays available here.
    const conversation = await assistantApi.get(conversationId.value)
    const last = [...(conversation.messages ?? [])].reverse().find((m) => m.role === 'assistant')
    if (last?.status === 'pending') {
      reply.value = last
      question.value =
        [...(conversation.messages ?? [])].reverse().find((m) => m.role === 'user')?.content ?? ''
    }
  } catch (cause) {
    report(cause)
  }
}

async function send(text?: string) {
  const message = (text ?? draft.value).trim()
  if (!message || busy.value || !configured.value) return
  if (message === highlighted.value) highlighted.value = undefined
  busy.value = true
  sending.value = true
  error.value = ''
  try {
    conversationId.value ??= (await findToday()) ?? (await assistantApi.create()).id
    const conversation = conversationId.value
    // A retry of the same text keeps its request_id, so the server never answers it twice.
    if (
      !retry ||
      retry.message !== message ||
      retry.date !== planningDate.value ||
      retry.conversation !== conversation
    ) {
      retry = { conversation, message, date: planningDate.value, request_id: crypto.randomUUID() }
    }
    question.value = message
    reply.value = await assistantApi.send(conversation, retry)
    retry = null
    if (text === undefined) draft.value = ''
  } catch (cause) {
    report(cause)
  } finally {
    busy.value = false
    sending.value = false
  }
}

async function decide(approve: boolean, selected?: number[]) {
  if (!reply.value || !conversationId.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    reply.value = approve
      ? await assistantApi.approve(conversationId.value, reply.value.id, selected)
      : await assistantApi.reject(conversationId.value, reply.value.id)
    if (approve) emit('applied', reply.value)
  } catch (cause) {
    report(cause)
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="bg-card rounded-lg p-4 space-y-3" :aria-label="title" :aria-busy="busy">
    <div class="flex items-center justify-between gap-3">
      <p
        class="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground whitespace-nowrap"
      >
        <Sparkles :size="14" class="text-primary shrink-0" />
        {{ title }}
      </p>
      <RouterLink
        :to="conversationLink"
        class="inline-flex h-8 items-center gap-1 text-[12px] font-medium text-primary whitespace-nowrap"
      >
        Abrir conversa <ArrowUpRight :size="12" />
      </RouterLink>
    </div>

    <div
      v-if="configured === null && !error"
      class="h-11 animate-pulse rounded-md bg-muted"
      role="status"
      aria-label="Carregando assistente"
    />

    <div v-else-if="configured === false" class="rounded-md bg-muted px-3 py-2 text-[12px]">
      <p class="font-medium">O assistente ainda não foi ativado</p>
      <p class="mt-0.5 text-muted-foreground">
        Falta configurar a conexão com a OpenAI no servidor. Suas conversas salvas continuam lá.
      </p>
    </div>

    <template v-else-if="configured">
      <p v-if="highlighted && shortcuts.includes(highlighted)" class="text-[12px] text-muted-foreground">
        Do lembrete: toque em “{{ highlighted }}” para revisar com o assistente.
      </p>
      <div v-if="shortcuts.length" class="flex flex-wrap gap-1.5">
        <button
          v-for="shortcut in shortcuts"
          :key="shortcut"
          type="button"
          :disabled="busy"
          class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary"
          :class="shortcut === highlighted
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground hover:text-foreground'"
          @click="send(shortcut)"
        >
          {{ shortcut }}
        </button>
      </div>

      <form class="flex items-center gap-2" @submit.prevent="send()">
        <label :for="inputId" class="sr-only">Mensagem para o assistente</label>
        <input
          :id="inputId"
          v-model="draft"
          type="text"
          maxlength="6000"
          autocomplete="off"
          placeholder="Peça ao assistente…"
          :disabled="busy"
          class="h-11 min-w-0 flex-1 rounded-lg bg-muted px-3 text-[14px] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40"
        />
        <button
          type="submit"
          aria-label="Enviar"
          :disabled="busy || !draft.trim()"
          class="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Send :size="16" />
        </button>
      </form>

      <p
        v-if="busy"
        role="status"
        class="flex items-center gap-2 text-[12px] text-muted-foreground"
      >
        <LoaderCircle class="size-4 animate-spin" />
        {{ sending ? 'Montando a resposta…' : 'Salvando…' }}
      </p>

      <div v-if="reply" class="space-y-2" aria-live="polite">
        <p v-if="question" class="truncate text-[12px] text-muted-foreground">
          Você: {{ question }}
        </p>
        <p class="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
          {{ reply.content }}
        </p>
        <AssistantProposal
          v-if="reply.actions?.length"
          :message="reply"
          :busy="busy"
          @approve="decide(true, $event)"
          @reject="decide(false)"
        />
      </div>
    </template>

    <div v-if="error" role="alert" class="rounded-md bg-muted px-3 py-2 text-[12px]">
      <p class="text-destructive">{{ error }}</p>
      <button
        v-if="configured === null"
        type="button"
        class="mt-1 h-8 font-medium text-primary underline underline-offset-4"
        @click="load"
      >
        Tentar de novo
      </button>
    </div>
  </section>
</template>
