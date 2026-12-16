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

/** Search schema for the master (line-site pair) grid. */
export function useMasterSearchSchema(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'lineCode',
      label: label('lineCode'),
    },
    {
      component: 'Input',
      fieldName: 'siteCode',
      label: label('siteCode'),
    },
    {
      component: 'Input',
      fieldName: 'siteName',
      label: label('siteName'),
    },
  ];
}

/** Search schema for the detail (user) grid. */
export function useDetailSearchSchema(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'scanUserCode',
      label: label('scanUserCode'),
    },
    {
      component: 'Input',
      fieldName: 'userName',
      label: label('userName'),
    },
  ];
}

/** Master grid columns: line-site pairs (read-only, no order column). */
export function useMasterColumns(
  onActionClick: OnActionClickFn<RecordType>,
): VxeTableGridColumns<RecordType> {
  const { hasAccessByCodes } = useAccess();
  return [
    {
      field: 'lineCode',
      minWidth: 120,
      title: label('lineCode'),
    },
    {
      field: 'siteCode',
      minWidth: 120,
      title: label('siteCode'),
    },
    {
      field: 'siteName',
      minWidth: 160,
      title: label('siteName'),
    },
    {
      field: 'materialName',
      minWidth: 150,
      title: label('materialName'),
    },
    {
      align: 'center',
      cellRender: {
        attrs: {
          nameField: 'siteName',
          nameTitle: label('siteName'),
          onClick: onActionClick,
        },
        name: 'CellOperation',
        options: [
          {
            code: 'manage',
            icon: 'lucide:sliders',
            iconColor: 'blue',
            show: () => hasAccessByCodes(['BaseLineSiteScanUser:create']),
            text: $t('system.base.lineScanUser.manageUsers'),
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

/** Detail grid columns: assigned users (view-only, no reorder). */
export function useDetailColumns(): VxeTableGridColumns<RecordType> {
  return [
    {
      field: 'scanUserCode',
      minWidth: 150,
      title: label('scanUserCode'),
    },
    {
      field: 'userName',
      minWidth: 160,
      title: label('userName'),
    },
    {
      field: 'siteName',
      minWidth: 150,
      title: label('siteName'),
    },
    {
      field: 'materialName',
      minWidth: 150,
      title: label('materialName'),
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
  const items = Array.isArray(rows) ? rows : ((rows as any)?.items ?? []);
  return items.map((row: any) => ({
    scanUserCode: row.userCode,
    userName: row.name ?? row.userCode,
  }));
}
