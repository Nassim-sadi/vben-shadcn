<script lang="ts" setup>
import type { SystemDeptApi } from '#/api/system/dept';

import { computed, ref } from 'vue';
import { toast } from 'vue-sonner';

import { useVbenModal } from '@vben/common-ui';

import { Button } from '@vben-core/shadcn-ui';

import { useVbenForm } from '#/adapter/form';
import { createDept, updateDept } from '#/api/system/dept';
import { $t } from '#/locales';

import { useSchema } from '../data';

const emit = defineEmits(['success']);
const formData = ref<SystemDeptApi.SystemDept>();
const deptLogo = ref<string>();
type DeptModalData =
  | null
  | SystemDeptApi.SystemDept
  | { pid: SystemDeptApi.SystemDept['pid'] };

const getTitle = computed(() => {
  return formData.value?.id
    ? $t('ui.actionTitle.edit', [$t('system.dept.name')])
    : $t('ui.actionTitle.create', [$t('system.dept.name')]);
});

const [Form, formApi] = useVbenForm({
  layout: 'vertical',
  schema: useSchema(),
  showDefaultActions: false,
});

function resetForm() {
  formApi.reset();
  formApi.setValues(formData.value || {});
  deptLogo.value = formData.value?.deptLogo || undefined;
}

async function onLogoChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    toast.error($t('system.dept.logoInvalidType'));
    return;
  }
  if (file.size > 256 * 1024) {
    toast.error($t('system.dept.logoTooLarge'));
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      deptLogo.value = reader.result;
    }
  };
  reader.readAsDataURL(file);
}

function clearLogo() {
  deptLogo.value = undefined;
}

const [Modal, modalApi] = useVbenModal<DeptModalData>({
  async onConfirm() {
    const { valid } = await formApi.validate();
    if (valid) {
      modalApi.lock();
      const data = await formApi.getValues();
      try {
        await (formData.value?.id
          ? updateDept(formData.value.id, {
              ...data,
              deptLogo: deptLogo.value ?? null,
            })
          : createDept({ ...data, deptLogo: deptLogo.value ?? null }));
        modalApi.close();
        emit('success');
      } finally {
        modalApi.lock(false);
      }
    }
  },
  onOpenChange(isOpen) {
    if (isOpen) {
      const data = modalApi.getData();
      if (data) {
        formData.value = 'id' in data ? data : undefined;
        deptLogo.value =
          ('id' in data ? data.deptLogo : undefined) || undefined;
        const formValues = {
          ...data,
          ...(data.pid === '0' ? { pid: undefined } : {}),
        };
        formApi.setValues(formValues);
      } else {
        formData.value = undefined;
        deptLogo.value = undefined;
        formApi.reset();
      }
    }
  },
});

defineExpose({ modalApi });
</script>

<template>
  <Modal :title="getTitle" class="w-full max-w-[480px]">
    <Form class="mx-4" />
    <div class="mx-4 mb-4">
      <div class="mb-2 text-sm font-medium">
        {{ $t('system.dept.deptLogo') }}
      </div>
      <div class="flex items-center gap-3">
        <div
          class="bg-muted flex size-12 items-center justify-center overflow-hidden rounded-md border"
        >
          <img
            v-if="deptLogo"
            :alt="$t('system.dept.deptLogo')"
            class="size-full object-cover"
            :src="deptLogo"
          />
          <span v-else class="text-muted-foreground text-xs">{{
            $t('common.noData')
          }}</span>
        </div>
        <label class="inline-flex cursor-pointer">
          <input
            accept="image/*"
            class="hidden"
            type="file"
            @change="onLogoChange"
          />
          <span
            class="border-input bg-background hover:bg-accent hover:text-accent-foreground inline-flex h-8 items-center rounded-md border px-3 text-xs shadow-sm"
          >
            {{ $t('system.dept.uploadLogo') }}
          </span>
        </label>
        <Button v-if="deptLogo" size="sm" variant="ghost" @click="clearLogo">
          {{ $t('system.dept.removeLogo') }}
        </Button>
      </div>
      <div class="text-muted-foreground mt-2 text-xs">
        {{ $t('system.dept.logoHint') }}
      </div>
    </div>
    <template #prepend-footer>
      <div class="flex-auto">
        <Button type="primary" danger @click="resetForm">
          {{ $t('common.reset') }}
        </Button>
      </div>
    </template>
  </Modal>
</template>
