<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowLeft, Loader2 } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@ui/sheet'
import { useToast } from '@/composables/useToast'
import { useHabitStore } from '@/stores/habits'
import type { HabitFields } from '@/types/habits'
import { firstApiError } from '@/utils/apiError'
import { isRuleComplete, toHabitPayload } from '../utils/habitHelpers'
import HabitFieldsCard from './HabitFieldsCard.vue'

const props = defineProps<{
  open: boolean
  /** YYYY-MM-DD, no fuso do perfil */
  today: string
}>()
const emit = defineEmits<{ 'update:open': [boolean] }>()

const store = useHabitStore()
const toast = useToast()

const nameInput = ref<HTMLInputElement | null>(null)
const name = ref('')
const description = ref('')
const fields = ref<HabitFields>(emptyFields())
const submitting = ref(false)

function emptyFields(): HabitFields {
  return { schedule: 'daily', target_days: [], target_frequency: 1, start_date: props.today, color: null, icon: null }
}

watch(
  () => props.open,
  (open) => {
    if (!open) return
    name.value = ''
    description.value = ''
    fields.value = emptyFields()
  },
)

const canSave = computed(() => !!name.value.trim() && isRuleComplete(fields.value) && !submitting.value)

async function submit() {
  if (!canSave.value) return
  submitting.value = true
  try {
    await store.createHabit({
      name: name.value.trim(),
      description: description.value.trim() || null,
      ...toHabitPayload(fields.value),
    })
    toast.success('Hábito criado')
    emit('update:open', false)
  } catch (e) {
    toast.error(firstApiError(e) ?? 'Não deu para criar o hábito')
  } finally {
    submitting.value = false
  }
}

/** No celular o teclado cobriria metade do formulário: o foco só vai ao nome com mouse e teclado */
function onOpenAutoFocus(e: Event) {
  if (!window.matchMedia('(pointer: fine)').matches) return
  e.preventDefault()
  nameInput.value?.focus()
}
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent
      side="bottom"
      class="rounded-t-2xl border-t-2 border-primary bg-background p-0 max-w-lg mx-auto max-h-[92dvh] flex flex-col [&>button]:hidden"
      @open-auto-focus="onOpenAutoFocus"
    >
      <div class="mx-auto mt-3 h-1 w-10 rounded-full bg-border shrink-0" />

      <div class="flex items-center gap-2 px-4 pt-3 pb-4 border-b border-border shrink-0">
        <button
          type="button"
          aria-label="Fechar"
          class="p-1.5 rounded-lg hover:bg-card text-muted-foreground transition-colors"
          @click="emit('update:open', false)"
        >
          <ArrowLeft :size="18" aria-hidden="true" />
        </button>
        <SheetTitle class="flex-1 text-[15px] font-semibold leading-none">Novo hábito</SheetTitle>
        <SheetDescription class="sr-only">Nome, frequência e começo do hábito</SheetDescription>
      </div>

      <form id="habit-form" class="flex-1 overflow-y-auto px-4 py-5 space-y-5" @submit.prevent="submit">
        <div>
          <label for="habit-name" class="block text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-2">
            Nome
          </label>
          <input
            id="habit-name"
            ref="nameInput"
            v-model="name"
            type="text"
            maxlength="255"
            autocomplete="off"
            placeholder="Ex.: Ler 20 minutos"
            class="w-full h-11 rounded-lg bg-card px-3 text-[14px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>

        <HabitFieldsCard :fields="fields" :today="today" @change="fields = { ...fields, ...$event }" />

        <div>
          <label for="habit-description" class="block text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-2">
            Anotações
          </label>
          <textarea
            id="habit-description"
            v-model="description"
            rows="3"
            placeholder="Opcional"
            class="w-full rounded-lg bg-card px-3 py-2.5 text-[14px] leading-relaxed text-foreground resize-none outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
      </form>

      <div class="px-4 pt-3 pb-8 border-t border-border shrink-0 flex gap-2">
        <button
          type="button"
          class="flex-1 h-11 rounded-lg text-[14px] font-medium bg-muted text-foreground"
          :disabled="submitting"
          @click="emit('update:open', false)"
        >
          Cancelar
        </button>
        <button
          type="submit"
          form="habit-form"
          class="flex-1 h-11 rounded-lg text-[14px] font-medium flex items-center justify-center gap-2 bg-primary text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed"
          :disabled="!canSave"
        >
          <Loader2 v-if="submitting" :size="16" class="animate-spin" aria-hidden="true" />
          Criar hábito
        </button>
      </div>
    </SheetContent>
  </Sheet>
</template>
