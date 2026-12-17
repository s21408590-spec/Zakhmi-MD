
const IORedis = require("ioredis");

if (!process.env.REDIS_URL) {
  throw new Error("REDIS_URL is missing in Railway Variables.");
}

const redis = new IORedis(process.env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  connectTimeout: 10000,
  retryStrategy(times) {
    return Math.min(times * 1000, 10000);
  }
});

redis.on("connect", () => {
  console.log("Redis connecting...");
});

redis.on("ready", () => {
  console.log("Redis is ready.");
});

redis.on("error", (error) => {
  console.error("Redis error:", error.message);
});

module.exports = redis;
