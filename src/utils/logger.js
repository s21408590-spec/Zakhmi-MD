
const pino = require("pino");

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level(label) {
      return { level: label };
    }
  }
});

function info(message, data = {}) {
  logger.info(data, message);
}

function warn(message, data = {}) {
  logger.warn(data, message);
}

function error(message, data = {}) {
  logger.error(data, message);
}

function debug(message, data = {}) {
  logger.debug(data, message);
}

module.exports = {
  logger,
  info,
  warn,
  error,
  debug
};
