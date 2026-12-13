<script lang="ts" setup>
import { computed } from 'vue';

import { AuthPageLayout } from '@vben/layouts';
import { preferences } from '@vben/preferences';

import { loginDescription, loginImage, loginTitle } from '#/branding';
import { $t } from '#/locales';

const appName = computed(() => preferences.app.name);
const logo = computed(() => preferences.logo.source);
const pageTitle = computed(
  () => loginTitle.value || $t('authentication.pageTitle'),
);
const pageDescription = computed(
  () => loginDescription.value || $t('authentication.pageDesc'),
);
const clickLogo = () => {};
</script>

<template>
  <AuthPageLayout
    :app-name="appName"
    :click-logo="clickLogo"
    :class="{ 'has-login-image': loginImage }"
    :logo="logo"
    :page-description="pageDescription"
    :page-title="pageTitle"
    :slogan-image="loginImage"
  >
    <!-- Custom toolbar -->
    <!-- <template #toolbar></template> -->
  </AuthPageLayout>
</template>

<style scoped>
:global(.has-login-image .login-background + div > img) {
  flex: none;
  width: min(40vh, 42vw, 26rem);
  height: min(40vh, 42vw, 26rem);
  object-fit: contain;
}
</style>
