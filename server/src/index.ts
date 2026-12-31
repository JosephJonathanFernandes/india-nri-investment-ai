// Must be first: patches Express 4's Layer so rejected async handlers are
// forwarded to the global error middleware instead of crashing the process.
import 'express-async-errors';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import * as Sentry from '@sentry/node';
import { config } from './config';
import { db, usePrisma } from './db';
import { logger } from './logger';

import authRoutes from './routes/auth';
import profileRoutes from './routes/profile';
import { seedDemoData } from './seed';
import eligibilityRoutes from './routes/eligibility';
import investmentRoutes from './routes/investments';
import rulesRoutes from './routes/rules';
import sourcesRoutes from './routes/sources';
import assistantRoutes from './routes/assistant';
import checklistRoutes from './routes/checklist';
import taxRoutes from './routes/tax';
import savedRoutes from './routes/savedInvestments';
import adminRoutes from './routes/admin';
import watchlistRoutes from './routes/watchlist';
import notificationRoutes from './routes/notifications';
import capitalGainsRoutes from './routes/capitalGains';
import complianceRoutes from './routes/compliance';
import portfolioRoutes from './routes/portfolio';
import goalRoutes from './routes/goals';
import familyRoutes from './routes/family';
import documentRoutes from './routes/documents';
import advisorRoutes from './routes/advisor';
import passkeyRoutes from './routes/passkeys';
import remittanceRoutes from './routes/remittance';
import remittanceSnapshotRoutes from './routes/remittanceSnapshot';
import { validateCsrfToken } from './middleware/csrf';
import { openapiSpec } from './openapi';

const app = express();

// ---------------------------------------------------------------------------
// OpenAPI documentation
// ---------------------------------------------------------------------------
app.get('/api/docs/openapi.json', (_req: Request, res: Response) => {
  res.json(openapiSpec);
});

app.get('/api/docs', (_req: Request, res: Response) => {
  res.send(`
<!DOCTYPE html>
<html>
  <head>
    <title>NRI Investment Simplifier API Docs</title>
    <link rel="stylesheet" type="text/css" href="https://unpkg.com/swagger-ui-dist@4.15.5/swagger-ui.css" />
    <style>
      html { box-sizing: border-box; overflow: -moz-scrollbars-vertical; overflow-y: scroll; }
      body, .swagger-ui * { margin: 0; padding: 0; box-sizing: border-box; }
      .swagger-ui .topbar { display: none; }
      .swagger-ui .info .title { font-size: 2em; font-weight: 600; color: #1a202c; }
      .swagger-ui .info .description { color: #4a5568; font-size: 1rem; margin-bottom: 1rem; }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@4.15.5/swagger-ui-bundle.js"></script>
    <script>
      const ui = SwaggerUIBundle({
        url: '/api/docs/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [SwaggerUIBundle.presets.apis],
        layout: 'StandaloneLayout',
      });
      window.ui = ui;
    </script>
  </body>
</html>
`);
});

// ---------------------------------------------------------------------------
// Trust proxy (for rate limiting behind reverse proxies)
// ---------------------------------------------------------------------------
app.set('trust proxy', 1);

// ---------------------------------------------------------------------------
// Environment validation
// ---------------------------------------------------------------------------
function validateEnvironment(): void {
  const required: string[] = [];
  const warnings: string[] = [];

  if (!config.jwtAccessSecret || config.jwtAccessSecret === 'dev-access-secret-change-me') {
    required.push('JWT_ACCESS_SECRET');
  }
  if (!config.jwtRefreshSecret || config.jwtRefreshSecret === 'dev-refresh-secret-change-me') {
    required.push('JWT_REFRESH_SECRET');
  }
  if (!config.adminPassword || config.adminPassword === 'AdminChangeMe123!') {
    warnings.push('ADMIN_PASSWORD');
  }
  if (!config.sentryDsn) {
    warnings.push('SENTRY_DSN');
  }

  // Skip required env var check in test mode
  if (required.length > 0 && config.nodeEnv !== 'test') {
    throw new Error(
      `Missing required environment variables: ${required.join(', ')}`
    );
  }
  if (required.length > 0) {
    logger.warn({ missing: required }, 'Missing required environment variables (test mode)');
  }

  // In production, a default-seeded admin password must be fatal; optional
  // integrations (Sentry) only warn.
  if (config.nodeEnv === 'production' && warnings.includes('ADMIN_PASSWORD')) {
    throw new Error(
      'Unsafe ADMIN_PASSWORD in production: set a strong ADMIN_PASSWORD (or change the seeded admin password).'
    );
  }

  if (warnings.length > 0) {
    logger.warn({ missing: warnings }, 'Missing optional environment variables');
  }
}

