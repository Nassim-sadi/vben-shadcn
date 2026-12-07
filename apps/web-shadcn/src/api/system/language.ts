import type { Recordable } from '@vben/types';

import { requestClient } from '#/api/request';

export namespace SystemLanguageApi {
  export interface Language {
    [key: string]: any;
    createTime?: string;
    createUserCode?: string;
    createUserName?: string;
    dayjsLocale?: null | string;
    direction: 'ltr' | 'rtl' | string;
    displayOrder: number;
    fallbackLang?: null | string;
    fflag: 'N' | 'Y';
    isDefault: boolean;
    langCode: string;
    langName: string;
    nativeName: string;
    remark?: null | string;
    updateTime?: string;
    updateUserCode?: string;
    updateUserName?: string;
  }

  export interface LanguageInput {
    dayjsLocale?: null | string;
    direction?: string;
    displayOrder?: number;
    fallbackLang?: null | string;
    fflag?: 'N' | 'Y';
    isDefault?: boolean;
    langCode?: string;
    langName?: string;
    nativeName?: string;
    remark?: null | string;
  }
}

export async function getLanguageList(params: Recordable<any> = {}) {
  return requestClient.get<SystemLanguageApi.Language[]>(
    '/system/language/list',
    { params },
  );
}

export async function createLanguage(data: SystemLanguageApi.LanguageInput) {
  return requestClient.post<SystemLanguageApi.Language>(
    '/system/language',
    data,
  );
}

export async function updateLanguage(
  langCode: string,
  data: SystemLanguageApi.LanguageInput,
) {
  return requestClient.put<SystemLanguageApi.Language>(
    `/system/language/${encodeURIComponent(langCode)}`,
    data,
  );
}

export async function setDefaultLanguage(langCode: string) {
  return requestClient.put<SystemLanguageApi.Language>(
    `/system/language/${encodeURIComponent(langCode)}/default`,
  );
}

export async function deleteLanguage(langCode: string) {
  return requestClient.delete<boolean>(
    `/system/language/${encodeURIComponent(langCode)}`,
  );
}
