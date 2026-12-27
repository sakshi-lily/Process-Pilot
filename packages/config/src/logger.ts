export type LogLevel = "debug" | "info" | "warn" | "error";
export interface Logger {
  debug(message: string, data?: object): void; info(message: string, data?: object): void;
  warn(message: string, data?: object): void; error(message: string, data?: object): void;
  child(data: object): Logger;
}

const RANK: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };
const SECRET = /pass(word)?|secret|token|authorization|cookie|api_?key|credential/i;

/** JSON has no form for errors, and secrets must never reach a log. */
const clean = (key: string, value: unknown) =>
  key && SECRET.test(key) ? "[redacted]" : value instanceof Error ? { name: value.name, message: value.message, stack: value.stack } : value;

/** One JSON object on each line. */
export function createLogger(level: LogLevel, base: object = {}, write: (line: string) => void = (line) => void process.stdout.write(line)): Logger {
  const log = (at: LogLevel) => (message: string, data: object = {}) => {
    if (RANK[at] >= RANK[level]) write(`${JSON.stringify({ time: new Date().toISOString(), level: at, message, ...base, ...data }, clean)}\n`);
  };
  return { debug: log("debug"), info: log("info"), warn: log("warn"), error: log("error"), child: (data) => createLogger(level, { ...base, ...data }, write) };
}
