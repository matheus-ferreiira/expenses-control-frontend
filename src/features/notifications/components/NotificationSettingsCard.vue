<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Component } from 'vue'
import {
  BellRing,
  CalendarCheck,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Loader2,
  Moon,
  Sun,
} from 'lucide-vue-next'
import AppSwitch from '@/components/shared/AppSwitch.vue'
import { useToast } from '@/composables/useToast'
import { notificationsApi } from '@/services/api/notifications'
import { useAuthStore } from '@/stores/auth'
import type { NotificationPreferences, NotificationSettings } from '@/types/notifications'
import {
  currentSubscription,
  notificationPermission,
  pushSupport,
  subscribeDevice,
  toPayload,
} from '../utils/pushDevice'

/**
 * Lembretes no celular, em Configurações. "Este aparelho" liga as notificações no navegador em uso (cada aparelho
 * liga o seu); "O que lembrar" vale para a conta e é salvo a cada mudança. Lembretes de um módulo oculto nem
 * aparecem: o servidor também não envia.
 */
const auth = useAuthStore()
const toast = useToast()

const settings = ref<NotificationSettings | null>(null)
const loadFailed = ref(false)
const prefs = computed(() => settings.value?.preferences)

async function load() {
  loadFailed.value = false
  try {
    settings.value = await notificationsApi.settings()
  } catch {
    loadFailed.value = true
  }
}

// ── Este aparelho ────────────────────────────────────────────────────────────
type DeviceStatus = 'checking' | 'unsupported' | 'needs-install' | 'blocked' | 'off' | 'on'

const device = ref<DeviceStatus>('checking')
const deviceBusy = ref<'on' | 'off' | 'test' | null>(null)

async function checkDevice() {
  const support = pushSupport()
  if (support !== 'supported') return void (device.value = support)
  if (notificationPermission() === 'denied') return void (device.value = 'blocked')
  const subscription = await currentSubscription().catch(() => null)
  device.value = subscription && notificationPermission() === 'granted' ? 'on' : 'off'
}

const deviceText = computed(() => {
  if (loadFailed.value) return 'Não deu para carregar.'
  if (!settings.value || device.value === 'checking') return 'Verificando…'
  if (!settings.value.configured) return 'As notificações ainda não foram ativadas no servidor.'
  switch (device.value) {
    case 'unsupported':
      return 'Este navegador não recebe notificações.'
    case 'needs-install':
      return 'No iPhone, adicione o VaultOS à tela de início e abra por lá.'
    case 'blocked':
      return 'Bloqueadas neste navegador. Libere as notificações deste site nas configurações dele e volte aqui.'
    case 'on':
      return settings.value.devices > 1
        ? `Ligado. ${settings.value.devices} aparelhos recebem os lembretes.`
        : 'Ligado. Os lembretes chegam aqui.'
    default:
      return 'Desligado. Ligue para receber os lembretes aqui.'
  }
})

const canTurnOn = computed(() => !!settings.value?.configured && device.value === 'off')

async function turnOn() {
  if (deviceBusy.value) return
  deviceBusy.value = 'on'
  try {
    // A permissão é pedida direto do toque, antes de qualquer espera
    const permission = await Notification.requestPermission()
    if (permission === 'denied') return void (device.value = 'blocked')
    if (permission !== 'granted') return
    const { public_key: publicKey } = await notificationsApi.publicKey()
    if (!publicKey) throw new Error('sem chave pública')
    const { devices } = await notificationsApi.subscribe(toPayload(await subscribeDevice(publicKey)))
    if (settings.value) settings.value.devices = devices
    device.value = 'on'
    toast.success('Notificações ligadas', 'Use "Enviar teste" para ver como chegam.')
  } catch {
    toast.error('Não deu para ligar as notificações', 'Recarregue a página e tente de novo.')
  } finally {
    deviceBusy.value = null
  }
}

async function turnOff() {
  if (deviceBusy.value) return
  deviceBusy.value = 'off'
  try {
    const subscription = await currentSubscription()
    if (subscription) {
      await notificationsApi.unsubscribe(subscription.endpoint).catch((e: unknown) => {
        // O servidor já tinha apagado: tudo certo
        if ((e as { response?: { status?: number } })?.response?.status !== 404) throw e
      })
      await subscription.unsubscribe()
    }
    device.value = 'off'
    toast.success('Notificações desligadas neste aparelho')
    await load()
  } catch {
    toast.error('Não deu para desligar as notificações')
  } finally {
    deviceBusy.value = null
  }
}

