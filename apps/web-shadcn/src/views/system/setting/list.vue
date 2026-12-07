<script lang="ts" setup>
import type { SystemSettingApi } from '#/api';

import { computed, onMounted, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';

import { Page, VbenButton } from '@vben/common-ui';

import { getSettingList, updateSetting, uploadSettingImage } from '#/api';
import { applyBrandingSettings } from '#/branding';
import { $t } from '#/locales';

const SETTING_LABEL_KEYS: Record<string, string> = {
  'app.title': 'system.setting.appTitle',
  'app.logo': 'system.setting.appLogo',
  'app.loginImage': 'system.setting.appLoginImage',
  'app.loginTitle': 'system.setting.appLoginTitle',
  'app.loginDescription': 'system.setting.appLoginDescription',
  'app.copyright.companyName': 'system.setting.copyrightCompanyName',
  'app.copyright.companySiteLink': 'system.setting.copyrightCompanySiteLink',
  'app.copyright.date': 'system.setting.copyrightDate',
  'app.copyright.enable': 'system.setting.copyrightEnable',
  'app.copyright.icp': 'system.setting.copyrightIcp',
  'app.copyright.icpLink': 'system.setting.copyrightIcpLink',
};

const GROUPS: Array<{ key: string; keys: string[]; titleKey: string }> = [
  {
    key: 'branding',
    titleKey: 'system.setting.groupBranding',
    keys: ['app.title', 'app.logo'],
  },
  {
    key: 'login',
    titleKey: 'system.setting.groupLogin',
    keys: ['app.loginImage', 'app.loginTitle', 'app.loginDescription'],
  },
  {
    key: 'copyright',
    titleKey: 'system.setting.groupCopyright',
    keys: [
      'app.copyright.companyName',
      'app.copyright.companySiteLink',
      'app.copyright.date',
      'app.copyright.enable',
      'app.copyright.icp',
      'app.copyright.icpLink',
    ],
  },
];

const FIELD_WIDTH_CLASS: Record<string, string> = {
  'app.title': 'max-w-md',
  'app.loginTitle': 'max-w-md',
  'app.copyright.companyName': 'max-w-md',
  'app.copyright.date': 'max-w-xs',
  'app.copyright.enable': 'max-w-xs',
  'app.copyright.icp': 'max-w-sm',
  'app.copyright.companySiteLink': 'max-w-xl',
  'app.copyright.icpLink': 'max-w-xl',
  'app.loginDescription': 'max-w-xl',
};

const settings = ref<SystemSettingApi.Setting[]>([]);
const values = reactive<Record<string, string>>({});
const previews = reactive<Record<string, string>>({});
const originals = reactive<Record<string, string>>({});
const uploading = reactive<Record<string, boolean>>({});
const saving = ref(false);
const loading = ref(false);

const hasChanges = computed(() =>
  settings.value.some((row) => (values[row.settingKey] ?? '') !== (originals[row.settingKey] ?? '')),
);

const hasUploading = computed(() => Object.values(uploading).some(Boolean));

const groupedSettings = computed(() => {
  const byKey = new Map(settings.value.map((row) => [row.settingKey, row]));
  const used = new Set<string>();
  const groups = GROUPS.map((group) => {
    const rows = group.keys
      .map((key) => byKey.get(key))
      .filter((row): row is SystemSettingApi.Setting => Boolean(row));
    for (const row of rows) used.add(row.settingKey);
    return { ...group, rows };
  }).filter((group) => group.rows.length > 0);

  const rest = settings.value.filter((row) => !used.has(row.settingKey));
  if (rest.length > 0) {
    groups.push({ key: 'other', titleKey: 'system.setting.title', keys: [], rows: rest });
  }
  return groups;
});

function labelOf(row: SystemSettingApi.Setting) {
  const key = SETTING_LABEL_KEYS[row.settingKey];
  if (key) return $t(key);
  return row.description || row.settingKey;
}

function fieldWidthClass(row: SystemSettingApi.Setting) {
  return FIELD_WIDTH_CLASS[row.settingKey] || 'max-w-xl';
}

function isDirty(row: SystemSettingApi.Setting) {
  return (values[row.settingKey] ?? '') !== (originals[row.settingKey] ?? '');
}

async function load() {
  loading.value = true;
  try {
    const rows = await getSettingList();
    settings.value = [...rows].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    for (const row of rows) {
      const value = row.settingValue ?? '';
      values[row.settingKey] = value;
      originals[row.settingKey] = value;
      previews[row.settingKey] = value;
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

function resetRow(row: SystemSettingApi.Setting) {
  const original = originals[row.settingKey] ?? '';
  values[row.settingKey] = original;
  previews[row.settingKey] = original;
}

async function onSave() {
  if (!hasChanges.value || saving.value) return;
  saving.value = true;
  try {
    const changed = settings.value.filter((row) => isDirty(row));
    for (const row of changed) {
      const value = values[row.settingKey] ?? '';
      const updated = await updateSetting(row.settingKey, value);
      const next = updated?.settingValue ?? value;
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
  <Page auto-content-height>
    <div class="mx-auto w-full max-w-5xl">
      <div class="bg-card rounded-lg border">
        <div class="bg-card sticky top-0 z-10 flex items-center justify-between gap-4 rounded-t-lg border-b px-6 py-4">
          <div>
            <h2 class="text-base font-semibold">{{ $t('system.setting.title') }}</h2>
            <p class="text-muted-foreground mt-1 text-sm">
              {{ $t('system.setting.list') }}
            </p>
          </div>
          <div class="flex items-center gap-2">
            <VbenButton
              :disabled="!hasChanges || saving || loading || hasUploading"
              :loading="saving"
              @click="onSave"
            >
              {{ $t('common.save') }}
            </VbenButton>
          </div>
        </div>

        <div v-if="loading" class="text-muted-foreground px-6 py-10 text-sm">
          {{ $t('common.loadingMenu') }}
        </div>

        <div v-else class="divide-y">
          <section v-for="group in groupedSettings" :key="group.key" class="px-6 py-5">
            <div class="mb-4">
              <h3 class="text-sm font-semibold">{{ $t(group.titleKey) }}</h3>
            </div>

            <div class="space-y-5">
              <div
                v-for="row in group.rows"
                :key="row.settingKey"
                class="grid gap-3 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start"
              >
                <div class="space-y-1">
                  <div class="flex items-center gap-2">
                    <label class="text-sm font-medium" :for="`setting-${row.settingKey}`">
                      {{ labelOf(row) }}
                    </label>
                    <span
                      v-if="isDirty(row)"
                      class="bg-primary inline-block size-1.5 rounded-full"
                      :title="$t('common.edit')"
                    />
                  </div>
                  <div class="text-muted-foreground break-all text-xs">{{ row.settingKey }}</div>
                </div>

                <div class="min-w-0 space-y-2">
                  <div v-if="row.settingType === 'image'" class="flex flex-wrap items-start gap-4">
                    <div
                      class="bg-muted flex h-24 w-40 shrink-0 items-center justify-center overflow-hidden rounded-md border"
                    >
                      <img
                        v-if="previews[row.settingKey]"
                        :src="previews[row.settingKey]"
                        :alt="$t('system.setting.imagePreview')"
                        class="size-full object-contain"
                      />
                      <span v-else class="text-muted-foreground text-xs">
                        {{ $t('common.noData') }}
                      </span>
                    </div>

                    <div class="space-y-2">
                      <div class="flex flex-wrap items-center gap-2">
                        <label
                          class="inline-flex"
                          :class="uploading[row.settingKey] ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'"
                        >
                          <input
                            accept="image/png,image/jpeg,image/webp"
                            class="sr-only"
                            :disabled="uploading[row.settingKey] || saving"
                            type="file"
                            @change="onImageChange(row.settingKey, $event)"
                          />
                          <span
                            class="border-input bg-background hover:bg-accent hover:text-accent-foreground inline-flex h-9 items-center rounded-md border px-3 text-sm shadow-sm"
                          >
                            {{ $t('system.setting.uploadImage') }}
                          </span>
                        </label>
                        <button
                          v-if="isDirty(row)"
                          class="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
                          type="button"
                          @click="resetRow(row)"
                        >
                          {{ $t('common.cancel') }}
                        </button>
                      </div>
                      <p class="text-muted-foreground text-xs">
                        {{ $t('system.setting.imageUploadHint') }}
                      </p>
                    </div>
                  </div>

                  <div v-else class="space-y-2">
                    <div class="flex items-start gap-2">
                      <input
                        :id="`setting-${row.settingKey}`"
                        v-model="values[row.settingKey]"
                        class="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-[3px]"
                        :class="fieldWidthClass(row)"
                        :placeholder="$t('system.setting.valuePlaceholder')"
                      />
                      <button
                        v-if="isDirty(row)"
                        class="text-muted-foreground hover:text-foreground mt-2 shrink-0 text-sm underline-offset-4 hover:underline"
                        type="button"
                        @click="resetRow(row)"
                      >
                        {{ $t('common.cancel') }}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  </Page>
</template>
