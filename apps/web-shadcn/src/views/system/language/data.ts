import type { VbenFormSchema } from '#/adapter/form';
import type { OnActionClickFn, VxeTableGridColumns } from '#/adapter/vxe-table';
import type { SystemLanguageApi } from '#/api';

import { useAccess } from '@vben/access';

import { z } from '#/adapter/form';
import { $t } from '#/locales';

const F = 'system.language';

function label(key: string) {
  return $t(`${F}.${key}`);
}

function statusOptions() {
  return [
    { label: label('active'), value: 'Y' },
    { label: label('inactive'), value: 'N' },
  ];
}

export function useLanguageFormSchema(
  isEdit: boolean,
): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      componentProps: {
        disabled: isEdit,
        placeholder: 'en-US',
      },
      fieldName: 'langCode',
      label: label('langCode'),
      rules: z
        .string()
        .min(1, label('codeRequired'))
        .regex(/^[A-Za-z]{2,4}(-[A-Za-z0-9]{2,8})?$/, label('codePattern')),
    },
    {
      component: 'Input',
      componentProps: { placeholder: 'English' },
      fieldName: 'langName',
      label: label('langName'),
      rules: z.string().min(1, $t('ui.formRules.required', [label('langName')])),
    },
    {
      component: 'Input',
      componentProps: { placeholder: 'English' },
      fieldName: 'nativeName',
      label: label('nativeName'),
      rules: z
        .string()
        .min(1, $t('ui.formRules.required', [label('nativeName')])),
    },
    {
      component: 'Input',
      componentProps: { placeholder: 'en' },
      fieldName: 'dayjsLocale',
      label: label('dayjsLocale'),
    },
    {
      component: 'Input',
      componentProps: { placeholder: 'zh-CN' },
      fieldName: 'fallbackLang',
      label: label('fallbackLang'),
    },
    {
      component: 'Select',
      componentProps: {
        class: 'w-full',
        options: [
          { label: label('ltr'), value: 'ltr' },
          { label: label('rtl'), value: 'rtl' },
        ],
      },
      defaultValue: 'ltr',
      fieldName: 'direction',
      label: label('direction'),
    },
    {
      component: 'Select',
      componentProps: {
        class: 'w-full',
        options: statusOptions(),
      },
      defaultValue: 'Y',
      fieldName: 'fflag',
      label: label('status'),
    },
    {
      component: 'InputNumber',
      componentProps: { class: 'w-full', min: 0 },
      defaultValue: 0,
      fieldName: 'displayOrder',
      label: label('displayOrder'),
    },
    {
      component: 'Textarea',
      componentProps: { rows: 3 },
      fieldName: 'remark',
      label: label('remark'),
    },
  ];
}

export function useLanguageColumns(
  onActionClick: OnActionClickFn<SystemLanguageApi.Language>,
): VxeTableGridColumns<SystemLanguageApi.Language> {
  const { hasAccessByCodes } = useAccess();
  const canEdit = () => hasAccessByCodes(['SystemLanguage:edit']);

  return [
    {
      field: 'langCode',
      fixed: 'left',
      title: label('langCode'),
      width: 110,
    },
    {
      field: 'langName',
      minWidth: 160,
      title: label('langName'),
    },
    {
      field: 'nativeName',
      minWidth: 140,
      title: label('nativeName'),
    },
    {
      field: 'dayjsLocale',
      title: label('dayjsLocale'),
      width: 120,
    },
    {
      field: 'fallbackLang',
      title: label('fallbackLang'),
      width: 130,
    },
    {
      field: 'direction',
      formatter: ({ cellValue }) =>
        cellValue === 'rtl' ? label('rtl') : label('ltr'),
      title: label('direction'),
      width: 130,
    },
    {
      field: 'isDefault',
      formatter: ({ cellValue }) => (cellValue ? label('isDefault') : ''),
      title: label('isDefault'),
      width: 100,
    },
    {
      cellRender: { name: 'CellTag', options: statusOptions() },
      field: 'fflag',
      title: label('status'),
      width: 110,
    },
    {
      field: 'displayOrder',
      title: label('displayOrder'),
      width: 90,
    },
    {
      align: 'center',
      cellRender: {
        attrs: {
          nameField: 'langCode',
          nameTitle: label('name'),
          onClick: onActionClick,
        },
        name: 'CellOperation',
        options: [
          { code: 'edit', show: canEdit },
          {
            code: 'setDefault',
            icon: 'lucide:star',
            show: (row: SystemLanguageApi.Language) =>
              canEdit() && !row.isDefault && row.fflag === 'Y',
            text: label('isDefault'),
          },
        ],
      },
      field: 'operation',
      fixed: 'right',
      showOverflow: false,
      title: label('operation'),
      width: 130,
    },
  ];
}
