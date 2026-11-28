type LogLevel = 'INFO' | 'WARN' | 'ERROR';

type LogContext = 'SERVER' | 'AUTH' | 'AI' | 'BILLING' | 'DB';

const colors: Record<LogLevel, string> = {
  INFO: '\x1b[36m',
  WARN: '\x1b[33m',
  ERROR: '\x1b[31m'
};

const RESET = '\x1b[0m';

function log(level: LogLevel, context: LogContext, message: string) {
  const timestamp = new Date().toISOString();
  const color = colors[level];

  const output = `${timestamp} ${color}[${level}]${RESET} ` + `[${context}] ${message}`;

  switch (level) {
    case 'ERROR':
      console.error(output);
      break;

    case 'WARN':
      console.warn(output);
      break;

    default:
      console.info(output);
  }
}

export const logger = {
  info: (context: LogContext, message: string) => log('INFO', context, message),

  warn: (context: LogContext, message: string) => log('WARN', context, message),

  error: (context: LogContext, message: string) => log('ERROR', context, message)
};