async function sendTest() {
  if (deviceBusy.value) return
  deviceBusy.value = 'test'
  try {
    const { sent, devices } = await notificationsApi.test()
    if (settings.value) settings.value.devices = devices
    if (sent > 0) toast.success('Teste enviado', 'Deve chegar em alguns segundos.')
    else toast.error('Não chegou em nenhum aparelho', 'Desligue e ligue as notificações de novo.')
  } catch (e) {
    const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
    toast.error(message ?? 'Não deu para enviar o teste')
  } finally {
    deviceBusy.value = null
  }
}

// ── O que lembrar ────────────────────────────────────────────────────────────
type ReminderId = 'tasks' | 'events' | 'morning_summary' | 'evening_review' | 'weekly_review'
type TimeKey = 'morning_summary_time' | 'evening_review_time' | 'weekly_review_time'

interface ReminderRow {
  id: ReminderId
  icon: Component
  title: string
  detail: string
  /** Tem horário ou antecedência para escolher */
  editable: boolean
}

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const WEEKDAY_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const MINUTES_BEFORE = [5, 10, 15, 30, 60]
const TIME_KEYS: Partial<Record<ReminderId, TimeKey>> = {
  morning_summary: 'morning_summary_time',
  evening_review: 'evening_review_time',
  weekly_review: 'weekly_review_time',
}

const rows = computed<ReminderRow[]>(() => {
  const p = prefs.value
  if (!p) return []
  const list: ReminderRow[] = []
  if (auth.moduleEnabled('tasks')) {
    list.push({ id: 'tasks', icon: CheckSquare, title: 'Tarefas com horário', detail: 'Na hora, com Concluir e Adiar 1h', editable: false })
  }
  if (auth.moduleEnabled('calendar')) {
    list.push({ id: 'events', icon: CalendarDays, title: 'Eventos da agenda', detail: `${p.events_minutes_before} min antes`, editable: true })
  }
  list.push(
    { id: 'morning_summary', icon: Sun, title: 'Resumo da manhã', detail: `Às ${p.morning_summary_time} · o que tem para hoje`, editable: true },
    { id: 'evening_review', icon: Moon, title: 'Fechar o dia', detail: `Às ${p.evening_review_time} · o que ficou do dia`, editable: true },
    { id: 'weekly_review', icon: CalendarCheck, title: 'Revisão da semana', detail: `${WEEKDAYS[p.weekly_review_day]} às ${p.weekly_review_time}`, editable: true },
  )
  return list
})

const openRow = ref<ReminderId | null>(null)
const timeDraft = ref('')

watch(openRow, (id) => {
  const key = id ? TIME_KEYS[id] : undefined
  timeDraft.value = key && prefs.value ? prefs.value[key] : ''
})

const timeChanged = computed(() => {
  const key = openRow.value ? TIME_KEYS[openRow.value] : undefined
  return !!key && !!timeDraft.value && timeDraft.value !== prefs.value?.[key]
})

/*
 * A tela muda na hora e os pedidos vão um de cada vez: o servidor regrava o bloco inteiro de preferências, e dois
 * pedidos juntos perderiam uma das mudanças. Só a resposta do último substitui o que está na tela.
 */
let queue: Promise<void> = Promise.resolve()
let waiting = 0

function save(changes: Partial<NotificationPreferences>) {
  if (!settings.value) return
  settings.value.preferences = { ...settings.value.preferences, ...changes }
  waiting++
  queue = queue.then(async () => {
    try {
      const fresh = await notificationsApi.updatePreferences(changes)
      if (waiting === 1) settings.value = fresh
    } catch {
      toast.error('Não deu para salvar', 'A tela voltou ao que está salvo.')
      await load()
    } finally {
      waiting--
    }
  })
}

function toggle(id: ReminderId, on: boolean) {
  if (!on && openRow.value === id) openRow.value = null
  save({ [id]: on })
}

function saveTime(id: ReminderId) {
  const key = TIME_KEYS[id]
  if (!key || !timeChanged.value) return
  save({ [key]: timeDraft.value })
}

function onVisible() {
  // A permissão pode ter sido liberada nas configurações do navegador
  if (document.visibilityState === 'visible') void checkDevice()
}

onMounted(() => {
  void load()
  void checkDevice()
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))
</script>

