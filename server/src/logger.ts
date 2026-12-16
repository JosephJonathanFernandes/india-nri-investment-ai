import pino from 'pino';
import { config } from './config';

/**
 * Production-ready structured logger using pino.
 *
 * In development: pretty-printed, colorful logs via the pino-pretty transport.
 * In production: JSON logs to stdout (suitable for log aggregation systems).
 *
 * Call convention (pino): logger.info({ context }, 'message').
 */
const isDevelopment = config.nodeEnv === 'development';

const baseOptions: pino.LoggerOptions = {
  level: process.env.LOG_LEVEL ?? (isDevelopment ? 'debug' : 'info'),
  redact: {
    paths: [
      'req.headers.authorization',
      'req.cookies.access_token',
      'req.cookies.refresh_token',
      'res.headers.set-cookie',
      'body.password',
      'body.passwordHash',
    ],
    remove: true,
  },
  base: {
    service: 'nri-investment-simplifier-server',
    env: config.nodeEnv,
    version: '1.0.0',
  },
};

export const logger = isDevelopment
  ? pino({
      ...baseOptions,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'yyyy-mm-dd HH:MM:ss.l',
          ignore: 'pid,hostname',
          messageKey: 'msg',
          levelFirst: true,
        },
      },
    })
  : pino(baseOptions);

export type Logger = typeof logger;

export default logger;
