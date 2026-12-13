<script lang="ts" setup>
import type { Recordable } from '@vben/types';

import type {
  OnActionClickParams,
  VxeTableGridOptions,
} from '#/adapter/vxe-table';
import type { SystemTranslationApi } from '#/api';

import { onMounted, onUnmounted, ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { toast } from 'vue-sonner';

import { useAccess } from '@vben/access';
import { Page, useVbenModal } from '@vben/common-ui';
import { Plus } from '@vben/icons';

import { confirm as vbenConfirm } from '@vben-core/popup-ui';
import { Button } from '@vben-core/shadcn-ui';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  clearI18nCache,
  deleteTranslationKey,
  getTranslationMatrix,
  saveTranslationMatrix,
} from '#/api';
import { useTableFilters } from '#/composables/useTableFilters';
import { $t } from '#/locales';

import {
  useRuntimeMatrixLanguages,
  useTranslationMatrixColumns,
  useTranslationMatrixFormSchema,
} from './data';
import Form from './modules/form.vue';

type MatrixRow = SystemTranslationApi.MatrixItem;

const { hasAccessByCodes } = useAccess();
const canEdit = () => hasAccessByCodes(['SystemTranslation:edit']);

const [FormModal, formModalApi] = useVbenModal({
  connectedComponent: Form,
  destroyOnClose: true,
});

const languages = ref(useRuntimeMatrixLanguages());
const originalCells = ref(new Map<string, string>());
/** Page currently rendered in the grid. Updated only after a successful load. */
const loadedPage: { currentPage: number; pageSize: number } = {
  currentPage: 1,
  pageSize: 20,
};
let lastResult: SystemTranslationApi.MatrixResponse | undefined;
let pageChangeConfirming = false;
const columnsFactory = () =>
  useTranslationMatrixColumns(
    languages.value,
    onActionClick,
    canEdit,
    isRowDirty,
  );

function sameLanguages(
  left: SystemTranslationApi.MatrixLanguage[],
  right: SystemTranslationApi.MatrixLanguage[],
) {
  return (
    left.length === right.length &&
    left.every((language, index) => language.code === right[index]?.code)
  );
}

const { formOptions } = useTableFilters({
  getSchema: () => useTranslationMatrixFormSchema(languages.value),
  collapsed: false,
  showCollapseButton: false,
});

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions,
  gridOptions: {
    columns: columnsFactory(),
    height: 'auto',
    keepSource: true,
    pagerConfig: { enabled: true, pageSize: 20 },
    proxyConfig: {
      ajax: {
        query: async ({ page }, formValues: Recordable<any>) => {
          const pageChanged =
            page.currentPage !== loadedPage.currentPage ||
            page.pageSize !== loadedPage.pageSize;

          if (pageChanged && hasAnyDirtyRows()) {
            // A pager click already updated the pager state. Ask before
            // replacing the grid data so edits are never discarded silently.
            if (pageChangeConfirming) {
              return currentRowsResult();
            }
            pageChangeConfirming = true;
            const confirmed = await confirmDiscardEdits();
            pageChangeConfirming = false;
            if (!confirmed) {
              await gridApi.grid?.setCurrentPage(loadedPage.currentPage);
              await gridApi.grid?.setPageSize(loadedPage.pageSize);
              return currentRowsResult();
            }
          }

          const result = await getTranslationMatrix({
            page: page.currentPage,
            pageSize: page.pageSize,
            ...formValues,
          });

          loadedPage.currentPage = page.currentPage;
          loadedPage.pageSize = page.pageSize;
          lastResult = result;

          if (!sameLanguages(languages.value, result.languages ?? [])) {
            languages.value = result.languages ?? [];
            gridApi.setGridOptions({ columns: columnsFactory() });
          }

          originalCells.value = new Map(
            (result.items ?? []).map((row: MatrixRow) => [
              row.translationKey,
              JSON.stringify(row.cells ?? {}),
            ]),
          );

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
    // Adapter reads this to rebuild the dynamic language columns when the
    // built-in "reset column width" toolbar tool is clicked.
    resetColumnsFactory: columnsFactory,
  } as VxeTableGridOptions<MatrixRow>,
});

function isRowDirty(row: MatrixRow) {
  const original = originalCells.value.get(row.translationKey);
  if (original === undefined) return false;
  return original !== JSON.stringify(row.cells ?? {});
}

function allRows(): MatrixRow[] {
  return (gridApi.grid?.getTableData()?.fullData ?? []) as MatrixRow[];
}

function hasAnyDirtyRows() {
  return allRows().some((row) => isRowDirty(row));
}

/** Keeps the current grid data when a page change is cancelled. */
function currentRowsResult(): SystemTranslationApi.MatrixResponse {
  const items = allRows();
  return {
    items,
    languages: lastResult?.languages ?? languages.value,
    total: lastResult?.total ?? items.length,
  };
}

/** Returns true only when the user confirms discarding unsaved edits. */
async function confirmDiscardEdits() {
  try {
    await vbenConfirm({
      content: $t('system.translation.unsavedConfirm'),
      title: $t('system.translation.unsavedTitle'),
    });
    return true;
  } catch {
    return false;
  }
}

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
    originalCells.value.set(
      row.translationKey,
      JSON.stringify(row.cells ?? {}),
    );
  } catch (error) {
    const message = matrixErrorMessage(error);
    if (message) {
      toast.error(message);
    }
  }
}

async function onDeleteKey(row: MatrixRow) {
  if (row.isSystem) {
    toast.warning($t('system.translation.systemKeyProtected'));
    return;
  }
  try {
    await vbenConfirm({
      content: $t('system.translation.deleteKeyConfirm', [row.translationKey]),
      title: $t('system.translation.deleteKey'),
    });
  } catch {
    return;
  }

  try {
    await deleteTranslationKey(row.translationKey);
    clearI18nCache();
    toast.success($t('system.translation.keyDeleted'));
    await gridApi.query();
  } catch (error) {
    console.error(error);
  }
}

function onActionClick({ code, row }: OnActionClickParams<MatrixRow>) {
  if (code === 'save') {
    void saveRow(row);
  } else if (code === 'deleteKey') {
    void onDeleteKey(row);
  }
}

function onCreate() {
  formModalApi.setData(null).open();
}

onBeforeRouteLeave(() => {
  if (!hasAnyDirtyRows()) return true;
  return confirmDiscardEdits();
});

function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (hasAnyDirtyRows()) {
    event.preventDefault();
    event.returnValue = '';
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload);
});

onUnmounted(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload);
});
</script>

<template>
  <Page auto-content-height>
    <FormModal @success="() => gridApi.query()" />
    <Grid :table-title="$t('system.translation.matrix')">
      <template #toolbar-tools>
        <Button v-if="canEdit()" type="primary" @click="onCreate">
          <Plus class="size-5" />
          {{ $t('system.translation.addKey') }}
        </Button>
      </template>
    </Grid>
  </Page>
</template>
