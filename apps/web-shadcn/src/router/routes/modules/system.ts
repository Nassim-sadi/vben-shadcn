import type { RouteRecordRaw } from 'vue-router';

import { $t } from '#/locales';

const routes: RouteRecordRaw[] = [
  {
    meta: {
      icon: 'ion:settings-outline',
      order: 9997,
      title: $t('system.title'),
    },
    name: 'System',
    path: '/system',
    children: [
      {
        path: 'user',
        name: 'SystemUser',
        meta: {
          icon: 'mdi:user',
          title: $t('system.user.title'),
        },
        component: () => import('#/views/system/user/list.vue'),
      },
      {
        path: 'role',
        name: 'SystemRole',
        meta: {
          icon: 'mdi:account-group',
          title: $t('system.role.title'),
        },
        component: () => import('#/views/system/role/list.vue'),
      },
      {
        path: 'menu',
        name: 'SystemMenu',
        meta: {
          icon: 'mdi:menu',
          title: $t('system.menu.title'),
        },
        component: () => import('#/views/system/menu/list.vue'),
      },
      {
        path: 'dept',
        name: 'SystemDept',
        meta: {
          icon: 'charm:organisation',
          title: $t('system.dept.title'),
        },
        component: () => import('#/views/system/dept/list.vue'),
      },
      {
        path: 'log',
        name: 'SystemLog',
        meta: {
          icon: 'mdi:file-document-outline',
          title: $t('system.log.title'),
        },
        component: () => import('#/views/system/log/list.vue'),
      },
      {
        path: 'language',
        name: 'SystemLanguage',
        meta: {
          icon: 'mdi:translate-variant',
          title: $t('system.language.title'),
        },
        component: () => import('#/views/system/language/list.vue'),
      },
      {
        path: 'translation',
        name: 'SystemTranslation',
        meta: {
          icon: 'mdi:translate',
          title: $t('system.translation.title'),
        },
        component: () => import('#/views/system/translation/list.vue'),
      },
      {
        path: 'setting',
        name: 'SystemSetting',
        meta: {
          icon: 'mdi:cog-outline',
          title: $t('system.setting.title'),
        },
        component: () => import('#/views/system/setting/list.vue'),
      },
    ],
  },
];

export default routes;
