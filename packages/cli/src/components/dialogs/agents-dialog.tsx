import { useCallback } from 'react';

import { Mode, type ModeType } from '@nightcode/shared';

import { useDialog } from '../../providers/dialog';
import { DialogSearchList } from '../dialog-search-list';

const AVAILABLE_MODES: ModeType[] = [Mode.PLAN, Mode.BUILD];

type AgentsDialogContentProps = {
  currentMode: ModeType;
  onSelectMode: (mode: ModeType) => void;
};

function getModeLabel(mode: ModeType) {
  return mode === Mode.PLAN ? 'Plan' : 'Build';
}

export const AgentsDialogContent = ({ currentMode, onSelectMode }: AgentsDialogContentProps) => {
  const dialog = useDialog();

  const handleSelect = useCallback(
    (nextMode: ModeType) => {
      onSelectMode(nextMode);
      dialog.close();
    },
    [dialog, onSelectMode]
  );

  return (
    <DialogSearchList
      items={AVAILABLE_MODES}
      onSelect={handleSelect}
      filterFn={(item, query) => getModeLabel(item).toLowerCase().includes(query.toLowerCase())}
      renderItem={(item, isSelected) => (
        <text selectable={false} fg={isSelected ? 'black' : 'white'}>
          {item === currentMode ? ' • ' : '   '}
          {getModeLabel(item)}
        </text>
      )}
      getKey={(item) => item}
      placeholder="Recherche d'agents"
      emptyText="Aucun agent trouvé"
    />
  );
};
