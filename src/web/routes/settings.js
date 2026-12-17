
const express = require("express");

const {
  requireBrowserSession
} = require("../middleware/browser-session");

const {
  createDefaultSettings,
  getSettings,
  updateSettings
} = require("../../db/repositories/settings");

const {
  validatePrefix,
  validateBotName,
  validateBotMode
} = require("../utils/validators");

const router = express.Router();

router.get(
  "/api/settings",
  requireBrowserSession,
  async (req, res, next) => {
    try {
      const settings = await createDefaultSettings(
        req.visitor.id
      );

      return res.json({
        success: true,
        settings
      });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  "/api/settings",
  requireBrowserSession,
  async (req, res, next) => {
    try {
      const body = req.body || {};
      const changes = {};

      const allowedKeys = [
        "prefix",
        "botName",
        "botMode"
      ];

      const unknownKeys = Object.keys(body).filter(
        key => !allowedKeys.includes(key)
      );

      if (unknownKeys.length) {
        return res.status(400).json({
          success: false,
          message: "غلط Settings fields بھیجی گئی ہیں۔"
        });
      }

      if (Object.prototype.hasOwnProperty.call(body, "prefix")) {
        changes.prefix = validatePrefix(body.prefix);
      }

      if (Object.prototype.hasOwnProperty.call(body, "botName")) {
        changes.bot_name = validateBotName(body.botName);
      }

      if (Object.prototype.hasOwnProperty.call(body, "botMode")) {
        changes.bot_mode = validateBotMode(body.botMode);
      }

      if (!Object.keys(changes).length) {
        return res.status(400).json({
          success: false,
          message: "کم از کم ایک Setting فراہم کریں۔"
        });
      }

      const settings = await updateSettings(
        req.visitor.id,
        changes
      );

      return res.json({
        success: true,
        message: "Settings محفوظ ہو گئی ہیں۔",
        settings
      });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message || "Settings محفوظ نہیں ہو سکیں۔"
      });
    }
  }
);

module.exports = router;
