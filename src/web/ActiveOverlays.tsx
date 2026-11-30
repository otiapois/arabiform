import { lazy, useLayoutEffect, type ComponentProps } from 'react';
import { flushSync } from 'react-dom';
import { prepressDescription, type HeroSeverity } from './WorkbenchStaticCopy';

const PrepressCheck = lazy(() => import('./PrepressCheck'));
const PricingActionModal = lazy(() => import('./components/PricingActionModal'));
const ShortcutsDialog = lazy(() => import('./ShortcutsDialog'));

type Props =
  | ({ view: 'prepress'; severity?: HeroSeverity; syncStatic: boolean } & ComponentProps<typeof PrepressCheck>)
  | ({ view: 'pricing'; trigger: HTMLElement } & ComponentProps<typeof PricingActionModal>)
  | ({ view: 'shortcuts'; trigger: HTMLElement } & ComponentProps<typeof ShortcutsDialog>);

function PrepressOverlay({ severity, syncStatic, onClose, ...panel }: Extract<Props, { view: 'prepress' }>) {
  const description = prepressDescription(panel.language, severity);
  useLayoutEffect(() => {
    if (!syncStatic) return;
    const trigger = document.getElementById('check-before-export');
    if (!trigger) return;
    if (severity && description) {
      trigger.dataset.severity = severity;
      trigger.setAttribute('aria-description', description);
    } else {
      delete trigger.dataset.severity;
      trigger.removeAttribute('aria-description');
    }
  }, [syncStatic, severity, description]);
  return <PrepressCheck {...panel} onClose={() => {
    onClose();
    document.getElementById('check-before-export')?.focus();
  }} />;
}

export default function ActiveOverlays(props: Props) {
  if (props.view === 'prepress') return <PrepressOverlay {...props} />;
  const close = () => {
    // Clear the dismissed dialog before a new shortcut reuses the same trigger.
    flushSync(props.onClose);
    props.trigger.focus({ preventScroll: true });
  };
  if (props.view === 'pricing') return <PricingActionModal offerId={props.offerId} arabic={props.arabic} onClose={close} />;
  return <ShortcutsDialog arabic={props.arabic} characterKeys={props.characterKeys}
    onChangeCharacterKeys={props.onChangeCharacterKeys} onClose={close} />;
}
