import type { Logger } from '@contracts';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  time: number;
  level: LogLevel;
  scope: string;
  text: string;
}

const RANK: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

/** Scoped console output plus a ring buffer that the debug panel and bug reports read. */
export class LogHub {
  readonly entries: LogEntry[] = [];
  readonly #capacity: number;
  level: LogLevel;

  constructor(level: LogLevel = 'info', capacity = 500) {
    this.level = level;
    this.#capacity = capacity;
  }

  scope(scope: string): Logger {
    const write = (level: LogLevel, args: unknown[]): void => {
      this.entries.push({ time: performance.now(), level, scope, text: args.map(describe).join(' ') });
      if (this.entries.length > this.#capacity) this.entries.shift();
      if (RANK[level] >= RANK[this.level]) console[level](`[${scope}]`, ...args);
    };
    return {
      debug: (...a) => write('debug', a),
      info: (...a) => write('info', a),
      warn: (...a) => write('warn', a),
      error: (...a) => write('error', a),
    };
  }
}

function describe(value: unknown): string {
  if (value instanceof Error) return value.stack ?? value.message;
  if (typeof value === 'object' && value !== null) {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}
