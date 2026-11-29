import { useState, type ReactNode } from 'react';

type ToolActions<Tool extends string> = {
  tools: readonly Tool[];
  activeTool: Tool;
  labels: Record<Tool, ReactNode>;
  onSelect: (tool: Tool) => void;
};

type MenuCopy = { coreTools: string; moreOpen: string; moreClosed: string; moreShelf: string };

export function MoreToolsMenuSlot<Tool extends string>({
  tools,
  activeTool,
  labels,
  onSelect,
  primaryCount,
  copy,
  children,
}: ToolActions<Tool> & {
  primaryCount?: number;
  copy?: MenuCopy;
  children?: (actions: ToolActions<Tool>) => ReactNode;
}) {
  const [open, setOpen] = useState(true);
  if (!primaryCount || !copy) return children ? children({ tools, activeTool, labels, onSelect }) : null;
  const secondary = tools.slice(primaryCount);
  const show = open || secondary.includes(activeTool);
  const btn = (name: Tool, cls: string) => (
    <button type="button" id={'mode-' + name} className={cls} data-testid={'mode-' + name} key={name}
      aria-pressed={activeTool === name} onClick={() => onSelect(name)}>
      <span>{labels[name]}</span>
    </button>
  );
  return (
    <div className="mt-l" data-testid="more-tools-menu">
      <div className="mt-b">
        <span className="mt-e">{copy.coreTools}</span>
        <div className="mt-p">{tools.slice(0, primaryCount).map((n) => btn(n, 'button'))}</div>
        <button type="button" className="button secondary mt-t" data-testid="more-tools-toggle"
          aria-expanded={show} aria-controls="mt-s" onClick={() => setOpen((v) => !v)}>
          <span>{show ? copy.moreOpen : copy.moreClosed}</span>
        </button>
      </div>
      <div id="mt-s" className="mt-s" data-testid="more-tools-shelf" hidden={!show}>
        <span className="mt-h">{copy.moreShelf}</span>
        <div className="mt-g">{secondary.map((n) => btn(n, 'button mt-btn'))}</div>
      </div>
    </div>
  );
}
