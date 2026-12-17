<script setup lang="ts">
import { TASK_PRIORITY_LABELS, type TaskPriority } from '@/types/tasks'

defineProps<{ modelValue: TaskPriority }>()
const emit = defineEmits<{ 'update:modelValue': [value: TaskPriority] }>()

const PRIORITIES: TaskPriority[] = ['low', 'normal', 'high', 'urgent']
</script>

<template>
  <div class="flex gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Prioridade">
    <button
      v-for="priority in PRIORITIES"
      :key="priority"
      type="button"
      :aria-pressed="modelValue === priority"
      class="flex-1 rounded-md py-2 text-[12px] font-medium transition-colors"
      :class="modelValue === priority ? 'bg-primary/15 text-primary font-semibold' : 'text-muted-foreground hover:text-foreground'"
      @click="emit('update:modelValue', priority)"
    >{{ TASK_PRIORITY_LABELS[priority] }}</button>
  </div>
</template>
