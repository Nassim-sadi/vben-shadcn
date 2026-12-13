<script setup lang="ts">
import type { VbenFormSchema } from '#/adapter/form';

import { onBeforeUnmount, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';

import { VbenAvatar, VbenButton } from '@vben/common-ui';
import { preferences } from '@vben/preferences';
import { useUserStore } from '@vben/stores';

import { useVbenForm, z } from '#/adapter/form';
import {
  getUserInfoApi,
  updateUserProfileApi,
  uploadUserAvatarApi,
} from '#/api';
import { $t } from '#/locales';
import { useAuthStore } from '#/store';

const authStore = useAuthStore();
const userStore = useUserStore();
const saving = ref(false);
const fileInputRef = ref<HTMLInputElement>();
const pendingAvatarFile = ref<File | null>(null);
const avatarPreview = ref('');

const genderOptions = [
  { label: $t('page.auth.genderUnknown'), value: 0 },
  { label: $t('page.auth.genderMale'), value: 1 },
  { label: $t('page.auth.genderFemale'), value: 2 },
];

const [Form, formApi] = useVbenForm({
  commonConfig: {
    componentProps: {
      class: 'w-full',
    },
    labelWidth: 100,
  },
  handleSubmit: onSubmit,
  layout: 'horizontal',
  schema: [
    {
      component: 'Input',
      componentProps: { disabled: true },
      fieldName: 'userCode',
      label: $t('page.auth.username'),
    },
    {
      component: 'Input',
      fieldName: 'realName',
      label: $t('page.auth.realName'),
      rules: z
        .string()
        .min(1, {
          message: $t('ui.formRules.required', [$t('page.auth.realName')]),
        }),
    },
    {
      component: 'Input',
      componentProps: {
        maxlength: 20,
        onInput: (e: Event) => {
          const el = e.target as HTMLInputElement;
          el.value = el.value.replaceAll(/\D/g, '');
        },
      },
      fieldName: 'mobile',
      label: $t('page.auth.mobile'),
      rules: z
        .string()
        .regex(/^\d*$/, { message: $t('page.auth.mobileNumbersOnly') })
        .optional(),
    },
    {
      component: 'Select',
      componentProps: {
        options: genderOptions,
      },
      fieldName: 'gender',
      label: $t('page.auth.gender'),
    },
    {
      component: 'Input',
      componentProps: { disabled: true },
      fieldName: 'rolesText',
      label: $t('page.auth.roles'),
    },
  ] as VbenFormSchema[],
  showDefaultActions: false,
  wrapperClass: 'grid-cols-1',
});

async function loadProfile() {
  const data = await getUserInfoApi();
  formApi.setValues({
    userCode: data.username,
    realName: data.realName ?? '',
    mobile: (data as any).mobile ?? '',
    gender: (data as any).gender ?? 0,
    rolesText: (data.roles ?? []).join(', '),
  });
}

async function onSubmit(values: Record<string, any>) {
  saving.value = true;
  try {
    if (pendingAvatarFile.value) {
      const avatarInfo = await uploadUserAvatarApi(pendingAvatarFile.value);
      userStore.setUserInfo(avatarInfo as any);
      pendingAvatarFile.value = null;
      if (avatarPreview.value) {
        URL.revokeObjectURL(avatarPreview.value);
        avatarPreview.value = '';
      }
    }
    const info = await updateUserProfileApi({
      realName: values.realName,
      mobile: values.mobile ?? '',
      gender: Number(values.gender ?? 0),
    });
    userStore.setUserInfo(info as any);
    await authStore.fetchUserInfo().catch(() => {});
    toast.success($t('page.auth.profileUpdated'));
  } catch (error: any) {
    const message =
      error?.response?.data?.message || error?.message || 'Update failed';
    toast.error(message);
  } finally {
    saving.value = false;
  }
}

function triggerAvatarUpload() {
  fileInputRef.value?.click();
}

function onAvatarChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (avatarPreview.value) URL.revokeObjectURL(avatarPreview.value);
  pendingAvatarFile.value = file;
  avatarPreview.value = URL.createObjectURL(file);
}

onBeforeUnmount(() => {
  if (avatarPreview.value) URL.revokeObjectURL(avatarPreview.value);
});

onMounted(loadProfile);
</script>
<template>
  <div class="md:w-full lg:w-2/3 2xl:w-2/5">
    <div class="mb-6 flex items-center gap-4">
      <VbenAvatar
        :src="
          avatarPreview ||
          (userStore.userInfo as any)?.avatar ||
          preferences.app.defaultAvatar
        "
        class="size-16"
      />
      <div class="flex flex-col gap-2">
        <div class="text-sm text-muted-foreground">
          {{ $t('page.auth.avatar') }}
        </div>
        <div>
          <input
            ref="fileInputRef"
            accept="image/png,image/jpeg,image/webp"
            class="hidden"
            type="file"
            @change="onAvatarChange"
          />
          <VbenButton
            size="sm"
            variant="outline"
            :disabled="saving"
            @click="triggerAvatarUpload"
          >
            {{ $t('page.auth.changeAvatar') }}
          </VbenButton>
        </div>
      </div>
    </div>

    <Form />
    <VbenButton
      type="submit"
      class="mt-4"
      :loading="saving"
      @click="() => formApi.submit()"
    >
      {{ $t('page.auth.save') }}
    </VbenButton>
  </div>
</template>
