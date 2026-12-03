# System Management UI Improvements Plan

## Goal

Apply four quick wins to system management pages: fix Translation Matrix title, fix "Create User" button label, improve Language form (fallbackLang dropdown, dayjsLocale dropdown + tooltip), and standardize CRUD action icon colors (Delete=Red, Edit=Orange) across all tables. Then lay out the remaining phases (reusable filter pattern, unsaved-edits warning, settings table) without implementing them.

## Scope

**In scope (Phase 1 - quick wins, to be implemented now):**

1. `packages/locales/src/langs/{en-US,zh-CN,zh-TW}/system.json` — change `system.translation.matrix` from "Language Matrix" to "Translations"
2. `packages/locales/src/langs/{en-US,zh-CN,zh-TW}/system.json` — change `system.user.name` from "User Name" to "User" (fixes button from "Create User Name" → "Create User")
3. `apps/web-shadcn/src/views/system/language/data.ts` — `useLanguageFormSchema`: `fallbackLang` → `Select` of existing languages; `dayjsLocale` → `Select` of supported dayjs locales + tooltip
4. `apps/web-shadcn/src/adapter/vxe-table.ts` — CellOperation renderer: add icon color support (`text-orange-500 hover:bg-orange-100` for edit, `text-red-500 / hover:bg-red-100` for delete)
5. All `data.ts` files using `CellOperation` — mark edit=orange, delete=red
6. `apps/web-shadcn/src/views/system/user/list.vue` — VbenTableAction: edit=orange, delete=red

**Out of scope (Phase 2-4, planned but not implemented in this plan):**

- Reusable `useTableFilters` composable + `VbenFilterToolbar` component (Phase 2)
- Applying filter pattern to Language, Translation, Role, Menu, Dept, Log, Dict, Base Data pages (Phase 2)
- Unsaved-edits warning (beforeunload + router guard) for Translation matrix (Phase 3)
- `T_System_Setting` table + API + UI for branding (Phase 4)

## Decisions (settled)

| Decision | Choice | Rationale |
|---|---|---|
| `system.user.name` value | "User" (was "User Name") | Makes button read "Create User". Also improves column/description labels from "User Name" → "User" (minor, acceptable) |
| Translation Matrix title | "Translations" | Matches `system.translation.title` which is already "Translations" |
| Filter pattern | `useTableFilters` composable + `VbenFilterToolbar` component | User chose reusable over copy-paste |
| Unsaved warning | Confirm dialog; "Yes" navigates and discards edits | User chose confirm-over-block |
| Settings fields | app.title, app.logo, app.loginImage only | User said "for now those 3" |
| Phase order | Phase 1 → Phase 2 → Phase 3 → Phase 4 | User: "simple tasks first, settings last, filters before settings" |
| Edit icon color | `text-orange-500 hover:bg-orange-100` | User-specified |
| Delete icon color | `text-red-500 hover:bg-red-100` (via `danger` → `text-destructive`) | User-specified; `destructive` is shadcn's red |

## Implementation tasks (ordered)

### Phase 1 — Quick Wins

**Task 1.1 — Translation Matrix title → "Translations"**

- Edit `packages/locales/src/langs/en-US/system.json` line 348: `"matrix": "Language Matrix"` → `"matrix": "Translations"`
- Apply same change to `zh-CN/system.json` and `zh-TW/system.json`
- No Vue code change — `apps/web-shadcn/src/views/system/translation/list.vue` line 198 already uses `$t('system.translation.matrix')`

**Task 1.2 — "Create User" button label**

- Edit `packages/locales/src/langs/en-US/system.json` line 147: `"name": "User Name"` → `"name": "User"`
- Apply same change to `zh-CN/system.json` and `zh-TW/system.json`
- Button in `apps/web-shadcn/src/views/system/user/list.vue` line 511 uses `$t('ui.actionTitle.create', [$t('system.user.name')])` → now renders "Create User"

**Task 1.3 — Language form: fallbackLang dropdown, dayjsLocale dropdown + tooltip**

File: `apps/web-shadcn/src/views/system/language/data.ts`, function `useLanguageFormSchema`

- Import `getSupportLanguages` from `@vben/constants` (already used in `system/translation/data.ts`)
- `fallbackLang` field (currently `Input` at lines 63-67): change to `Select` with `componentProps.options` built from `getSupportLanguages()` minus the current `langCode` (a language cannot be its own fallback). Add `allowClear: true`, `class: 'w-full'`, placeholder.
- `dayjsLocale` field (currently `Input` at lines 57-61): change to `Select` with supported dayjs locales (`en`, `zh-CN`, `zh-TW` — matching `loadDayjsLocale` in `apps/web-shadcn/src/locales/index.ts`). Add `tooltip` explaining it controls dayjs date formatting (month names, weekdays) for that language.
- `apps/web-shadcn/src/views/system/language/modules/form.vue` uses `useLanguageFormSchema(false)` — no changes needed there; schema drives the form.

