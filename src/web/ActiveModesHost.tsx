import { lazy, Suspense, type ComponentProps } from 'react';
import PdfExtractor from './PdfExtractor';

const UtilityModes = lazy(() => import('./UtilityModes'));

type UtilityProps = ComponentProps<typeof UtilityModes>;

export default function ActiveModesHost({ extractOpened, showExtractor, opened, ...props }:
  Omit<UtilityProps, 'opened'> & { extractOpened: boolean; showExtractor: boolean; opened?: UtilityProps['opened'] }
) {
  const loading = <p className="quiet" role="status">{props.language.labels.loading}</p>;
  return <>
    {extractOpened && <div hidden={!showExtractor}><PdfExtractor arabic={props.language.arabic} /></div>}
    {opened && <Suspense fallback={props.mode && loading}><UtilityModes opened={opened} {...props} /></Suspense>}
  </>;
}
