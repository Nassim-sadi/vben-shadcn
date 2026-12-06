import type { RouteRecordRaw } from 'vue-router';

import { mergeRouteModules, traverseTreeValues } from '@vben/utils';

import { $t } from '#/locales';

import { coreRoutes, fallbackNotFoundRoute } from './core';

const dynamicRouteFiles = import.meta.glob('./modules/**/*.ts', {
  eager: true,
});

// Uncomment and create folder if needed
// const externalRouteFiles = import.meta.glob('./external/**/*.ts', { eager: true });
// const staticRouteFiles = import.meta.glob('./static/**/*.ts', { eager: true });

/** Dynamic routes */
const dynamicRoutes: RouteRecordRaw[] = mergeRouteModules(dynamicRouteFiles);

/** External route list, accessing these pages doesn't need Layout, may be embedded in other systems (won't show in menu) */
// const externalRoutes: RouteRecordRaw[] = mergeRouteModules(externalRouteFiles);
// const staticRoutes: RouteRecordRaw[] = mergeRouteModules(staticRouteFiles);
const staticRoutes: RouteRecordRaw[] = [];
const externalRoutes: RouteRecordRaw[] = [];

const profileRoute: RouteRecordRaw = {
  component: () => import('#/layouts/basic.vue'),
  meta: {
    hideChildrenInMenu: true,
    title: $t('page.auth.profile'),
  },
  name: 'Profile',
  path: '/profile',
  redirect: '/profile/index',
  children: [
    {
      name: 'ProfileIndex',
      path: 'index',
      component: () => import('#/views/_core/profile/index.vue'),
      meta: {
        hideInMenu: true,
        icon: 'lucide:user',
        title: $t('page.auth.profile'),
      },
    },
  ],
};

/** Route list, composed of basic routes, external routes and 404 fallback route
 *  No permission verification required (will always show in menu) */
const routes: RouteRecordRaw[] = [
  ...coreRoutes,
  profileRoute,
  ...externalRoutes,
  fallbackNotFoundRoute,
];

/** Basic route list, these routes do not need to enter permission interception */
const coreRouteNames = traverseTreeValues(coreRoutes, (route) => route.name);

/** Route list with permission verification, including dynamic routes and static routes */
const accessRoutes = [...dynamicRoutes, ...staticRoutes];

const componentKeys: string[] = Object.keys(
  import.meta.glob('../../views/**/*.vue'),
)
  .filter((item) => !item.includes('/modules/'))
  .map((v) => {
    const path = v.replace('../../views/', '/');
    return path.endsWith('.vue') ? path.slice(0, -4) : path;
  });

export { accessRoutes, componentKeys, coreRouteNames, routes };
