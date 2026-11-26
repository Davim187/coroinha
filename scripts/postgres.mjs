import { mkdirSync } from 'node:fs'
import path from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'

const dataDir = path.resolve('.data/postgres')
mkdirSync(dataDir, { recursive: true })

const port = Number(process.env.PGPORT ?? 5433)

const postgres = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'coroinha',
  password: 'coroinha',
  port,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
})

try {
  await postgres.initialise()
} catch {
  // O diretório já foi inicializado em uma execução anterior.
}

await postgres.start()

for (const name of ['coroinha', 'coroinha_test']) {
  try {
    await postgres.createDatabase(name)
  } catch {
    // O banco já existe.
  }
}

console.log(`PostgreSQL local disponível em postgresql://coroinha:coroinha@127.0.0.1:${port}/coroinha`)

const stop = async () => {
  await postgres.stop()
  process.exit(0)
}

process.on('SIGINT', stop)
process.on('SIGTERM', stop)
