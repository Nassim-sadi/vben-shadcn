import type { VbenFormSchema } from '#/adapter/form';
import type { OnActionClickFn, VxeTableGridColumns } from '#/adapter/vxe-table';

import { useAccess } from '@vben/access';

import { getUserList } from '#/api';
import { $t } from '#/locales';

type RecordType = Record<string, any>;

const F = 'system.base.fields';

function label(key: string) {
  return $t(`${F}.${key}`);
}

/** Search schema for the master (warehouse) grid. */
export function useMasterSearchSchema(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'code',
      label: label('wareHouseCode'),
    },
    {
      component: 'Input',
      fieldName: 'name',
      label: label('wareHouseName'),
    },
  ];
}

/** Search schema for the detail (user) grid. */
export function useDetailSearchSchema(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'userCode',
      label: label('userCode'),
    },
    {
      component: 'Input',
      fieldName: 'userName',
      label: label('userName'),
    },
  ];
}

/** Master grid columns: warehouses. */
export function useMasterColumns(
  onActionClick: OnActionClickFn<RecordType>,
): VxeTableGridColumns<RecordType> {
  const { hasAccessByCodes } = useAccess();
  return [
    {
      field: 'wareHouseCode',
      minWidth: 160,
      title: label('wareHouseCode'),
    },
    {
      field: 'wareHouseName',
      minWidth: 180,
      title: label('wareHouseName'),
    },
    {
      field: 'wareHouseType',
      minWidth: 120,
      title: label('wareHouseType'),
    },
    {
      field: 'fflag',
      minWidth: 90,
      title: label('status'),
    },
    {
      field: 'remark',
      minWidth: 180,
      title: label('remark'),
    },
    {
      align: 'center',
      cellRender: {
        attrs: {
          nameField: 'wareHouseName',
          nameTitle: label('wareHouseName'),
          onClick: onActionClick,
        },
        name: 'CellOperation',
        options: [
          {
            code: 'manage',
            icon: 'lucide:sliders',
            iconColor: 'blue',
            show: () => hasAccessByCodes(['BaseUserWareHouseRelation:create']),
            text: $t('system.base.userWarehouse.manageUsers'),
          },
        ],
      },
      field: 'operation',
      fixed: 'right',
      showOverflow: false,
      title: label('operation'),
      width: 150,
    },
  ];
}

/** Detail grid columns: assigned users. */
export function useDetailColumns(): VxeTableGridColumns<RecordType> {
  return [
    {
      field: 'userCode',
      minWidth: 160,
      title: label('userCode'),
    },
    {
      field: 'userName',
      minWidth: 160,
      title: label('userName'),
    },
    {
      field: 'wareHouseName',
      minWidth: 180,
      title: label('wareHouseName'),
    },
    {
      field: 'remark',
      minWidth: 180,
      title: label('remark'),
    },
  ];
}

/** Fetch all users for the assign/unassign dialog. */
export async function fetchAllUsers() {
  const rows = await getUserList({ page: 1, pageSize: 10_000 });
  return Array.isArray(rows) ? rows : ((rows as any)?.items ?? []);
}