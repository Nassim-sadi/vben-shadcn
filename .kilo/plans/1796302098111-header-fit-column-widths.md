# Header-fit default column widths (simplified)

## Goal

Make sure column headers are fully visible in every language, without breaking
user-resized widths.

## Decisions (confirmed)

- Measure the **actual rendered header DOM** (no canvas, no character estimation).
  The browser already renders the translated header, so measurement handles
  EN/FR/DE/AR automatically.
- Apply as **`minWidth`**, never `width`, so columns still flex.
- Clamp measured value to **80–400 px**.
- Skip columns with an explicit numeric `width` (status, gender, operation).
- Skip columns that have a saved width in localStorage (saved wins).
- Measure **once on mount**: one `nextTick()` + one `requestAnimationFrame()`.
  No locale watcher, no data-load watcher, no retry loop.
- Re-measure after the Reset button.
- Keep measurement + application in `use-column-widths.ts`; measurement itself is
  independent of persistence, and the existing persistence logic decides skips.

## Current state

- `apps/web-shadcn/src/adapter/vxe-table/use-column-widths.ts` — persistence only:
  `readSavedWidths` (L10-32), `writeSavedWidths` (L34-44), `applySavedWidths` (L57-70),
  `handleResize` (L72-87), `resetWidths` (L89-93).
- `apps/web-shadcn/src/adapter/vxe-table.ts:524-540` — applies saved widths to
  `gridOptions.columns`, wires `resizableChange`, returns `useGrid(...)`.
- `apps/web-shadcn/src/components/ui/app/ResetColumnWidthButton.vue:28-32` — reset flow.
- vxe-table `^4.23.12`; `gridApi.grid` is the `VxeGridInstance` set on mount
  (`packages/effects/plugins/src/vxe-table/api.ts:118-126`).

## Implementation steps

1. **`use-column-widths.ts`** — add two small functions:
   - `measureHeaderWidth(cellEl: Element): number` — `Math.ceil(scrollWidth || rect.width)`.
     Pure DOM read, no persistence knowledge.
   - `applyMeasuredDefaults(gridApi, columns)`:
     - Guard `typeof document === 'undefined'` and missing `gridApi?.grid?.$el`.
     - `const saved = readSavedWidths(storageKey.value)`.
     - `root.querySelectorAll('.vxe-header--column')`; per header read `data-colid`
       (fallback: positional index) and inner `.vxe-cell`.
     - Skip fields in `saved`, columns with numeric `width`, columns without `field`.
     - `minWidth = clamp(measured, 80, 400)`; return new column objects.
   - Export `applyMeasuredDefaults` in the returned object.

2. **`vxe-table.ts`** — in `useVbenVxeGrid`, keep the final columns array reference
   (value assigned at L533) and after `useGrid(...)`:
   `onMounted(async () => { await nextTick(); await raf(); columnWidths.applyMeasuredDefaults(gridApi, finalColumns); })`
   - Import `onMounted`, `nextTick` from `vue` (L7).
   - Only call `setGridOptions` if the returned array actually changed.

3. **`ResetColumnWidthButton.vue`** — keep `resetWidths()` first, then after
   `setGridOptions` (L30) `await nextTick()` + `raf`, then
   `applyMeasuredDefaults(props.gridApi, props.columnsFactory())` and `setGridOptions`
   again only if changed.

4. **No changes** to per-view `useColumns()` factories — declared `minWidth`s remain the
   fallback when the header DOM is unavailable.

## Failure modes

- Header not rendered after one `nextTick` + `raf` → leave declared `minWidth`; no retry,
  no crash.
- `data-colid` missing → positional mapping; if counts mismatch, abort silently.
- Reset before mount → applier no-ops on missing `$el`.
- Two grids on one route share one storage key (pre-existing, unchanged).

## Validation

- `pnpm typecheck` (root) and lint for touched files.
- Manual on `/system/user` with cleared storage: headers not clipped, table fills width;
  resize + reload keeps saved width; reset restores header-fit defaults; locale switch
  leaves widths unchanged (by design).