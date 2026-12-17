<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue'
import { Calendar, ChevronDown, Clock, Flag, FolderOpen, Hourglass, Repeat } from 'lucide-vue-next'
import { useTaskListStore } from '@/stores/taskLists'
import { TASK_PRIORITY_LABELS, type TaskFields } from '@/types/tasks'
import { isOverdue, today } from '@/utils/date'
import {
  dayLabel,
  describeRecurrence,
  firstDayOfRule,
  formatEstimate,
  recurrenceConfigFrom,
  recurrenceDraftFrom,
  sameRecurrence,
  type RecurrenceDraft,
  type TaskFieldId,
} from '../utils/taskHelpers'
import TaskDatePicker from './TaskDatePicker.vue'
import TaskEstimatePicker from './TaskEstimatePicker.vue'
import TaskListPicker from './TaskListPicker.vue'
import TaskPriorityPicker from './TaskPriorityPicker.vue'
import TaskRecurrencePicker from './TaskRecurrencePicker.vue'

/**
 * Data, horário, repetição, lista, prioridade e tempo da tarefa: uma linha por campo, que abre para
 * editar ali mesmo. É o mesmo cartão ao criar (o formulário junta as mudanças) e no detalhe, onde
 * cada mudança já é salva (`autosave`): ali horário e repetição esperam o "Salvar", porque levam
 * mais de um toque para ficar prontos.
 */
const props = defineProps<{
  fields: TaskFields
  autosave?: boolean
  /** Tarefa já feita: data passada não fica em vermelho */
  done?: boolean
}>()

const emit = defineEmits<{ change: [patch: Partial<TaskFields>] }>()

const openField = defineModel<TaskFieldId | null>('openField', { default: null })

const listStore = useTaskListStore()

const repeats = computed(() => props.fields.recurrence_type !== 'none')
const savedRule = computed(() => recurrenceDraftFrom(props.fields.recurrence_type, props.fields.recurrence_config))

// ── Linhas ───────────────────────────────────────────────────────────────────
interface Row { id: TaskFieldId; icon: Component; label: string; value: string; tone: string }

const rows = computed<Row[]>(() => {
  const f = props.fields
  const list = listStore.lists.find((l) => l.id === f.task_list_id)
  const late = !!f.due_date && !props.done && isOverdue(f.due_date)
  const tone = (on: boolean, color = 'text-foreground') => (on ? color : 'text-muted-foreground')
  return [
    { id: 'date', icon: Calendar, label: 'Data', value: f.due_date ? dayLabel(f.due_date) : 'Sem data', tone: tone(!!f.due_date, late ? 'text-destructive' : undefined) },
    { id: 'time', icon: Clock, label: 'Horário', value: f.due_time?.slice(0, 5) ?? 'Sem horário', tone: tone(!!f.due_time) },
    { id: 'recurrence', icon: Repeat, label: 'Repetir', value: describeRecurrence(f.recurrence_type, f.recurrence_config), tone: tone(repeats.value) },
    { id: 'list', icon: FolderOpen, label: 'Lista', value: list?.name ?? 'Sem lista', tone: tone(!!list) },
    {
      id: 'priority',
      icon: Flag,
      label: 'Prioridade',
      value: TASK_PRIORITY_LABELS[f.priority],
      tone: f.priority === 'urgent' ? 'text-destructive' : f.priority === 'high' ? 'text-warning' : tone(f.priority === 'normal'),
    },
    { id: 'estimate', icon: Hourglass, label: 'Tempo estimado', value: f.estimated_minutes ? formatEstimate(f.estimated_minutes) : 'Sem estimativa', tone: tone(!!f.estimated_minutes) },
  ]
})

// ── Mudanças ─────────────────────────────────────────────────────────────────
const timeDraft = ref('')
const ruleDraft = ref<RecurrenceDraft>(savedRule.value)

function resetDrafts() {
  timeDraft.value = props.fields.due_time?.slice(0, 5) ?? ''
  ruleDraft.value = savedRule.value
}
watch([() => props.fields.due_time, savedRule, openField], resetDrafts, { immediate: true })

function toggle(id: TaskFieldId) {
  openField.value = openField.value === id ? null : id
}

/** Só sai o que mudou; no detalhe, a linha fecha porque a mudança já foi salva */
function change(patch: Partial<TaskFields>) {
  const changed = (Object.keys(patch) as (keyof TaskFields)[]).some(
    (key) => JSON.stringify(patch[key]) !== JSON.stringify(props.fields[key]),
  )
  if (changed) emit('change', patch)
  if (props.autosave) openField.value = null
}

/** Dia que a pessoa escolheu ao criar: a regra pode adiar o começo, mas sempre a partir dele */
const chosenDate = ref(props.fields.due_date)

function setDate(date: string | null) {
  chosenDate.value = date
  change(date === null ? { due_date: null, due_time: null } : { due_date: date })
}

