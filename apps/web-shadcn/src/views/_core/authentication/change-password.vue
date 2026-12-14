<script lang="ts" setup>
import type { VbenFormSchema } from '@vben/common-ui';
import type { Recordable } from '@vben/types';

import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { AuthenticationLogin, z } from '@vben/common-ui';
import { $t } from '@vben/locales';
import { LOGIN_PATH } from '@vben/constants';

import {
  hasLetter,
  hasNumber,
  hasSpecialChar,
  isDisallowedPassword,
  PASSWORD_POLICY,
} from '#/constants/password-policy';
import { useAccessStore } from '@vben/stores';
import { useAuthStore } from '#/store';

defineOptions({ name: 'ChangePassword' });

const authStore = useAuthStore();
const accessStore = useAccessStore();
const route = useRoute();
const router = useRouter();
const loading = ref(false);

const username = computed(() =>
  String(
    route.query.username ??
      sessionStorage.getItem('pendingPasswordChangeUsername') ??
      '',
  ),
);

const formSchema = computed((): VbenFormSchema[] => [
  {
    component: 'VbenInput',
    componentProps: {
      disabled: true,
      placeholder: username.value,
    },
    defaultValue: username.value,
    fieldName: 'username',
    label: $t('authentication.username'),
  },
  {
    component: 'VbenInputPassword',
    componentProps: {
      placeholder: $t('page.auth.currentPassword'),
    },
    fieldName: 'currentPassword',
    label: $t('page.auth.currentPassword'),
    rules: z
      .string()
      .min(1, { message: $t('page.auth.currentPasswordRequired') }),
  },
  {
    component: 'VbenInputPassword',
    componentProps: {
      passwordStrength: true,
      placeholder: $t('page.auth.newPassword'),
    },
    fieldName: 'newPassword',
    label: $t('page.auth.newPassword'),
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
    fieldName: 'confirmPassword',
    label: $t('page.auth.confirmNewPassword'),
  },
]);

async function onSubmit(values: Recordable<any>) {
  loading.value = true;
  try {
    if (accessStore.accessToken) {
      await authStore.changePassword({
        confirmPassword: values.confirmPassword,
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
    } else {
      await authStore.changePasswordAnonymous({
        userCode: username.value,
        confirmPassword: values.confirmPassword,
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
    }
    await router.push(LOGIN_PATH);
  } catch (error) {
    console.error('Password change failed:', error);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <AuthenticationLogin
    :form-schema="formSchema"
    :loading="loading"
    :show-code-login="false"
    :show-forget-password="false"
    :show-qrcode-login="false"
    :show-register="false"
    :show-remember-me="false"
    :show-third-party-login="false"
    :submit-button-text="$t('page.auth.changePassword')"
    :sub-title="$t('page.auth.changePasswordSubtitle')"
    :title="$t('page.auth.changePasswordTitle')"
    @submit="onSubmit"
  />
</template>
