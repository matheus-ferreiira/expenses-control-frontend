<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AlertCircle, AlertTriangle, ListTodo } from 'lucide-vue-next'
import { AppPageContainer } from '@/components/shared'
import AssistantQuickPanel from '@/features/assistant/components/AssistantQuickPanel.vue'
import DashboardBillsCard from '@/features/dashboard/components/DashboardBillsCard.vue'
import DashboardFinanceCard from '@/features/dashboard/components/DashboardFinanceCard.vue'
import DashboardHabitsCard from '@/features/dashboard/components/DashboardHabitsCard.vue'
import DashboardNowCard from '@/features/dashboard/components/DashboardNowCard.vue'
import DashboardTaskListCard from '@/features/dashboard/components/DashboardTaskListCard.vue'
import DashboardTimelineCard from '@/features/dashboard/components/DashboardTimelineCard.vue'
import { useDashboard } from '@/features/dashboard/composables/useDashboard'
import { longDateTitle } from '@/features/dashboard/utils/labels'
import { useAuthStore } from '@/stores/auth'
import { toISODate } from '@/utils/date'

const auth = useAuthStore()
const {
  data,
  loading,
  error,
  busyIds,
  firstName,
  greeting,
  load,
  toggleTask,
  moveToTomorrow,
  toggleHabit,
} = useDashboard()

const today = computed(() => data.value?.date.today ?? toISODate(new Date()))
const title = computed(() => longDateTitle(today.value))

const counts = computed(() => data.value?.tasks.counts)
const greetingText = computed(() => {
  const hello = firstName.value ? `${greeting.value}, ${firstName.value}.` : `${greeting.value}.`
  if (!counts.value?.today) return hello
  const { today: total, today_done: done } = counts.value
  if (done === total) return `${hello} Tudo o que era para hoje está feito.`
  return `${hello} Tarefas de hoje: ${done} de ${total}.`
})

const calendarOn = computed(() => auth.moduleEnabled('calendar'))
const showTimeline = computed(() => calendarOn.value || auth.moduleEnabled('tasks'))

const overdue = computed(() => data.value?.tasks.overdue ?? [])
const untimed = computed(() => data.value?.tasks.today_without_time ?? [])
const untimedCount = computed(
  () => `${untimed.value.filter((t) => t.is_done).length}/${untimed.value.length}`,
)

// "Fechar o dia" e "Revisão da semana" chegam pelo lembrete (/dashboard?ritual=…): o atalho certo do
// assistente fica em destaque e a tela vai até ele
const RITUALS: Record<string, string> = { evening: 'Fechar o dia', weekly: 'Planejar a semana' }
const route = useRoute()
const router = useRouter()
const ritual = ref<string>()
const assistantCard = ref<HTMLElement | null>(null)

watch(
  () => route.query.ritual,
  async (value) => {
    if (typeof value !== 'string') return
    ritual.value = RITUALS[value]
    const query = { ...route.query }
    delete query.ritual
    await router.replace({ query })
    await nextTick()
    assistantCard.value?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  },
  { immediate: true },
)

const overdueCard = ref<HTMLElement | null>(null)
function showOverdue() {
  overdueCard.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <AppPageContainer>
    <!-- The date is the title; on mobile the top bar already says "Hoje" -->
    <div class="mb-5">
      <p
        class="hidden lg:block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5 select-none"
      >
        Hoje
      </p>
      <h1 class="text-[22px] font-semibold text-foreground tracking-tight leading-tight">
        {{ title }}
      </h1>
      <p class="mt-0.5 text-[13px] text-muted-foreground">{{ greetingText }}</p>
    </div>

    <!--
      Visão Geral grid, in three groups so the mobile order (and the tab order) is: now + assistant,
      the day, money. On desktop the day goes to the right column and the other two stack on the left.
    -->
    <div
      class="grid grid-cols-1 gap-3 lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-5 xl:gap-x-6 lg:items-start"
    >
      <div class="min-w-0 space-y-3">
        <div v-if="error" class="bg-card rounded-lg p-4 flex items-start gap-3" role="alert">
          <AlertCircle :size="16" class="text-destructive shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p class="text-[14px] font-medium">Não deu para carregar o seu dia</p>
            <button
              type="button"
              class="mt-1 h-8 text-[12px] font-medium text-primary"
              @click="load()"
            >
              Tentar novamente
            </button>
          </div>
        </div>
        <DashboardNowCard
          v-else
          :next="data?.agenda.next ?? null"
          :now="data?.date.now ?? null"
          :overdue-count="counts?.overdue ?? 0"
          :bank-review="data?.bank_review ?? null"
          :loading="loading"
          @show-overdue="showOverdue"
        />

        <!-- Approving a proposal changes tasks and events: reload the day -->
        <div ref="assistantCard" class="scroll-mt-3">
          <AssistantQuickPanel
            :date="data?.date.today"
            :suggested="ritual"
            @applied="load({ silent: true })"
          />
        </div>
      </div>

      <div
        v-if="!error"
        class="min-w-0 space-y-3 lg:col-start-2 lg:row-start-1 lg:row-span-2"
      >
        <DashboardTimelineCard
          v-if="showTimeline"
          :items="data?.agenda.items ?? []"
          :next="data?.agenda.next ?? null"
          :busy-ids="busyIds"
          :loading="loading"
          :calendar-link="calendarOn"
          @toggle="toggleTask"
        />

        <div v-if="overdue.length" ref="overdueCard" class="scroll-mt-3">
          <DashboardTaskListCard
            title="Atrasadas"
            :icon="AlertTriangle"
            :tasks="overdue"
            :count="String(counts?.overdue ?? overdue.length)"
            :hidden-count="(counts?.overdue ?? 0) - overdue.length"
            :today="today"
            :busy-ids="busyIds"
            overdue
            @toggle="toggleTask"
            @tomorrow="moveToTomorrow"
          />
        </div>

        <DashboardTaskListCard
          v-if="untimed.length"
          title="Sem horário"
          :icon="ListTodo"
          :tasks="untimed"
          :count="untimedCount"
          :today="today"
          :busy-ids="busyIds"
          @toggle="toggleTask"
          @tomorrow="moveToTomorrow"
        />

        <DashboardHabitsCard
          v-if="data?.habits"
          :habits="data.habits"
          :busy-ids="busyIds"
          @toggle="toggleHabit"
        />
      </div>

      <div v-if="!error" class="min-w-0 space-y-3 lg:col-start-1 lg:row-start-2">
        <DashboardBillsCard :bills="data?.bills ?? null" :loading="loading" />
        <DashboardFinanceCard :finance="data?.finance ?? null" :loading="loading" />
      </div>
    </div>
  </AppPageContainer>
</template>
