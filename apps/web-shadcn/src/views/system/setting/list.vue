<script lang="ts" setup>
import type { SystemSettingApi } from '#/api';

import { computed, onMounted, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';

import { Profile, VbenButton } from '@vben/common-ui';

import { Card, Switch } from '@vben-core/shadcn-ui';

import { getSettingList, updateSetting, uploadSettingImage } from '#/api';
import { applyBrandingSettings } from '#/branding';
import { $t } from '#/locales';

const settings = ref<SystemSettingApi.Setting[]>([]);
const values = reactive<Record<string, string>>({});
const previews = reactive<Record<string, string>>({});
const originals = reactive<Record<string, string>>({});
const uploading = reactive<Record<string, boolean>>({});
const saving = ref(false);
const loading = ref(false);

const activeSection = ref('branding');

const SECTIONS = [
  { label: $t('system.setting.groupBranding'), value: 'branding' },
  { label: $t('system.setting.groupLogin'), value: 'login' },
  { label: $t('system.setting.groupCopyright'), value: 'copyright' },
];

function toBoolString(value: unknown) {
  return String(value).trim().toLowerCase() === 'true' ? 'true' : 'false';
}

function normalizeSettingValue(settingKey: string, value: string): string {
  // Boolean settings - convert to 'true'/'false'
  if (settingKey === 'app.copyright.enable') {
    return toBoolString(value);
  }
  // Image settings - trim only
  if (
    settingKey === 'app.logo' ||
    settingKey === 'app.favicon' ||
    settingKey === 'app.loginImage'
  ) {
    return value.trim();
  }
  // Text settings - trim only
  return value.trim();
}

const copyrightEnable = computed({
  get: () => toBoolString(values['app.copyright.enable']) === 'true',
  set: (val: boolean) => {
    values['app.copyright.enable'] = val ? 'true' : 'false';
  },
});

const hasChanges = computed(() =>
  settings.value.some(
    (row) =>
      (values[row.settingKey] ?? '') !== (originals[row.settingKey] ?? ''),
  ),
);

const hasUploading = computed(() => Object.values(uploading).some(Boolean));

function isDirty(row: SystemSettingApi.Setting) {
  return (values[row.settingKey] ?? '') !== (originals[row.settingKey] ?? '');
}

async function load() {
  loading.value = true;
  try {
    const rows = await getSettingList();
    settings.value = [...rows].sort(
      (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
    );
    for (const row of rows) {
      const normalized = normalizeSettingValue(
        row.settingKey,
        row.settingValue,
      );
      values[row.settingKey] = normalized;
      originals[row.settingKey] = normalized;
      previews[row.settingKey] = normalized;
    }
  } finally {
    loading.value = false;
  }
}

async function onImageChange(settingKey: string, event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  uploading[settingKey] = true;
  try {
    const result = await uploadSettingImage(settingKey, file);
    values[settingKey] = result.url;
    previews[settingKey] = result.url;
    toast.success($t('system.setting.uploadImage'));
  } catch {
    // requestClient surfaces the error toast.
  } finally {
    uploading[settingKey] = false;
  }
}

async function onSave() {
  if (!hasChanges.value || saving.value) return;
  saving.value = true;
  try {
    const changed = settings.value.filter((row) => isDirty(row));
    for (const row of changed) {
      const value = normalizeSettingValue(
        row.settingKey,
        values[row.settingKey] ?? '',
      );
      const updated = await updateSetting(row.settingKey, value);
      const next = normalizeSettingValue(
        row.settingKey,
        updated?.settingValue ?? value,
      );
      values[row.settingKey] = next;
      originals[row.settingKey] = next;
      previews[row.settingKey] = next;
    }
    await applyBrandingSettings();
    toast.success($t('system.setting.saved'));
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <Profile
    v-model:model-value="activeSection"
    :title="$t('system.setting.title')"
    :user-info="null"
    :tabs="SECTIONS"
  >
    <template #content>
      <div class="space-y-6">
        <!-- ============ Branding ============ -->
        <Card v-if="activeSection === 'branding'" class="space-y-6 p-6">
          <div class="space-y-1.5">
            <h3 class="text-sm font-semibold">
              {{ $t('system.setting.groupBranding') }}
            </h3>
            <p class="text-muted-foreground text-sm">
              {{ $t('system.setting.brandingDesc') }}
            </p>
          </div>

          <!-- Application title -->
          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-3">
              <label for="setting-app.title" class="text-sm font-medium">
                {{ $t('system.setting.appTitle') }}
              </label>
            </div>
            <input
              id="setting-app.title"
              v-model="values['app.title']"
              :placeholder="$t('system.setting.valuePlaceholder')"
              class="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full max-w-md rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
            />
            <p class="text-muted-foreground text-xs">
              {{ $t('system.setting.appTitleDesc') }}
            </p>
          </div>

          <!-- Logo -->
          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-3">
              <span class="text-sm font-medium">{{
                $t('system.setting.appLogo')
              }}</span>
            </div>
            <div class="flex flex-wrap items-center gap-4">
              <div
                class="bg-muted flex h-20 w-32 shrink-0 items-center justify-center overflow-hidden rounded-md border"
              >
                <img
                  v-if="previews['app.logo']"
                  :src="previews['app.logo']"
                  :alt="$t('system.setting.imagePreview')"
                  class="size-full object-contain"
                />
                <span v-else class="text-muted-foreground text-xs">
                  {{ $t('common.noData') }}
                </span>
              </div>
              <div class="space-y-1.5">
                <label
                  class="inline-flex"
                  :class="
                    uploading['app.logo']
                      ? 'cursor-not-allowed opacity-50'
                      : 'cursor-pointer'
                  "
                >
                  <input
                    accept="image/png,image/jpeg,image/webp"
                    class="sr-only"
                    :disabled="uploading['app.logo'] || saving"
                    type="file"
                    @change="onImageChange('app.logo', $event)"
                  />
                  <span
                    class="border-input bg-background hover:bg-accent hover:text-accent-foreground inline-flex h-9 items-center rounded-md border px-3 text-sm shadow-sm"
                  >
                    {{ $t('system.setting.uploadImage') }}
                  </span>
                </label>
                <p class="text-muted-foreground text-xs">
                  {{ $t('system.setting.imageUploadHint') }}
                </p>
              </div>
            </div>
          </div>

          <!-- Favicon -->
          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-3">
              <span class="text-sm font-medium">{{
                $t('system.setting.appFavicon')
              }}</span>
            </div>
            <div class="flex flex-wrap items-center gap-4">
              <div
                class="bg-muted flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border"
              >
                <img
                  v-if="previews['app.favicon']"
                  :src="previews['app.favicon']"
                  :alt="$t('system.setting.imagePreview')"
                  class="size-full object-contain"
                />
                <span v-else class="text-muted-foreground text-xs">
                  {{ $t('common.noData') }}
                </span>
              </div>
              <div class="space-y-1.5">
                <label
                  class="inline-flex"
                  :class="
                    uploading['app.favicon']
                      ? 'cursor-not-allowed opacity-50'
                      : 'cursor-pointer'
                  "
                >
                  <input
                    accept="image/png,image/jpeg,image/webp"
                    class="sr-only"
                    :disabled="uploading['app.favicon'] || saving"
                    type="file"
                    @change="onImageChange('app.favicon', $event)"
                  />
                  <span
                    class="border-input bg-background hover:bg-accent hover:text-accent-foreground inline-flex h-9 items-center rounded-md border px-3 text-sm shadow-sm"
                  >
                    {{ $t('system.setting.uploadImage') }}
                  </span>
                </label>
                <p class="text-muted-foreground text-xs">
                  {{ $t('system.setting.imageUploadHint') }}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <!-- ============ Login page ============ -->
        <Card v-if="activeSection === 'login'" class="space-y-6 p-6">
          <div class="space-y-1.5">
            <h3 class="text-sm font-semibold">
              {{ $t('system.setting.groupLogin') }}
            </h3>
            <p class="text-muted-foreground text-sm">
              {{ $t('system.setting.loginDesc') }}
            </p>
          </div>

          <!-- Login image -->
          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-3">
              <span class="text-sm font-medium">{{
                $t('system.setting.appLoginImage')
              }}</span>
            </div>
            <div class="flex flex-wrap items-center gap-4">
              <div
                class="bg-muted flex aspect-video w-56 shrink-0 items-center justify-center overflow-hidden rounded-md border"
              >
                <img
                  v-if="previews['app.loginImage']"
                  :src="previews['app.loginImage']"
                  :alt="$t('system.setting.imagePreview')"
                  class="size-full object-contain"
                />
                <span v-else class="text-muted-foreground text-xs">
                  {{ $t('common.noData') }}
                </span>
              </div>
              <div class="space-y-1.5">
                <label
                  class="inline-flex"
                  :class="
                    uploading['app.loginImage']
                      ? 'cursor-not-allowed opacity-50'
                      : 'cursor-pointer'
                  "
                >
                  <input
                    accept="image/png,image/jpeg,image/webp"
                    class="sr-only"
                    :disabled="uploading['app.loginImage'] || saving"
                    type="file"
                    @change="onImageChange('app.loginImage', $event)"
                  />
                  <span
                    class="border-input bg-background hover:bg-accent hover:text-accent-foreground inline-flex h-9 items-center rounded-md border px-3 text-sm shadow-sm"
                  >
                    {{ $t('system.setting.uploadImage') }}
                  </span>
                </label>
                <p class="text-muted-foreground text-xs">
                  {{ $t('system.setting.imageUploadHint') }}
                </p>
              </div>
            </div>
          </div>

          <!-- Title -->
          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-3">
              <label for="setting-app.loginTitle" class="text-sm font-medium">
                {{ $t('system.setting.appLoginTitle') }}
              </label>
            </div>
            <input
              id="setting-app.loginTitle"
              v-model="values['app.loginTitle']"
              :placeholder="$t('system.setting.valuePlaceholder')"
              class="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full max-w-md rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
            />
            <p class="text-muted-foreground text-xs">
              {{ $t('system.setting.appLoginTitleDesc') }}
            </p>
          </div>

          <!-- Description -->
          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-3">
              <label
                for="setting-app.loginDescription"
                class="text-sm font-medium"
              >
                {{ $t('system.setting.appLoginDescription') }}
              </label>
            </div>
            <input
              id="setting-app.loginDescription"
              v-model="values['app.loginDescription']"
              :placeholder="$t('system.setting.valuePlaceholder')"
              class="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
            />
            <p class="text-muted-foreground text-xs">
              {{ $t('system.setting.appLoginDescriptionDesc') }}
            </p>
          </div>
        </Card>

        <!-- ============ Copyright ============ -->
        <Card v-if="activeSection === 'copyright'" class="space-y-6 p-6">
          <div class="space-y-1.5">
            <h3 class="text-sm font-semibold">
              {{ $t('system.setting.groupCopyright') }}
            </h3>
            <p class="text-muted-foreground text-sm">
              {{ $t('system.setting.copyrightDesc') }}
            </p>
          </div>

          <!-- Show copyright: switch -->
          <div
            class="flex items-center justify-between gap-4 rounded-md border p-4"
          >
            <div class="space-y-0.5">
              <label
                id="setting-app.copyright.enable-label"
                class="text-sm font-medium"
              >
                {{ $t('system.setting.copyrightEnable') }}
              </label>
              <p class="text-muted-foreground text-xs">
                {{ $t('system.setting.copyrightEnableDesc') }}
              </p>
            </div>
            <Switch
              v-model="copyrightEnable"
              :disabled="saving"
              id="setting-app.copyright.enable"
              aria-labelledby="setting-app.copyright.enable-label"
            />
          </div>

          <!-- Company + website side by side -->
          <div class="grid gap-6 md:grid-cols-2">
            <div class="space-y-1.5">
              <div class="flex items-baseline justify-between gap-3">
                <label
                  for="setting-app.copyright.companyName"
                  class="text-sm font-medium"
                >
                  {{ $t('system.setting.copyrightCompanyName') }}
                </label>
              </div>
              <input
                id="setting-app.copyright.companyName"
                v-model="values['app.copyright.companyName']"
                :placeholder="$t('system.setting.valuePlaceholder')"
                class="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
              />
            </div>

            <div class="space-y-1.5">
              <div class="flex items-baseline justify-between gap-3">
                <label
                  for="setting-app.copyright.companySiteLink"
                  class="text-sm font-medium"
                >
                  {{ $t('system.setting.copyrightCompanySiteLink') }}
                </label>
              </div>
              <input
                id="setting-app.copyright.companySiteLink"
                type="url"
                v-model="values['app.copyright.companySiteLink']"
                :placeholder="$t('system.setting.valuePlaceholder')"
                class="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
              />
            </div>
          </div>

          <!-- Date + registration number side by side -->
          <div class="grid gap-6 md:grid-cols-2">
            <div class="space-y-1.5">
              <div class="flex items-baseline justify-between gap-3">
                <label
                  for="setting-app.copyright.date"
                  class="text-sm font-medium"
                >
                  {{ $t('system.setting.copyrightDate') }}
                </label>
              </div>
              <input
                id="setting-app.copyright.date"
                v-model="values['app.copyright.date']"
                :placeholder="$t('system.setting.valuePlaceholder')"
                class="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full max-w-[10rem] rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
              />
            </div>

            <div class="space-y-1.5">
              <div class="flex items-baseline justify-between gap-3">
                <label
                  for="setting-app.copyright.icp"
                  class="text-sm font-medium"
                >
                  {{ $t('system.setting.copyrightIcp') }}
                </label>
              </div>
              <input
                id="setting-app.copyright.icp"
                v-model="values['app.copyright.icp']"
                :placeholder="$t('system.setting.valuePlaceholder')"
                class="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
              />
            </div>
          </div>

          <!-- Registration link -->
          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-3">
              <label
                for="setting-app.copyright.icpLink"
                class="text-sm font-medium"
              >
                {{ $t('system.setting.copyrightIcpLink') }}
              </label>
            </div>
            <input
              id="setting-app.copyright.icpLink"
              type="url"
              v-model="values['app.copyright.icpLink']"
              :placeholder="$t('system.setting.valuePlaceholder')"
              class="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
            />
            <p class="text-muted-foreground text-xs">
              {{ $t('system.setting.copyrightIcpLinkDesc') }}
            </p>
          </div>
        </Card>

        <div class="flex justify-end pt-2">
          <VbenButton
            :disabled="!hasChanges || saving || loading || hasUploading"
            :loading="saving"
            @click="onSave"
          >
            {{ $t('common.save') }}
          </VbenButton>
        </div>
      </div>
    </template>
  </Profile>
</template>

<style scoped>
:deep([data-slot='card']) {
  gap: 0 !important;
}
</style>
