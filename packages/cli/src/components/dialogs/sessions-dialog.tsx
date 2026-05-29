import { format } from 'date-fns';
import { useNavigate } from 'react-router';
import { TextAttributes } from '@opentui/core';
import type { InferResponseType } from 'hono/client';
import { useCallback, useEffect, useState } from 'react';

import { apiClient } from '../../lib/api-client';
import { useToast } from '../../providers/toast';
import { useDialog } from '../../providers/dialog';
import { getErrorMessage } from '../../lib/http-errors';
import { DialogSearchList } from '../dialog-search-list';

type Session = InferResponseType<(typeof apiClient.sessions)['$get'], 200>[number];

export const SessionsDialogContent = () => {
  const { show } = useToast();
  const { close } = useDialog();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<Session[]>([]);

  useEffect(() => {
    let ignore = false;

    const fetchSessions = async () => {
      try {
        const res = await apiClient.sessions.$get();
        if (!res.ok) {
          throw new Error(await getErrorMessage(res));
        }

        const data = await res.json();

        if (!ignore) {
          setSessions(data);
        }
      } catch (error) {
        if (!ignore) {
          show({
            variant: 'error',
            message:
              error instanceof Error ? error.message : 'Erreur lors de la récupération des sessions'
          });

          close();
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    fetchSessions();

    return () => {
      ignore = true;
    };
  }, [close, show]);

  const handleSelect = useCallback(
    (session: Session) => {
      navigate(`/sessions/${session.id}`);
      close();
    },
    [close, navigate]
  );

  if (loading) {
    return (
      <box flexDirection="column">
        <text attributes={TextAttributes.DIM}>Chargement des sessions...</text>
      </box>
    );
  }

  return (
    <DialogSearchList
      items={sessions}
      onSelect={handleSelect}
      filterFn={(s, query) => s.title.toLowerCase().includes(query.toLowerCase())}
      renderItem={(session, isSelected) => (
        <>
          <text selectable={false} fg={isSelected ? 'black' : 'white'}>
            {session.title}
          </text>
          <box flexGrow={1} />
          <text
            selectable={false}
            fg={isSelected ? 'black' : undefined}
            attributes={TextAttributes.DIM}
          >
            {format(new Date(session.createdAt), 'HH:mm')}
          </text>
        </>
      )}
      getKey={(s) => s.id}
      placeholder="Recherche de sessions"
      emptyText="Aucune session trouvée"
    />
  );
};
