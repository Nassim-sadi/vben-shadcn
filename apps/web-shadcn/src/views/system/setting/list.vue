<script lang="ts" setup>
import type {
  OnActionClickParams,
  VxeTableGridOptions,
} from '#/adapter/vxe-table';
import type { SystemSettingApi } from '#/api';

import { watch } from 'vue';
import { toast } from 'vue-sonner';

import { Page, useVbenModal } from '@vben/common-ui';
import { preferences } from '@vben/preferences';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getSettingList } from '#/api';
import { applyBrandingSettings } from '#/branding';
import { ResetColumnWidthButton } from '#/components/ui/app';
import { $t } from '#/locales';

import { useSettingColumns } from './data';
import Form from './modules/form.vue';

type SettingRow = SystemSettingApi.Setting;

const [FormModal, formModalApi] = useVbenModal({
  connectedComponent: Form,
  destroyOnClose: true,
});

const columnsFactory = () => useSettingColumns(onActionClick);

const [Grid, gridApi] = useVbenVxeGrid({
  gridOptions: {
    columns: columnsFactory(),
    height: 'auto',
    keepSource: true,
    pagerConfig: { enabled: false },
    proxyConfig: {
      ajax: {
        // Pager is disabled, so vxe-table expects a plain row array here.
        query: () => getSettingList(),
      },
    },
    rowConfig: {
      keyField: 'settingKey',
    },
    toolbarConfig: {
      custom: true,
      export: false,
      refresh: true,
      search: false,
      zoom: true,
    },
  } as VxeTableGridOptions<SettingRow>,
});

watch(
  () => preferences.app.locale,
  () => gridApi.setGridOptions({ columns: columnsFactory() }),
);

function refreshGrid() {
  void gridApi.query();
}

function onEdit(row: SettingRow) {
  formModalApi.setData(row).open();
}

async function onSaved() {
  await applyBrandingSettings();
  toast.success($t('system.setting.saved'));
  refreshGrid();
}

function onActionClick({ code, row }: OnActionClickParams<SettingRow>) {
  if (code === 'edit') {
    onEdit(row);
  }
}
</script>

<template>
  <Page auto-content-height>
    <FormModal @success="onSaved" />
    <Grid :table-title="$t('system.setting.list')">
      <template #toolbar-tools>
        <ResetColumnWidthButton
          :columns-factory="columnsFactory"
          :grid-api="gridApi"
        />
      </template>
    </Grid>
  </Page>
</template>
