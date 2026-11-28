import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';

import { logger } from './lib/logger';
import { reportError } from './lib/monitoring';
import { requireAuth } from './middlewares/require-auth';

import auth from './routes/auth';
import chat from './routes/chat';
import billing from './routes/billing';
import sessions from './routes/sessions';

const app = new Hono();

app.get('/health', (c) => {
  return c.json({ status: 'ok' });
});

app.onError((error, c) => {
  if (error instanceof HTTPException && error.status < 500) {
    return c.json(
      {
        error: error.message || 'Requête invalide'
      },
      error.status
    );
  }

  logger.error('SERVER', 'Erreur interne inattendue');

  reportError('Unexpected server error');

  return c.json({ error: 'Erreur interne du serveur' }, 500);
});

app.use('/sessions/*', requireAuth);
app.use('/chat/*', requireAuth);
app.use('/billing/checkout', requireAuth);
app.use('/billing/portal', requireAuth);

const routes = app
  .route('/auth', auth)
  .route('/billing', billing)
  .route('/sessions', sessions)
  .route('/chat', chat);

export type AppType = typeof routes;

export default {
  port: Number(process.env.PORT ?? 3000),
  hostname: '0.0.0.0',
  fetch: app.fetch,
  idleTimeout: 255
};
