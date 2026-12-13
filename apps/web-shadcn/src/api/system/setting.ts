import { requestClient } from '#/api/request';

export namespace SystemSettingApi {
  export interface Setting {
    [key: string]: any;
    createTime?: string;
    createUserCode?: string;
    createUserName?: string;
    description?: null | string;
    displayOrder?: number;
    fflag: 'N' | 'Y';
    settingKey: string;
    settingType: 'image' | 'text';
    remark?: null | string;
    settingValue: string;
    updateTime?: string;
    updateUserCode?: string;
    updateUserName?: string;
  }

  export type PublicSettings = Record<string, string>;
}

/** Anonymous branding values used before authentication. */
export async function getPublicSettings() {
  return requestClient.get<SystemSettingApi.PublicSettings>(
    '/system/setting/public',
  );
}

export async function getSettingList() {
  return requestClient.get<SystemSettingApi.Setting[]>('/system/setting/list');
}

export async function updateSetting(settingKey: string, settingValue: string) {
  return requestClient.put<SystemSettingApi.Setting>(
    `/system/setting/${encodeURIComponent(settingKey)}`,
    { settingValue },
  );
}

/** Uploads a PNG, JPEG, or WebP image for a public branding setting. */
export async function uploadSettingImage(settingKey: string, file: File) {
  return requestClient.upload<{ url: string }>(
    `/system/setting/${encodeURIComponent(settingKey)}/image`,
    { file },
  );
}
