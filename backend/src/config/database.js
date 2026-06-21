const { PrismaClient } = require('@prisma/client');
const Redis = require('ioredis');
const config = require('./index');

const prisma = new PrismaClient({
  log: config.nodeEnv === 'development' ? ['error', 'warn'] : ['error'],
});

const redis = new Redis(config.redisUrl, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    if (times > 3) return null;
    return Math.min(times * 200, 2000);
  },
  lazyConnect: true,
});

redis.on('error', (err) => {
  console.error('Redis connection error:', err.message);
});

redis.on('connect', () => {
  console.log('✓ Redis connected');
});

async function connectDB() {
  try {
    await prisma.$connect();
    console.log('✓ PostgreSQL connected via Prisma');
    try {
      await redis.connect();
    } catch (e) {
      console.warn('⚠ Redis not available, running without cache');
    }
  } catch (err) {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  }
}

async function disconnectDB() {
  await prisma.$disconnect();
  await redis.quit();
}

module.exports = { prisma, redis, connectDB, disconnectDB };