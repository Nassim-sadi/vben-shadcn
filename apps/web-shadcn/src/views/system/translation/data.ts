import type { VbenFormSchema } from '#/adapter/form';
import type { OnActionClickFn, VxeTableGridColumns } from '#/adapter/vxe-table';
import type { SystemTranslationApi } from '#/api';

import { useAccess } from '@vben/access';

import { z } from '#/adapter/form';
import { $t } from '#/locales';

const F = 'system.translation';

function label(key: string) {
  return $t(`${F}.${key}`);
}

const LANG_OPTIONS = [
  { label: 'English (en-US)', value: 'en-US' },
  { label: '简体中文 (zh-CN)', value: 'zh-CN' },
  { label: '繁體中文 (zh-TW)', value: 'zh-TW' },
];

const STATUS_OPTIONS = [
  { label: label('active'), value: 'Y' },
  { label: label('reset'), value: 'N' },
];

export function useTranslationGridFormSchema(): VbenFormSchema[] {
  return [
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        class: 'w-full',
        options: LANG_OPTIONS,
      },
      fieldName: 'langCode',
      label: label('langCode'),
    },
    {
      component: 'Input',
      fieldName: 'module',
      label: label('module'),
    },
    {
      component: 'Input',
      fieldName: 'translationKey',
      label: label('key'),
    },
  ];
}

function isValidTranslationValue(value: string) {
  if (/[@|]/.test(value)) {
    return false;
  }
  const opens = (value.match(/\{/g) ?? []).length;
  const closes = (value.match(/\}/g) ?? []).length;
  if (opens !== closes) {
    return false;
  }
  // Allow vue-i18n placeholders such as {name} and {0}, but nothing else.
  return !/\{[^{}]*\}/.test(value.replace(/\{\w+\}/g, ''));
}

export function useTranslationFormSchema(
  getTranslationKey: () => string | undefined,
): VbenFormSchema[] {
  return [
    {
      component: 'Select',
      componentProps: {
        class: 'w-full',
        options: LANG_OPTIONS,
      },
      defaultValue: 'en-US',
      fieldName: 'langCode',
      label: label('langCode'),
      rules: 'required',
    },
    {
      component: 'Input',
      fieldName: 'module',
      label: label('module'),
    },
    {
      component: 'Input',
      componentProps: () => ({ disabled: !!getTranslationKey() }),
      fieldName: 'translationKey',
      label: label('key'),
      rules: z
        .string()
        .min(1, label('keyRequired'))
        .max(300, $t('ui.formRules.maxLength', [label('key'), 300])),
    },
    {
      component: 'Textarea',
      componentProps: {
        rows: 4,
        showCount: true,
      },
      fieldName: 'translationValue',
      label: label('value'),
      rules: z
        .string()
        .min(1, $t('ui.formRules.required', [label('value')]))
        .refine(isValidTranslationValue, label('valueSpecial')),
    },
    {
      component: 'Select',
      componentProps: {
        class: 'w-full',
        options: STATUS_OPTIONS,
      },
      defaultValue: 'Y',
      fieldName: 'fflag',
      label: label('status'),
      rules: 'required',
    },
    {
      component: 'InputNumber',
      componentProps: {
        class: 'w-full',
        min: 0,
      },
      defaultValue: 0,
      fieldName: 'displayOrder',
      label: label('displayOrder'),
    },
    {
      component: 'Textarea',
      componentProps: {
        maxLength: 500,
        rows: 3,
        showCount: true,
      },
      fieldName: 'remark',
      label: label('remark'),
    },
  ];
}

export function useTranslationColumns(
  onActionClick: OnActionClickFn<SystemTranslationApi.Translation>,
): VxeTableGridColumns<SystemTranslationApi.Translation> {
  const { hasAccessByCodes } = useAccess();

  return [
    {
      field: 'langCode',
      title: label('langCode'),
      width: 110,
    },
    {
      field: 'module',
      title: label('module'),
      width: 130,
    },
    {
      field: 'translationKey',
      minWidth: 280,
      title: label('key'),
    },
    {
      field: 'translationValue',
      minWidth: 360,
      title: label('value'),
    },
    {
      field: 'source',
      formatter: ({ row }) =>
        row.fflag === 'N' ? label('sourceDefault') : label('sourceDb'),
      title: label('source'),
      width: 150,
    },
    {
      field: 'fflag',
      formatter: ({ cellValue }) =>
        cellValue === 'N' ? label('reset') : label('active'),
      title: label('status'),
      width: 120,
    },
    {
      field: 'displayOrder',
      title: label('displayOrder'),
      width: 100,
    },
    {
      field: 'remark',
      minWidth: 160,
      title: label('remark'),
    },
    {
      field: 'createTime',
      title: label('createTime'),
      width: 170,
    },
    {
      field: 'createUserName',
      formatter: ({ cellValue, row }) => cellValue || row.createUserCode || '',
      title: label('createUser'),
      width: 140,
    },
    {
      field: 'updateTime',
      title: label('updateTime'),
      width: 170,
    },
    {
      field: 'updateUserName',
      formatter: ({ cellValue, row }) => cellValue || row.updateUserCode || '',
      title: label('updateUser'),
      width: 140,
    },
    {
      align: 'center',
      cellRender: {
        attrs: {
          nameField: 'translationKey',
          nameTitle: label('name'),
          onClick: onActionClick,
        },
        name: 'CellOperation',
        options: [
          {
            code: 'edit',
            show: () => hasAccessByCodes(['SystemTranslation:edit']),
          },
          {
            code: 'reset',
            show: () => hasAccessByCodes(['SystemTranslation:edit']),
          },
        ],
      },
      field: 'operation',
      fixed: 'right',
      showOverflow: false,
      title: label('operation'),
      width: 200,
    },
  ];
}
