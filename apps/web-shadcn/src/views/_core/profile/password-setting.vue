<script setup lang="ts">
import type { VbenFormSchema } from '#/adapter/form';

import { computed } from 'vue';
import { toast } from 'vue-sonner';

import { ProfilePasswordSetting, z } from '@vben/common-ui';

import {
  hasLetter,
  hasNumber,
  hasSpecialChar,
  isDisallowedPassword,
  PASSWORD_POLICY,
} from '#/constants/password-policy';
import { $t } from '#/locales';
import { useAuthStore } from '#/store';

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
      .min(PASSWORD_POLICY.minLength, {
        message: $t('page.auth.passwordMinLength', {
          min: PASSWORD_POLICY.minLength,
        }),
      })
      .refine((value) => !PASSWORD_POLICY.requireLetter || hasLetter(value), {
        message: $t('page.auth.passwordRequireLetter'),
      })
      .refine((value) => !PASSWORD_POLICY.requireNumber || hasNumber(value), {
        message: $t('page.auth.passwordRequireNumber'),
      })
      .refine(
        (value) => !PASSWORD_POLICY.requireSpecialChar || hasSpecialChar(value),
        {
          message: $t('page.auth.passwordRequireSpecial'),
        },
      )
      .refine((value) => !isDisallowedPassword(value), {
        message: $t('page.auth.passwordCannotBeDefault', {
          value: PASSWORD_POLICY.disallowedPasswords[0] ?? '',
        }),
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
