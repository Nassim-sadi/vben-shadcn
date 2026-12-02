<script lang="ts" setup>
import type { Recordable } from '@vben/types';

import type {
  OnActionClickParams,
  VxeTableGridOptions,
} from '#/adapter/vxe-table';
import type { SystemTranslationApi } from '#/api';

import { ref } from 'vue';

import { useAccess } from '@vben/access';
import { Page } from '@vben/common-ui';
import { toast } from 'vue-sonner';

import { confirm as vbenConfirm } from '@vben-core/popup-ui';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  clearI18nCache,
  getTranslationMatrix,
  saveTranslationMatrix,
} from '#/api';
import { ResetColumnWidthButton } from '#/components/ui/app';
import { $t } from '#/locales';

import {
  useRuntimeMatrixLanguages,
  useTranslationMatrixColumns,
  useTranslationMatrixFormSchema,
} from './data';

type MatrixRow = SystemTranslationApi.MatrixItem;

const { hasAccessByCodes } = useAccess();
const canEdit = () => hasAccessByCodes(['SystemTranslation:edit']);

const languages = ref(useRuntimeMatrixLanguages());
const columnsFactory = () =>
  useTranslationMatrixColumns(languages.value, onActionClick, canEdit);

function sameLanguages(
  left: SystemTranslationApi.MatrixLanguage[],
  right: SystemTranslationApi.MatrixLanguage[],
) {
  return (
    left.length === right.length &&
    left.every((language, index) => language.code === right[index]?.code)
  );
}

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions: {
    collapsed: false,
    showCollapseButton: false,
    schema: useTranslationMatrixFormSchema(languages.value),
    submitOnChange: true,
  },
  gridOptions: {
    columns: columnsFactory(),
    height: 'auto',
    keepSource: true,
    pagerConfig: { enabled: true },
    proxyConfig: {
      ajax: {
        query: async ({ page }, formValues: Recordable<any>) => {
          const result = await getTranslationMatrix({
            page: page.currentPage,
            pageSize: page.pageSize,
            ...formValues,
          });

          if (!sameLanguages(languages.value, result.languages ?? [])) {
            languages.value = result.languages ?? [];
            gridApi.setGridOptions({ columns: columnsFactory() });
          }

          return result;
        },
      },
    },
    rowConfig: {
      keyField: 'translationKey',
    },
    toolbarConfig: {
      custom: true,
      export: false,
      refresh: true,
      search: true,
      zoom: true,
    },
  } as VxeTableGridOptions<MatrixRow>,
});

function toMatrixPayload(row: MatrixRow) {
  const values: Record<string, null | string> = {};
  const versions: Record<string, string> = {};

  for (const language of languages.value) {
    const cell = row.cells?.[language.code];
    const value = cell?.value ?? '';
    values[language.code] = value.trim() ? value : null;
    if (cell?.version) {
      versions[language.code] = cell.version;
    }
  }

  return { translationKey: row.translationKey, values, versions };
}

function matrixErrorMessage(error: unknown) {
  const result = (error as any)?.response?.data?.data as
    | SystemTranslationApi.MatrixSaveResult
    | undefined;
  if (result?.conflicts?.length) {
    return $t('system.translation.conflict');
  }
  const first = result?.errors ? Object.values(result.errors)[0] : undefined;
  return first || (error instanceof Error ? error.message : '');
}

async function saveRow(row: MatrixRow) {
  try {
    const result = await saveTranslationMatrix(toMatrixPayload(row));
    if (result?.conflicts?.length) {
      toast.error($t('system.translation.conflict'));
      return;
    }
    const firstError = result?.errors
      ? Object.values(result.errors)[0]
      : undefined;
    if (firstError) {
      toast.error(firstError);
      return;
    }

    clearI18nCache();
    toast.success($t('system.translation.saved'));
    // Remove immediate grid reload to preserve unsaved changes in other rows
  } catch (error) {
    const message = matrixErrorMessage(error);
    if (message) {
      toast.error(message);
    }
  }
}

async function resetRow(row: MatrixRow) {
  try {
    await vbenConfirm({
      content: $t('system.translation.resetHint'),
      title: $t('system.translation.resetRow'),
    });
  } catch {
    return;
  }

  const values = Object.fromEntries(
    languages.value.map((language) => [language.code, null]),
  );
  const versions = Object.fromEntries(
    languages.value
      .map((language) => [
        language.code,
        row.cells?.[language.code]?.version,
      ])
      .filter((entry): entry is [string, string] => Boolean(entry[1])),
  );

  try {
    await saveTranslationMatrix({
      translationKey: row.translationKey,
      values,
      versions,
    });
    clearI18nCache();
    toast.success($t('system.translation.saved'));
    await gridApi.query();
  } catch (error) {
    const message = matrixErrorMessage(error);
    if (message) {
      toast.error(message);
    }
  }
}

function onActionClick({ code, row }: OnActionClickParams<MatrixRow>) {
  if (code === 'save') {
    void saveRow(row);
  } else if (code === 'reset') {
    void resetRow(row);
  }
}
</script>

<template>
  <Page auto-content-height>
    <Grid :table-title="$t('system.translation.matrix')">
      <template #toolbar-tools>
        <ResetColumnWidthButton
          :columns-factory="columnsFactory"
          :grid-api="gridApi"
        />
      </template>
    </Grid>
  </Page>
</template>
