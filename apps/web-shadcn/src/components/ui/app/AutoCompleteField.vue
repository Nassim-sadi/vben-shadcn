<script lang="ts" setup>
import type { HTMLAttributes } from 'vue';

import type { Ref } from 'vue';

import { computed, ref, toValue, useAttrs, watch } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { Input } from '@vben-core/shadcn-ui';

defineOptions({ inheritAttrs: false });

interface OptionItem {
  label: string;
  value: string;
}

const props = withDefaults(
  defineProps<{
    allowClear?: boolean;
    disabled?: boolean;
    modelValue?: null | string;
    options?: Array<OptionItem | string> | Ref<Array<OptionItem | string>>;
    placeholder?: string;
  }>(),
  {
    allowClear: false,
    disabled: false,
    modelValue: undefined,
    options: () => [],
    placeholder: undefined,
  },
);

const emit = defineEmits<{
  'update:modelValue': [null | string | undefined];
}>();

const attrs = useAttrs();
const open = ref(false);
const query = ref(props.modelValue ?? '');

watch(
  () => props.modelValue,
  (val) => {
    const next = val ?? '';
    if (next !== query.value) {
      query.value = next;
    }
  },
);

const normalizedOptions = computed<OptionItem[]>(() =>
  ((toValue(props.options) as any[]) ?? []).map((item: any) =>
    typeof item === 'string'
      ? { label: item, value: item }
      : { label: String(item.label ?? item.value ?? ''), value: String(item.value ?? '') },
  ),
);

const filteredOptions = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return normalizedOptions.value;
  return normalizedOptions.value.filter((item) => {
    const label = item.label.toLowerCase();
    const value = item.value.toLowerCase();
    return label.includes(q) || value.includes(q);
  });
});

function onInput(value: string | number) {
  const text = String(value ?? '');
  query.value = text;
  open.value = true;
  emit('update:modelValue', text || undefined);
}

function onFocus() {
  if (!props.disabled) {
    open.value = true;
  }
}

function onSelect(item: OptionItem) {
  query.value = item.value;
  emit('update:modelValue', item.value);
  open.value = false;
}

function onClear() {
  query.value = '';
  emit('update:modelValue', undefined);
  open.value = false;
}

function onBlur() {
  window.setTimeout(() => {
    open.value = false;
  }, 120);
}

const inputClass = computed(
  () => (attrs.class as HTMLAttributes['class']) ?? '',
);

const showClear = computed(
  () => props.allowClear && !props.disabled && !!query.value,
);
</script>

<template>
  <div class="relative w-full">
    <Input
      :class="[inputClass, showClear ? 'pr-8' : '']"
      :disabled="disabled"
      :model-value="query"
      :placeholder="placeholder"
      autocomplete="off"
      @blur="onBlur"
      @focus="onFocus"
      @update:model-value="onInput"
    />
    <button
      v-if="showClear"
      class="hover:bg-accent absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5"
      type="button"
      @mousedown.prevent
      @click.stop="onClear"
    >
      <IconifyIcon class="text-muted-foreground size-3.5" icon="lucide:x" />
    </button>
    <div
      v-if="open && filteredOptions.length > 0"
      class="bg-popover text-popover-foreground absolute z-50 mt-1 max-h-56 w-full overflow-auto rounded-md border p-1 shadow-md"
    >
      <button
        v-for="item in filteredOptions"
        :key="item.value + '::' + item.label"
        class="hover:bg-accent hover:text-accent-foreground w-full rounded-sm px-2 py-1.5 text-left text-sm"
        type="button"
        @mousedown.prevent="onSelect(item)"
      >
        <span>{{ item.label }}</span>
        <span
          v-if="item.label !== item.value"
          class="text-muted-foreground ml-2 text-xs"
        >
          {{ item.value }}
        </span>
      </button>
    </div>
  </div>
</template>


