import { useNavigate } from 'react-router';
import { useCallback, useEffect, useRef } from 'react';
import { useKeyboard, useRenderer } from '@opentui/react';
import type { KeyBinding, TextareaRenderable } from '@opentui/core';

import { Mode } from '@nightcode/database/enums';

import { useToast } from '../providers/toast';
import { useTheme } from '../providers/theme';
import { useDialog } from '../providers/dialog';
import { usePromptConfig } from '../providers/prompt';
import { useKeyboardLayer } from '../providers/keyboard-layer';

import { EmptyBorder } from './border';
import { StatusBar } from './status-bar';
import { CommandMenu } from './commands';
import type { Command } from './commands/types';
import { useCommandMenu } from './commands/use-command-menu';

type Props = {
  onSubmit: (text: string) => void;
  disabled?: boolean;
};

export const TEXTAREA_KEY_BINDINGS: KeyBinding[] = [
  { name: 'return', action: 'submit' },
  { name: 'enter', action: 'submit' },
  { name: 'return', shift: true, action: 'newline' },
  { name: 'enter', shift: true, action: 'newline' }
];

export function InputBar({ onSubmit, disabled = false }: Props) {
  const toast = useToast();
  const dialog = useDialog();
  const { colors } = useTheme();
  const navigate = useNavigate();
  const renderer = useRenderer();
  const onSubmitRef = useRef<() => void>(() => {});
  const textareaRef = useRef<TextareaRenderable>(null);
  const { isTopLayer, setResponder } = useKeyboardLayer();
  const { mode, toggleMode, setMode, setModel } = usePromptConfig();
  const {
    showCommandMenu,
    commandQuery,
    selectedIndex,
    scrollRef,
    handleContentChange,
    resolveCommand,
    setSelectedIndex
  } = useCommandMenu();

  const handleTextareaChange = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    handleContentChange(textarea.plainText);
  }, []);

  const handleSubmit = useCallback(() => {
    if (disabled) return;

    const textarea = textareaRef.current;
    if (!textarea) return;

    const text = textarea.plainText.trim();
    if (text.length === 0) return;

    onSubmit(text);
    textarea.setText('');
  }, [disabled, onSubmit]);

  const handleCommand = useCallback(
    (command: Command | undefined) => {
      const textarea = textareaRef.current;
      if (!textarea || !command) return;

      textarea.setText('');

      if (command.action) {
        command.action({
          exit: () => renderer.destroy(),
          toast,
          dialog,
          navigate,
          mode,
          setMode,
          setModel
        });
      } else {
        textarea.insertText(command.value + ' ');
      }
    },
    [dialog, mode, navigate, setMode, setModel, renderer, toast]
  );

  const handleCommandExecute = useCallback(
    (index: number) => {
      const command = resolveCommand(index);
      handleCommand(command);
    },
    [handleCommand, resolveCommand]
  );

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.onSubmit = () => {
      onSubmitRef.current();
    };
  }, []);

  onSubmitRef.current = () => {
    if (disabled) return;
    if (showCommandMenu) {
      const command = resolveCommand(selectedIndex);
      handleCommand(command);
      return;
    }

    handleSubmit();
  };

  useKeyboard((key) => {
    if (disabled) return;
    if (!isTopLayer('base')) return;
    if (key.name === 'tab') {
      key.preventDefault();
      toggleMode();
    }
  });

  useEffect(() => {
    setResponder('base', () => {
      if (disabled) return false;

      const textarea = textareaRef.current;
      if (textarea && textarea.plainText.length > 0) {
        textarea.setText('');
        return true;
      }
      return false;
    });

    return () => setResponder('base', null);
  }, [disabled, setResponder]);

  return (
    <box width="100%" alignItems="center">
      <box
        border={['left']}
        borderColor={mode === Mode.BUILD ? colors.primary : colors.planMode}
        customBorderChars={{
          ...EmptyBorder,
          vertical: '│',
          bottomLeft: '└'
        }}
        width="100%"
      >
        <box
          position="relative"
          justifyContent="center"
          paddingX={2}
          paddingY={1}
          backgroundColor={colors.surface}
          width="100%"
          gap={1}
        >
          {showCommandMenu && (
            <box
              position="absolute"
              bottom="100%"
              left={0}
              width="100%"
              backgroundColor={colors.surface}
              zIndex={10}
            >
              <CommandMenu
                query={commandQuery}
                selectedIndex={selectedIndex}
                scrollRef={scrollRef}
                onSelect={setSelectedIndex}
                onExecute={handleCommandExecute}
              />
            </box>
          )}
          <textarea
            ref={textareaRef}
            focused={!disabled && (isTopLayer('base') || isTopLayer('command'))}
            keyBindings={TEXTAREA_KEY_BINDINGS}
            onContentChange={handleTextareaChange}
            placeholder={`Demandez de que vous voulez.. "Corriger un bug dans la base de données"`}
          />
          <StatusBar />
        </box>
      </box>
    </box>
  );
}
