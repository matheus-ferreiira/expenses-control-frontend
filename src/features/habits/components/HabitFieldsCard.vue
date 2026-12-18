<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CalendarDays, Repeat, Shapes } from 'lucide-vue-next'
import { ColorPicker, FieldsCard, IconPicker, type FieldRow } from '@/components/shared'
import { DatePicker } from '@ui/date-picker'
import { findIcon } from '@/lib/icons'
import type { HabitFields } from '@/types/habits'
import { isRuleComplete, ruleLabel, shortDate, toHabitPayload, type HabitRule } from '../utils/habitHelpers'
import HabitSchedulePicker from './HabitSchedulePicker.vue'

/**
 * Frequência, começo e ícone do hábito. É o mesmo cartão ao criar e no detalhe, onde cada mudança já é
 * salva (`autosave`); ali a frequência espera o "Salvar", porque leva mais de um toque.
 */
const props = defineProps<{
  fields: HabitFields
  /** YYYY-MM-DD, no fuso do perfil */
  today: string
  autosave?: boolean
}>()

const emit = defineEmits<{ change: [patch: Partial<HabitFields>] }>()

type FieldId = 'schedule' | 'start' | 'icon'
const openField = ref<FieldId | null>(null)

const DEFAULT_COLOR = '#10b981'

const rows = computed<FieldRow<FieldId>[]>(() => {
  const { start_date, icon } = props.fields
  const entry = icon ? findIcon(icon) : undefined
  return [
    { id: 'schedule', icon: Repeat, label: 'Frequência', value: ruleLabel(props.fields), tone: isRuleComplete(props.fields) ? 'text-foreground' : 'text-warning' },
    {
      id: 'start',
      icon: CalendarDays,
      label: start_date && start_date >= props.today ? 'Começa em' : 'Começou em',
      value: start_date ? (start_date === props.today ? 'Hoje' : shortDate(start_date)) : 'Sem data',
      tone: 'text-foreground',
    },
    { id: 'icon', icon: entry?.component ?? Shapes, label: 'Ícone', value: entry?.label ?? 'Sem ícone', tone: entry ? 'text-foreground' : 'text-muted-foreground' },
  ]
})

// ── Frequência ───────────────────────────────────────────────────────────────
const savedRule = computed<HabitRule>(() => ({
  schedule: props.fields.schedule,
  target_days: props.fields.target_days,
  target_frequency: props.fields.target_frequency,
}))
const rule = ref<HabitRule>(savedRule.value)
watch([savedRule, openField], () => (rule.value = savedRule.value))

const ruleChanged = computed(
  () => JSON.stringify(toHabitPayload(rule.value)) !== JSON.stringify(toHabitPayload(savedRule.value)),
)

function setRule(value: HabitRule) {
  if (props.autosave) rule.value = value
  else emit('change', value)
}

function saveRule() {
  emit('change', rule.value)
  openField.value = null
}

// ── Começo e ícone ───────────────────────────────────────────────────────────
function setStart(date: string | null) {
  if (!date || date === props.fields.start_date) return
  emit('change', { start_date: date })
  if (props.autosave) openField.value = null
}

function setIcon(icon: string) {
  emit('change', props.fields.color ? { icon } : { icon, color: DEFAULT_COLOR })
}
</script>

<template>
  <FieldsCard v-slot="{ id }" v-model:open-field="openField" :rows="rows">
    <div v-if="id === 'schedule'" class="space-y-3">
      <HabitSchedulePicker :model-value="autosave ? rule : savedRule" @update:model-value="setRule" />
      <button
        v-if="autosave"
        type="button"
        class="w-full h-10 rounded-lg bg-primary text-[13px] font-medium text-primary-foreground disabled:opacity-40"
        :disabled="!ruleChanged || !isRuleComplete(rule)"
        @click="saveRule"
      >Salvar frequência</button>
    </div>

    <div v-else-if="id === 'start'" class="space-y-2">
      <DatePicker class="bg-muted" :model-value="fields.start_date" @update:model-value="setStart" />
      <p class="text-[11px] text-muted-foreground">Só dá para marcar dias a partir desta data.</p>
    </div>

    <div v-else class="space-y-3">
      <button
        v-if="fields.icon"
        type="button"
        class="h-8 px-3 rounded-full bg-muted text-[12px] font-medium text-muted-foreground hover:text-foreground"
        @click="emit('change', { icon: null })"
      >Tirar ícone</button>
      <ColorPicker
        v-if="fields.icon"
        :model-value="fields.color ?? DEFAULT_COLOR"
        @update:model-value="emit('change', { color: $event })"
      />
      <IconPicker
        :model-value="fields.icon ?? ''"
        :color="fields.color ?? DEFAULT_COLOR"
        @update:model-value="setIcon"
      />
    </div>
  </FieldsCard>
</template>
