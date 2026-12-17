
const express = require("express");

const {
  requireBrowserSession,
  logoutBrowserSession
} = require("../middleware/browser-session");

const {
  getSessionByVisitorId
} = require("../../db/repositories/sessions");

const router = express.Router();

router.get(
  "/api/dashboard",
  requireBrowserSession,
  async (req, res, next) => {
    try {
      const session = await getSessionByVisitorId(
        req.visitor.id
      );

      if (!session) {
        return res.status(404).json({
          success: false,
          message: "آپ کا WhatsApp سیشن نہیں ملا۔"
        });
      }

      return res.json({
        success: true,
        status: session.status,
        phoneNumber: session.phone_number || null
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/api/dashboard/logout",
  requireBrowserSession,
  logoutBrowserSession
);

module.exports = router;
