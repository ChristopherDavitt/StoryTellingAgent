const { createClient } = require('redis');
const { logger } = require('../utils/logger');
require('dotenv').config();

class RedisService {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  async connect() {
    if (this.isConnected) {
      return this.client;
    }

    try {
      this.client = createClient({
        username: process.env.REDIS_USERNAME || 'default',
        password: process.env.REDIS_PASSWORD,
        socket: {
          host: process.env.REDIS_HOST,
          port: parseInt(process.env.REDIS_PORT) || 11853
        }
      });

      this.client.on('error', (err) => {
        logger.error('Redis Client Error', err);
        this.isConnected = false;
      });

      this.client.on('connect', () => {
        logger.info('✅ Redis connected');
        this.isConnected = true;
      });

      this.client.on('disconnect', () => {
        logger.info('❌ Redis disconnected');
        this.isConnected = false;
      });

      await this.client.connect();
      return this.client;
    } catch (error) {
      logger.error('Failed to connect to Redis', error);
      throw error;
    }
  }

  async disconnect() {
    if (this.client && this.isConnected) {
      await this.client.disconnect();
      this.isConnected = false;
      logger.info('Redis disconnected');
    }
  }

  getClient() {
    if (!this.isConnected || !this.client) {
      throw new Error('Redis client not connected. Call connect() first.');
    }
    return this.client;
  }

  async set(key, value, options = {}) {
    const client = this.getClient();
    if (typeof value === 'object') {
      value = JSON.stringify(value);
    }
    return await client.set(key, value, options);
  }

  async get(key) {
    const client = this.getClient();
    const value = await client.get(key);
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  async del(key) {
    const client = this.getClient();
    return await client.del(key);
  }

  async exists(key) {
    const client = this.getClient();
    return await client.exists(key);
  }

  async keys(pattern) {
    const client = this.getClient();
    return await client.keys(pattern);
  }

  async hSet(key, field, value) {
    const client = this.getClient();
    if (typeof value === 'object') {
      value = JSON.stringify(value);
    }
    return await client.hSet(key, field, value);
  }

  async hGet(key, field) {
    const client = this.getClient();
    const value = await client.hGet(key, field);
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  async hGetAll(key) {
    const client = this.getClient();
    const hash = await client.hGetAll(key);
    const result = {};
    for (const [field, value] of Object.entries(hash)) {
      try {
        result[field] = JSON.parse(value);
      } catch {
        result[field] = value;
      }
    }
    return result;
  }

  async hDel(key, field) {
    const client = this.getClient();
    return await client.hDel(key, field);
  }
}

const redisService = new RedisService();

module.exports = redisService;