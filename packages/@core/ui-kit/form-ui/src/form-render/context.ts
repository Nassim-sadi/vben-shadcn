import type { FormLabelWidthContext, FormRenderProps } from '../types';

import { computed } from 'vue';

import { createContext } from '@vben-core/shadcn-ui';

export interface FormRenderContext
  extends FormLabelWidthContext, FormRenderProps {
  canCollapse?: boolean;
  isCalculated?: boolean;
}

export const [injectRenderFormProps, provideFormRenderProps] =
  createContext<FormRenderContext>('FormRenderProps');

export const useFormContext = () => {
  const formRenderProps = injectRenderFormProps();

  const isVertical = computed(() => formRenderProps.layout === 'vertical');

  const componentMap = computed(() => formRenderProps.componentMap);
  const componentBindEventMap = computed(
    () => formRenderProps.componentBindEventMap,
  );
  return {
    componentBindEventMap,
    componentMap,
    isVertical,
  };
};
