<script lang="ts" setup>
import type { VxeTableGridOptions } from '#/adapter/vxe-table';

import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { toast } from 'vue-sonner';

import { ColPage, useVbenModal } from '@vben/common-ui';
import { Checkbox } from '@vben-core/shadcn-ui';
import { useVbenVxeGrid } from '#/adapter/vxe-table';

import { createBase, deleteBase, getBaseList, moveBase } from '#/api';
import { $t } from '#/locales';

import {
  fetchAllSites,
  useDetailColumns,
  useDetailSearchSchema,
  useMasterColumns,
  useMasterSearchSchema,
} from './data';

type RecordType = Record<string, any>;

const route = useRoute();
const router = useRouter();

const masterCode = ref(String(route.query.masterCode ?? ''));
const selectedMaster = ref<RecordType | null>(null);

const assignDialogTitle = computed(() =>
  $t('system.base.lineSite.manageSites', [
    selectedMaster.value?.lineName ?? selectedMaster.value?.lineCode ?? '',
  ]),
);

const masterFormOptions = {
  collapsed: true,
  showCollapseButton: false,
  schema: useMasterSearchSchema(),
  submitOnChange: true,
  changeDebouncedTime: 300,
  wrapperClass: 'flex-wrap items-center gap-x-6 gap-y-3',
  commonConfig: {
    labelWidth: 'auto',
    labelClass: 'w-auto! whitespace-nowrap pr-2',
    componentProps: { class: 'min-w-48 h-9' },
  },
};

const detailFormOptions = {
  collapsed: true,
  showCollapseButton: false,
  schema: useDetailSearchSchema(),
  submitOnChange: true,
  changeDebouncedTime: 300,
  wrapperClass: 'flex-wrap items-center gap-x-6 gap-y-3',
  commonConfig: {
    labelWidth: 'auto',
    labelClass: 'w-auto! whitespace-nowrap pr-2',
    componentProps: { class: 'min-w-48 h-9' },
  },
};

// --- Left grid: master (lines) ---
const [MasterGrid, masterGridApi] = useVbenVxeGrid({
  formOptions: masterFormOptions,
  gridEvents: {
    cellClick: ({ row, column }: { column?: any; row?: RecordType }) => {
      if (column?.field === 'operation') return;
      if (row?.lineCode) {
        selectMaster(String(row.lineCode), row);
      }
    },
    dataChange: () => {
      syncSelectedMasterRow();
    },
  },
  gridOptions: {
    columns: useMasterColumns(onMasterActionClick),
    height: 'auto',
    keepSource: true,
    proxyConfig: {
      ajax: {
        query: async ({ page }, formValues) => {
          const params: Record<string, any> = {
            page: page.currentPage,
            pageSize: page.pageSize,
            ...(formValues ?? {}),
          };
          return await getBaseList('line', params);
        },
      },
    },
    rowConfig: {
      isCurrent: true,
      keyField: 'lineCode',
    },
    toolbarConfig: {
      custom: true,
      export: false,
      refresh: true,
      search: true,
      zoom: true,
    },
  } as VxeTableGridOptions<RecordType>,
});

// --- Right grid: detail (assigned sites) ---
const [DetailGrid, detailGridApi] = useVbenVxeGrid({
  formOptions: detailFormOptions,
  gridEvents: {
    rowDragend: () => {
      void onSiteRowDragEnd();
    },
  },
  gridOptions: {
    columns: useDetailColumns(),
    height: 'auto',
    keepSource: true,
    proxyConfig: {
      ajax: {
        query: async ({ page }, formValues) => {
          if (!masterCode.value) {
            return { items: [], total: 0 };
          }
          const [lineCode] = masterCode.value.split('|');
          const params: Record<string, any> = {
            page: page.currentPage,
            pageSize: page.pageSize,
            lineCode,
            ...(formValues ?? {}),
          };
          return await getBaseList('line-site', params);
        },
      },
    },
    rowConfig: {
      drag: true,
      isCurrent: true,
      keyField: 'id',
    },
    rowDragConfig: {
      isPeerDrag: true,
      showDragTip: true,
      showIcon: true,
      trigger: 'row',
    },
    toolbarConfig: {
      custom: true,
      export: false,
      refresh: true,
      search: true,
      zoom: true,
    },
  } as VxeTableGridOptions<RecordType>,
});

// --- Master selection + URL sync ---
function selectMaster(code: string, row: RecordType | null, syncUrl = true) {
  if (masterCode.value === code) {
    selectedMaster.value = row;
    return;
  }
  masterCode.value = code;
  selectedMaster.value = row;
  if (syncUrl) {
    void router.replace({ query: code ? { masterCode: code } : {} });
  }
}

function syncSelectedMasterRow() {
  if (!masterCode.value || !masterGridApi.grid) {
    return;
  }
  const data = (masterGridApi.grid.getTableData()?.fullData ??
    []) as RecordType[];
  const [code] = masterCode.value.split('|');
  const row = data.find((r) => String(r.lineCode) === code);
  if (row) {
    masterGridApi.grid.setCurrentRow(row);
    selectedMaster.value = row;
  } else if (!selectedMaster.value) {
    selectedMaster.value = null;
  }
}

watch(masterCode, (val, oldVal) => {
  if (val === oldVal) return;
  syncSelectedMasterRow();
  void detailGridApi.query();
});

// --- Dialog: assign/unassign sites ---
const [AssignModal, assignModalApi] = useVbenModal({
  destroyOnClose: true,
  async onConfirm() {
    await saveAssignments();
  },
});

