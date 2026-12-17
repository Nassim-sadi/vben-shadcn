<script lang="ts" setup>
import type { SystemTranslationApi } from '#/api';

import { ref } from 'vue';
import { toast } from 'vue-sonner';

import { useVbenModal } from '@vben/common-ui';

import { useVbenForm, z } from '#/adapter/form';
import { createTranslationKey } from '#/api';
import { $t } from '#/locales';

const emit = defineEmits(['success']);
const saving = ref(false);

const [Form, formApi] = useVbenForm({
  layout: 'vertical',
  schema: [
    {
      component: 'Input',
      componentProps: {
        class: 'w-full',
        placeholder: $t('system.translation.keyPlaceholder'),
      },
      fieldName: 'translationKey',
      label: $t('system.translation.key'),
      rules: z
        .string()
        .min(1, $t('ui.formRules.required', [$t('system.translation.key')]))
        .max(
          300,
          $t('ui.formRules.maxLength', [$t('system.translation.key'), 300]),
        )
        .regex(
          /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
          $t('ui.formRules.startWith', [
            $t('system.translation.key'),
            'a-zA-Z0-9_.-',
          ]),
        ),
    },
    {
      component: 'Input',
      componentProps: {
        class: 'w-full',
        placeholder: $t('system.translation.modulePlaceholder'),
      },
      fieldName: 'module',
      label: $t('system.translation.module'),
    },
  ],
  showDefaultActions: false,
});

const [Modal, modalApi] = useVbenModal({
  async onConfirm() {
    const { valid } = await formApi.validate();
    if (!valid) return;
    const values =
      await formApi.getValues<SystemTranslationApi.TranslationKeyInput>();
    saving.value = true;
    modalApi.lock();
    try {
      await createTranslationKey(values);
      toast.success($t('system.translation.keyCreated'));
      emit('success');
      await modalApi.close();
    } catch (error: any) {
      console.error(error);
      modalApi.unlock();
    } finally {
      saving.value = false;
    }
  },
  onOpenChange(isOpen) {
    if (isOpen) {
      formApi.resetForm();
    }
  },
});
</script>

<template>
  <Modal class="w-full max-w-[480px]" :confirm-loading="saving" :title="$t('system.translation.addKey')">
    <Form />
  </Modal>
</template>
