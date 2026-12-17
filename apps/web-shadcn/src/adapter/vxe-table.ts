import type { FormValues, TableActionProps } from '@vben/common-ui';
import type { VxeTableGridOptions } from '@vben/plugins/vxe-table';
import type { Recordable } from '@vben/types';

import type { ComponentPropsMap, ComponentType } from './component';

import { defineComponent, h, nextTick, onMounted } from 'vue';

import { useAccess } from '@vben/access';
import { VbenTableAction as VbenTableActionCore } from '@vben/common-ui';
import { IconifyIcon } from '@vben/icons';
import { $te } from '@vben/locales';
import {
  setupVbenVxeTable,
  useVbenVxeGrid as useGrid,
} from '@vben/plugins/vxe-table';
import { useDictStore } from '@vben/stores';
import { get, isFunction, isString } from '@vben/utils';

import { useTableColumnWidths } from './vxe-table/use-column-widths';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  Switch,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@vben-core/shadcn-ui';

import { objectOmit } from '@vueuse/core';

import { AlertConfirm, Tag } from '#/components/ui/app';
import { TABLE } from '#/constants/table';
import { $t } from '#/locales';
import { getBundledMessage } from '#/locales/defaults';

setupVbenVxeTable({
  configVxeTable: (vxeUI) => {
    vxeUI.setConfig({
      grid: {
        align: 'left',
        border: false,
        columnConfig: {
          resizable: true,
        },

        formConfig: {
          // 全局禁用vxe-table的表单配置，使用formOptions
          enabled: false,
        },
        minHeight: 180,
        pagerConfig: {
          pageSize: TABLE.DEFAULT_PAGE_SIZE,
        },
        proxyConfig: {
          autoLoad: true,
          response: {
            result: 'items',
            total: 'total',
            list: '',
          },
          showActiveMsg: true,
          showResponseMsg: false,
        },
        round: true,
        showOverflow: true,
        size: 'small',
      } as VxeTableGridOptions,
    });

    /**
     * 解决vxeTable在热更新时可能会出错的问题
     */
    vxeUI.renderer.forEach((_item, key) => {
      if (key.startsWith('Cell')) {
        vxeUI.renderer.delete(key);
      }
    });

    // 单元格渲染：状态标签
    // 表格配置项可用 cellRender: { name: 'CellTag', options: [...] }
    vxeUI.renderer.add('CellTag', {
      renderTableDefault({ options, props }, { column, row }) {
        const value = get(row, column.field);
        const tagOptions = (options ?? [
          { color: 'success', label: $t('common.enabled'), value: 1 },
          { color: 'error', label: $t('common.disabled'), value: 0 },
        ]) as Array<Recordable<any>>;
        const tagItem = tagOptions.find((item) => item.value === value);
        return h(
          Tag,
          {
            color:
              tagItem?.color ?? (props as Recordable<any> | undefined)?.color,
          },
          { default: () => tagItem?.label ?? String(value ?? '') },
        );
      },
    });

    // 单元格渲染：字典标签
    // 表格配置项可用 cellRender: { name: 'CellDict', props: { code: 'user_gender' } }
    vxeUI.renderer.add('CellDict', {
      renderTableDefault({ props }, { column, row }) {
        const code = (props as Recordable<any> | undefined)?.code as
          | string
          | undefined;
        const value = get(row, column.field);
        if (!code) {
          return value;
        }
        const dictStore = useDictStore();
        const item = dictStore.getDictItem(code, value);
        if (!item) {
          return value;
        }
        return h(Tag, { color: item.color }, { default: () => item.label });
      },
    });

    // 单元格渲染：开关（带更新前确认）
    // 表格配置项可用 cellRender: { name: 'CellSwitch', attrs: { beforeChange } }
    vxeUI.renderer.add('CellSwitch', {
      renderTableDefault({ attrs, props }, { column, row }) {
        const checkedValue =
          (props as Recordable<any> | undefined)?.checkedValue ?? 1;
        const unCheckedValue =
          (props as Recordable<any> | undefined)?.unCheckedValue ?? 0;
        async function onChange(checked: boolean) {
          const newVal = checked ? checkedValue : unCheckedValue;
          const result = await (
            attrs as Recordable<any> | undefined
          )?.beforeChange?.(newVal, row);
          if (result !== false) {
            row[column.field] = newVal;
          }
        }
        const disabledValue = (props as Recordable<any> | undefined)?.disabled;
        const disabled =
          typeof disabledValue === 'function' ? !!disabledValue(row) : !!disabledValue;
        return h(Switch, {
          'onUpdate:modelValue': onChange,
          disabled: disabled || undefined,
          modelValue: row[column.field] === checkedValue,
        });
      },
    });

    // 单元格渲染：翻译矩阵输入框
    // 表格配置项可用 cellRender: { name: 'CellTranslationInput', attrs: { langCode } }
    vxeUI.renderer.add('CellTranslationInput', {
      renderTableDefault({ attrs }, { row }) {
        const langCode = String(
          (attrs as Recordable<any> | undefined)?.langCode ?? '',
        );
        if (!langCode) {
          return '';
        }

        const cells = (row.cells ??= {}) as Recordable<any>;
        const cell = cells[langCode] as
          | { fflag?: string; value?: null | string }
          | undefined;
        const bundled =
          getBundledMessage(langCode, String(row.translationKey ?? '')) ?? '';
        const placeholder =
          bundled || $t('system.translation.noOverride');

        function onInput(event: Event) {
          const target = event.target as HTMLInputElement;
          const next = cells[langCode] ?? {};
          next.value = target.value;
          cells[langCode] = next;
          row.__matrixDirty = true;
          target.classList.add('border-primary');
        }

        return h('input', {
          class:
            'h-8 w-full min-w-48 rounded-md border border-input bg-background px-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary',
          onInput,
          placeholder,
          title: bundled ? `${$t('system.translation.sourceDefault')}: ${bundled}` : placeholder,
          value: cell?.value ?? '',
        });
      },
    });

    /**
     * 注册表格的操作按钮渲染器
     */
    vxeUI.renderer.add('CellOperation', {
      renderTableDefault({ attrs, options, props: rawProps }, { column, row }) {
        const {
          menuButtonPosition = 'right',
          menuCodes = [],
          menuIcon,
          menuText = $t('common.more'),
          mode,
          renderMode,
          ...props
        } = rawProps ?? {};
        const defaultProps = { size: 'sm', variant: 'link', ...props };
        let align: string;
        switch (column.align) {
          case 'center': {
            align = 'center';
            break;
          }
          case 'left': {
            align = 'start';
            break;
          }
          default: {
            align = 'end';
            break;
          }
        }
        const presets: Recordable<Recordable<any>> = {
          append: {
            icon: 'lucide:plus',
            text: $t('system.menu.operationAppend'),
          },
          delete: {
            danger: true,
            icon: 'lucide:trash-2',
            text: $t('common.delete'),
            variant: 'ghost',
          },
          detail: {
            icon: 'lucide:eye',
            text: $t('common.detail'),
            variant: 'ghost',
          },
          edit: {
            icon: 'lucide:square-pen',
            text: $t('common.edit'),
            variant: 'ghost',
          },
          reset: {
            icon: 'lucide:rotate-ccw',
            text: $t('common.reset'),
            variant: 'ghost',
          },
        };
        const operations: Array<Recordable<any>> = (
          options || ['edit', 'detail', 'delete']
        )
          .map((opt) => {
            if (isString(opt)) {
              return presets[opt]
                ? { code: opt, ...presets[opt], ...defaultProps }
                : {
                    code: opt,
                    text: $te(`common.${opt}`) ? $t(`common.${opt}`) : opt,
                    ...defaultProps,
                  };
            } else {
              return { ...defaultProps, ...presets[opt.code], ...opt };
            }
          })
          .map((opt) => {
            const optBtn: Recordable<any> = {};
            Object.keys(opt).forEach((key) => {
              optBtn[key] = isFunction(opt[key]) ? opt[key](row) : opt[key];
            });
            return optBtn;
          })
          .filter((opt) => opt.show !== false);

        function toButtonProps(opt: Recordable<any>) {
          return objectOmit(opt ?? {}, [
            'auth',
            'code',
            'icon',
            'iconOnly',
            'name',
            'popConfirm',
            'show',
            'text',
            'tooltip',
            'variant',
          ]);
        }

        function renderBtn(opt: Recordable<any>, listen = true) {
          const text =
            typeof opt.text === 'string' && opt.text.trim() ? opt.text : undefined;
          const tooltip = opt.tooltip ?? text;
          const iconOnly = opt.iconOnly !== false && !!opt.icon;
          const content: any[] = [];
          if (opt.icon) {
            content.push(h(IconifyIcon, { class: 'size-4', icon: opt.icon }));
          }
          if (text && !iconOnly) {
            content.push(h('span', text));
          }

          const button = h(
            Button,
            {
              'aria-label': iconOnly ? tooltip : undefined,
              class: [
                iconOnly ? 'px-1' : undefined,
                'text-muted-foreground transition-colors',
                opt.danger || opt.code === 'delete' || opt.iconColor === 'red'
                  ? 'hover:text-destructive hover:bg-destructive/10'
                  : 'hover:text-primary hover:bg-primary/10',
              ],
              size: iconOnly ? 'icon' : (defaultProps.size as any),
              title: iconOnly ? tooltip : undefined,
              variant: opt.variant ?? (iconOnly ? 'ghost' : 'link'),
              ...toButtonProps(opt),
              onClick: listen
                ? () =>
                    (attrs as Recordable<any> | undefined)?.onClick?.({
                      code: opt.code,
                      row,
                    })
                : undefined,
            },
            {
              default: () => content,
            },
          );

          if (!iconOnly || !tooltip) {
            return button;
          }

          return h(Tooltip, {}, {
            default: () => [
              h(TooltipTrigger, { asChild: true }, { default: () => button }),
              h(TooltipContent, { side: 'top' }, { default: () => tooltip }),
            ],
          });
        }

        function renderConfirm(opt: Recordable<any>) {
          return h(
            AlertConfirm,
            {
              cancelText: $t('common.cancel'),
              description: $t('ui.actionMessage.deleteConfirm', [
                row[
                  (attrs as Recordable<any> | undefined)?.nameField || 'name'
                ],
              ]),
              okText: $t('common.confirm'),
              title: $t('ui.actionTitle.delete', [
                (attrs as Recordable<any> | undefined)?.nameTitle || '',
              ]),
              onConfirm: () => {
                (attrs as Recordable<any> | undefined)?.onClick?.({
                  code: opt.code,
                  row,
                });
              },
            },
            { default: () => renderBtn({ ...opt }, false) },
          );
        }

        const renderOperation = (opt: Recordable<any>) =>
          opt.code === 'delete' && opt.popConfirm !== false
            ? renderConfirm(opt)
            : renderBtn(opt);
        const btns = operations.map((operation) => renderOperation(operation));

        function renderMenuTrigger() {
          return h(
            Button,
            {
              'aria-label': menuText,
              size: menuIcon && !menuText ? 'icon' : (defaultProps.size as any),
              title: menuText,
              variant: 'ghost',
            },
            {
              default: () => {
                const content = [];
                if (menuIcon) {
                  content.push(
                    h(IconifyIcon, { class: 'size-4', icon: menuIcon }),
                  );
                }
                if (menuText && !menuIcon) {
                  content.push(h('span', menuText));
                }
                return h(
                  'div',
                  { class: 'inline-flex items-center gap-1 leading-none' },
                  content.length > 0
                    ? content
                    : [h(IconifyIcon, { class: 'size-4', icon: 'lucide:ellipsis' })],
                );
              },
            },
          );
        }

        const operationRenderStrategies = {
          button: () => btns,
          menu: () => {
            // 未配置 menuCodes 时，renderMode=menu 仍然将全部操作收入下拉菜单。
            const hasMenuCodes =
              Array.isArray(menuCodes) && menuCodes.length > 0;
            const menuCodeSet = new Set(menuCodes);
            const inlineBtns = hasMenuCodes
              ? operations
                  .filter((opt) => !menuCodeSet.has(opt.code))
                  .map((operation) => renderOperation(operation))
              : [];
            const menuBtns = hasMenuCodes
              ? operations.filter((opt) => menuCodeSet.has(opt.code))
              : operations;
            const dropdownBtn =
              menuBtns.length > 0
                ? [
                    h(
                      DropdownMenu,
                      {},
                      {
                        default: () => [
                          h(
                            DropdownMenuTrigger as any,
                            { class: 'cursor-pointer outline-none' },
                            { default: () => renderMenuTrigger() },
                          ),
                          h(
                            DropdownMenuContent,
                            {
                              align: column.align === 'left' ? 'start' : 'end',
                              class: 'flex min-w-20 flex-col gap-1 p-1',
                            },
                            {
                              default: () =>
                                menuBtns.map((menuOpt) =>
                                  h(
                                    'div',
                                    {
                                      class:
                                        'flex w-full min-w-20 justify-center [&_button]:w-full [&_button]:justify-center',
                                      key: menuOpt.code,
                                      onClick: (event: MouseEvent) =>
                                        event.stopPropagation(),
                                    },
                                    [renderOperation(menuOpt)],
                                  ),
                                ),
                            },
                          ),
                        ],
                      },
                    ),
                  ]
                : [];

            return hasMenuCodes && menuButtonPosition === 'left'
              ? [...dropdownBtn, ...inlineBtns]
              : [...inlineBtns, ...dropdownBtn];
          },
        };
        const renderOperations =
          (renderMode ?? mode) === 'menu'
            ? operationRenderStrategies.menu
            : operationRenderStrategies.button;

        return h(
          TooltipProvider,
          { delayDuration: 200 },
          {
            default: () =>
              h(
                'div',
                {
                  class: 'flex table-operations items-center gap-1',
                  style: { justifyContent: align },
                },
                renderOperations(),
              ),
          },
        );
      },
    });

    // 这里可以自行扩展 vxe-table 的全局配置，比如自定义格式化
    // vxeUI.formats.add
  },
});

