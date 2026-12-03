import { computed } from 'vue';
import { useRoute } from 'vue-router';

const STORAGE_PREFIX = 'vben-table-column-widths';

function getStorageKey(routePath: string): string {
  return `${STORAGE_PREFIX}:${routePath}`;
}

function readSavedWidths(key: string): Record<string, number> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, number> = {};
    for (const [field, width] of Object.entries(parsed)) {
      if (
        typeof width === 'number' &&
        Number.isFinite(width) &&
        width > 0
      ) {
        result[field] = width;
      }
    }
    return result;
  } catch {
    // Ignore corrupt or unreadable storage data.
  }
  return {};
}

function writeSavedWidths(
  key: string,
  widths: Record<string, number>,
): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(widths));
  } catch {
    // Ignore storage quota or serialization errors.
  }
}

function measureHeaderWidth(cellEl: Element): number {
  const scrollWidth = (cellEl as HTMLElement).scrollWidth;
  const rectWidth = cellEl.getBoundingClientRect().width;
  return Math.ceil(scrollWidth || rectWidth);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function applyMeasuredDefaults(
  gridApi: any,
  columns: Array<any> | undefined,
  storageKey: string,
): Array<any> {
  if (typeof document === 'undefined') return columns ?? [];
  const root = gridApi?.grid?.$el as HTMLElement | undefined;
  if (!root || !Array.isArray(columns)) return columns ?? [];

  const saved = readSavedWidths(storageKey);
  const headerCols = root.querySelectorAll('.vxe-header--column');
  if (!headerCols.length) return columns;

  const measured = new Map<string, number>();
  headerCols.forEach((headerCol, index) => {
    const colid = headerCol.getAttribute('data-colid');
    const cell = headerCol.querySelector('.vxe-cell');
    if (!cell) return;
    const width = measureHeaderWidth(cell);
    if (colid) {
      measured.set(colid, width);
    } else {
      measured.set(`__index_${index}`, width);
    }
  });

  let changed = false;
  const next = columns.map((column, index) => {
    const field = column?.field;
    if (!field) return column;
    if (saved[field] !== undefined) return column;
    if (typeof column?.width === 'number') return column;
    const colid = column?.id != null ? String(column.id) : undefined;
    const width =
      (colid && measured.get(colid)) ?? measured.get(`__index_${index}`);
    if (typeof width !== 'number') return column;
    const minWidth = clamp(width, 80, 400);
    if (minWidth === column?.minWidth) return column;
    changed = true;
    return { ...column, minWidth };
  });

  return changed ? next : columns;
}

/**
 * Persist vxe-table column widths to localStorage, keyed by route path.
 *
 * - On mount, saved widths are merged into the grid columns.
 * - On `column-resizable-change`, the resized column's width is saved.
 * - `resetWidths()` clears the saved layout for the current route.
 */
export function useTableColumnWidths() {
  const route = useRoute();
  const storageKey = computed(() => getStorageKey(route.path));

  function applySavedWidths(
    columns: Array<any> | undefined,
  ): Array<any> {
    if (!columns) return [];
    const saved = readSavedWidths(storageKey.value);
    if (!Object.keys(saved).length) return columns;
    return columns.map((column) => {
      const field = column?.field;
      if (field && saved[field] !== undefined) {
        return { ...column, width: saved[field] };
      }
      return column;
    });
  }

  function handleResize(params: any) {
    const column = params?.column;
    const resizeWidth = params?.resizeWidth;
    const field = column?.field;
    if (
      !field ||
      typeof resizeWidth !== 'number' ||
      !Number.isFinite(resizeWidth) ||
      resizeWidth <= 0
    ) {
      return;
    }
    const saved = readSavedWidths(storageKey.value);
    saved[field] = resizeWidth;
    writeSavedWidths(storageKey.value, saved);
  }

  function resetWidths() {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(storageKey.value);
    }
  }

  return {
    applyMeasuredDefaults: (
      gridApi: any,
      columns: Array<any> | undefined,
    ) => applyMeasuredDefaults(gridApi, columns, storageKey.value),
    applySavedWidths,
    handleResize,
    resetWidths,
    storageKey,
  };
}