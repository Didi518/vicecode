import { Outlet } from 'react-router';

import { ToastProvider } from '../providers/toast';
import { ThemeProvider } from '../providers/theme';
import { DialogProvider } from '../providers/dialog';
import { PromptConfigProvider } from '../providers/prompt';
import { KeyboardLayerProvider } from '../providers/keyboard-layer';

import { ThemedRoot } from './themed-root';

export function RootLayout() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <KeyboardLayerProvider>
          <DialogProvider>
            <PromptConfigProvider>
              <ThemedRoot>
                <Outlet />
              </ThemedRoot>
            </PromptConfigProvider>
          </DialogProvider>
        </KeyboardLayerProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
