<script lang="ts" setup>
import type { ToasterProps } from "vue-sonner"
import { reactiveOmit } from "@vueuse/core"
import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon, XIcon } from "lucide-vue-next"
import { Toaster as Sonner } from "vue-sonner"
// Without it the toasts are unpositioned and end up out of sight, behind the bottom bar
import "vue-sonner/style.css"

const props = defineProps<ToasterProps>()
const delegatedProps = reactiveOmit(props, "toastOptions")
</script>

<template>
  <Sonner
    class="toaster group"
    :toast-options="{
      classes: {
        toast: 'group toast !bg-card !text-foreground !border-border !text-[13px] !font-[inherit]',
        success: '[&_[data-icon]]:text-success',
        error: '[&_[data-icon]]:text-destructive',
        warning: '[&_[data-icon]]:text-warning',
        description: '!text-muted-foreground !text-[12px]',
        actionButton: '!h-8 !px-3 !rounded-lg !bg-primary !text-primary-foreground !text-[12px] !font-semibold',
        cancelButton:
          'group-[.toast]:bg-muted group-[.toast]:text-muted-foreground',
        icon: 'group-[.toast]:[&>svg]:size-[14px]',
      },
    }"
    v-bind="delegatedProps"
  >
    <template #success-icon>
      <CircleCheckIcon class="size-[14px]" />
    </template>
    <template #info-icon>
      <InfoIcon class="size-[14px]" />
    </template>
    <template #warning-icon>
      <TriangleAlertIcon class="size-[14px]" />
    </template>
    <template #error-icon>
      <OctagonXIcon class="size-[14px]" />
    </template>
    <template #loading-icon>
      <div>
        <Loader2Icon class="size-[14px] animate-spin" />
      </div>
    </template>
    <template #close-icon>
      <XIcon class="size-[14px]" />
    </template>
  </Sonner>
</template>
