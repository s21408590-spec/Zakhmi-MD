
const express = require("express");
const { checkDatabase } = require("../../db/pool");
const redis = require("../../queue/redis");

const router = express.Router();

router.get("/health", async (req, res) => {
  let database = "error";
  let redisStatus = "error";

  try {
    await checkDatabase();
    database = "connected";
  } catch (error) {
    console.error("Database health error:", error.message);
  }

  try {
    await redis.ping();
    redisStatus = "connected";
  } catch (error) {
    console.error("Redis health error:", error.message);
  }

  const healthy =
    database === "connected" &&
    redisStatus === "connected";

  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    platform: "SHAHZAD MD",
    database,
    redis: redisStatus,
    time: new Date().toISOString()
  });
});

module.exports = router;
