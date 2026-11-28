import { lazy, memo, Suspense, useLayoutEffect } from 'react';
import { useWorkbench } from './useWorkbench';

const BatchSession = lazy(() => import('./BatchSession'));

export default memo(function WorkbenchRuntime({ locale, publish }: {
  locale: 'en' | 'ar';
  publish: (desk: ReturnType<typeof useWorkbench>) => void;
}) {
  const desk = useWorkbench(locale);
  useLayoutEffect(() => { publish(desk); }, [desk, publish]);
  return desk.batchSession && <Suspense><BatchSession {...desk.batchSession} /></Suspense>;
});
