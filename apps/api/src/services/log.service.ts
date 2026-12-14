import { logger } from '../configs/logger';

export type ClientLogLevel = 'info' | 'warn' | 'error';

export interface ClientLogInput {
  level?: string;
  message: string;
  timestamp?: string;
}

export function recordClientLog(input: ClientLogInput): { message: string } {
  const allowed: readonly ClientLogLevel[] = ['info', 'warn', 'error'];
  const level: ClientLogLevel = allowed.includes(input.level as ClientLogLevel)
    ? (input.level as ClientLogLevel)
    : 'info';

  logger.log(
    level,
    `[Frontend Client] ${input.message} (at ${input.timestamp || new Date().toISOString()})`,
  );

  return { message: 'Log ingested successfully' };
}
