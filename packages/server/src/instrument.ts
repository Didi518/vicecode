import * as Sentry from '@sentry/bun';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN),

  environment: process.env.NODE_ENV ?? 'development',

  sendDefaultPii: false,
  tracesSampleRate: 0,

  defaultIntegrations: false,

  beforeSend(event) {
    delete event.request;
    delete event.user;
    delete event.extra;
    delete event.breadcrumbs;
    delete event.contexts;

    return event;
  }
});
