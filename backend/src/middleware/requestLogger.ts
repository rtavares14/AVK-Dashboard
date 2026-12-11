import type { Request, Response, NextFunction } from 'express'
import expressWinston from 'express-winston'
import winston from 'winston'
import DailyRotateFile from 'winston-daily-rotate-file'
import fs from 'node:fs'
import path from 'node:path'

const logDirectory = path.resolve('logging')

fs.mkdirSync(logDirectory, { recursive: true })

function getTime(): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date())
}

const logLevels = {
  warn: 0,
  info: 1,
  debug: 2,
}

const logFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.printf(({ level, message }) => {
    return `[${getTime()}, ${level.toUpperCase()}, ${message}]`
  }),
)

type TimedResponse = Response & {
  responseTime?: number
}

const logger = winston.createLogger({
  levels: logLevels,
  level: 'debug',
  format: logFormat,
  transports: [
    new DailyRotateFile({
      dirname: logDirectory,
      filename: 'application-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxFiles: '30d',
      zippedArchive: false,
    }),
  ],
})

logger.info('Logging initialised')

process.on('beforeExit', () => {
  logger.info('Backend process is shutting down')
})
expressWinston.logger({
    winstonInstance: logger,
    meta: false,
    statusLevels: false,

    level: (_req: Request, res: TimedResponse) => {
        return res.statusCode >= 400 ? 'warn' : 'info'
    },

    msg: (req: Request, res: TimedResponse) => {
        return (
            `${req.method} ${req.originalUrl} completed in ` +
            `${res.responseTime ?? 0}ms (${res.statusCode})`
        )
    },

    requestField: null,
    responseField: null,
});

export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const start = performance.now()

  logger.debug(`${req.method} ${req.originalUrl} received`)

  res.once('finish', () => {
    const duration = Math.round(performance.now() - start)

    logger.log({
      level: res.statusCode >= 400 ? 'warn' : 'info',
      message:
        `${req.method} ${req.originalUrl} completed in ` +
        `${duration}ms (${res.statusCode})`,
    })
  })

  next()
}