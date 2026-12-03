import type { VbenFormSchema } from '#/adapter/form';
import type { OnActionClickFn, VxeTableGridColumns } from '#/adapter/vxe-table';
import type { SystemSettingApi } from '#/api';

import { useAccess } from '@vben/access';

import { $t } from '#/locales';

const F = 'system.setting';

function label(key: string) {
  return $t(`${F}.${key}`);
}

const SETTING_LABEL_KEYS: Record<string, string> = {
  'app.title': 'appTitle',
  'app.logo': 'appLogo',
  'app.loginImage': 'appLoginImage',
  'app.loginTitle': 'appLoginTitle',
  'app.loginDescription': 'appLoginDescription',
  'app.copyright.companyName': 'copyrightCompanyName',
  'app.copyright.companySiteLink': 'copyrightCompanySiteLink',
  'app.copyright.date': 'copyrightDate',
  'app.copyright.enable': 'copyrightEnable',
  'app.copyright.icp': 'copyrightIcp',
  'app.copyright.icpLink': 'copyrightIcpLink',
};

function settingLabel(key: string) {
  const labelKey = SETTING_LABEL_KEYS[key];
  return labelKey ? label(labelKey) : key;
}

export function useSettingFormSchema(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      componentProps: { disabled: true },
      fieldName: 'settingKey',
      label: label('key'),
    },
    {
      component: 'Input',
      componentProps: { disabled: true },
      fieldName: 'description',
      label: label('description'),
    },
    {
      component: 'Textarea',
      componentProps: {
        placeholder: label('valuePlaceholder'),
        rows: 3,
      },
      fieldName: 'settingValue',
      label: label('value'),
    },
  ];
}

export function useSettingColumns(
  onActionClick: OnActionClickFn<SystemSettingApi.Setting>,
): VxeTableGridColumns<SystemSettingApi.Setting> {
  const { hasAccessByCodes } = useAccess();
  const canEdit = () => hasAccessByCodes(['SystemSetting:edit']);

  return [
    {
      field: 'settingKey',
      fixed: 'left',
      formatter: ({ cellValue }) => {
        const name = settingLabel(cellValue);
        return name === cellValue ? cellValue : `${name} (${cellValue})`;
      },
      minWidth: 240,
      title: label('key'),
    },
    {
      field: 'settingValue',
      minWidth: 280,
      showOverflow: 'tooltip',
      title: label('value'),
    },
    {
      field: 'settingType',
      title: $t('system.menu.type'),
      width: 110,
    },
    {
      field: 'description',
      minWidth: 220,
      showOverflow: 'tooltip',
      title: label('description'),
    },
    {
      cellRender: {
        name: 'CellTag',
        options: [
          { label: $t('system.language.active'), value: 'Y' },
          { label: $t('system.language.inactive'), value: 'N' },
        ],
      },
      field: 'fflag',
      title: $t('system.language.status'),
      width: 110,
    },
    {
      field: 'displayOrder',
      title: $t('system.language.displayOrder'),
      width: 100,
    },
    {
      field: 'remark',
      minWidth: 200,
      showOverflow: 'tooltip',
      title: $t('system.dept.remark'),
    },
    {
      field: 'createUserName',
      formatter: ({ cellValue, row }) => cellValue || row.createUserCode || '',
      title: $t('system.dept.createUser'),
      width: 140,
    },
    {
      field: 'createTime',
      title: $t('system.dept.createTime'),
      width: 170,
    },
    {
      field: 'updateUserName',
      formatter: ({ cellValue, row }) => cellValue || row.updateUserCode || '',
      title: $t('system.dept.updateUser'),
      width: 140,
    },
    {
      field: 'updateTime',
      title: $t('system.dept.updateTime'),
      width: 170,
    },
    {
      align: 'center',
      cellRender: {
        attrs: {
          nameField: 'settingKey',
          nameTitle: label('name'),
          onClick: onActionClick,
        },
        name: 'CellOperation',
        options: [{ code: 'edit', iconColor: 'orange', show: canEdit }],
      },
      field: 'operation',
      fixed: 'right',
      showOverflow: false,
      title: label('operation'),
      width: 100,
    },
  ];
}
