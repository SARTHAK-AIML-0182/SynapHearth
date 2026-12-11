import { Global, Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import { loadAppConfig } from '../config/env';

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private usingFallbackMemory = false;
  private readonly memoryStore = new Map<string, MemoryEntry>();

  async onModuleInit() {
    const cfg = loadAppConfig();
    if (!cfg.redisUrl) {
      if (cfg.isProduction) {
        throw new Error('REDIS_URL is required in production.');
      }
      this.usingFallbackMemory = true;
      this.logger.warn('REDIS_URL not configured; using dev-only in-memory store for rate limiting and ephemeral state.');
      return;
    }

    try {
      const client = new Redis(cfg.redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        retryStrategy: () => null,
      });
      client.on('error', () => {
        // Handled via connection check below
      });
      await client.connect();
      await client.ping();
      this.client = client;
      this.logger.log('Connected to Redis.');
    } catch {
      if (cfg.isProduction) {
        throw new Error('Failed to connect to Redis in production.');
      }
      this.usingFallbackMemory = true;
      this.logger.warn('Redis server unreachable; falling back to dev-only in-memory store.');
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }

  isRedisConnected(): boolean {
    return this.client !== null && !this.usingFallbackMemory;
  }

  private pruneKey(key: string) {
    const entry = this.memoryStore.get(key);
    if (entry && entry.expiresAt !== null && Date.now() > entry.expiresAt) {
      this.memoryStore.delete(key);
    }
  }

  async get(key: string): Promise<string | null> {
    if (this.client) {
      return this.client.get(key);
    }
    this.pruneKey(key);
    return this.memoryStore.get(key)?.value ?? null;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.client) {
      if (ttlSeconds && ttlSeconds > 0) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
      return;
    }
    this.memoryStore.set(key, {
      value,
      expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
    });
  }

  async del(key: string): Promise<void> {
    if (this.client) {
      await this.client.del(key);
      return;
    }
    this.memoryStore.delete(key);
  }

  async incrementWithWindow(key: string, windowSeconds: number): Promise<number> {
    if (this.client) {
      const count = await this.client.incr(key);
      if (count === 1) {
        await this.client.expire(key, windowSeconds);
      }
      return count;
    }
    this.pruneKey(key);
    const current = this.memoryStore.get(key);
    const nextVal = current ? Number(current.value) + 1 : 1;
    const expiresAt = current?.expiresAt ?? Date.now() + windowSeconds * 1000;
    this.memoryStore.set(key, { value: String(nextVal), expiresAt });
    return nextVal;
  }
}

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
