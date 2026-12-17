<script setup lang="ts">
import { ref, nextTick, onMounted } from 'vue'
import { Check, Loader2, Plus, X } from 'lucide-vue-next'
import { useTaskListStore } from '@/stores/taskLists'
import { useToast } from '@/composables/useToast'

/** Escolha da lista da tarefa (usada ao criar e no detalhe), com criação rápida de lista. */
defineProps<{ modelValue: string | null }>()
const emit = defineEmits<{ 'update:modelValue': [id: string | null] }>()

const listStore = useTaskListStore()
const toast = useToast()

const creating = ref(false)
const newName = ref('')
const saving = ref(false)
const inputRef = ref<HTMLInputElement | null>(null)

onMounted(() => {
  if (!listStore.lists.length) listStore.fetchLists().catch(() => {})
})

async function startCreating() {
  creating.value = true
  newName.value = ''
  await nextTick()
  inputRef.value?.focus()
}

function cancel() {
  creating.value = false
  newName.value = ''
}

async function confirm() {
  const name = newName.value.trim()
  if (!name) { cancel(); return }
  saving.value = true
  try {
    const list = await listStore.createList({ name })
    emit('update:modelValue', list.id)
    cancel()
  } catch {
    toast.error('Erro ao criar lista')
  } finally {
    saving.value = false
  }
}

const pillClass = (active: boolean) =>
  active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
</script>

<template>
  <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lista">
    <button
      type="button"
      :aria-pressed="modelValue === null"
      class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
      :class="pillClass(modelValue === null)"
      @click="emit('update:modelValue', null)"
    >Sem lista</button>

    <button
      v-for="list in listStore.lists"
      :key="list.id"
      type="button"
      :aria-pressed="modelValue === list.id"
      class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
      :class="pillClass(modelValue === list.id)"
      @click="emit('update:modelValue', list.id)"
    >{{ list.name }}</button>

    <div v-if="creating" class="flex items-center gap-1.5">
      <input
        ref="inputRef"
        v-model="newName"
        type="text"
        placeholder="Nome da lista"
        aria-label="Nome da nova lista"
        class="h-8 w-36 rounded-lg bg-muted px-2.5 text-[13px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
        @keydown.enter.prevent="confirm"
        @keydown.escape.stop="cancel"
      />
      <button
        type="button"
        aria-label="Criar lista"
        class="size-8 rounded-lg bg-muted text-primary grid place-items-center disabled:opacity-40"
        :disabled="saving"
        @click="confirm"
      >
        <Loader2 v-if="saving" :size="13" class="animate-spin" />
        <Check v-else :size="14" />
      </button>
      <button
        type="button"
        aria-label="Cancelar"
        class="size-8 rounded-lg bg-muted text-muted-foreground grid place-items-center"
        @click="cancel"
      >
        <X :size="13" />
      </button>
    </div>
    <button
      v-else
      type="button"
      class="h-8 px-3 rounded-full text-[12px] font-medium text-primary inline-flex items-center gap-1 hover:bg-muted transition-colors"
      @click="startCreating"
    >
      <Plus :size="13" />
      Nova lista
    </button>
  </div>
</template>