const assignedSiteCodes = ref<Set<string>>(new Set());
const siteCheckboxes = ref<Record<string, boolean>>({});
const allSites = ref<RecordType[]>([]);
const dialogLoading = ref(false);

async function fetchAssignedSites(code = masterCode.value) {
  const [lineCode] = String(code).split('|');
  const res = await getBaseList('line-site', {
    page: 1,
    pageSize: 10_000,
    lineCode,
  });
  assignedSiteCodes.value = new Set(
    (res.items ?? []).map((row: RecordType) => String(row.siteCode)),
  );
}

function openAssignDialog(master: RecordType) {
  const code = String(master.lineCode ?? '');
  selectedMaster.value = master;
  masterCode.value = code;
  dialogLoading.value = true;
  assignedSiteCodes.value = new Set();
  siteCheckboxes.value = {};
  allSites.value = [];

  void (async () => {
    try {
      const [sites, allAssignmentsRes] = await Promise.all([
        fetchAllSites(),
        getBaseList('line-site', { page: 1, pageSize: 10_000 }),
      ]);
      await fetchAssignedSites(code);
      // guard against stale response when master changed
      if (masterCode.value !== code) return;
      const takenByOthers = new Set(
        ((allAssignmentsRes.items ?? []) as RecordType[])
          .filter((r) => String(r.lineCode) !== code)
          .map((r) => String(r.siteCode)),
      );
      const availableSites = (sites as RecordType[]).filter(
        (site) => !takenByOthers.has(String(site.siteCode)),
      );
      allSites.value = availableSites;
      availableSites.forEach((site: RecordType) => {
        const siteCode = String(site.siteCode);
        siteCheckboxes.value[siteCode] = assignedSiteCodes.value.has(siteCode);
      });
      dialogLoading.value = false;
      assignModalApi.open();
    } catch {
      if (masterCode.value === code) {
        dialogLoading.value = false;
      }
    }
  })();
}

function toggleSite(siteCode: string) {
  siteCheckboxes.value[siteCode] = !siteCheckboxes.value[siteCode];
}

async function saveAssignments() {
  if (!selectedMaster.value) {
    return;
  }
  const [lineCode] = masterCode.value.split('|');
  const toAdd = allSites.value.filter(
    (site) =>
      siteCheckboxes.value[String(site.siteCode)] === true &&
      !assignedSiteCodes.value.has(String(site.siteCode)),
  );
  const toRemove = allSites.value.filter(
    (site) =>
      siteCheckboxes.value[String(site.siteCode)] === false &&
      assignedSiteCodes.value.has(String(site.siteCode)),
  );

  const hideLoading = toast.loading('Updating...');
  try {
    await Promise.all([
      ...toAdd.map((site) =>
        createBase('line-site', {
          lineCode,
          siteCode: String(site.siteCode),
        }),
      ),
      ...toRemove.map((site) =>
        deleteBase('line-site', `${lineCode}|${String(site.siteCode)}`),
      ),
    ]);
    toast.success($t('ui.actionMessage.operationSuccess'), { id: hideLoading });
    assignModalApi.close();
    detailGridApi.query();
  } catch (error) {
    toast.error(
      (error as Error)?.message ?? $t('ui.actionMessage.operationFailed'),
      { id: hideLoading },
    );
  }
}

// --- Actions ---
function onMasterActionClick({ code, row }: any) {
  if (code === 'manage') {
    openAssignDialog(row);
  }
}

async function onSiteRowDragEnd() {
  if (!masterCode.value || !detailGridApi.grid) {
    return;
  }
  const [lineCode] = masterCode.value.split('|');
  const data = (detailGridApi.grid.getTableData()?.fullData ??
    []) as RecordType[];
  // persist order based on current visual order
  const hideLoading = toast.loading('Updating...');
  try {
    const updates: Promise<any>[] = [];
    for (let i = 0; i < data.length; i++) {
      const row = data[i]!;
      const currentOrder = Number(row.siteOrder ?? -1);
      if (currentOrder !== i) {
        updates.push(
          moveBase('line-site', `${lineCode}|${String(row.siteCode)}`, i),
        );
      }
    }
    if (updates.length > 0) {
      // apply sequentially to avoid conflicting renumbering on server
      for (const p of updates) {
        await p;
      }
    }
    toast.success($t('ui.actionMessage.operationSuccess'), { id: hideLoading });
    detailGridApi.query();
  } catch (error) {
    toast.error(
      (error as Error)?.message ?? $t('ui.actionMessage.operationFailed'),
      { id: hideLoading },
    );
    detailGridApi.query();
  }
}
</script>

<template>
  <ColPage :left-width="50" :right-width="50" auto-content-height>
    <AssignModal :title="assignDialogTitle">
      <div v-if="dialogLoading" class="flex justify-center py-4">
        <span>Loading...</span>
      </div>
      <div
        v-else
        class="max-h-[400px] space-y-1 overflow-y-auto rounded border p-2"
      >
        <div
          v-for="site of allSites"
          :key="String(site.siteCode)"
          class="hover:bg-muted/50 flex items-center justify-between rounded p-1 cursor-pointer"
          :class="{ 'bg-muted': siteCheckboxes[String(site.siteCode)] === true }"
          @click="toggleSite(String(site.siteCode))"
        >
          <span class="text-sm">
            {{ site.siteCode }} - {{ site.siteName }}
          </span>
          <Checkbox
            v-model="siteCheckboxes[String(site.siteCode)]"
            @click.stop
          />
        </div>
      </div>
    </AssignModal>

    <template #left>
      <MasterGrid :table-title="$t('system.base.line.title')" />
    </template>

    <DetailGrid :table-title="$t('system.base.lineSite.title')" />
  </ColPage>
</template>
