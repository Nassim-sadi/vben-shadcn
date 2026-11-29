<script lang="ts" setup>
import type { Recordable } from '@vben/types';

import type {
  OnActionClickParams,
  VxeTableGridOptions,
} from '#/adapter/vxe-table';
import type { SystemTranslationApi } from '#/api';

import { toast } from 'vue-sonner';

import { Page, useVbenModal } from '@vben/common-ui';

import { confirm as vbenConfirm } from '@vben-core/popup-ui';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  clearI18nCache,
  getTranslationList,
  updateTranslation,
} from '#/api';
import { ResetColumnWidthButton } from '#/components/ui/app';
import { $t } from '#/locales';

import { useTranslationColumns, useTranslationGridFormSchema } from './data';
import TranslationForm from './modules/translation-form.vue';

type TranslationRow = SystemTranslationApi.Translation;

const [FormModal, formModalApi] = useVbenModal({
  connectedComponent: TranslationForm,
  destroyOnClose: true,
});

const columnsFactory = () => useTranslationColumns(onActionClick);

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions: {
    collapsed: true,
    showCollapseButton: true,
    schema: useTranslationGridFormSchema(),
    submitOnChange: true,
  },
  gridOptions: {
    columns: columnsFactory(),
    height: 'auto',
    keepSource: true,
    pagerConfig: { enabled: true },
    proxyConfig: {
      ajax: {
        query: async ({ page }, formValues: Recordable<any>) =>
          await getTranslationList({
            page: page.currentPage,
            pageSize: page.pageSize,
            ...formValues,
          }),
      },
    },
    rowConfig: {
      keyField: 'id',
    },
    toolbarConfig: {
      custom: true,
      export: false,
      refresh: true,
      search: true,
      zoom: true,
    },
  } as VxeTableGridOptions<TranslationRow>,
});

function refreshGrid() {
  void gridApi.query();
}

function onEdit(row: TranslationRow) {
  formModalApi.setData(row).open();
}

function onSaved() {
  clearI18nCache();
  toast.success($t('system.translation.savedRefresh'));
  refreshGrid();
}

function toInput(row: TranslationRow): SystemTranslationApi.TranslationInput {
  return {
    displayOrder: row.displayOrder ?? 0,
    fflag: row.fflag,
    langCode: row.langCode,
    module: row.module,
    remark: row.remark,
    translationKey: row.translationKey,
    translationValue: row.translationValue,
  };
}

async function onReset(row: TranslationRow) {
  try {
    await vbenConfirm({
      content: $t('system.translation.resetHint'),
      title: $t('system.translation.reset'),
    });
  } catch {
    return;
  }

  try {
    await updateTranslation(row.id, { ...toInput(row), fflag: 'N' });
    onSaved();
  } catch {
    // requestClient surfaces the error toast.
  }
}

function onActionClick({ code, row }: OnActionClickParams<TranslationRow>) {
  if (code === 'edit') {
    onEdit(row);
  } else if (code === 'reset') {
    void onReset(row);
  }
}
</script>

<template>
  <Page auto-content-height>
    <FormModal @success="onSaved" />
    <Grid :table-title="$t('system.translation.list')">
      <template #toolbar-tools>
        <ResetColumnWidthButton
          :columns-factory="columnsFactory"
          :grid-api="gridApi"
        />
      </template>
    </Grid>
  </Page>
</template>
