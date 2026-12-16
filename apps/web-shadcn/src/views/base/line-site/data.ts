import type { VbenFormSchema } from '#/adapter/form';
import type { OnActionClickFn, VxeTableGridColumns } from '#/adapter/vxe-table';

import { useAccess } from '@vben/access';

import { getBaseList } from '#/api';
import { $t } from '#/locales';

type RecordType = Record<string, any>;

const F = 'system.base.fields';

function label(key: string) {
  return $t(`${F}.${key}`);
}

/** Search schema for the master (line) grid. */
export function useMasterSearchSchema(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'code',
      label: label('lineCode'),
    },
    {
      component: 'Input',
      fieldName: 'name',
      label: label('lineName'),
    },
  ];
}

/** Search schema for the detail (site) grid. */
export function useDetailSearchSchema(): VbenFormSchema[] {
  return [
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

/** Master grid columns: lines (read-only, no order column). */
export function useMasterColumns(
  onActionClick: OnActionClickFn<RecordType>,
): VxeTableGridColumns<RecordType> {
  const { hasAccessByCodes } = useAccess();
  return [
    {
      field: 'lineCode',
      minWidth: 150,
      title: label('lineCode'),
    },
    {
      field: 'lineName',
      minWidth: 180,
      title: label('lineName'),
    },
    {
      field: 'remark',
      minWidth: 200,
      title: label('remark'),
    },
    {
      align: 'center',
      cellRender: {
        attrs: {
          nameField: 'lineName',
          nameTitle: label('lineName'),
          onClick: onActionClick,
        },
        name: 'CellOperation',
        options: [
          {
            code: 'manage',
            icon: 'lucide:sliders',
            iconColor: 'blue',
            show: () => hasAccessByCodes(['BaseLineSite:create']),
            text: $t('system.base.lineSite.manageSites'),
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

/** Detail grid columns: assigned sites (view-only, orderable via drag-drop). */
export function useDetailColumns(): VxeTableGridColumns<RecordType> {
  return [
    {
      dragSort: true,
      field: 'siteCode',
      minWidth: 150,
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
      field: 'siteOrder',
      title: label('order'),
      width: 100,
    },
    {
      field: 'license',
      title: label('license'),
      width: 110,
    },
    {
      field: 'priorCheck',
      title: label('priorCheck'),
      width: 100,
    },
    {
      field: 'remark',
      minWidth: 180,
      title: label('remark'),
    },
  ];
}

/** Fetch all sites for the assign/unassign dialog. */
export async function fetchAllSites() {
  const { items } = await getBaseList('site', { page: 1, pageSize: 10_000 });
  return items;
}
