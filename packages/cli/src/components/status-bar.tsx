import { TextAttributes } from '@opentui/core';

import { Mode } from '@nightcode/database/enums';

import { useTheme } from '../providers/theme';
import { usePromptConfig } from '../providers/prompt';

export function StatusBar() {
  const { colors } = useTheme();
  const { mode, model } = usePromptConfig();

  return (
    <box flexDirection="row" gap={1}>
      <text fg={mode === Mode.PLAN ? colors.planMode : colors.primary}>
        {mode === Mode.PLAN ? 'Plan' : 'Build'}
      </text>
      <text attributes={TextAttributes.DIM} fg={colors.dimSeparator}>
        ›
      </text>
      <text>{model}</text>
    </box>
  );
}
