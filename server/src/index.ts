import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { initDatabase, purgeExpiredSessions } from './db.ts'
import { writeLog } from './logger.ts'

const config = loadConfig()
const db = initDatabase(config.databasePath)

const purgedOnBoot = purgeExpiredSessions(db)
const cleanupInterval = setInterval(() => {
  purgeExpiredSessions(db)
}, 60 * 60 * 1000)
cleanupInterval.unref()

const app = createApp({ db, config })

const server = app.listen(config.port, () => {
  writeLog({
    level: 'info',
    message: `server_listening port=${config.port} env=${config.nodeEnv} purgedSessions=${purgedOnBoot}`,
  })
})

function shutdown(signal: string): void {
  writeLog({
    level: 'info',
    message: `server_shutting_down signal=${signal}`,
  })
  clearInterval(cleanupInterval)
  server.close(() => {
    db.close()
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
