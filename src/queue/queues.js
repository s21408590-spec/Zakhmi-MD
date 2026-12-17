
const { Queue } = require("bullmq");
const redis = require("./redis");

const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 2000
  },
  removeOnComplete: {
    age: 86400,
    count: 1000
  },
  removeOnFail: {
    age: 604800,
    count: 5000
  }
};

const pairingQueue = new Queue("whatsapp-pairing", {
  connection: redis,
  defaultJobOptions
});

const sessionQueue = new Queue("whatsapp-sessions", {
  connection: redis,
  defaultJobOptions
});

const notificationQueue = new Queue("user-notifications", {
  connection: redis,
  defaultJobOptions
});

async function closeQueues() {
  await Promise.all([
    pairingQueue.close(),
    sessionQueue.close(),
    notificationQueue.close()
  ]);
}

module.exports = {
  pairingQueue,
  sessionQueue,
  notificationQueue,
  closeQueues
};
