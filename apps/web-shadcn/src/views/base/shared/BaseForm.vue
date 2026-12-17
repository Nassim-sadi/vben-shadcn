<script lang="ts" setup>
import type { BaseDataApi } from '#/api';

import { computed, nextTick, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';

import { breakpointsTailwind, useBreakpoints } from '@vueuse/core';

import { useVbenForm } from '#/adapter/form';
import { createBase, updateBase } from '#/api';
import { $t } from '#/locales';

import { getBaseModuleConfig } from './config';

interface ModalData {
  module: string;
  row?: BaseDataApi.BaseRecord;
}

const emit = defineEmits<{
  success: [];
}>();

const modalData = ref<ModalData>();
const modalClass = ref('w-full max-w-[560px]');

const [Form, formApi] = useVbenForm({
  commonConfig: { labelWidth: 'auto' },
  showDefaultActions: false,
});

const breakpoints = useBreakpoints(breakpointsTailwind);
const isHorizontal = computed(() => breakpoints.greaterOrEqual('md').value);

const [Modal, modalApi] = useVbenModal<ModalData | null>({
  async onConfirm() {
    const payload = modalApi.getData();
    const config = getBaseModuleConfig(payload?.module ?? '');
    if (!payload || !config) {
      return;
    }

    const { valid } = await formApi.validate();
    if (!valid) {
      return;
    }

    modalApi.lock();
    const values = await formApi.getValues();
    const body = { ...values } as Record<string, any>;
    try {
      if (payload.row) {
        const key = config.keyFields
          .map((field) => String(payload.row?.[field] ?? values[field] ?? ''))
          .join('|');
        await updateBase(config.key, key, body);
      } else {
        await createBase(config.key, body);
      }
      modalApi.close();
      emit('success');
    } finally {
      modalApi.lock(false);
    }
  },
  async onOpenChange(isOpen) {
    if (!isOpen) {
      return;
    }
    const payload = modalApi.getData();
    const config = getBaseModuleConfig(payload?.module ?? '');
    if (!payload || !config) {
      return;
    }

    modalData.value = payload;

    // Layout: per-module override, else tiered by field count.
    // <=4: narrow 1-col; 5-10: medium 1-col; >10: wide 2-col.
    const fieldCount = config.form().length;
    const useTwoCol = (config.formColumns ?? (fieldCount > 10 ? 2 : 1)) === 2;
    const defaultModalClass =
      fieldCount > 10
        ? 'w-full max-w-[900px]'
        : fieldCount <= 4
          ? 'w-full max-w-[480px]'
          : 'w-full max-w-[560px]';
    modalClass.value = config.formClass ?? defaultModalClass;
    formApi.setState({
      wrapperClass: useTwoCol ? 'grid-cols-2 gap-x-8' : 'grid-cols-1',
      commonConfig: useTwoCol
        ? { labelWidth: 110, labelClass: 'justify-start', formItemClass: 'col-span-2 md:col-span-1' }
        : { labelWidth: 'auto', formItemClass: 'col-span-1' },
    });

    const schema = config.form().map((item: any) => {
      if (payload.row && config.keyFields.includes(item.fieldName)) {
        return {
          ...item,
          componentProps: { ...item.componentProps, disabled: true },
        };
      }
      return item;
    });
    formApi.setState({ schema: schema as any });
    await nextTick();
    await formApi.reset();
    formApi.setValues(payload.row ?? {});
  },
});

const title = computed(() => {
  const config = getBaseModuleConfig(modalData.value?.module ?? '');
  if (!config) {
    return '';
  }
  return modalData.value?.row
    ? $t('ui.actionTitle.edit', [$t(config.nameKey)])
    : $t('ui.actionTitle.create', [$t(config.nameKey)]);
});

defineExpose({ modalApi });
</script>

<template>
  <Modal :title="title" :class="modalClass">
    <Form class="mx-4" :layout="isHorizontal ? 'horizontal' : 'vertical'" />
  </Modal>
</template>
