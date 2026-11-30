import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { FillWorkbenchPane, type FillPaneProps, type FillPaneSeed } from './FillWorkbenchPane';
import type { FillDrawer } from './startup-actions';

type Props = FillPaneProps & {
  host: HTMLDivElement;
  initialLanguage: FillPaneProps['language'];
  idlePanels?: FillPaneProps['initialPanels'];
  coldDrawers: ReadonlyMap<FillDrawer, HTMLDetailsElement>;
  onReady: () => void;
};

function MountedPane({ onCommit, ...props }: Parameters<typeof FillWorkbenchPane>[0] & { onCommit: () => void }) {
  useLayoutEffect(onCommit, [onCommit]);
  return <FillWorkbenchPane {...props} />;
}

export default function ActiveFillPane({ host, initialLanguage, idlePanels, coldDrawers, onReady, ...current }: Props) {
  const root = useRef<Root>(undefined);
  const [booted, setBooted] = useState(false);
  const initial = useRef({ initialLanguage, idlePanels, coldDrawers, onReady, current });
  useLayoutEffect(() => {
    const first = initial.current;
    const onCommit = () => {
      first.onReady();
      setBooted(true);
    };
    const staticPane = Boolean(first.idlePanels);
    const seed: FillPaneSeed = {
      pattern: host.querySelector<HTMLInputElement>('.pattern-input')?.value,
      cliSummary: host.querySelector('[data-fill-drawer="cli"] > summary')?.outerHTML,
      details: {},
    };
    for (const [drawer, element] of first.coldDrawers) seed.details[drawer] = element.open;
    const pane = <MountedPane {...first.current} seed={seed} onCommit={onCommit}
      language={staticPane ? first.initialLanguage : first.current.language}
      initialPanels={staticPane ? first.idlePanels : first.current.initialPanels}
      desk={staticPane ? undefined : first.current.desk} hidden={false} hydrating={staticPane} />;
    root.current = staticPane ? hydrateRoot(host, pane) : createRoot(host);
    if (!staticPane) root.current.render(pane);
    const mountedRoot = root.current;
    return () => { queueMicrotask(() => mountedRoot.unmount()); };
  }, [host]);

  useLayoutEffect(() => {
    if (booted) root.current?.render(<MountedPane {...current} onCommit={onReady} />);
  });
  return null;
}
