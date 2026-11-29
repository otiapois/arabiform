import type { ReactNode } from 'react';

type ToolActions<Tool extends string> = {
  tools: readonly Tool[];
  activeTool: Tool;
  labels: Record<Tool, ReactNode>;
  onSelect: (tool: Tool) => void;
};

export function MoreToolsMenuSlot<Tool extends string>({ children, ...actions }: ToolActions<Tool> & {
  children: (actions: ToolActions<Tool>) => ReactNode;
}) {
  return children(actions);
}
