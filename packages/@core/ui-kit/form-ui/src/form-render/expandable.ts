import type { FormRenderProps } from '../types';

import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useTemplateRef,
  watch,
} from 'vue';

import {
  breakpointsTailwind,
  useBreakpoints,
  useElementVisibility,
} from '@vueuse/core';

const ACTION_KEY = '__actions__';
const ROW_TOLERANCE = 2;

function getExpandKey(schema: any, index: number) {
  if (!schema || typeof schema !== 'object') {
    return `field-${index}`;
  }
  if ('children' in schema && 'name' in schema && !('fieldName' in schema)) {
    return schema.name ?? `group-${index}`;
  }
  return schema.fieldName ?? `field-${index}`;
}

/**
 * Calculates which fields can stay on the collapsed rows.
 *
 * Search forms render as a wrapping flex row, so the real DOM position is the
 * source of truth. Every field (and the action buttons) is rendered once at
 * full width, then only the fields on the leading rows are kept when the form
 * is collapsed. The expand arrow appears only when at least one field would
 * be hidden.
 */
export function useExpandable(props: FormRenderProps) {
  const wrapperRef = useTemplateRef<HTMLElement>('wrapperRef');
  const isVisible = useElementVisibility(wrapperRef);
  const isCalculated = ref(false);
  const measuredExpandKeys = ref<string[]>([]);
  const visibleExpandKeys = ref<Set<string>>(new Set());
  const breakpoints = useBreakpoints(breakpointsTailwind);

  let resizeObserver: ResizeObserver | undefined;
  let fieldResizeObserver: ResizeObserver | undefined;
  let measuring = false;
  let suppressFieldResize = false;
  let suppressTimer: number | undefined;
  let lastMeasuredWidth = 0;

  const expandKeys = computed(() =>
    (props.schema ?? []).map(getExpandKey).filter(Boolean),
  );

  const hiddenExpandKeys = computed(() => {
    if (!props.showCollapseButton || !isCalculated.value) {
      return new Set<string>();
    }
    return new Set(
      measuredExpandKeys.value.filter(
        (key) => !visibleExpandKeys.value.has(key),
      ),
    );
  });

  const canCollapse = computed(() => hiddenExpandKeys.value.size > 0);

  function getRowPosition(element: HTMLElement, isColumn: boolean) {
    const rect = element.getBoundingClientRect();
    return isColumn ? rect.top : rect.bottom;
  }

  function getFieldItems() {
    const wrapper = wrapperRef.value;
    if (!wrapper) {
      return [];
    }
    return Array.from(wrapper.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement &&
        child.hasAttribute('data-expand-key') &&
        child.dataset.expandKey !== ACTION_KEY,
    );
  }

  function observeTargets() {
    const wrapper = wrapperRef.value;
    if (!wrapper) {
      return;
    }
    suppressFieldResize = true;
    resizeObserver?.observe(wrapper);
    for (const item of getFieldItems()) {
      fieldResizeObserver?.observe(item);
    }
    window.clearTimeout(suppressTimer);
    suppressTimer = window.setTimeout(() => {
      suppressFieldResize = false;
    }, 0);
  }

  function measureVisibleKeys() {
    const wrapper = wrapperRef.value;
    if (!wrapper) {
      measuredExpandKeys.value = expandKeys.value;
      visibleExpandKeys.value = new Set(expandKeys.value);
      return;
    }

    const fieldItems = getFieldItems();

    measuredExpandKeys.value = fieldItems
      .map((item) => item.dataset.expandKey as string)
      .filter(Boolean);

    if (fieldItems.length === 0) {
      visibleExpandKeys.value = new Set();
      return;
    }

    lastMeasuredWidth = wrapper.getBoundingClientRect().width;
    const isColumn = window.getComputedStyle(wrapper).flexDirection === 'column';
    const rows = Math.max(1, props.collapsedRows ?? 1);
    const rowPositions = Array.from(
      new Set(
        fieldItems.map((item) => Math.round(getRowPosition(item, isColumn))),
      ),
    ).sort((a, b) => a - b);
    const keptRows = rowPositions.slice(0, rows);

    visibleExpandKeys.value = new Set(
      fieldItems
        .filter((item) => {
          const position = Math.round(getRowPosition(item, isColumn));
          return keptRows.some(
            (row) => Math.abs(row - position) <= ROW_TOLERANCE,
          );
        })
        .map((item) => item.dataset.expandKey as string)
        .filter(Boolean),
    );
  }

  async function remeasure() {
    if (!wrapperRef.value || measuring) {
      return;
    }

    measuring = true;
    resizeObserver?.disconnect();
    fieldResizeObserver?.disconnect();
    window.clearTimeout(suppressTimer);

    // Hidden fields must take part in the measurement at their real width.
    isCalculated.value = false;
    await nextTick();

    try {
      measureVisibleKeys();
    } finally {
      isCalculated.value = true;
      await nextTick();
      observeTargets();
      measuring = false;
    }
  }

  watch(
    [
      () => props.schema,
      () => props.collapsedRows,
      () => props.showCollapseButton,
      () => breakpoints.active().value,
      () => isVisible.value,
    ],
    () => void remeasure(),
    { deep: true },
  );

  onMounted(() => {
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect.width ?? 0;
        if (Math.abs(width - lastMeasuredWidth) < 0.5) {
          return;
        }
        void remeasure();
      });
      fieldResizeObserver = new ResizeObserver((entries) => {
        if (measuring || suppressFieldResize) {
          return;
        }
        // Hidden fields report zero size; ignore those self-inflicted changes.
        const hasVisibleSize = entries.some(
          ({ contentRect }) => contentRect.width > 0 || contentRect.height > 0,
        );
        if (hasVisibleSize) {
          void remeasure();
        }
      });
    }
    window.addEventListener('resize', onWindowResize);
    void remeasure();
  });

  onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    fieldResizeObserver?.disconnect();
    window.clearTimeout(suppressTimer);
    window.removeEventListener('resize', onWindowResize);
  });

  function onWindowResize() {
    void remeasure();
  }

  return { canCollapse, hiddenExpandKeys, isCalculated, wrapperRef };
}
