<script setup lang="ts">
import type { VbenFormSchema } from '#/adapter/form';

import { computed } from 'vue';
import { toast } from 'vue-sonner';

import { ProfilePasswordSetting, z } from '@vben/common-ui';

import { useAuthStore } from '#/store';
import { $t } from '#/locales';

const authStore = useAuthStore();

const formSchema = computed((): VbenFormSchema[] => [
  {
    fieldName: 'oldPassword',
    label: $t('page.auth.currentPassword'),
    component: 'VbenInputPassword',
    componentProps: {
      placeholder: $t('page.auth.currentPassword'),
    },
  },
  {
    fieldName: 'newPassword',
    label: $t('page.auth.newPassword'),
    component: 'VbenInputPassword',
    componentProps: {
      passwordStrength: true,
      placeholder: $t('page.auth.newPassword'),
    },
    rules: z
      .string()
      .min(8, { message: $t('page.auth.passwordMinLength') })
      .refine((value) => value !== '123', {
        message: $t('page.auth.passwordCannotBeDefault'),
      }),
  },
  {
    fieldName: 'confirmPassword',
    label: $t('page.auth.confirmNewPassword'),
    component: 'VbenInputPassword',
    componentProps: {
      placeholder: $t('page.auth.confirmNewPassword'),
    },
    dependencies: {
      rules(values) {
        return z
          .string()
          .min(1, { message: $t('page.auth.confirmNewPassword') })
          .refine((value) => value === values.newPassword, {
            message: $t('page.auth.passwordMismatch'),
          });
      },
      triggerFields: ['newPassword'],
    },
  },
]);

async function handleSubmit(values: Record<string, any>) {
  await authStore.changePassword({
    confirmPassword: values.confirmPassword,
    currentPassword: values.oldPassword,
    newPassword: values.newPassword,
  });
  toast.success($t('ui.actionMessage.operationSuccess'));
}
</script>

<template>
  <ProfilePasswordSetting
    class="w-1/3"
    :form-schema="formSchema"
    @submit="handleSubmit"
  />
</template>
