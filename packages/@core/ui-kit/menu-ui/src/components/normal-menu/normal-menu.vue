<script setup lang="ts">
import type { MenuRecordRaw } from '@vben-core/typings';

import type { NormalMenuProps } from './normal-menu';

import { useNamespace } from '@vben-core/composables';
import { VbenIcon } from '@vben-core/shadcn-ui';

interface Props extends NormalMenuProps {}

defineOptions({
  name: 'NormalMenu',
});

const props = withDefaults(defineProps<Props>(), {
  activePath: '',
  collapse: false,
  menus: () => [],
  theme: 'dark',
});

const emit = defineEmits<{
  enter: [MenuRecordRaw];
  select: [MenuRecordRaw];
}>();

const { b, e, is } = useNamespace('normal-menu');

function menuIcon(menu: MenuRecordRaw) {
  return props.activePath === menu.path
    ? menu.activeIcon || menu.icon
    : menu.icon;
}

function menuTitle(menu: MenuRecordRaw) {
  // Mixed-nav root menus are rendered as compact tiles (icon + short label),
  // so prefer an explicit short label over the translated full title.
  const meta = ((menu as any).meta ?? {}) as Record<string, unknown>;
  return (typeof meta.shortTitle === 'string' && meta.shortTitle) || menu.name;
}
</script>

<template>
  <ul
    :class="[
      theme,
      b(),
      is('collapse', collapse),
      is(theme, true),
      is('rounded', rounded),
    ]"
    class="relative"
  >
    <template v-for="menu in menus" :key="menu.path">
      <li
        :class="[e('item'), is('active', activePath === menu.path)]"
        @click="() => emit('select', menu)"
        @mouseenter="() => emit('enter', menu)"
      >
        <VbenIcon :class="e('icon')" :icon="menuIcon(menu)" fallback />

        <span :class="e('name')" class="truncate" :title="menu.name"> {{ menuTitle(menu) }}</span>
      </li>
    </template>
  </ul>
</template>
<style scoped>
@reference "@vben/tailwind-config/theme";

.vben-normal-menu {
  --menu-item-margin-y: 4px;
  --menu-item-margin-x: 0px;
  --menu-item-padding-y: 9px;
  --menu-item-padding-x: 10px;
  --menu-item-radius: 0px;

  height: calc(100% - 4px);
}

.vben-normal-menu.is-rounded {
  --menu-item-radius: 6px;
  --menu-item-margin-x: 8px;
}

.vben-normal-menu.is-dark .vben-normal-menu__item {
  @apply text-foreground/80;
}

.vben-normal-menu.is-dark .vben-normal-menu__item:not(.is-active):hover {
  color: hsl(var(--brand-accent-foreground));
}

.vben-normal-menu.is-dark .vben-normal-menu__item.is-active {
  color: hsl(var(--brand-accent-foreground));
}

.vben-normal-menu.is-dark
  .vben-normal-menu__item.is-active
  .vben-normal-menu__name,
.vben-normal-menu.is-dark
  .vben-normal-menu__item.is-active
  .vben-normal-menu__icon {
  color: hsl(var(--brand-accent-foreground));
}

.vben-normal-menu.is-collapse .vben-normal-menu__item {
  justify-content: center;
  gap: 0;
}

.vben-normal-menu.is-collapse .vben-normal-menu__name {
  width: 0;
  height: 0;
  margin-top: 0;
  overflow: hidden;
  opacity: 0;
}

.vben-normal-menu.is-collapse .vben-normal-menu__icon {
  font-size: calc(var(--font-size-base, 16px) * 1.25);
}

.vben-normal-menu__item {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;

  padding: var(--menu-item-padding-y) var(--menu-item-padding-x);
  margin: var(--menu-item-margin-y) var(--menu-item-margin-x);
  color: hsl(var(--foreground) / 78%);
  cursor: pointer;
  border-radius: var(--menu-item-radius);
  transition:
    background 0.15s ease,
    padding 0.15s ease,
    border-color 0.15s ease;
}

.vben-normal-menu__item.is-active {
  background-color: hsl(var(--brand-accent));
  color: hsl(var(--brand-accent-foreground));
}

.vben-normal-menu__item.is-active .vben-normal-menu__name,
.vben-normal-menu__item.is-active .vben-normal-menu__icon {
  color: hsl(var(--brand-accent-foreground));
  font-weight: 600;
}

.vben-normal-menu__item:not(.is-active):hover {
  background-color: hsl(var(--brand-accent-hover));
  color: hsl(var(--foreground));
}

.vben-normal-menu__item:hover .vben-normal-menu__icon {
  transform: scale(1.05);
}

.vben-normal-menu__icon {
  @apply max-h-5;

  flex-shrink: 0;
  font-size: calc(var(--font-size-base, 16px) * 1.1);
  transition: all 0.25s ease;
}

.vben-normal-menu__name {
  width: auto;
  min-width: 0;
  margin: 0;
  flex: 1;
  font-size: calc(var(--font-size-base, 16px) * 0.82);
  font-weight: 400;
  line-height: 1.4;
  text-align: left;
  white-space: nowrap;
  transition: all 0.25s ease;
}
</style>
