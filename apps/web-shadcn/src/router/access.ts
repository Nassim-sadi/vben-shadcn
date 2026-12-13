import type {
  ComponentRecordType,
  GenerateMenuAndRoutesOptions,
  RouteRecordStringComponent,
} from '@vben/types';

import { toast } from 'vue-sonner';

import { generateAccessible } from '@vben/access';
import { preferences } from '@vben/preferences';

import { getAllMenusApi } from '#/api';
import { BasicLayout, IFrameView } from '#/layouts';
import { $t, $te } from '#/locales';

const forbiddenComponent = () => import('#/views/_core/fallback/forbidden.vue');

function localizeMenuTitles(
  routes: RouteRecordStringComponent[],
): RouteRecordStringComponent[] {
  return routes.map((route) => {
    const meta = { ...route.meta } as any;
    const titleKey = (meta.titleKey ?? meta.titleI18nKey) as string | undefined;
    if (titleKey && $te(titleKey)) {
      // Keep the key in meta.title instead of resolving it here. Routes are
      // generated once per session, so baking the text in would freeze the
      // language in menus, tabs, breadcrumbs and the document title. Every
      // consumer already renders meta.title through $t(), which makes them
      // follow a locale switch without regenerating routes.
      meta.title = titleKey;
    }
    const next = { ...route, meta } as RouteRecordStringComponent;
    if (Array.isArray(route.children) && route.children.length > 0) {
      next.children = localizeMenuTitles(route.children);
    }
    return next;
  });
}

async function generateAccess(
  options: GenerateMenuAndRoutesOptions,
  { silent = false }: { silent?: boolean } = {},
) {
  const pageMap: ComponentRecordType = import.meta.glob('../views/**/*.vue');

  const layoutMap: ComponentRecordType = {
    BasicLayout,
    IFrameView,
  };

  return await generateAccessible(preferences.app.accessMode, {
    ...options,
    fetchMenuListAsync: async () => {
      const toastId = silent
        ? undefined
        : toast.loading(`${$t('common.loadingMenu')}...`, {
            duration: 1500,
          });
      try {
        const menus = await getAllMenusApi();
        return localizeMenuTitles(menus);
      } finally {
        if (toastId) {
          toast.dismiss(toastId);
        }
      }
    },
    // You can specify that you do not have permission to jump to the 403 page.
    forbiddenComponent,
    // if route.meta.menuVisibleWithForbidden = true
    layoutMap,
    pageMap,
  });
}

export { generateAccess };
