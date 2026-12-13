import { setDictHandler } from '@vben/stores';

import { getAllDictsApi, getDictApi, getDictVersionApi } from '#/api';

/**
 * Initialize dictionary processing and obtain dictionary data through API
 */
export function initDict() {
  setDictHandler({
    getDict(code: string) {
      return getDictApi(code);
    },
    getAllDicts() {
      return getAllDictsApi();
    },
    getVersion() {
      return getDictVersionApi();
    },
  });
}
