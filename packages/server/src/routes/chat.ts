import { z } from 'zod';
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  APICallError,
  RetryError,
  convertToModelMessages,
  streamText,
  validateUIMessages,
  type InferUITools,
  type LanguageModelUsage,
  type UIMessage
} from 'ai';

import { db } from '@nightcode/database/client';
import type { Prisma } from '@nightcode/database';
import { getToolContracts, modeSchema, type ModeType, type ToolContracts } from '@nightcode/shared';

import { logger } from '../lib/logger';
import { ingestAiUsage } from '../lib/polar';
import { reportError } from '../lib/monitoring';
import { getAIErrorMessage } from '../lib/ai-errors';
import { buildSystemPrompt } from '../system-prompt';
import { calculateCreditsForUsage } from '../lib/credits';
import type { AuthenticatedEnv } from '../middlewares/require-auth';
import { isSupportedChatModel, resolveChatModel } from '../lib/models';
import { requireCreditsBalance } from '../middlewares/require-credits-balance';

type ChatMessageMetadata = {
  mode?: ModeType;
  model?: string;
  durationMs?: number;
  usage?: LanguageModelUsage;
};

type NightcodeUIMessage = UIMessage<ChatMessageMetadata, never, InferUITools<ToolContracts>>;

const submitSchema = z.object({
  id: z.string(),
  messages: z
    .array(
      z.custom<NightcodeUIMessage>((value) => {
        return value !== null && typeof value === 'object' && 'id' in value && 'parts' in value;
      })
    )
    .min(1),
  mode: modeSchema,
  model: z.string().refine(isSupportedChatModel, 'Modèle non supporté')
});

const submitValidator = zValidator('json', submitSchema, (result, c) => {
  if (!result.success) {
    return c.json({ error: 'Requête invalide' }, 400);
  }
});

function hasPendingToolCalls(message: NightcodeUIMessage) {
  return message.parts.some((part) => {
    if (part.type === 'dynamic-tool' || part.type.startsWith('tool-')) {
      const state = (part as { state?: string }).state;
      return state !== 'output-available' && state !== 'output-error';
    }

    return false;
  });
}

const app = new Hono<AuthenticatedEnv>().post(
  '/',
  requireCreditsBalance,
  submitValidator,
  async (c) => {
    const userId = c.get('userId');
    const { id, messages, mode, model } = c.req.valid('json');

    const session = await db.session.findUnique({
      where: { id, userId }
    });

    if (!session) {
      return c.json({ error: 'Session non trouvée' }, 404);
    }

    const startTime = Date.now();
    const tools = getToolContracts(mode);
    const resolvedModel = resolveChatModel(model);
    const previousMessages = Array.isArray(session.messages)
      ? (session.messages as unknown as NightcodeUIMessage[])
      : [];
    const mergedMessages = [...previousMessages];

    for (const message of messages) {
      const incomingMessage = {
        ...message,
        metadata: { ...message.metadata, mode, model }
      } satisfies NightcodeUIMessage;

      const existingMessageIndex = mergedMessages.findIndex((m) => m.id === incomingMessage.id);

      if (existingMessageIndex === -1) {
        mergedMessages.push(incomingMessage);
      } else {
        mergedMessages[existingMessageIndex] = incomingMessage;
      }
    }

    const nextMessages = await validateUIMessages<NightcodeUIMessage>({
      messages: mergedMessages,
      tools
    });
    const modelMessages = await convertToModelMessages(nextMessages, { tools });
    let completedUsage: LanguageModelUsage | null = null;

    const result = streamText({
      model: resolvedModel.model,
      system: buildSystemPrompt({ mode }),
      messages: modelMessages,
      tools,
      providerOptions: resolvedModel.providerOptions,

      onError({ error }) {
        logger.error(
          'AI',
          `${resolvedModel.provider}/${resolvedModel.modelId} — ${getAIErrorMessage(error)}`
        );
      },

      async onFinish(event) {
        completedUsage = event.totalUsage;

        const { inputTokens, outputTokens } = event.totalUsage;

        if (inputTokens == null || outputTokens == null) {
          logger.warn('BILLING', 'Statistiques de consommation indisponibles');

          return;
        }

        try {
          const billableUsage = calculateCreditsForUsage({
            provider: resolvedModel.provider,
            model: resolvedModel.modelId,
            usage: event.totalUsage
          });

          await ingestAiUsage({
            externalCustomerId: userId,
            eventId: `chat-usage:${crypto.randomUUID()}`,
            credits: billableUsage.credits
          });
        } catch {
          logger.error('BILLING', `Échec de la facturation — session ${id}`);

          reportError('Polar usage ingestion failed');
        }
      }
    });

    return result.toUIMessageStreamResponse<NightcodeUIMessage>({
      originalMessages: nextMessages,
      messageMetadata({ part }) {
        if (part.type === 'start') {
          return { mode, model };
        }

        if (part.type !== 'finish') return undefined;

        return {
          mode,
          model,
          durationMs: Date.now() - startTime,
          ...(completedUsage ? { usage: completedUsage } : {})
        };
      },
      async onFinish(event) {
        if (event.isAborted) return;

        if (hasPendingToolCalls(event.responseMessage)) return;

        await db.session.update({
          where: { id, userId },
          data: {
            messages: event.messages as unknown as Prisma.InputJsonValue
          }
        });
      },
      onError(error) {
        return getAIErrorMessage(error);
      }
    });
  }
);

export default app;
