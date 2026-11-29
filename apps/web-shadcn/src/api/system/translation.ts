import type { Recordable } from '@vben/types';

import { requestClient } from '#/api/request';

export namespace SystemTranslationApi {
  export interface Translation {
    [key: string]: any;
    createTime?: string;
    createUserCode?: string;
    createUserName?: string;
    displayOrder: number;
    fflag: 'N' | 'Y';
    id: number;
    langCode: string;
    module?: string;
    remark?: string;
    translationKey: string;
    translationValue?: string;
    updateTime?: string;
    updateUserCode?: string;
    updateUserName?: string;
  }

  export interface TranslationPage {
    items: Translation[];
    total: number;
  }

  export type TranslationInput = Pick<
    Translation,
    | 'displayOrder'
    | 'fflag'
    | 'langCode'
    | 'module'
    | 'remark'
    | 'translationKey'
    | 'translationValue'
  >;
}

export async function getTranslationList(params: Recordable<any>) {
  return requestClient.get<SystemTranslationApi.TranslationPage>(
    '/system/translation/list',
    { params },
  );
}

export async function updateTranslation(
  id: number,
  data: SystemTranslationApi.TranslationInput,
) {
  return requestClient.put<SystemTranslationApi.Translation>(
    `/system/translation/${id}`,
    data,
  );
}
