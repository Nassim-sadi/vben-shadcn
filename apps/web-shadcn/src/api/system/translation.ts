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
    'fflag' | 'langCode' | 'translationKey' | 'translationValue'
  >;

  export interface MatrixLanguage {
    code: string;
    label: string;
    nativeName: string;
  }

  export interface MatrixCell {
    fflag?: 'N' | 'Y';
    id?: number;
    value?: null | string;
    /** Full-precision updateDate used for optimistic concurrency. */
    version?: null | string;
  }

  export interface MatrixItem {
    cells: Record<string, MatrixCell | null>;
    displayOrder: number;
    isSystem?: boolean;
    module?: null | string;
    translationKey: string;
  }

  export interface TranslationKeyInput {
    displayOrder?: number;
    module?: string;
    translationKey: string;
  }

  export interface MatrixResponse {
    items: MatrixItem[];
    languages: MatrixLanguage[];
    total: number;
  }

  export interface MatrixSaveInput {
    translationKey: string;
    /** Empty/null means reset to the bundled default. */
    values: Record<string, null | string>;
    versions: Record<string, string>;
  }

  export interface MatrixSaveResult {
    conflicts: string[];
    errors: Record<string, string>;
  }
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

export async function getTranslationMatrix(params: Recordable<any>) {
  return requestClient.get<SystemTranslationApi.MatrixResponse>(
    '/system/translation/matrix',
    { params },
  );
}

export async function saveTranslationMatrix(
  data: SystemTranslationApi.MatrixSaveInput,
) {
  return requestClient.put<SystemTranslationApi.MatrixSaveResult>(
    '/system/translation/matrix',
    data,
  );
}

export async function createTranslationKey(
  data: SystemTranslationApi.TranslationKeyInput,
) {
  return requestClient.post<SystemTranslationApi.MatrixItem>(
    '/system/translation/key',
    data,
  );
}

export async function deleteTranslationKey(translationKey: string) {
  return requestClient.delete<boolean>(
    `/system/translation/key/${encodeURIComponent(translationKey)}`,
  );
}
