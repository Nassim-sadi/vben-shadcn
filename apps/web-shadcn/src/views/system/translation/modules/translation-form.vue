<script lang="ts" setup>
import type { SystemTranslationApi } from '#/api';

import { computed, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';

import { useVbenForm } from '#/adapter/form';
import { updateTranslation } from '#/api';
import { $t } from '#/locales';
import { getBundledMessage } from '#/locales/defaults';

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
  schema: useTranslationFormSchema(),
  showDefaultActions: false,
});

const [Modal, modalApi] = useVbenModal<SystemTranslationApi.Translation>({
  async onConfirm() {
    const { valid } = await formApi.validate();
    if (!valid) {
      return;
    }

    const current = formData.value;
    if (!current?.id) {
      return;
    }

    modalApi.lock();
    const values = await formApi.getValues();
    try {
      // Any edit becomes an active DB override, even if it was reset before.
      await updateTranslation(current.id, {
        fflag: 'Y',
        langCode: current.langCode,
        translationKey: current.translationKey,
        translationValue: values.translationValue,
      });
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
        formApi.setValues({
          ...formData.value,
          defaultValue:
            getBundledMessage(
              formData.value.langCode,
              formData.value.translationKey,
            ) ?? '',
        });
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