/** Horário precisa de um dia: sem data, fica para hoje */
function setTime(time: string | null) {
  if (!time || props.fields.due_date) return change({ due_time: time })
  chosenDate.value = today()
  change({ due_time: time, due_date: today() })
}

function setRule(rule: RecurrenceDraft) {
  const patch: Partial<TaskFields> = { recurrence_type: rule.type, recurrence_config: recurrenceConfigFrom(rule) }
  // Começo da rotina: precisa de um dia, e de um que a regra aceite. Uma que já roda fica no dia em que está.
  if (!props.autosave) {
    patch.due_date = rule.type === 'none' ? chosenDate.value : firstDayOfRule(chosenDate.value ?? today(), rule)
  } else if (rule.type !== 'none' && !repeats.value) {
    patch.due_date = firstDayOfRule(props.fields.due_date ?? today(), rule)
  }
  change(patch)
}

function onTime(value: string) {
  timeDraft.value = value
  if (!props.autosave) setTime(value || null)
}

function onRule(rule: RecurrenceDraft) {
  ruleDraft.value = rule
  if (!props.autosave) setRule(rule)
}

const ruleChanged = computed(() => !sameRecurrence(ruleDraft.value, savedRule.value))
const timeChanged = computed(() => !!timeDraft.value && timeDraft.value !== (props.fields.due_time?.slice(0, 5) ?? ''))
</script>

<template>
  <div class="rounded-lg bg-card divide-y divide-border overflow-hidden">
    <div v-for="row in rows" :key="row.id">
      <button
        type="button"
        class="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        :aria-expanded="openField === row.id"
        @click="toggle(row.id)"
      >
        <component :is="row.icon" :size="15" class="shrink-0 text-muted-foreground" aria-hidden="true" />
        <span class="shrink-0 text-[13px] text-muted-foreground">{{ row.label }}</span>
        <span class="min-w-0 flex-1 truncate text-right text-[13px] font-medium" :class="row.tone">
          {{ row.value }}
        </span>
        <ChevronDown
          :size="14"
          class="shrink-0 text-muted-foreground transition-transform"
          :class="openField === row.id && 'rotate-180'"
          aria-hidden="true"
        />
      </button>

      <div v-if="openField === row.id" class="px-4 pt-1 pb-4">
        <TaskDatePicker
          v-if="row.id === 'date'"
          :model-value="fields.due_date"
          :required="repeats"
          @update:model-value="setDate"
        />

        <div v-else-if="row.id === 'time'" class="space-y-2">
          <div class="flex items-center gap-2">
            <input
              type="time"
              :value="timeDraft"
              aria-label="Horário"
              class="h-10 flex-1 min-w-0 rounded-lg bg-muted px-3 text-[14px] text-foreground tabular-nums outline-none [color-scheme:dark] focus-visible:ring-2 focus-visible:ring-primary"
              @input="onTime(($event.target as HTMLInputElement).value)"
              @keydown.enter.prevent="autosave && timeChanged && setTime(timeDraft)"
            />
            <button
              v-if="fields.due_time"
              type="button"
              class="h-10 px-3 rounded-lg bg-muted text-[13px] font-medium text-muted-foreground hover:text-foreground"
              @click="setTime(null)"
            >Tirar</button>
            <button
              v-if="autosave"
              type="button"
              class="h-10 px-4 rounded-lg bg-primary text-[13px] font-medium text-primary-foreground disabled:opacity-40"
              :disabled="!timeChanged"
              @click="setTime(timeDraft)"
            >Salvar</button>
          </div>
          <p v-if="!fields.due_date" class="text-[11px] text-muted-foreground">Sem data, o horário fica para hoje.</p>
        </div>

        <div v-else-if="row.id === 'recurrence'" class="space-y-3">
          <TaskRecurrencePicker :model-value="ruleDraft" @update:model-value="onRule" />
          <p v-if="autosave && repeats" class="text-[11px] text-muted-foreground">
            {{ ruleDraft.type === 'none' ? 'A rotina para e esta tarefa fica.' : 'Vale para esta e para as próximas.' }}
          </p>
          <p v-else-if="!fields.due_date" class="text-[11px] text-muted-foreground">Sem data, começa hoje.</p>
          <button
            v-if="autosave"
            type="button"
            class="w-full h-10 rounded-lg bg-primary text-[13px] font-medium text-primary-foreground disabled:opacity-40"
            :disabled="!ruleChanged"
            @click="setRule(ruleDraft)"
          >Salvar repetição</button>
        </div>

        <TaskListPicker
          v-else-if="row.id === 'list'"
          :model-value="fields.task_list_id"
          @update:model-value="change({ task_list_id: $event })"
        />

        <TaskPriorityPicker
          v-else-if="row.id === 'priority'"
          :model-value="fields.priority"
          @update:model-value="change({ priority: $event })"
        />

        <TaskEstimatePicker
          v-else
          :model-value="fields.estimated_minutes"
          @update:model-value="change({ estimated_minutes: $event })"
        />
      </div>
    </div>
  </div>
</template>
