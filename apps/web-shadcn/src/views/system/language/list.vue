<script lang="ts" setup>
import type {
  OnActionClickParams,
  VxeTableGridOptions,
} from '#/adapter/vxe-table';
import type { SystemLanguageApi } from '#/api';

import { toast } from 'vue-sonner';

import { useAccess } from '@vben/access';
import { Page, useVbenModal } from '@vben/common-ui';
import { Plus } from '@vben/icons';

import { Button } from '@vben-core/shadcn-ui';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  clearI18nCache,
  deleteLanguage,
  getLanguageList,
  setDefaultLanguage,
  updateLanguage,
} from '#/api';
import { $t } from '#/locales';

import { useLanguageColumns } from './data';
import Form from './modules/form.vue';

type LanguageRow = SystemLanguageApi.Language;

const { hasAccessByCodes } = useAccess();

const [FormModal, formModalApi] = useVbenModal({
  connectedComponent: Form,
  destroyOnClose: true,
});

const columnsFactory = () => useLanguageColumns(onActionClick, onStatusChange);

const [Grid, gridApi] = useVbenVxeGrid({
  gridOptions: {
    columns: columnsFactory(),
    height: 'auto',
    keepSource: true,
    pagerConfig: { enabled: false },
    proxyConfig: {
      ajax: {
        // Pager is disabled, so vxe-table expects a plain row array here.
        query: () => getLanguageList(),
      },
    },
    rowConfig: {
      keyField: 'langCode',
    },
    toolbarConfig: {
      custom: true,
      export: false,
      refresh: true,
      search: false,
      zoom: true,
    },
  } as VxeTableGridOptions<LanguageRow>,
});

function refreshGrid() {
  void gridApi.query();
}

function onCreate() {
  formModalApi.setData(null).open();
}

function onEdit(row: LanguageRow) {
  formModalApi.setData(row).open();
}

async function onSetDefault(row: LanguageRow) {
  try {
    await setDefaultLanguage(row.langCode);
    clearI18nCache();
    toast.success($t('system.language.savedRefresh'));
    refreshGrid();
  } catch {
    // requestClient surfaces the error toast.
  }
}

async function onDelete(row: LanguageRow) {
  const ok = window.confirm(
    $t('ui.actionMessage.deleteConfirm', [row.langCode]),
  );
  if (!ok) return;
  try {
    await deleteLanguage(row.langCode);
    clearI18nCache();
    toast.success($t('ui.actionMessage.deleteSuccess', [row.langCode]));
    refreshGrid();
  } catch {
    // requestClient surfaces the error toast.
  }
}

async function onStatusChange(newStatus: 'N' | 'Y', row: LanguageRow) {
  if (row.isDefault && newStatus === 'N') {
    toast.error($t('system.language.defaultCannotDisable'));
    return false;
  }
  const statusLabel =
    newStatus === 'Y' ? $t('common.enabled') : $t('common.disabled');
  const ok = window.confirm(
    $t('ui.actionMessage.updateStatusConfirm', [row.langCode, statusLabel]),
  );
  if (!ok) return false;
  try {
    await updateLanguage(row.langCode, { fflag: newStatus });
    row.fflag = newStatus;
    clearI18nCache();
    toast.success($t('ui.actionMessage.operationSuccess'));
    return true;
  } catch {
    return false;
  }
}

function onSaved() {
  clearI18nCache();
  toast.success($t('system.language.savedRefresh'));
  refreshGrid();
}

function onActionClick({ code, row }: OnActionClickParams<LanguageRow>) {
  if (code === 'edit') {
    onEdit(row);
  } else if (code === 'setDefault') {
    void onSetDefault(row);
  } else if (code === 'delete') {
    void onDelete(row);
  }
}
</script>

<template>
  <Page auto-content-height>
    <FormModal @success="onSaved" />
    <Grid :table-title="$t('system.language.list')">
      <template #toolbar-tools>
        <Button
          v-if="hasAccessByCodes(['SystemLanguage:create'])"
          @click="onCreate"
        >
          <Plus class="size-5" />
          {{ $t('ui.actionTitle.create', [$t('system.language.name')]) }}
        </Button>
      </template>
    </Grid>
  </Page>
</template>
