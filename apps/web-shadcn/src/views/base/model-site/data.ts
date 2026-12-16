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

/** Search schema for the master (model) grid. */
export function useMasterSearchSchema(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'code',
      label: label('model'),
    },
    {
      component: 'Input',
      fieldName: 'name',
      label: label('modelDesc'),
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

/** Master grid columns: models (read-only, no order column). */
export function useMasterColumns(
  onActionClick: OnActionClickFn<RecordType>,
): VxeTableGridColumns<RecordType> {
  const { hasAccessByCodes } = useAccess();
  return [
    {
      field: 'model',
      minWidth: 150,
      title: label('model'),
    },
    {
      field: 'modelDesc',
      minWidth: 200,
      title: label('modelDesc'),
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
          nameField: 'modelDesc',
          nameTitle: label('modelDesc'),
          onClick: onActionClick,
        },
        name: 'CellOperation',
        options: [
          {
            code: 'manage',
            icon: 'lucide:sliders',
            iconColor: 'blue',
            show: () => hasAccessByCodes(['BaseModelSite:create']),
            text: $t('system.base.modelSite.manageSites'),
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
      field: 'partScanQty',
      title: label('partScanQty'),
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
