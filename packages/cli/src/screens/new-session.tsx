import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { SessionShell } from '../components/session-shell';
import { BotMessage, ErrorMessage, UserMessage } from '../components/messages';

export function NewSession() {
  const location = useLocation();
  const navigate = useNavigate();

  const state = location.state as { message?: string } | null;

  useEffect(() => {
    if (!state?.message) {
      navigate('/', { replace: true });
    }
  }, [navigate, state]);

  if (!state?.message) return null;

  return (
    <SessionShell onSubmit={() => {}} inputDisabled loading>
      <UserMessage message={state.message} />
      <BotMessage
        content="Exemple hardcodé de message de bot pour le layout."
        model="opus-4-6"
      />
      <ErrorMessage message="Exemple de message d'erreur hardcodé" />
    </SessionShell>
  );
}
