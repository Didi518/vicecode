import { Hono } from 'hono';
import { sentry } from '@sentry/hono/bun';
import * as Sentry from '@sentry/hono/bun';
import { HTTPException } from 'hono/http-exception';

import { requireAuth } from './middlewares/require-auth';

import auth from './routes/auth';
import chat from './routes/chat';
import sessions from './routes/sessions';

const app = new Hono();

app.use(
  sentry(app, {
    dsn: 'https://26545e78f5b443f4ab9ec24f1788975c@o4509916797927424.ingest.de.sentry.io/4511447753883728',
    tracesSampleRate: 1.0,
    enableLogs: true,
    sendDefaultPii: true
  })
);

app.get('/debug-sentry', () => {
  // Send a log before throwing the error
  Sentry.logger.info('User triggered test error', {
    action: 'test_error_endpoint'
  });
  // Send a test metric before throwing the error
  Sentry.metrics.count('test_counter', 1);
  throw new Error('My first Sentry error!');
});

app.onError((error, c) => {
  if (error instanceof HTTPException) {
    Sentry.logger.warn('Handled HTTP error', {
      status: error.status,
      message: error.message || 'Request failed',
      path: c.req.path,
      method: c.req.method
    });

    return c.json(
      {
        error: error.message || 'Request failed'
      },
      error.status
    );
  }

  Sentry.logger.error('Unhandled server error', {
    path: c.req.path,
    method: c.req.method,
    message: error instanceof Error ? error.message : 'Unknown error'
  });

  return c.json({ error: 'Internal Server Error' }, 500);
});

app.use('/sessions/*', requireAuth);
app.use('/chat/*', requireAuth);

const routes = app.route('/auth', auth).route('/sessions', sessions).route('/chat', chat);

export type AppType = typeof routes;

export default { port: 3000, fetch: app.fetch, idleTimeout: 255 };
