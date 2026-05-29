import { z } from 'zod';
import { useKeyboard } from '@opentui/react';
import type { InferResponseType } from 'hono/client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';

import { type ModeType, type SupportedChatModelId } from '@nightcode/shared';

import { useChat } from '../hooks/use-chat';
import { useToast } from '../providers/toast';
import { apiClient } from '../lib/api-client';
import type { Message } from '../hooks/use-chat';
import { getErrorMessage } from '../lib/http-errors';
import { usePromptConfig } from '../providers/prompt';
import { SessionShell } from '../components/session-shell';
import { useKeyboardLayer } from '../providers/keyboard-layer';
import { BotMessage, ErrorMessage, UserMessage } from '../components/messages';

type SessionData = InferResponseType<(typeof apiClient.sessions)[':id']['$get'], 200>;

const sessionLocationSchema = z.object({
  session: z.custom<SessionData>((val) => val != null && typeof val === 'object' && 'id' in val),
  initialPrompt: z
    .object({
      message: z.string(),
      mode: z.custom<ModeType>(),
      model: z.custom<SupportedChatModelId>()
    })
    .optional()
});

function ChatMessage({ msg }: { msg: Message }) {
  if (msg.role === 'user') {
    const text = msg.parts
      .filter((p) => p.type === 'text')
      .map((p) => p.text)
      .join('');

    return <UserMessage message={text} mode={msg.metadata?.mode ?? 'BUILD'} />;
  }

  return (
    <BotMessage
      parts={msg.parts}
      model={msg.metadata?.model ?? 'unknown'}
      mode={msg.metadata?.mode ?? 'BUILD'}
      durationMs={msg.metadata?.durationMs}
      streaming={false}
    />
  );
}

function SessionChat({
  session,
  initialPrompt
}: {
  session: SessionData;
  initialPrompt?: { message: string; mode: ModeType; model: SupportedChatModelId };
}) {
  const { isTopLayer } = useKeyboardLayer();
  const { mode, model } = usePromptConfig();
  const hasSubmittedInitialPromptRef = useRef(false);
  const [initialMessages] = useState(() => session.messages as unknown as Message[]);
  const { abort, error, interrupt, messages, status, submit } = useChat(
    session.id,
    initialMessages
  );

  useEffect(() => {
    return () => {
      void abort();
    };
  }, [abort]);

  useKeyboard((key) => {
    if (key.name === 'escape' && isTopLayer('base') && status === 'streaming') {
      key.preventDefault();
      interrupt();
    }
  });

  useEffect(() => {
    if (!initialPrompt || hasSubmittedInitialPromptRef.current) return;
    hasSubmittedInitialPromptRef.current = true;
    void submit({
      userText: initialPrompt.message,
      mode: initialPrompt.mode,
      model: initialPrompt.model
    });
  }, [initialPrompt, submit]);

  return (
    <SessionShell
      onSubmit={(text) => submit({ userText: text, mode, model })}
      loading={status === 'submitted' || status === 'streaming'}
      interruptible={status === 'submitted' || status === 'streaming'}
    >
      {messages.map((msg) => (
        <ChatMessage key={msg.id} msg={msg} />
      ))}
      {error && <ErrorMessage message={error.message} />}
    </SessionShell>
  );
}

export function Session() {
  const toast = useToast();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const prefetched = useMemo(() => {
    const parsed = sessionLocationSchema.safeParse(location.state);
    return parsed.success ? parsed.data : null;
  }, [location.state]);

  const [session, setSession] = useState<SessionData | null>(prefetched?.session ?? null);

  useEffect(() => {
    if (prefetched?.session) return;
    setSession(null);
    if (!id) return;

    let ignore = false;
    const fetchSession = async () => {
      try {
        const res = await apiClient.sessions[':id'].$get({ param: { id } });
        if (ignore) return;
        if (!res.ok) throw new Error(await getErrorMessage(res));

        const resolved = await res.json();
        setSession(resolved);
      } catch (error) {
        if (ignore) return;
        toast.show({
          variant: 'error',
          message: error instanceof Error ? error.message : 'Impossible de charger la session'
        });

        navigate('/', { replace: true });
      }
    };

    fetchSession();
    return () => {
      ignore = true;
    };
  }, [id, navigate, toast, prefetched]);

  if (!session) {
    return <SessionShell onSubmit={() => {}} inputDisabled loading />;
  }

  return (
    <SessionChat key={session.id} session={session} initialPrompt={prefetched?.initialPrompt} />
  );
}
