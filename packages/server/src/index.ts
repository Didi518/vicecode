import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';

import { requireAuth } from './middlewares/require-auth';

import auth from './routes/auth';
import chat from './routes/chat';
import billing from './routes/billing';
import sessions from './routes/sessions';

const app = new Hono();

app.onError((error, c) => {
  if (error instanceof HTTPException) {
    return c.json(
      {
        error: error.message || 'Requête invalide'
      },
      error.status
    );
  }

  console.error('Unexpected error:', error);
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

export default { port: 3000, fetch: app.fetch, idleTimeout: 255 };
