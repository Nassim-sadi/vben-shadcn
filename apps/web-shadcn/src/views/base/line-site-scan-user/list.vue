<script lang="ts" setup>
import type { VxeTableGridOptions } from '#/adapter/vxe-table';

import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { toast } from 'vue-sonner';

import { ColPage, useVbenModal } from '@vben/common-ui';
import { Checkbox } from '@vben-core/shadcn-ui';
import { useVbenVxeGrid } from '#/adapter/vxe-table';

import { createBase, deleteBase, getBaseList } from '#/api';
import { $t } from '#/locales';

import {
  fetchAllUsers,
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
  $t('system.base.lineScanUser.manageUsers', [
    selectedMaster.value?.siteName ?? selectedMaster.value?.siteCode ?? '',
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

// --- Left grid: master (line-site pairs) ---
const [MasterGrid, masterGridApi] = useVbenVxeGrid({
  formOptions: masterFormOptions,
  gridEvents: {
    cellClick: ({ row, column }: { column?: any; row?: RecordType }) => {
      if (column?.field === 'operation') return;
      if (row?.lineCode && row?.siteCode) {
        const code = `${String(row.lineCode)}|${String(row.siteCode)}`;
        selectMaster(code, row);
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
          return await getBaseList('line-site', params);
        },
      },
    },
    rowConfig: {
      isCurrent: true,
      keyField: 'id',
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

// --- Right grid: detail (assigned users) ---
const [DetailGrid, detailGridApi] = useVbenVxeGrid({
  formOptions: detailFormOptions,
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
          const [lineCode, siteCode] = masterCode.value.split('|');
          const params: Record<string, any> = {
            page: page.currentPage,
            pageSize: page.pageSize,
            lineCode,
            siteCode,
            ...(formValues ?? {}),
          };
          return await getBaseList('line-site-scan-user', params);
        },
      },
    },
    rowConfig: {
      isCurrent: true,
      keyField: 'id',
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
  masterCode.value = code;
  selectedMaster.value = row;
  if (syncUrl) {
    void router.replace({ query: code ? { masterCode: code } : {} });
  }
  void detailGridApi.query();
}

function syncSelectedMasterRow() {
  if (!masterCode.value || !masterGridApi.grid) {
    return;
  }
  const data = (masterGridApi.grid.getTableData()?.fullData ??
    []) as RecordType[];
  const [lineCode, siteCode] = masterCode.value.split('|');
  const row = data.find(
    (r) => String(r.lineCode) === lineCode && String(r.siteCode) === siteCode,
  );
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

// --- Dialog: assign/unassign users ---
const [AssignModal, assignModalApi] = useVbenModal({
  destroyOnClose: true,
  async onConfirm() {
    await saveAssignments();
  },
});

const assignedUserCodes = ref<Set<string>>(new Set());
const userCheckboxes = ref<Record<string, boolean>>({});
const allUsers = ref<RecordType[]>([]);
const dialogLoading = ref(false);

async function fetchAssignedUsers(code = masterCode.value) {
  const [lineCode, siteCode] = String(code).split('|');
  const res = await getBaseList('line-site-scan-user', {
    page: 1,
    pageSize: 10_000,
    lineCode,
    siteCode,
  });
  assignedUserCodes.value = new Set(
    (res.items ?? []).map((row: RecordType) => String(row.scanUserCode)),
  );
}

function openAssignDialog(master: RecordType) {
  const code = `${String(master.lineCode ?? '')}|${String(
    master.siteCode ?? '',
  )}`;
  selectedMaster.value = master;
  masterCode.value = code;
  dialogLoading.value = true;
  assignedUserCodes.value = new Set();
  userCheckboxes.value = {};
  allUsers.value = [];

  void (async () => {
    try {
      await fetchAssignedUsers(code);
      const users = await fetchAllUsers();
      if (masterCode.value !== code) return;
      allUsers.value = users;
      users.forEach((user: RecordType) => {
        const userCode = String(user.scanUserCode);
        userCheckboxes.value[userCode] = assignedUserCodes.value.has(userCode);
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

function toggleUser(scanUserCode: string) {
  userCheckboxes.value[scanUserCode] = !userCheckboxes.value[scanUserCode];
}

async function saveAssignments() {
  if (!selectedMaster.value) {
    return;
  }
  const [lineCode, siteCode] = masterCode.value.split('|');
  const toAdd = allUsers.value.filter(
    (user) =>
      userCheckboxes.value[String(user.scanUserCode)] === true &&
      !assignedUserCodes.value.has(String(user.scanUserCode)),
  );
  const toRemove = allUsers.value.filter(
    (user) =>
      userCheckboxes.value[String(user.scanUserCode)] === false &&
      assignedUserCodes.value.has(String(user.scanUserCode)),
  );

  const hideLoading = toast.loading('Updating...');
  try {
    await Promise.all([
      ...toAdd.map((user) =>
        createBase('line-site-scan-user', {
          lineCode,
          siteCode,
          scanUserCode: String(user.scanUserCode),
        }),
      ),
      ...toRemove.map((user) =>
        deleteBase(
          'line-site-scan-user',
          `${lineCode}|${siteCode}|${String(user.scanUserCode)}`,
        ),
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
          v-for="user of allUsers"
          :key="String(user.scanUserCode)"
          class="hover:bg-muted/50 flex items-center justify-between rounded p-1 cursor-pointer"
          :class="{ 'bg-muted': userCheckboxes[String(user.scanUserCode)] === true }"
          @click="toggleUser(String(user.scanUserCode))"
        >
          <span class="text-sm">
            {{ user.scanUserCode }} - {{ user.userName }}
          </span>
          <Checkbox
            v-model="userCheckboxes[String(user.scanUserCode)]"
            @click.stop
          />
        </div>
      </div>
    </AssignModal>

    <template #left>
      <MasterGrid :table-title="$t('system.base.lineSite.title')" />
    </template>

    <DetailGrid :table-title="$t('system.base.lineScanUser.title')" />
  </ColPage>
</template>


