import { type ReactNode, useRef } from 'react';
import { TextAttributes, RGBA } from '@opentui/core';
import { useKeyboard, useTerminalDimensions } from '@opentui/react';
import { createContext, useCallback, useContext, useState } from 'react';

import { useTheme } from '../theme';
import { useKeyboardLayer } from '../keyboard-layer/index';

import type { DialogConfig } from './types';

export type DialogContextValue = {
  open: (config: DialogConfig) => void;
  close: () => void;
  confirmBash: (command: string, signal?: AbortSignal) => Promise<boolean>;
};

const DialogContext = createContext<DialogContextValue | null>(null);

export function useDialog(): DialogContextValue {
  const value = useContext(DialogContext);
  if (!value) {
    throw new Error("useDialog doit être utilisé à l'intérieur d'un DialogProvider");
  }
  return value;
}

type DialogProviderProps = {
  children: ReactNode;
};

export function DialogProvider({ children }: DialogProviderProps) {
  const { push, pop } = useKeyboardLayer();
  const currentDialogRef = useRef<DialogConfig | null>(null);
  const [currentDialog, setCurrentDialog] = useState<DialogConfig | null>(null);

  const close = useCallback(() => {
    const previous = currentDialogRef.current;

    currentDialogRef.current = null;
    setCurrentDialog(null);
    pop('dialog');

    previous?.onDismiss?.();
  }, [pop]);

  const open = useCallback(
    (config: DialogConfig) => {
      currentDialogRef.current?.onDismiss?.();

      currentDialogRef.current = config;
      setCurrentDialog(config);

      push('dialog', () => {
        close();
        return true;
      });
    },
    [close, push]
  );

  const confirmBash = useCallback(
    (command: string, signal?: AbortSignal): Promise<boolean> => {
      if (currentDialogRef.current || signal?.aborted) {
        return Promise.resolve(false);
      }

      return new Promise<boolean>((resolve) => {
        let settled = false;

        const finish = (accepted: boolean) => {
          if (settled) return;

          settled = true;
          signal?.removeEventListener('abort', onAbort);
          resolve(accepted);
        };

        const onAbort = () => {
          if (currentDialogRef.current === config) {
            close();
          } else {
            finish(false);
          }
        };

        const config: DialogConfig = {
          title: 'Autorisation Bash',
          children: (
            <BashConfirmation
              command={command}
              onAccept={() => {
                if (currentDialogRef.current !== config) return;

                finish(!signal?.aborted);
                close();
              }}
              onReject={close}
            />
          ),
          onDismiss: () => finish(false)
        };

        signal?.addEventListener('abort', onAbort, { once: true });

        open(config);
      });
    },
    [open, close]
  );

  const value: DialogContextValue = {
    open,
    close,
    confirmBash
  };

  return (
    <DialogContext.Provider value={value}>
      {children}
      <Dialog currentDialog={currentDialog} close={close} />
    </DialogContext.Provider>
  );
}

type DialogProps = {
  currentDialog: DialogConfig | null;
  close: () => void;
};

function Dialog({ currentDialog, close }: DialogProps) {
  const { colors } = useTheme();
  const { isTopLayer } = useKeyboardLayer();
  const dimensions = useTerminalDimensions();

  useKeyboard((key) => {
    if (!currentDialog || !isTopLayer('dialog')) return;

    if (key.name === 'escape') {
      close();
    }
  });

  if (!currentDialog) return null;

  const { title, children } = currentDialog;

  return (
    <box
      position="absolute"
      left={0}
      top={0}
      width={dimensions.width}
      height={dimensions.height}
      justifyContent="center"
      alignItems="center"
      backgroundColor={RGBA.fromInts(0, 0, 0, 150)}
      zIndex={100}
      onMouseDown={() => close()}
    >
      <box
        width={Math.min(60, dimensions.width - 4)}
        height="auto"
        backgroundColor={colors.dialogSurface}
        paddingX={4}
        paddingY={1}
        flexDirection="column"
        gap={1}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <box
          paddingBottom={1}
          flexDirection="row"
          alignItems="center"
          justifyContent="space-between"
        >
          <text attributes={TextAttributes.BOLD}>{title}</text>
          <text attributes={TextAttributes.DIM} onMouseDown={() => close()}>
            esc
          </text>
        </box>
        <box flexGrow={1}>{children}</box>
      </box>
    </box>
  );
}

type BashConfirmationProps = {
  command: string;
  onAccept: () => void;
  onReject: () => void;
};

function BashConfirmation({ command, onAccept, onReject }: BashConfirmationProps) {
  const { isTopLayer } = useKeyboardLayer();

  const displayedCommand = JSON.stringify(command).replace(
    /[\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\uFEFF]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
  );

  useKeyboard((key) => {
    if (!isTopLayer('dialog')) return;

    if (key.ctrl && key.name === 'y') {
      key.preventDefault();
      onAccept();
    }
  });

  return (
    <box flexDirection="column" gap={1}>
      <text fg="#EAB308">Nightcode souhaite exécuter une commande.</text>

      <scrollbox height={6} width="100%">
        <text fg="#FFFFFF" wrapMode="word">
          {displayedCommand}
        </text>
      </scrollbox>

      <text attributes={TextAttributes.DIM}>
        Cette commande dispose de vos permissions système.
      </text>

      <box flexDirection="row" gap={2}>
        <text fg="#22C55E" onMouseDown={onAccept}>
          [ Autoriser - Ctrl+Y ]
        </text>

        <text fg="#EF4444" onMouseDown={onReject}>
          [ Refuser - Esc ]
        </text>
      </box>
    </box>
  );
}
