import type { VbenFormSchema } from '#/adapter/form';
import type { OnActionClickFn, VxeTableGridColumns } from '#/adapter/vxe-table';
import type { SystemTranslationApi } from '#/api';

import { useAccess } from '@vben/access';
import { getSupportLanguages } from '@vben/constants';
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
  return !/\{[^{}]*\}/.test(value.replaceAll(/\{\w+\}/g, ''));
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
function defaultTextInUi(key: string) {
  return (
    getBundledMessage(preferences.app.locale, key) ??
    getBundledMessage('en-US', key) ??
    ''
  );
}

export function useRuntimeMatrixLanguages(): SystemTranslationApi.MatrixLanguage[] {
  return getSupportLanguages().map((language) => ({
    code: String(language.value),
    label: language.label || String(language.value),
    nativeName: language.label || String(language.value),
  }));
}

export function useTranslationMatrixFormSchema(
  languages: SystemTranslationApi.MatrixLanguage[],
): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      componentProps: {
        allowClear: true,
        class: 'w-full',
        placeholder: label('searchTranslations'),
      },
      fieldName: 'keyword',
      label: $t('common.search'),
    },
    {
      component: 'Input',
      componentProps: {
        allowClear: true,
        class: 'w-full',
        placeholder: label('module'),
      },
      fieldName: 'module',
      label: label('module'),
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        class: 'w-full',
        options: languages.map((language) => ({
          label: `${language.label} (${language.code})`,
          value: language.code,
        })),
      },
      fieldName: 'missingInLang',
      label: label('missingInLang'),
    },
  ];
}

export function useTranslationMatrixColumns(
  languages: SystemTranslationApi.MatrixLanguage[],
  onActionClick: OnActionClickFn<SystemTranslationApi.MatrixItem>,
  canEdit: () => boolean,
  isRowDirty: (row: SystemTranslationApi.MatrixItem) => boolean,
): VxeTableGridColumns<SystemTranslationApi.MatrixItem> {
  return [
    {
      field: 'translationKey',
      fixed: 'left',
      formatter: ({ row }) =>
        defaultTextInUi(row.translationKey) || label('noBundledText'),
      minWidth: 300,
      title: label('meaning'),
    },
    {
      field: 'module',
      title: label('module'),
      width: 120,
    },
    ...languages.map((language) => ({
      cellRender: {
        attrs: { langCode: language.code },
        name: 'CellTranslationInput',
      },
      field: language.code,
      minWidth: 260,
      title: language.nativeName
        ? `${language.label} (${language.code})`
        : `${language.label} (${language.code})`,
    })),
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
            code: 'save',
            disabled: (row: SystemTranslationApi.MatrixItem) =>
              !isRowDirty(row),
            icon: 'lucide:save',
            show: canEdit,
            text: label('save'),
          },
          {
            code: 'deleteKey',
            danger: true,
            disabled: (row: SystemTranslationApi.MatrixItem) => !!row.isSystem,
            icon: 'lucide:trash-2',
            show: canEdit,
            text: label('deleteKey'),
            title: (row: SystemTranslationApi.MatrixItem) =>
              row.isSystem ? label('systemKeyProtected') : undefined,
          },
        ],
      },
      field: 'operation',
      fixed: 'right',
      showOverflow: false,
      title: label('operation'),
      width: 190,
    },
  ];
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
      formatter: ({ row }) => defaultTextInUi(row.translationKey),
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
        options: [{ code: 'edit', iconColor: 'orange', show: canEdit }],
      },
      field: 'operation',
      fixed: 'right',
      showOverflow: false,
      title: label('operation'),
      width: 120,
    },
  ];
}