**Task 1.4 — CRUD icons: Delete=Red, Edit=Orange everywhere**

A. Modify CellOperation renderer in `apps/web-shadcn/src/adapter/vxe-table.ts`:
   - In `renderBtn` (around line 301-310), add class support for an `iconColor` option on each operation:
     - `iconColor === 'orange'` → append `'text-orange-500 hover:bg-orange-100'`
     - `iconColor === 'red'` → append `'text-red-500 hover:bg-red-100'` (or rely on existing `danger` → `text-destructive`)
   - Keep existing `danger` handling for delete (already renders `text-destructive hover:text-destructive hover:bg-destructive/10`)

B. Update CellOperation usages to set `iconColor: 'orange'` on edit, `iconColor: 'red'` on delete:

   | File | Edit option | Delete option |
   |---|---|---|
   | `apps/web-shadcn/src/views/system/language/data.ts` | `iconColor: 'orange'` | N/A (no delete) |
   | `apps/web-shadcn/src/views/system/role/data.ts` | `iconColor: 'orange'` | `iconColor: 'red'` |
   | `apps/web-shadcn/src/views/system/menu/data.ts` | `iconColor: 'orange'` | `iconColor: 'red'` |
   | `apps/web-shadcn/src/views/system/dept/data.ts` | `iconColor: 'orange'` | `iconColor: 'red'` |
   | `apps/web-shadcn/src/views/system/dict/data.ts` (type table, ~line 267) | `iconColor: 'orange'` | `iconColor: 'red'` |
   | `apps/web-shadcn/src/views/system/dict/data.ts` (data table, ~line 354) | `iconColor: 'orange'` | `iconColor: 'red'` |
   | `apps/web-shadcn/src/views/base/shared/config.ts` `operationColumn` (~line 210) | `iconColor: 'orange'` | `iconColor: 'red'` |
   | `apps/web-shadcn/src/views/base/classes/data.ts` (~line 191) | `iconColor: 'orange'` | `iconColor: 'red'` |

   - `translation/data.ts` uses CellOperation with `save`/`reset` (not edit/delete) — no icon color change needed.
   - `log/data.ts` has no action column (read-only) — no change needed.

C. Update `apps/web-shadcn/src/views/system/user/list.vue` (uses `VbenTableAction`, not CellOperation):
   - In `table-action.vue` (`packages/@core/ui-kit/shadcn-ui/src/components/table-action/table-action.vue`), add `warning` handling: `action.warning && 'text-orange-500 hover:bg-orange-100'` alongside existing `danger` handling
   - In `user/list.vue`: edit action gets `warning: true`, delete keeps `danger: true`

### Phase 2 — Reusable Filter Pattern (planned, not implemented)

- Create `apps/web-shadcn/src/composables/useTableFilters.ts` — composable managing filter form schema, submit, reset, and grid query wiring
- Create `apps/web-shadcn/src/components/ui/app/VbenFilterToolbar.vue` — reusable filter toolbar component rendered in `#toolbar-tools` or grid form slot
- Apply to: Language, Translation Matrix, Role, Menu, Dept, Log, Dict, Base Data pages (8 pages)
- Users page already has the pattern — use as reference, not a migration target

### Phase 3 — Unsaved Edits Warning (Translation Matrix)

Dirty model:
- `originalCells: Ref<Map<string, string>>` — keyed by `translationKey`, value = JSON of `row.cells` captured at grid load
- Populated from `result.items` inside `proxyConfig.ajax.query`
- `isRowDirty(row)`: `originalCells.get(row.translationKey) !== JSON.stringify(row.cells ?? {})`
- `dirtyCount()`: number of dirty rows in current grid page data
- On successful save of a row: update `originalCells` for that key to current cells (mark row clean)

Save behavior (per row, NO grid reload):
- `saveRow(row)`: call `saveTranslationMatrix`; on success toast + mark row clean (update `originalCells`); do NOT call `gridApi.query()`
- Each row saves independently; preserves edits in other rows; avoids recordCount/scroll jitter

Navigation warnings (confirm dialog: **Yes** = proceed and discard, **No** = stay):
1. Tab close / browser refresh → `beforeunload` listener: if `dirtyCount() > 0`, prevent default
2. Route change to a different URL → `onBeforeRouteLeave`: if `dirtyCount() > 0`, show confirm; cancel blocks navigation
3. Grid pagination page change → intercept page-change intent inside `proxyConfig.ajax.query` (compare `page.currentPage` to tracked current page): if `dirtyCount() > 0`, show confirm before allowing page switch; cancel keeps current page. On **Yes**, mark all rows clean then proceed.

Locale keys to add (all 3 langs under `system.translation`):
- `reloadConfirm`: "Reloading / changing page will discard unsaved edits. Continue?"
- `unsavedTitle`: "Unsaved changes"
- `unsavedConfirm`: "You have unsaved edits. Leave without saving?"

