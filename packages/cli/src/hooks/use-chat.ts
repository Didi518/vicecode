import { useCallback, useMemo, useRef } from 'react';
import { useChat as useAiChat } from '@ai-sdk/react';
import {
  DefaultChatTransport,
  type InferUITools,
  lastAssistantMessageIsCompleteWithToolCalls,
  type LanguageModelUsage,
  type UIMessage
} from 'ai';

import {
  Mode,
  type ModeType,
  type SupportedChatModelId,
  type ToolContracts
} from '@nightcode/shared';

import { getAuth } from '../lib/auth';
import { apiClient } from '../lib/api-client';
import { useDialog } from '../providers/dialog';
import { executeLocalTool } from '../lib/local-tools';

export type ChatMessageMetadata = {
  mode?: ModeType;
  model?: SupportedChatModelId | string;
  durationMs?: number;
  usage?: LanguageModelUsage;
};

type ChatTools = {
  [Name in keyof InferUITools<ToolContracts>]: {
    input: InferUITools<ToolContracts>[Name]['input'];
    output: unknown;
  };
};

export type Message = UIMessage<ChatMessageMetadata, never, ChatTools>;

export function useChat(sessionId: string, initialMessages: Message[]) {
  const { confirmBash } = useDialog();
  const activeModeRef = useRef<ModeType>(Mode.PLAN);
  const activeTurnRef = useRef<AbortController | null>(null);

  const transport = useMemo(() => {
    return new DefaultChatTransport<Message>({
      api: apiClient.chat.$url().toString(),
      headers() {
        const auth = getAuth();
        return auth ? { Authorization: `Bearer ${auth.token}` } : new Headers();
      },
      prepareSendMessagesRequest({ messages }) {
        const message = messages[messages.length - 1];
        if (!message) throw new Error('Aucun message à envoyer');

        const metadata = messages.findLast((m) => m.metadata?.mode && m.metadata?.model)?.metadata;
        const previousMessage = messages[messages.length - 2];
        const requestMessages =
          message.role === 'assistant' && previousMessage?.role === 'user'
            ? [previousMessage, message]
            : [message];

        return {
          body: {
            id: sessionId,
            messages: requestMessages,
            mode: message.metadata?.mode ?? metadata?.mode,
            model: message.metadata?.model ?? metadata?.model
          }
        };
      }
    });
  }, [sessionId]);

  const chat = useAiChat<Message>({
    id: sessionId,
    messages: initialMessages,
    transport,
    onToolCall({ toolCall }) {
      const mode = activeModeRef.current;
      const signal = activeTurnRef.current?.signal;

      if (signal?.aborted) return;

      void executeLocalTool(toolCall.toolName, toolCall.input, mode, async (command) => {
        if (!signal || signal.aborted) return false;

        const accepted = await confirmBash(command, signal);

        return accepted && !signal.aborted;
      })
        .then((output) => {
          if (signal?.aborted) return;

          return chat.addToolOutput({
            tool: toolCall.toolName as keyof ChatTools,
            toolCallId: toolCall.toolCallId,
            output
          });
        })
        .catch((error) => {
          if (signal?.aborted) return;

          return chat.addToolOutput({
            tool: toolCall.toolName as keyof ChatTools,
            toolCallId: toolCall.toolCallId,
            state: 'output-error',
            errorText: error instanceof Error ? error.message : String(error)
          });
        });
    },
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls
  });

  const stop = useCallback(() => {
    activeTurnRef.current?.abort();
    return chat.stop();
  }, [chat.stop]);

  return {
    messages: chat.messages,
    status: chat.status,
    error: chat.error,
    submit: (params: { userText: string; mode: ModeType; model: SupportedChatModelId }) => {
      activeModeRef.current = params.mode;
      if (chat.status === 'submitted' || chat.status === 'streaming') return;

      activeTurnRef.current?.abort();
      activeTurnRef.current = new AbortController();

      activeModeRef.current = params.mode;

      return chat.sendMessage({
        text: params.userText,
        metadata: {
          mode: params.mode,
          model: params.model
        }
      });
    },
    abort: stop,
    interrupt: stop
  };
}
