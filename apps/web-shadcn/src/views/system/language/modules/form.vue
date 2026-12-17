<script lang="ts" setup>
import type { SystemLanguageApi } from '#/api';

import { computed, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';

import { useVbenForm } from '#/adapter/form';
import { createLanguage, updateLanguage } from '#/api';
import { $t } from '#/locales';

import { useLanguageFormSchema } from '../data';

const emit = defineEmits<{ success: [] }>();

const formData = ref<SystemLanguageApi.Language>();
const isEdit = computed(() => Boolean(formData.value?.langCode));

const [Form, formApi] = useVbenForm({
  commonConfig: { labelWidth: 'auto' },
  schema: useLanguageFormSchema(false),
  showDefaultActions: false,
});

function nullable(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : null;
}

const [Modal, modalApi] = useVbenModal<null | SystemLanguageApi.Language>({
  async onConfirm() {
    const { valid } = await formApi.validate();
    if (!valid) {
      return;
    }

    const values = await formApi.getValues();
    const payload: SystemLanguageApi.LanguageInput = {
      dayjsLocale: nullable(values.dayjsLocale),
      direction: values.direction,
      displayOrder: values.displayOrder ?? 0,
      fallbackLang: nullable(values.fallbackLang),
      fflag: values.fflag,
      langCode: values.langCode,
      langName: values.langName,
      nativeName: values.nativeName,
      remark: nullable(values.remark),
    };

    modalApi.lock();
    try {
      if (formData.value?.langCode) {
        await updateLanguage(formData.value.langCode, payload);
      } else {
        await createLanguage(payload);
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

    const data = modalApi.getData();
    formData.value = data?.langCode ? data : undefined;
    formApi.setState({
      schema: useLanguageFormSchema(Boolean(data?.langCode), data?.langCode),
    });
    formApi.reset();

    if (data?.langCode) {
      formApi.setValues({
        ...data,
        fflag: data.fflag ?? 'Y',
      });
    }
  },
});

defineExpose({ modalApi });
</script>

<template>
  <Modal
    class="w-full max-w-[560px]"
    :title="
      isEdit
        ? $t('ui.actionTitle.edit', [$t('system.language.name')])
        : $t('ui.actionTitle.create', [$t('system.language.name')])
    "
  >
    <Form class="mx-4" />
  </Modal>
</template>