validateEnvironment();

// ---------------------------------------------------------------------------
// Sentry initialization (must be before other middleware)
// ---------------------------------------------------------------------------
const sentryEnabled = !!config.sentryDsn;
if (sentryEnabled) {
  // @sentry/node v11 API (Integrations/Handlers namespaces were removed):
  // feature-detect the modern integration factories.
  const s = Sentry as any;
  const integrations: any[] = [];
  if (typeof s.expressIntegration === 'function') integrations.push(s.expressIntegration());
  if (typeof s.httpIntegration === 'function') integrations.push(s.httpIntegration());
  Sentry.init({
    dsn: config.sentryDsn,
    environment: config.nodeEnv,
    release: 'nri-investment-simplifier@1.0.0',
    tracesSampleRate: config.nodeEnv === 'production' ? 0.1 : 1.0,
    integrations,
  });
}

// ---------------------------------------------------------------------------
// Security & CORS
// ---------------------------------------------------------------------------
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);
app.use(
  cors({
    origin: config.frontendUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: '8mb' }));
app.use(cookieParser());

// ---------------------------------------------------------------------------
// CSRF protection for all state-changing requests
// ---------------------------------------------------------------------------
app.use(validateCsrfToken);

// ---------------------------------------------------------------------------
// Request logging using pino
// ---------------------------------------------------------------------------
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info(
      {
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        durationMs: duration,
        userId: (req as any).user?.userId,
        ip: req.ip,
      },
      'HTTP request'
    );
  });
  next();
});

// ---------------------------------------------------------------------------
// Health check endpoints
// ---------------------------------------------------------------------------

// Liveness probe - service is running
app.get('/api/health/live', (_req: Request, res: Response) => {
  res.json({ status: 'alive', service: 'nri-investment-simplifier-server' });
});

// Readiness probe + full health check share one implementation: the service
// is ready when the data layer responds. In in-memory (demo/test) mode
// $connect() is a no-op success, so readiness still reports ready.
const runHealthChecks = async (): Promise<{ healthy: boolean; checks: Record<string, string> }> => {
  const checks: Record<string, string> = {};
  let healthy = true;
  try {
    await db.$connect();
    checks.database = 'connected';
  } catch (err) {
    checks.database = 'disconnected';
    healthy = false;
    logger.error({ error: err }, 'Health check database failed');
  }
  checks.prisma = usePrisma ? 'connected' : 'in-memory';
  return { healthy, checks };
};

app.get('/api/health/ready', async (_req: Request, res: Response) => {
  const { healthy, checks } = await runHealthChecks();
  if (healthy) {
    res.status(200).json({ status: 'ready', checks });
  } else {
    res.status(503).json({ status: 'unready', checks });
  }
});

// Full health check (combined liveness + readiness), with version metadata.
app.get('/api/health', async (_req: Request, res: Response) => {
  const { healthy, checks } = await runHealthChecks();
  const body = {
    service: 'nri-investment-simplifier-server',
    env: config.nodeEnv,
    version: '1.0.0',
    checks,
  };
  if (healthy) {
    res.json({ status: 'ok', ...body });
  } else {
    res.status(503).json({ status: 'unhealthy', ...body });
  }
});

