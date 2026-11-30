import { lazy, type ComponentProps } from 'react';
import { flushSync } from 'react-dom';

const PrepressCheck = lazy(() => import('./PrepressCheck'));
const PricingActionModal = lazy(() => import('./components/PricingActionModal'));
const ShortcutsDialog = lazy(() => import('./ShortcutsDialog'));

type Props =
  | ({ view: 'prepress' } & ComponentProps<typeof PrepressCheck>)
  | ({ view: 'pricing'; trigger: HTMLElement } & ComponentProps<typeof PricingActionModal>)
  | ({ view: 'shortcuts'; trigger: HTMLElement } & ComponentProps<typeof ShortcutsDialog>);

export default function ActiveOverlays(props: Props) {
  if (props.view === 'prepress') {
    const { view, onClose, ...panel } = props;
    return <PrepressCheck {...panel} onClose={() => {
      onClose();
      document.getElementById('check-before-export')?.focus();
    }} />;
  }
  const close = () => {
    // Clear the dismissed dialog before a new shortcut reuses the same trigger.
    flushSync(props.onClose);
    props.trigger.focus({ preventScroll: true });
  };
  if (props.view === 'pricing') return <PricingActionModal offerId={props.offerId} arabic={props.arabic} onClose={close} />;
  return <ShortcutsDialog arabic={props.arabic} characterKeys={props.characterKeys}
    onChangeCharacterKeys={props.onChangeCharacterKeys} onClose={close} />;
}
