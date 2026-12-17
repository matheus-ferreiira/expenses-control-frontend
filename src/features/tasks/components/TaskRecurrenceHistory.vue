<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Check } from 'lucide-vue-next'
import { tasksApi } from '@/services/api/tasks'
import type { RecurrenceHistory } from '@/types/tasks'
import { formatDateTime } from '@/utils/date'

/** Como a rotina vem sendo feita. Números prontos do backend; sem histórico, o cartão não aparece. */
const props = defineProps<{ taskId: string }>()

const history = ref<RecurrenceHistory | null>(null)

onMounted(async () => {
  try {
    history.value = await tasksApi.recurrenceHistory(props.taskId)
  } catch {
    // Complementar: sem ele, o detalhe continua completo
  }
})
</script>

<template>
  <section v-if="history && history.total_count > 0" class="rounded-lg bg-card p-4">
    <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-3">Histórico da rotina</p>

    <div class="grid grid-cols-2 gap-3">
      <div>
        <p class="text-[12px] text-muted-foreground">Feitas</p>
        <p class="mt-1 text-[16px] font-semibold tabular-nums">
          {{ history.completed_count }}<span class="text-muted-foreground font-medium"> de {{ history.total_count }}</span>
        </p>
      </div>
      <div>
        <p class="text-[12px] text-muted-foreground">Seguidas</p>
        <p class="mt-1 text-[16px] font-semibold tabular-nums" :class="history.current_streak > 0 && 'text-success'">
          {{ history.current_streak }}
        </p>
      </div>
    </div>

    <div class="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
      <div class="h-full rounded-full bg-success" :style="{ width: `${history.completion_rate}%` }" />
    </div>

    <ul v-if="history.recent_completions.length" class="mt-3 pt-2 border-t border-border">
      <li
        v-for="entry in history.recent_completions.slice(0, 3)"
        :key="entry.id"
        class="flex items-center gap-2 py-1 text-[12px] text-muted-foreground tabular-nums"
      >
        <Check :size="12" class="shrink-0 text-success" aria-hidden="true" />
        {{ entry.completed_at ? formatDateTime(entry.completed_at) : entry.due_date }}
      </li>
    </ul>
  </section>
</template>
