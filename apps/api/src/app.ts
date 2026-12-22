import { resolve } from 'node:path'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import jwt from '@fastify/jwt'
import rateLimit from '@fastify/rate-limit'
import fastifyStatic from '@fastify/static'
import { Prisma, PrismaClient } from '@prisma/client'
import Fastify from 'fastify'
import { env } from './config.js'
import { ApiError } from './lib/errors.js'
import { authRoutes } from './modules/auth/routes.js'
import { authenticate } from './modules/auth/session.js'
import { celebrationRoutes } from './modules/celebrations/routes.js'
import { chapelRoutes } from './modules/chapels/routes.js'
import { coroinhaRoutes } from './modules/coroinhas/routes.js'
import { dashboardRoutes } from './modules/dashboard/routes.js'
import { formRoutes } from './modules/forms/routes.js'
import { fundraisingRoutes } from './modules/fundraising/routes.js'
import { meetingRoutes } from './modules/meetings/routes.js'
import { messageRoutes } from './modules/messages/routes.js'
import { raffleRoutes } from './modules/raffles/routes.js'
import { reportRoutes } from './modules/reports/routes.js'
import { settingsRoutes } from './modules/settings/routes.js'
import { userRoutes } from './modules/users/routes.js'
import './types.js'

export async function buildApp(options?: { logger?: boolean }) {
  const prisma = new PrismaClient()
  const app = Fastify({
    logger: options?.logger ?? env.nodeEnv !== 'test',
    trustProxy: true,
  })
  app.decorate('prisma', prisma)
  app.addHook('onClose', async () => {
    await prisma.$disconnect()
  })

  await app.register(helmet, { contentSecurityPolicy: false })
  await app.register(cors, { origin: env.webOrigin, credentials: true })
  await app.register(cookie, { secret: env.jwtRefreshSecret })
  await app.register(jwt, { secret: env.jwtAccessSecret, sign: { expiresIn: '15m' } })
  if (env.nodeEnv !== 'test') {
    await app.register(rateLimit, {
      global: true,
      max: 300,
      timeWindow: '1 minute',
      allowList: (request) => !request.url.startsWith('/api/'),
    })
  }

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message, details: error.details ?? null },
      })
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return reply.status(409).send({
        error: { code: 'CONFLICT', message: 'Já existe um registro com estes dados.', details: null },
      })
    }
    const statusCode = typeof error === 'object' && error && 'statusCode' in error ? Number(error.statusCode) : 500
    const message = error instanceof Error ? error.message : 'Requisição inválida.'
    if (statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send({
        error: { code: 'REQUEST', message, details: null },
      })
    }
    request.log.error(error)
    return reply.status(500).send({
      error: { code: 'INTERNAL', message: 'Ocorreu um erro interno. Tente novamente.', details: null },
    })
  })

  app.addHook('onRequest', async (request) => {
    const url = request.url.split('?')[0] ?? request.url
    if (!url.startsWith('/api/')) return
    const isPublic =
      (request.method === 'GET' && url === '/api/health') ||
      url.startsWith('/api/public/') ||
      (request.method === 'POST' &&
        (url === '/api/auth/login' || url === '/api/auth/refresh' || url === '/api/auth/logout'))
    if (!isPublic) await authenticate(app, request)
  })

  app.get('/api/health', async () => ({ ok: true }))
  for (const register of [
    authRoutes,
    userRoutes,
    settingsRoutes,
    chapelRoutes,
    coroinhaRoutes,
    celebrationRoutes,
    raffleRoutes,
    fundraisingRoutes,
    meetingRoutes,
    messageRoutes,
    formRoutes,
    dashboardRoutes,
    reportRoutes,
  ]) {
    await register(app)
  }

  if (env.webDist) {
    await app.register(fastifyStatic, { root: resolve(env.webDist), wildcard: false })
  }

  app.setNotFoundHandler((request, reply) => {
    const url = request.url.split('?')[0] ?? request.url
    if (env.webDist && request.method === 'GET' && !url.startsWith('/api/')) {
      return reply.sendFile('index.html')
    }
    return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Recurso não encontrado.', details: null } })
  })

  return app
}