<template>
  <div class="space-y-3">
    <!-- Este aparelho -->
    <div class="bg-card rounded-xl px-4 py-4" aria-live="polite">
      <div class="flex items-center gap-4">
        <span
          class="flex items-center justify-center size-8 rounded-lg bg-muted shrink-0"
          :class="device === 'on' && settings?.configured ? 'text-primary' : 'text-muted-foreground'"
        >
          <BellRing :size="15" :stroke-width="1.9" aria-hidden="true" />
        </span>
        <div class="flex-1 min-w-0">
          <p class="text-[13px] font-medium text-foreground">Este aparelho</p>
          <p class="text-[11px] text-muted-foreground">{{ deviceText }}</p>
        </div>
        <button
          v-if="loadFailed"
          type="button"
          class="h-9 px-3 rounded-lg text-[12px] font-medium bg-muted text-primary shrink-0"
          @click="load"
        >
          Tentar de novo
        </button>
        <button
          v-else-if="canTurnOn"
          type="button"
          class="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-[12px] font-semibold bg-primary text-primary-foreground shrink-0 transition-all active:scale-[0.98] disabled:opacity-50"
          :disabled="deviceBusy !== null"
          @click="turnOn"
        >
          <Loader2 v-if="deviceBusy === 'on'" :size="13" class="animate-spin" />
          Ligar
        </button>
      </div>

      <div v-if="device === 'on' && settings?.configured" class="mt-3 flex flex-wrap gap-2 pl-12">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[12px] font-medium bg-muted text-foreground transition-colors disabled:opacity-50"
          :disabled="deviceBusy !== null"
          @click="sendTest"
        >
          <Loader2 v-if="deviceBusy === 'test'" :size="13" class="animate-spin" />
          Enviar teste
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[12px] font-medium bg-muted text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
          :disabled="deviceBusy !== null"
          @click="turnOff"
        >
          <Loader2 v-if="deviceBusy === 'off'" :size="13" class="animate-spin" />
          Desligar
        </button>
      </div>
    </div>

    <!-- O que lembrar (vale para todos os aparelhos) -->
    <div v-if="prefs && settings?.configured" class="bg-card rounded-xl overflow-hidden divide-y divide-border">
      <div v-for="row in rows" :key="row.id" class="px-4 py-3">
        <div class="flex items-center gap-4">
          <span
            class="flex items-center justify-center size-8 rounded-lg bg-muted shrink-0"
            :class="prefs[row.id] ? 'text-primary' : 'text-muted-foreground'"
          >
            <component :is="row.icon" :size="15" :stroke-width="1.9" aria-hidden="true" />
          </span>
          <button
            v-if="row.editable && prefs[row.id]"
            type="button"
            class="flex-1 min-w-0 text-left rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            :aria-expanded="openRow === row.id"
            @click="openRow = openRow === row.id ? null : row.id"
          >
            <span class="block text-[13px] font-medium text-foreground">{{ row.title }}</span>
            <span class="flex items-center gap-1 text-[11px] text-muted-foreground">
              <span class="truncate">{{ row.detail }}</span>
              <ChevronDown
                :size="12"
                class="shrink-0 transition-transform"
                :class="openRow === row.id && 'rotate-180'"
                aria-hidden="true"
              />
            </span>
          </button>
          <div v-else class="flex-1 min-w-0">
            <p class="text-[13px] font-medium text-foreground">{{ row.title }}</p>
            <p class="text-[11px] text-muted-foreground truncate">{{ row.detail }}</p>
          </div>
          <AppSwitch
            :model-value="prefs[row.id]"
            :label="row.title"
            @update:model-value="toggle(row.id, $event)"
          />
        </div>

        <!-- Horário ou antecedência, ali mesmo -->
        <div v-if="openRow === row.id && prefs[row.id]" class="mt-3 pl-12 space-y-3">
          <div v-if="row.id === 'events'" class="flex flex-wrap gap-1.5" role="group" aria-label="Quanto tempo antes">
            <button
              v-for="minutes in MINUTES_BEFORE"
              :key="minutes"
              type="button"
              class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
              :class="prefs.events_minutes_before === minutes
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground'"
              :aria-pressed="prefs.events_minutes_before === minutes"
              @click="save({ events_minutes_before: minutes })"
            >
              {{ minutes }} min
            </button>
          </div>

          <template v-else>
            <div v-if="row.id === 'weekly_review'" class="flex gap-1.5" role="group" aria-label="Dia da semana">
              <button
                v-for="(letter, day) in WEEKDAY_LETTERS"
                :key="day"
                type="button"
                class="size-8 rounded-full text-[12px] font-semibold transition-colors"
                :class="prefs.weekly_review_day === day
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'"
                :aria-label="WEEKDAYS[day]"
                :aria-pressed="prefs.weekly_review_day === day"
                @click="save({ weekly_review_day: day })"
              >
                {{ letter }}
              </button>
            </div>
            <div class="flex items-center gap-2">
              <input
                v-model="timeDraft"
                type="time"
                :aria-label="`Horário de ${row.title}`"
                class="h-10 w-32 rounded-lg bg-muted px-3 text-[13px] text-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-primary"
                @keydown.enter.prevent="saveTime(row.id)"
              />
              <button
                type="button"
                class="h-10 px-4 rounded-lg text-[12px] font-semibold bg-primary text-primary-foreground transition-all active:scale-[0.98] disabled:opacity-40"
                :disabled="!timeChanged"
                @click="saveTime(row.id)"
              >
                Salvar
              </button>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
