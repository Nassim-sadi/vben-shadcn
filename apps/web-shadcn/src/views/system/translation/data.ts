import type { VbenFormSchema } from '#/adapter/form';
import type { OnActionClickFn, VxeTableGridColumns } from '#/adapter/vxe-table';
import type { SystemTranslationApi } from '#/api';

import { useAccess } from '@vben/access';
import { preferences } from '@vben/preferences';

import { z } from '#/adapter/form';
import { $t } from '#/locales';
import { getBundledMessage } from '#/locales/defaults';

const F = 'system.translation';

function label(key: string) {
  return $t(`${F}.${key}`);
}

const LANG_OPTIONS = [
  { label: 'English (en-US)', value: 'en-US' },
  { label: '简体中文 (zh-CN)', value: 'zh-CN' },
  { label: '繁體中文 (zh-TW)', value: 'zh-TW' },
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
      componentProps: {
        allowClear: true,
        class: 'w-full',
      },
      fieldName: 'keyword',
      label: $t('common.search'),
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

export function useTranslationFormSchema(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      componentProps: { disabled: true },
      fieldName: 'langCode',
      label: label('langCode'),
    },
    {
      component: 'Input',
      componentProps: { disabled: true },
      fieldName: 'translationKey',
      label: label('key'),
    },
    {
      component: 'Textarea',
      componentProps: {
        rows: 5,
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
      component: 'Textarea',
      componentProps: { disabled: true, rows: 4 },
      fieldName: 'defaultValue',
      label: label('sourceDefault'),
    },
  ];
}

/** Bundled default rendered in the language the admin is currently browsing. */
function defaultTextInUi(row: SystemTranslationApi.Translation) {
  return (
    getBundledMessage(preferences.app.locale, row.translationKey) ??
    getBundledMessage('en-US', row.translationKey) ??
    ''
  );
}

export function useTranslationColumns(
  onActionClick: OnActionClickFn<SystemTranslationApi.Translation>,
): VxeTableGridColumns<SystemTranslationApi.Translation> {
  const { hasAccessByCodes } = useAccess();
  const canEdit = () => hasAccessByCodes(['SystemTranslation:edit']);

  return [
    {
      field: 'langCode',
      title: label('langCode'),
      width: 110,
    },
    {
      field: 'defaultValue',
      formatter: ({ row }) => defaultTextInUi(row),
      minWidth: 280,
      title: label('sourceDefault'),
    },
    {
      field: 'translationValue',
      minWidth: 420,
      title: label('value'),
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
          { code: 'edit', show: canEdit },
          {
            code: 'reset',
            show: (row: SystemTranslationApi.Translation) =>
              canEdit() && row.fflag === 'Y',
          },
        ],
      },
      field: 'operation',
      fixed: 'right',
      showOverflow: false,
      title: label('operation'),
      width: 120,
    },
  ];
}
