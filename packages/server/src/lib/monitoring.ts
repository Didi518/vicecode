import * as Sentry from '@sentry/bun';

type MonitoringError =
  | 'Unexpected server error'
  | 'Polar usage ingestion failed'
  | 'Database operation failed';

export function reportError(message: MonitoringError) {
  Sentry.captureException(new Error(message));
}
