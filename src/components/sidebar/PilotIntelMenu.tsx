'use client';

import type { ReactElement, ReactNode } from 'react';
import { ContextMenu } from '@base-ui/react/context-menu';
import { Rocket, Trash2 } from 'lucide-react';
import { MenuItem } from '@/components/ui/menu';

export function PilotIntelMenu({
  removeLabel,
  onRemove,
  onSetShip,
  render,
  children,
}: {
  removeLabel: string;
  onRemove: () => void;
  onSetShip?: () => void;
  render: ReactElement;
  children: ReactNode;
}) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger render={render}>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="z-50 outline-none">
          <ContextMenu.Popup className="max-w-72 min-w-40 overflow-hidden rounded-lg border bg-popover p-1 text-sm text-popover-foreground shadow-md">
            {onSetShip ? (
              <MenuItem icon={<Rocket className="size-3.5" />} onClick={onSetShip}>
                Set Current Ship
              </MenuItem>
            ) : null}
            <MenuItem icon={<Trash2 className="size-3.5" />} onClick={onRemove}>
              <span className="min-w-0 break-words">{removeLabel}</span>
            </MenuItem>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
