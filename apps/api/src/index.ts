import { buildApp } from './app.js'
import { ensureAdmin, ensureSettings } from './bootstrap.js'
import { env } from './config.js'
import { startBirthdayJob } from './modules/messages/job.js'
import { startMonthlyReportJob } from './modules/reports/job.js'

const app = await buildApp()
await ensureSettings(app.prisma)
await ensureAdmin(app.prisma, 'bootstrap')
const stopMonthlyReport = startMonthlyReportJob(app.prisma, app.log)
const stopBirthdays = startBirthdayJob(app.prisma, app.log)
app.addHook('onClose', async () => {
  stopMonthlyReport()
  stopBirthdays()
})
await app.listen({ host: env.host, port: env.port })
