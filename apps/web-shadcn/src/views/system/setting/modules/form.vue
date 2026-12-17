<script lang="ts" setup>
import type { SystemSettingApi } from '#/api';

import { computed, ref, watch } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { preferences } from '@vben/preferences';

import { useVbenForm } from '#/adapter/form';
import { updateSetting, uploadSettingImage } from '#/api';
import { $t } from '#/locales';

import { useSettingFormSchema } from '../data';

const emit = defineEmits<{ success: [] }>();

const formData = ref<SystemSettingApi.Setting>();
const imagePreview = ref('');
const uploadBusy = ref(false);
const isImageSetting = computed(() => formData.value?.settingType === 'image');

const [Form, formApi] = useVbenForm({
  commonConfig: { labelWidth: 'auto' },
  schema: useSettingFormSchema(),
  showDefaultActions: false,
});

watch(
  () => preferences.app.locale,
  () => formApi.updateSchema(useSettingFormSchema()),
);

const [Modal, modalApi] = useVbenModal<null | SystemSettingApi.Setting>({
  async onConfirm() {
    const { valid } = await formApi.validate();
    if (!valid || !formData.value?.settingKey) {
      return;
    }

    const values = await formApi.getValues();

    modalApi.lock();
    try {
      await updateSetting(formData.value.settingKey, values.settingValue ?? '');
      modalApi.close();
      emit('success');
    } finally {
      modalApi.lock(false);
    }
  },
  onOpenChange(isOpen) {
    if (!isOpen) {
      return;
    }

    const data = modalApi.getData();
    formData.value = data ?? undefined;
    imagePreview.value = data?.settingValue ?? '';
    formApi.reset();

    if (data) {
      formApi.setValues({
        description: data.description ?? '',
        settingKey: data.settingKey,
        settingValue: data.settingValue,
      });
    }
  },
});

async function handleImageChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  const settingKey = formData.value?.settingKey;
  if (!file || !settingKey) return;

  uploadBusy.value = true;
  try {
    const result = await uploadSettingImage(settingKey, file);
    imagePreview.value = result.url;
    await formApi.setValues({ settingValue: result.url });
  } finally {
    uploadBusy.value = false;
    input.value = '';
  }
}

defineExpose({ modalApi });
</script>

<template>
  <Modal class="w-full max-w-[480px]" :title="$t('ui.actionTitle.edit', [$t('system.setting.name')])">
    <Form class="mx-4" />
    <div v-if="isImageSetting" class="mx-4 mb-4 space-y-3">
      <div class="flex items-center gap-3">
        <div
          class="bg-muted flex size-20 items-center justify-center overflow-hidden rounded-md border"
        >
          <img
            v-if="imagePreview"
            :src="imagePreview"
            :alt="$t('system.setting.imagePreview')"
            class="size-full object-contain"
          />
          <span v-else class="text-muted-foreground text-xs">{{
            $t('common.noData')
          }}</span>
        </div>
        <label
          class="inline-flex"
          :class="
            uploadBusy ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
          "
        >
          <input
            accept="image/png,image/jpeg,image/webp"
            class="sr-only"
            :disabled="uploadBusy"
            type="file"
            @change="handleImageChange"
          />
          <span
            class="border-input bg-background hover:bg-accent hover:text-accent-foreground inline-flex h-9 items-center rounded-md border px-3 text-sm shadow-sm"
          >
            {{ $t('system.setting.uploadImage') }}
          </span>
        </label>
      </div>
      <p class="text-muted-foreground text-xs">
        {{ $t('system.setting.imageUploadHint') }}
      </p>
    </div>
  </Modal>
</template>