export const useVbenVxeGrid = <
  T extends Record<string, any>,
  TFormValues extends FormValues = FormValues,
  TSubmitValues extends FormValues = TFormValues,
>(
  ...rest: Parameters<
    typeof useGrid<
      T,
      ComponentType,
      ComponentPropsMap,
      TFormValues,
      TSubmitValues
    >
  >
) => {
  const options = rest[0] as Parameters<
    typeof useGrid<
      T,
      ComponentType,
      ComponentPropsMap,
      TFormValues,
      TSubmitValues
    >
  >[0];

  const columnWidths = useTableColumnWidths();

  let finalColumns: Array<any> | undefined;
  let gridApiRef: any;
  let isResettingColumnWidths = false;

  if (options) {
    const hasSearchForm = !!options.formOptions;
    if (hasSearchForm) {
      if (options.showSearchForm === undefined) {
        options.showSearchForm = !TABLE.DEFAULT_SEARCH_COLLAPSED;
      }
      options.formOptions = {
        actionLayout: 'rowEnd',
        actionPosition: 'right',
        collapsed: TABLE.DEFAULT_SEARCH_COLLAPSED,
        showCollapseButton: TABLE.SHOW_COLLAPSE_BUTTON,
        ...options.formOptions,
      };
    }
    if (options.gridOptions) {
      const gridOptions = options.gridOptions;
      gridOptions.toolbarConfig = {
        ...(hasSearchForm ? { search: TABLE.SHOW_SEARCH_ICON } : {}),
        ...gridOptions.toolbarConfig,
      };

      const normalizeEmptyCells = (cols: Array<any>): Array<any> =>
        cols.map((col) => {
          if (Array.isArray(col?.children)) {
            return { ...col, children: normalizeEmptyCells(col.children) };
          }
          if (
            !col ||
            col.type ||
            col.cellRender ||
            col.slots ||
            col.formatter ||
            col.field === undefined
          ) {
            return col;
          }
          return {
            ...col,
            formatter: ({ cellValue }: { cellValue: unknown }) =>
              cellValue === null || cellValue === undefined || cellValue === ''
                ? '-'
                : (cellValue as any),
          };
        });

      if (Array.isArray(gridOptions.columns)) {
        const normalized = normalizeEmptyCells(gridOptions.columns as any);
        const persisted = columnWidths.applySavedWidths(normalized);
        finalColumns = persisted;
        (gridOptions as any).columns = persisted;
      }

      const defaultColumns = Array.isArray(options?.gridOptions?.columns)
        ? JSON.parse(JSON.stringify(options.gridOptions.columns))
        : undefined;
      const prevEvents = (options.gridEvents ?? {}) as any;
      options.gridEvents = {
        ...prevEvents,
        resizableChange: (params: any) => {
          columnWidths.handleResize(params);
          if (typeof prevEvents.resizableChange === 'function') {
            prevEvents.resizableChange(params);
          }
        },
        toolbarToolClick: (params: any) => {
          if (params?.code === 'resetColumnWidth' && gridApiRef) {
            if (isResettingColumnWidths) return;
            isResettingColumnWidths = true;
            void (async () => {
              try {
                columnWidths.resetWidths();
                const columns =
                  defaultColumns ??
                  (gridApiRef as any).getGridOptions?.().columns ??
                  [];
                gridApiRef.setGridOptions({
                  columns: Array.isArray(columns) ? columns : [],
                });
                await nextTick();
                await new Promise<void>((resolve) =>
                  requestAnimationFrame(() => resolve()),
                );
                const measured = columnWidths.applyMeasuredDefaults(
                  gridApiRef,
                  columns as any,
                );
                if (measured && measured !== columns) {
                  gridApiRef.setGridOptions({ columns: measured as any });
                }
              } finally {
                isResettingColumnWidths = false;
              }
            })();
          }
          if (typeof prevEvents.toolbarToolClick === 'function') {
            prevEvents.toolbarToolClick(params);
          }
        },
      };
    }
  }

  const [gridComponent, gridApi] = useGrid<
    T,
    ComponentType,
    ComponentPropsMap,
    TFormValues,
    TSubmitValues
  >(...rest);
  // assign after creation for toolbar handler closure
  gridApiRef = gridApi;


  onMounted(async () => {
    await nextTick();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const measured = columnWidths.applyMeasuredDefaults(gridApi, finalColumns);
    if (measured && measured !== finalColumns) {
      finalColumns = measured;
      gridApi.setGridOptions({ columns: measured });
    }
  });

  return [gridComponent, gridApi] as ReturnType<
    typeof useGrid<
      T,
      ComponentType,
      ComponentPropsMap,
      TFormValues,
      TSubmitValues
    >
  >;
};

/**
 * 表格操作按钮组件
 *
 * 在适配器内部统一注入权限判断（hasPermission），使用方无需再传入 `:has-permission`。
 * 通过 action 的 `auth` 字段声明权限码，结合 `useAccess().hasAccessByCodes` 判断是否展示。
 * 如需自定义权限逻辑，仍可显式传入 `:has-permission` 覆盖默认行为。
 */
export const VbenTableAction = defineComponent(
  (props: TableActionProps, { attrs, slots }) => {
    const { hasAccessByCodes } = useAccess();
    function hasPermission(auth?: string | string[]) {
      if (!auth) return true;
      return hasAccessByCodes(Array.isArray(auth) ? auth : [auth]);
    }
    return () =>
      h(VbenTableActionCore, { hasPermission, ...props, ...attrs }, slots);
  },
  {
    name: 'VbenTableAction',
    inheritAttrs: false,
  },
);

export type OnActionClickParams<T = Recordable<any>> = {
  code: string;
  row: T;
};
export type OnActionClickFn<T = Recordable<any>> = (
  params: OnActionClickParams<T>,
) => void;
export { useTableColumnWidths } from './vxe-table/use-column-widths';
export type * from '@vben/plugins/vxe-table';
