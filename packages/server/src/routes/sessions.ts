import { z } from 'zod';
import { Hono } from 'hono';
import * as Sentry from '@sentry/hono/bun';
import { zValidator } from '@hono/zod-validator';
// import { HTTPException } from 'hono/http-exception';

import { db } from '@nightcode/database/client';

import { isSupportedChatModel } from '../lib/models';
import type { AuthenticatedEnv } from '../middlewares/require-auth';
import { MessageStatus, Mode, Role } from '@nightcode/database/enums';
import { requireCreditsBalance } from '../middlewares/require-credits-balance';

const createSessionSchema = z.object({
  title: z.string(),
  cwd: z.string().optional(),
  initialMessage: z
    .object({
      role: z.enum(Role),
      content: z.string(),
      mode: z.enum(Mode),
      model: z.string().refine((id) => isSupportedChatModel, 'Model non supporté')
    })
    .optional()
});

const createSessionValidator = zValidator('json', createSessionSchema, (result, c) => {
  if (!result.success) {
    Sentry.logger.warn('Session creation validation failed', {
      path: c.req.path,
      issues: result.error.issues.length
    });

    return c.json({ error: 'Requête invalide' }, 400);
  }
});

const app = new Hono<AuthenticatedEnv>()
  .get('/', async (c) => {
    const userId = c.get('userId');

    const sessions = await db.session.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        createdAt: true
      }
    });

    Sentry.logger.info('Listed sessions', {
      count: sessions.length
    });

    return c.json(sessions);
  })
  .get('/:id', async (c) => {
    //MOCK: uncomment to simulate slow session loading
    // await new Promise((r) => setTimeout(r, 5000));

    //MOCK: uncomment to simulate session loading error
    // throw new HTTPException(500, {
    //   message: 'Mock error: session loading failed',
    // });

    const id = c.req.param('id');
    const userId = c.get('userId');

    const session = await db.session.findUnique({
      where: { id, userId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } }
      }
    });
    if (!session) {
      return c.json({ error: 'Session non trouvée' }, 404);
    }

    Sentry.logger.info('Loaded session', {
      sessionId: session.id,
      messageCount: session.messages.length
    });

    return c.json(session);
  })
  .post('/', requireCreditsBalance, createSessionValidator, async (c) => {
    //MOCK: uncomment to simulate slow session loading
    // await new Promise((r) => setTimeout(r, 5000));

    //MOCK: uncomment to simulate session loading error
    // throw new HTTPException(500, {
    //   message: 'Mock error: session loading failed',
    // });

    const userId = c.get('userId');
    const { initialMessage, ...data } = c.req.valid('json');

    const session = await db.session.create({
      data: {
        ...data,
        userId,
        ...(initialMessage && {
          messages: {
            create: {
              ...initialMessage,
              status: MessageStatus.COMPLETE
            }
          }
        })
      },
      include: { messages: true }
    });

    Sentry.logger.info('Created session', {
      sessionId: session.id,
      title: session.title
    });

    return c.json(session, 201);
  });

export default app;
