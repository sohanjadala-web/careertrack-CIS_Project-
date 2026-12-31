type LogLevel = 'INFO' | 'WARN' | 'ERROR';

function writeLog(level: LogLevel, message: string, meta?: Record<string, unknown>) {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    service: 'careertrack-api',
    message,
    ...(meta ? { meta } : {}),
  };
  const line = JSON.stringify(payload);
  if (level === 'ERROR') {
    console.error(line);
  } else if (level === 'WARN') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => writeLog('INFO', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => writeLog('WARN', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => writeLog('ERROR', message, meta),
};