// Version endpoint (public, no auth): identifies the deployed build.
app.get('/api/version', (_req: Request, res: Response) => {
  res.json({
    name: 'nri-investment-simplifier-server',
    version: '1.0.0',
    env: config.nodeEnv,
    uptimeSec: Math.round(process.uptime()),
  });
});

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
app.use('/api/auth/passkeys', passkeyRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/eligibility', eligibilityRoutes);
app.use('/api/investments', investmentRoutes);
app.use('/api/rules', rulesRoutes);
app.use('/api/sources', sourcesRoutes);
app.use('/api/assistant', assistantRoutes);
app.use('/api/checklists', checklistRoutes);
app.use('/api/tax', taxRoutes);
app.use('/api/saved-investments', savedRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/capital-gains', capitalGainsRoutes);
app.use('/api/compliance', complianceRoutes);
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/family', familyRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/advisor', advisorRoutes);
app.use('/api/remittance', remittanceRoutes);
app.use('/api/remittance', remittanceSnapshotRoutes);

// ---------------------------------------------------------------------------
// Sentry error handler (must be before other error handlers)
// ---------------------------------------------------------------------------
if (sentryEnabled && typeof (Sentry as any).setupExpressErrorHandler === 'function') {
  (Sentry as any).setupExpressErrorHandler(app);
}

// Test-only route proving async rejections reach the error handler (instead
// of crashing the process). Registered only when NODE_ENV=test.
if (config.nodeEnv === 'test') {
  app.get('/api/__test__/async-boom', async () => {
    throw Object.assign(new Error('intentional async boom'), { status: 503 });
  });
}

// ---------------------------------------------------------------------------
// 404
// ---------------------------------------------------------------------------
app.use((_req: Request, res: Response) => {
  logger.warn({ path: _req.originalUrl, method: _req.method }, 'Route not found');
  res.status(404).json({ error: 'not_found', message: 'Route not found.' });
});

// ---------------------------------------------------------------------------
// Global error handler
// ---------------------------------------------------------------------------
app.use((err: any, _req: Request, res: Response, _next: Function) => {
  logger.error(
    { error: err.message, stack: err.stack, status: err.status || 500 },
    'Unhandled error'
  );

  const status = err.status || 500;
  res.status(status).json({
    error: err.error || 'internal_server_error',
    message: err.message || 'An unexpected error occurred.',
    ...(config.nodeEnv === 'development' ? { stack: err.stack } : {}),
  });
});

export function createServer(port: number = config.port) {
  const server = app.listen(port, async () => {
    await db.$connect();
    // Auto-seed demonstration data when using the in-memory store.
    if (!usePrisma) {
      try {
        await seedDemoData();
      } catch (err) {
        logger.warn({ error: err }, '[seed] Auto-seed failed');
      }
    }
    const addr = server.address() as { port: number };
    logger.info({ port: addr.port, env: config.nodeEnv }, 'Server started');
  });

  // Safety net for floating promises outside request handlers: log instead of
  // crashing the process (route-handler rejections are forwarded by
  // express-async-errors to the error middleware above).
  process.on('unhandledRejection', (reason: unknown) => {
    logger.error(
      {
        error: reason instanceof Error ? reason.message : String(reason),
        stack: reason instanceof Error ? reason.stack : undefined,
      },
      'Unhandled promise rejection'
    );
  });
  if (config.nodeEnv !== 'test') {
    process.on('uncaughtException', (err: Error) => {
      logger.error({ error: err.message, stack: err.stack }, 'Uncaught exception');
      process.exit(1);
    });
  }

  // Graceful shutdown
  const shutdownSignals: Array<NodeJS.Signals> = ['SIGINT', 'SIGTERM', 'SIGQUIT'];
  shutdownSignals.forEach((signal) => {
    process.on(signal, async () => {
      logger.info(`Received ${signal}, shutting down gracefully...`);
      try {
        await server.close();
        await db.$disconnect();
        logger.info('Graceful shutdown complete');
        process.exit(0);
      } catch (err) {
        logger.error({ error: err }, 'Error during graceful shutdown');
        process.exit(1);
      }
    });
  });

  return server;
}

// Auto-start only outside tests: importing this module in a test suite must
// not bind the default port (tests call createServer(0) themselves).
const server = config.nodeEnv !== 'test' ? createServer() : null;

export default server;