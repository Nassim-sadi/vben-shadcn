import type { VbenFormSchema } from '#/adapter/form';

export interface UseTableFiltersOptions {
  /** Function that returns the filter form schema */
  getSchema: () => VbenFormSchema[];
  /** Whether the filter form is collapsed by default */
  collapsed?: boolean;
  /** Whether to show the collapse toggle button */
  showCollapseButton?: boolean;
  /** Auto-requery when a filter value changes */
  submitOnChange?: boolean;
  /** Extra formOptions to merge (e.g. custom wrapperClass) */
  extraFormOptions?: Record<string, any>;
}

/**
 * Standardized table filter composable.
 *
 * Encapsulates the common filter form pattern used across system management pages:
 * - Collapsible filter form with schema
 * - submitOnChange for auto-query on filter change
 * - Consistent collapsed / showCollapseButton defaults
 * - Fit-content labels (overrides Vben Form's inline width:100px so labels
 *   never wrap to two lines and push the table up)
 *
 * Usage in a view's data.ts:
 *   export function useGridFormSchema() { return [...] }
 *
 * Usage in list.vue:
 *   import { useTableFilters } from '#/composables/useTableFilters';
 *   const { formOptions } = useTableFilters({ getSchema: useGridFormSchema });
 *   const [Grid, gridApi] = useVbenVxeGrid({ formOptions, ... });
 */
export function useTableFilters(options: UseTableFiltersOptions) {
  const {
    getSchema,
    collapsed = true,
    showCollapseButton = true,
    submitOnChange = true,
    extraFormOptions = {},
  } = options;

  return {
    formOptions: {
      collapsed,
      showCollapseButton,
      schema: getSchema(),
      submitOnChange,
      wrapperClass: 'flex-wrap items-center gap-x-6 gap-y-3',
      formItemClass: 'pb-0 shrink-0',
      commonConfig: {
        labelWidth: 'auto',
        labelClass: 'w-auto! whitespace-nowrap pr-2',
        componentProps: { class: 'min-w-48 h-9' },
      },
      ...extraFormOptions,
    },
  };
}