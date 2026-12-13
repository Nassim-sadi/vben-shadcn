<script setup lang="ts">
import type { PropType } from 'vue';

import type { Recordable } from '@vben/types';

import type { VbenFormSchema } from '#/adapter/form';

import { Button } from '@vben-core/shadcn-ui';

import { useVbenForm } from '#/adapter/form';

const props = defineProps({
  /** Filter form field schema */
  schema: {
    type: Array as PropType<VbenFormSchema[]>,
    required: true,
  },
  /** Whether the form is collapsed by default */
  collapsed: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits<{
  (e: 'submit', values: Recordable<any>): void;
  (e: 'reset'): void;
}>();

const [Form, formApi] = useVbenForm({
  commonConfig: { labelWidth: 'auto' },
  schema: props.schema,
  showDefaultActions: false,
});

async function handleSubmit() {
  const values = await formApi.getValues();
  emit('submit', values);
}

async function handleReset() {
  await formApi.reset();
  emit('reset');
}
</script>

<template>
  <div class="flex flex-wrap items-end gap-3 px-3 py-2 border-b border-border bg-muted/50">
    <Form class="flex flex-wrap items-end gap-3" />
    <div class="flex items-end gap-2">
      <Button type="outline" size="sm" @click="handleReset">
        {{ $t('common.reset') }}
      </Button>
    <Button type="default" size="sm" @click="handleSubmit">
      {{ $t('common.search') }}
    </Button>
  </div>
</div>
</template>

<style>
/* Override Vben Form's inline style="width: 100px" on filter labels so they
   never wrap to two lines and push the table up. Works regardless of Tailwind
   important-syntax quirks or scoped-style reach. */
.vxe-grid--form-wrapper label[data-slot="form-label"],
form label[data-slot="form-label"] {
  width: max-content !important;
  min-width: max-content !important;
  white-space: nowrap !important;
}
</style>
