import { z } from 'zod';
import prettyMs from 'pretty-ms';
import { useKeyboard } from '@opentui/react';
import { useEffect, useMemo, useState } from 'react';
import type { InferResponseType } from 'hono/client';
import { useLocation, useNavigate, useParams } from 'react-router';

import { MessageStatus } from '@nightcode/database/enums';
import { messagePartsSchema, type SupportedChatModelId } from '@nightcode/shared';

import { useChat } from '../hooks/use-chat';
import { useToast } from '../providers/toast';
import { apiClient } from '../lib/api-client';
import { getErrorMessage } from '../lib/http-errors';
import { usePromptConfig } from '../providers/prompt';
import { SessionShell } from '../components/session-shell';
import { useKeyboardLayer } from '../providers/keyboard-layer';
import type { Message, ClientMessagePart } from '../hooks/use-chat';
import { BotMessage, ErrorMessage, UserMessage } from '../components/messages';

type SessionData = InferResponseType<(typeof apiClient.sessions)[':id']['$get'], 200>;

const sessionLocationSchema = z.object({
  session: z.custom<SessionData>((val) => val != null && typeof val === 'object' && 'id' in val)
});

function mapDbMessages(dbMessages: SessionData['messages']): Message[] {
  return dbMessages.map((m): Message => {
    if (m.role === 'ERROR') {
      return { id: m.id, role: 'error', content: m.content };
    }

    if (m.role === 'USER') {
      return {
        id: m.id,
        role: 'user',
        content: m.content,
        mode: m.mode,
        model: m.model as SupportedChatModelId
      };
    }

    const parsedParts = m.parts == null ? null : messagePartsSchema.safeParse(m.parts);
    const parts: ClientMessagePart[] = parsedParts?.success
      ? parsedParts.data.map((p) =>
          p.type === 'tool-call' ? { ...p, status: 'done' as const } : p
        )
      : [];

    return {
      id: m.id,
      role: 'assistant',
      content: m.content,
      model: m.model as SupportedChatModelId,
      mode: m.mode,
      parts,
      ...(m.duration != null ? { duration: prettyMs(m.duration * 1000) } : {}),
      interrupted: m.status === MessageStatus.INTERRUPTED
    };
  });
}

function ChatMessage({ msg }: { msg: Message }) {
  if (msg.role === 'user') {
    return <UserMessage message={msg.content} mode={msg.mode} />;
  }
  if (msg.role === 'error') {
    return <ErrorMessage message={msg.content} />;
  }

  return (
    <BotMessage
      parts={msg.parts}
      model={msg.model}
      mode={msg.mode}
      duration={msg.duration}
      streaming={false}
      interrupted={msg.interrupted}
    />
  );
}

function SessionChat({ session }: { session: SessionData }) {
  const { isTopLayer } = useKeyboardLayer();
  const { mode, model } = usePromptConfig();
  const initialMessages = useMemo(() => mapDbMessages(session.messages), [session.messages]);
  const { abort, interrupt, messages, streaming, submit } = useChat(session.id, initialMessages);

  useEffect(() => {
    return () => abort();
  }, [abort]);

  useKeyboard((key) => {
    if (key.name === 'escape' && isTopLayer('base') && streaming.status === 'streaming') {
      key.preventDefault();
      interrupt();
    }
  });

  return (
    <SessionShell
      onSubmit={(text) => submit({ userText: text, mode, model })}
      loading={streaming.status === 'streaming'}
      interruptible={streaming.status === 'streaming'}
    >
      {messages.map((msg) => (
        <ChatMessage key={msg.id} msg={msg} />
      ))}
      {streaming.status === 'streaming' && streaming.parts.length > 0 && (
        <BotMessage
          parts={streaming.parts}
          model={streaming.model}
          mode={streaming.mode}
          streaming
        />
      )}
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
    return parsed.success ? parsed.data.session : null;
  }, [location.state]);

  const [session, setSession] = useState<SessionData | null>(prefetched);

  useEffect(() => {
    if (prefetched) return;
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

  return <SessionChat key={session.id} session={session} />;
}
