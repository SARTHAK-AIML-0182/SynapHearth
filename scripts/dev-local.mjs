import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import EmbeddedPostgres from 'embedded-postgres';

const workspaceRoot = process.cwd();
const pgDataDir = path.join(workspaceRoot, '.pgdata-dev');
const PORT = 54321;
const DB_NAME = 'multi_business_db';
const DB_URL = `postgresql://postgres:postgres@127.0.0.1:${PORT}/${DB_NAME}?schema=public`;

function runCmd(cmd, args, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: workspaceRoot,
      shell: true,
      stdio: 'inherit',
      env: { ...process.env, ...extraEnv },
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function main() {
  const envVars = {
    DATABASE_URL: DB_URL,
    NODE_ENV: 'development',
    ALLOW_DEV_SEED: 'true',
    OTP_PROVIDER: 'dev_mock',
    REDIS_URL: '',
    API_PORT: '4000',
    NEXT_PUBLIC_API_URL: 'http://localhost:4000/api/v1',
    APP_ORIGIN: 'http://localhost:3000',
    CORS_ORIGINS: 'http://localhost:3000',
  };

  const isFirstInit = !fs.existsSync(path.join(pgDataDir, 'PG_VERSION'));
  const pg = new EmbeddedPostgres({
    databaseDir: pgDataDir,
    user: 'postgres',
    password: 'postgres',
    port: PORT,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
  });

  if (isFirstInit) {
    console.log('Initializing local persistent PostgreSQL data directory (.pgdata-dev)...');
    await pg.initialise();
  }

  console.log(`Starting local PostgreSQL on port ${PORT}...`);
  await pg.start();

  if (isFirstInit) {
    await pg.createDatabase(DB_NAME);
  }

  console.log('Applying Prisma migrations...');
  await runCmd('npx', ['prisma', 'migrate', 'deploy', '--schema=prisma/schema.prisma'], envVars);

  console.log('Seeding database (idempotent)...');
  await runCmd('npm', ['run', 'prisma:seed'], envVars);

  console.log('Starting NestJS API (http://localhost:4000) and Next.js Web (http://localhost:3000)...');
  const devProc = spawn('npm', ['run', 'dev'], {
    cwd: workspaceRoot,
    shell: true,
    stdio: 'inherit',
    env: { ...process.env, ...envVars },
  });

  const shutdown = async () => {
    devProc.kill();
    await pg.stop().catch(() => undefined);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
