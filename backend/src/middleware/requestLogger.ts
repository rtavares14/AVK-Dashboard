import type { Request, Response, NextFunction } from 'express'
import fs from 'node:fs'
import path from 'node:path'

const logDirectory = path.resolve('logging')

fs.mkdirSync(logDirectory, { recursive: true })

type LogLevel = 'WARN' | 'INFO' | 'DEBUG' | 'ERROR'

const retentionDays = 30

function getDate(): string {
  const date = new Date()

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function getTime(): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date())
}

function getLogFile(): string {
  return path.join(logDirectory, `application-${getDate()}.txt`)
}

// Automatically identify the file and line that called writeLog().
function getLogSource(): string {
  const stack = new Error().stack?.split('\n').slice(1) ?? []

  for (const frame of stack) {
    const match = frame.match(/(?:file:\/\/)?([^()\s]+):(\d+):\d+\)?$/)

    if (!match) {
      continue
    }

    const filePath = match[1]
    const fileName = path.basename(filePath)

    // Ignore stack frames originating from this logger.
    if (fileName === 'requestLogger.ts' || fileName === 'requestLogger.js') {
      continue
    }

    return `${fileName}:${match[2]}`
  }
  // If a file cannot be retrieved, return a file not found and send a message in console.
  return 'File not found'
}

// Format the log messages so they follow this template: [YYYY-MM-DD HH:MM:SS] [LOGLEVEL] [FILENAME:LINE] message
// e.g. [2026-12-14 10:52:01] [INFO] [requestLogger.ts:60] Logging initialised
function formatLog(level: LogLevel, source: string, message: string): string {
  return `[${getDate()} ${getTime()}] [${level}] [${source}] ${message}\n`
}

export function writeLog(level: LogLevel, message: string): void {
  const source = getLogSource()
  const logEntry = formatLog(level, source, message)
  console.log(
    `Message written to log file from file ${source}  with: ${logEntry}`,
  )
  void fs.promises
    .appendFile(getLogFile(), logEntry, 'utf8')
    .catch((error: unknown) => {
      console.error('Failed to write log entry:', error)
    })
}

// Method to clean logs after 30 days
function cleanOldLogs(): void {
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000

  for (const file of fs.readdirSync(logDirectory)) {
    const match = /^application-(\d{4}-\d{2}-\d{2})\.txt$/.exec(file)

    if (!match) {
      continue
    }

    const fileDate = Date.parse(`${match[1]}T00:00:00Z`)

    if (Number.isFinite(fileDate) && fileDate < cutoff) {
      fs.unlinkSync(path.join(logDirectory, file))
    }
  }
}

cleanOldLogs()
// Confirm that the logger is functioning correctly by writing an initialization message.
writeLog('INFO', 'Logging initialised')

process.on('exit', () => {
  // If the backend ever exists, write a simple message in the logger.
  try {
    fs.appendFileSync(
      getLogFile(),
      formatLog('INFO', 'server.ts', 'Backend process is shutting down'),
      'utf8',
    )
  } catch (error) {
    console.error('Failed to write shutdown log:', error)
  }
})

export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const start = performance.now()

  res.once('finish', () => {
    const duration = Math.round(performance.now() - start)

    const level: LogLevel = res.statusCode >= 400 ? 'WARN' : 'INFO'

    writeLog(
      level,
      `${req.method} ${req.originalUrl} completed in ${duration}ms (${res.statusCode})`,
    )
  })

  next()
}
