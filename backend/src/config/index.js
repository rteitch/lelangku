require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT || '4000'),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'fallback-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  uploadDir: process.env.UPLOAD_DIR || './uploads',
  maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '5242880'),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  antiSnipeWindow: parseInt(process.env.ANTI_SNIPE_WINDOW || '60'),
  antiSnipeExtend: parseInt(process.env.ANTI_SNIPE_EXTEND || '120'),
  defaultIncrementTable: JSON.parse(process.env.DEFAULT_INCREMENT_TABLE || '[{"min":0,"max":100000,"step":5000},{"min":100000,"max":500000,"step":10000},{"min":500000,"max":1000000,"step":25000},{"min":1000000,"max":5000000,"step":50000},{"min":5000000,"max":10000000,"step":100000},{"min":10000000,"max":50000000,"step":250000},{"min":50000000,"max":100000000,"step":500000},{"min":100000000,"max":999999999999,"step":1000000}]'),
  adminFeePercent: 5,
};