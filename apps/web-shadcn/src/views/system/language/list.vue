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
  getLanguageList,
  setDefaultLanguage,
} from '#/api';
import { ResetColumnWidthButton } from '#/components/ui/app';
import { $t } from '#/locales';

import { useLanguageColumns } from './data';
import Form from './modules/form.vue';

type LanguageRow = SystemLanguageApi.Language;

const { hasAccessByCodes } = useAccess();

const [FormModal, formModalApi] = useVbenModal({
  connectedComponent: Form,
  destroyOnClose: true,
});

const columnsFactory = () => useLanguageColumns(onActionClick);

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
        <ResetColumnWidthButton
          :columns-factory="columnsFactory"
          :grid-api="gridApi"
        />
      </template>
    </Grid>
  </Page>
</template>
