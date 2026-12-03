import type { OnActionClickFn, VxeTableGridColumns } from '#/adapter/vxe-table';
import type { SystemMenuApi } from '#/api/system/menu';

import { useAccess } from '@vben/access';

import { $t } from '#/locales';

export function getMenuTypeOptions() {
  return [
    {
      color: 'processing',
      label: $t('system.menu.typeCatalog'),
      value: 'catalog',
    },
    { color: 'default', label: $t('system.menu.typeMenu'), value: 'menu' },
    { color: 'error', label: $t('system.menu.typeButton'), value: 'button' },
  ];
}

export function useColumns(
  onActionClick: OnActionClickFn<SystemMenuApi.SystemMenu>,
): VxeTableGridColumns<SystemMenuApi.SystemMenu> {
  const { hasAccessByCodes } = useAccess();
  return [
    {
      align: 'left',
      dragSort: true,
      field: 'meta.title',
      fixed: 'left',
      slots: { default: 'title' },
      title: $t('system.menu.menuTitle'),
      treeNode: true,
      width: 250,
    },
    {
      align: 'right',
      field: 'meta.order',
      formatter: ({ row }) => row.meta?.order ?? '',
      title: $t('system.menu.order'),
      width: 90,
    },
    {
      align: 'center',
      cellRender: { name: 'CellTag', options: getMenuTypeOptions() },
      field: 'type',
      title: $t('system.menu.type'),
      width: 100,
    },
    {
      field: 'authCode',
      title: $t('system.menu.authCode'),
      width: 200,
    },
    {
      align: 'left',
      field: 'path',
      title: $t('system.menu.path'),
      width: 200,
    },

    {
      align: 'left',
      field: 'component',
      formatter: ({ row }) => {
        switch (row.type) {
          case 'catalog':
          case 'menu': {
            return row.component ?? '';
          }
        }
        return '';
      },
      minWidth: 200,
      title: $t('system.menu.component'),
    },
    {
      cellRender: { name: 'CellTag' },
      field: 'status',
      title: $t('system.menu.status'),
      width: 100,
    },
    {
      field: 'createUserName',
      formatter: ({ cellValue, row }) =>
        cellValue || row.createUserCode || '',
      title: $t('system.menu.createUser'),
      width: 140,
    },
    {
      field: 'createTime',
      title: $t('system.menu.createTime'),
      width: 170,
    },
    {
      field: 'updateUserName',
      formatter: ({ cellValue, row }) =>
        cellValue || row.updateUserCode || '',
      title: $t('system.menu.updateUser'),
      width: 140,
    },
    {
      field: 'updateTime',
      title: $t('system.menu.updateTime'),
      width: 170,
    },

    {
      align: 'right',
      cellRender: {
        attrs: {
          nameField: 'name',
          onClick: onActionClick,
        },
        name: 'CellOperation',
        options: [
          // {
          //   code: 'append',
          //   text: $t('system.menu.operationAppend'),
          //   show: () => hasAccessByCodes(['SystemMenu:create']),
          // },
          {
            code: 'edit',
            iconColor: 'orange',
            show: () => hasAccessByCodes(['SystemMenu:edit']),
          },
          {
            code: 'delete',
            iconColor: 'red',
            show: () => hasAccessByCodes(['SystemMenu:delete']),
          },
        ],
      },
      field: 'operation',
      fixed: 'right',
      headerAlign: 'center',
      showOverflow: false,
      title: $t('system.menu.operation'),
      width: 120,
    },
  ];
}