Note: current committed code (previous turn) made `saveRow` reload the grid — that must be reverted to match "each row saves its own, without refreshing".

### Phase 4 — Settings Table (planned, not implemented)

- New DB table `T_System_Setting` (key-value)
- Settings: `app.title` (Mes Manager), `app.logo` (path/URL), `app.loginImage` (path/URL)
- API + Admin UI to edit these
- Bootstrap integration

## Files changed (Phase 1)

1. `packages/locales/src/langs/en-US/system.json` — `matrix` value, `user.name` value
2. `packages/locales/src/langs/zh-CN/system.json` — same two changes
3. `packages/locales/src/langs/zh-TW/system.json` — same two changes
4. `apps/web-shadcn/src/views/system/language/data.ts` — `fallbackLang` → Select, `dayjsLocale` → Select + tooltip, add `getSupportLanguages` import
5. `apps/web-shadcn/src/adapter/vxe-table.ts` — CellOperation renderer `iconColor` class support
6. `apps/web-shadcn/src/views/system/language/data.ts` — edit option `iconColor: 'orange'`
7. `apps/web-shadcn/src/views/system/role/data.ts` — edit `iconColor: 'orange'`, delete `iconColor: 'red'`
8. `apps/web-shadcn/src/views/system/menu/data.ts` — edit `iconColor: 'orange'`, delete `iconColor: 'red'`
9. `apps/web-shadcn/src/views/system/dept/data.ts` — edit `iconColor: 'orange'`, delete `iconColor: 'red'`
10. `apps/web-shadcn/src/views/system/dict/data.ts` — two CellOperation blocks, edit `iconColor: 'orange'`, delete `iconColor: 'red'`
11. `apps/web-shadcn/src/views/base/shared/config.ts` — `operationColumn`, edit `iconColor: 'orange'`, delete `iconColor: 'red'`
12. `apps/web-shadcn/src/views/base/classes/data.ts` — edit `iconColor: 'orange'`, delete `iconColor: 'red'`
13. `packages/@core/ui-kit/shadcn-ui/src/components/table-action/table-action.vue` — add `warning` class handling
14. `apps/web-shadcn/src/views/system/user/list.vue` — edit action `warning: true`

## Validation

- `pnpm typecheck` in `apps/web-shadcn` exits 0
- `pnpm build` in `apps/web-shadcn` exits 0
- Navigate to `/system/translation` — table title shows "Translations" not "Language Matrix"
- Navigate to `/system/user` — create button shows "Create User" not "Create User Name"
- Open Language form — `fallbackLang` is a dropdown of existing languages (excludes current), `dayjsLocale` is a dropdown with tooltip
- Open each table page — edit icons are orange (`text-orange-500`), delete icons are red (`text-red-500` / `text-destructive`)
- No i18n missing-key warnings in console for changed keys
- Open `/system/translation`: edit a cell, click Save — the row saves independently, no full-grid reload, other rows' edits are preserved
- Open `/system/translation`: edit a cell, then (a) click a different page in the pager, (b) navigate to another URL, (c) close/refresh the tab — each shows the confirm dialog when `dirtyCount() > 0`; **No** keeps you on the page, **Yes** proceeds and discards edits

## Risks / edge cases

- Changing `system.user.name` from "User Name" to "User" also affects column headers and description labels on the user page — verify they still read naturally ("User" instead of "User Name")
- `fallbackLang` dropdown must exclude the currently edited language's own code (a language cannot fallback to itself) — handle in schema or form `onOpenChange`
- dayjs only has locale packs for `en`, `zh-cn`, `zh-tw` in `loadDayjsLocale` — the Select options should match these exactly to avoid importing unknown locale packs
- CellOperation `iconColor` class must be merged with existing inline classes, not override them — modify `renderBtn` class array, not `toButtonProps` spread
- `VbenTableAction` is a shared package component — adding `warning` support must not break other consumers (only `user/list.vue` uses it currently)
- Pagination interception (Phase 3, trigger #3): VxeTable `proxyConfig.ajax.query` is the page-change hook; implementation must compare requested `page.currentPage` to a tracked current page and short-circuit the query when cancelled. Initial load (page 1) must not be treated as a navigation.
- Previous committed code made `saveRow` call `gridApi.query()` — that must be reverted to "save per row, no reload" per user clarification.

## Open questions (deferred to Phase 2+)

1. Filter pattern: Should `VbenFilterToolbar` render inside the grid's `#toolbar-tools` slot or as a separate slot? Reference: Users page renders filters inside grid formOptions.
2. Unsaved warning: Should dirty state reset automatically after successful save? (Yes, per saveRow in translation list.vue which already avoids grid reload.)
3. Settings table: Should settings be cached in preferences store or fetched per-page?