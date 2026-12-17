<script lang="ts" setup>
import type { Recordable } from '@vben/types';

import type { SystemUserApi } from '#/api/system/user';

import { computed, nextTick, onBeforeUnmount, ref } from 'vue';

import { Tree, useVbenModal, VbenAvatar, VbenButton } from '@vben/common-ui';
import { preferences } from '@vben/preferences';

import { useVbenForm } from '#/adapter/form';
import { getMenuList } from '#/api/system/menu';
import { createUser, updateUser } from '#/api/system/user';
import { uploadUserAvatarApi } from '#/api';
import { Spin } from '#/components/ui/app';
import { $t } from '#/locales';

import { useFormSchema } from '../data';

interface DataNode {
  children?: DataNode[];
  [key: string]: any;
}

const emits = defineEmits(['success']);

const formData = ref<SystemUserApi.SystemUser>();

const [Form, formApi] = useVbenForm({
  schema: useFormSchema(),
  showDefaultActions: false,
});

const permissions = ref<DataNode[]>([]);
const loadingPermissions = ref(false);

const userCode = ref();

// Photo picker state
const saving = ref(false);
const fileInputRef = ref<HTMLInputElement>();
const pendingAvatarFile = ref<File | null>(null);
const avatarPreview = ref('');

const [Modal, modalApi] = useVbenModal<null | SystemUserApi.SystemUser>({
  async onConfirm() {
    const { valid } = await formApi.validate();
    if (!valid) return;
    const values = await formApi.getValues();
    modalApi.lock();
    saving.value = true;
    try {
      if (pendingAvatarFile.value) {
        const avatarInfo = await uploadUserAvatarApi(pendingAvatarFile.value);
        values.photoPath = (avatarInfo as any)?.avatar ?? '';
        pendingAvatarFile.value = null;
        if (avatarPreview.value) {
          URL.revokeObjectURL(avatarPreview.value);
          avatarPreview.value = '';
        }
      } else if (formData.value) {
        values.photoPath = formData.value.photoPath;
      }
      await (userCode.value
        ? updateUser(userCode.value, values)
        : createUser(values));
      emits('success');
      modalApi.close();
    } catch {
      modalApi.unlock();
    } finally {
      saving.value = false;
    }
  },

  async onOpenChange(isOpen) {
    if (isOpen) {
      const data = modalApi.getData();
      formApi.reset();

      formData.value = data ?? undefined;
      userCode.value = data?.userCode ?? undefined;

      // Reset photo picker state
      pendingAvatarFile.value = null;
      avatarPreview.value = data?.photoPath ?? '';

      if (permissions.value.length === 0) {
        await loadPermissions();
      }
      // Wait for Vue to flush DOM updates (form fields mounted)
      await nextTick();
      if (data) {
        formApi.setValues(data);
      }
    }
  },
});

defineExpose({ modalApi });

async function loadPermissions() {
  loadingPermissions.value = true;
  try {
    const res = await getMenuList();
    permissions.value = res as unknown as DataNode[];
  } finally {
    loadingPermissions.value = false;
  }
}

const getModalTitle = computed(() => {
  return formData.value?.id
    ? $t('common.edit', $t('system.user.name'))
    : $t('common.create', $t('system.user.name'));
});

function getNodeClass(node: Recordable<any>) {
  const classes: string[] = [];
  if (node.value?.type === 'button') {
    classes.push('inline-flex');
  }

  return classes.join(' ');
}

function triggerAvatarUpload() {
  fileInputRef.value?.click();
}

function onAvatarChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (!file.type.startsWith('image/')) return;
  if (avatarPreview.value && !formData.value?.photoPath) {
    URL.revokeObjectURL(avatarPreview.value);
  }
  pendingAvatarFile.value = file;
  avatarPreview.value = URL.createObjectURL(file);
}

onBeforeUnmount(() => {
  if (avatarPreview.value) URL.revokeObjectURL(avatarPreview.value);
});
</script>
<template>
  <Modal :title="getModalTitle" class="w-full max-w-[560px]">
    <div class="mx-4 mb-4 flex items-center gap-4">
      <VbenAvatar
        :src="avatarPreview || preferences.app.defaultAvatar"
        class="size-16"
      />
      <div class="flex flex-col gap-2">
        <div class="text-sm text-muted-foreground">
          {{ $t('system.user.photoPath') }}
        </div>
        <div>
          <input
            ref="fileInputRef"
            accept="image/png,image/jpeg,image/webp"
            class="hidden"
            type="file"
            @change="onAvatarChange"
          />
          <VbenButton
            size="sm"
            variant="outline"
            :disabled="saving"
            @click="triggerAvatarUpload"
          >
            {{ $t('page.auth.changeAvatar') }}
          </VbenButton>
        </div>
      </div>
    </div>
    <Form class="mx-4">
      <template #permissions="slotProps">
        <Spin :spinning="loadingPermissions" class="w-full">
          <Tree
            :tree-data="permissions"
            multiple
            bordered
            :default-expanded-level="2"
            :get-node-class="getNodeClass"
            v-bind="slotProps.componentProps"
            value-field="id"
            label-field="name"
          />
        </Spin>
      </template>
    </Form>
  </Modal>
</template>
