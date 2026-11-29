<script lang="ts" setup>
import type { SystemTranslationApi } from '#/api';

import { computed, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';

import { useVbenForm } from '#/adapter/form';
import { updateTranslation } from '#/api';
import { $t } from '#/locales';

import { useTranslationFormSchema } from '../data';

const emit = defineEmits<{
  success: [];
}>();

const formData = ref<SystemTranslationApi.Translation>();

const getTitle = computed(() =>
  $t('ui.actionTitle.edit', [$t('system.translation.name')]),
);

const [Form, formApi] = useVbenForm({
  commonConfig: { labelWidth: 'auto' },
  schema: useTranslationFormSchema(() => formData.value?.translationKey),
  showDefaultActions: false,
});

const [Modal, modalApi] = useVbenModal<SystemTranslationApi.Translation>({
  async onConfirm() {
    const { valid } = await formApi.validate();
    if (!valid) {
      return;
    }

    const id = formData.value?.id;
    if (!id) {
      return;
    }

    modalApi.lock();
    const values = (await formApi.getValues()) as SystemTranslationApi.TranslationInput;
    try {
      await updateTranslation(id, values);
      modalApi.close();
      emit('success');
    } finally {
      modalApi.lock(false);
    }
  },
  onOpenChange(isOpen) {
    if (isOpen) {
      const data = modalApi.getData();
      formData.value = data?.translationKey ? data : undefined;
      if (formData.value) {
        formApi.setValues(formData.value);
      } else {
        formApi.reset();
      }
    }
  },
});

defineExpose({ modalApi });
</script>

<template>
  <Modal :title="getTitle">
    <Form class="mx-4" />
  </Modal>
</template>
