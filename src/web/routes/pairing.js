
const express = require("express");
const rateLimit = require("express-rate-limit");
const crypto = require("crypto");

const {
  createVisitor,
  getVisitorById
} = require("../../db/repositories/visitors");

const {
  createSession,
  prepareSessionForPairing,
  getSessionByVisitorId
} = require("../../db/repositories/sessions");

const {
  createPairingRequest,
  getPairingRequest,
  updatePairingStatus
} = require("../../db/repositories/pairings");

const { sessionQueue } = require("../../queue/queues");

const {
  normalizePhoneNumber
} = require("../utils/validators");

const {
  getCookie,
  setBrowserSessionCookie
} = require("../middleware/browser-session");

const {
  createBrowserSession
} = require("../../db/repositories/browser-sessions");

const {
  getPairingCode,
  clearPairingCode
} = require("../services/pairing-events");

const router = express.Router();

const VISITOR_COOKIE = "shahzad_md_visitor";

const pairingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "بہت زیادہ کوششیں ہو گئی ہیں۔ کچھ دیر بعد دوبارہ کوشش کریں۔"
  }
});

// Status polling happens every few seconds, so it needs its own, much higher
// limit. Sharing the start limiter blocked the page after about 30 seconds.
const statusLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "بہت زیادہ درخواستیں۔ چند سیکنڈ بعد دوبارہ کوشش کریں۔"
  }
});

function setVisitorCookie(res, visitorId) {
  const options = [
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${60 * 10}`,
    ...(process.env.NODE_ENV === "production" ? ["Secure"] : [])
  ].join("; ");

  res.setHeader(
    "Set-Cookie",
    `${VISITOR_COOKIE}=${encodeURIComponent(visitorId)}; ${options}`
  );
}

async function getOrCreateVisitor(req, res) {
  const savedId = getCookie(req, VISITOR_COOKIE);

  if (
    savedId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(savedId)
  ) {
    const existing = await getVisitorById(savedId);

    if (existing && existing.status === "active") {
      return existing;
    }
  }

  const visitor = await createVisitor();
  setVisitorCookie(res, visitor.id);

  return visitor;
}

router.post(
  "/api/pairing/start",
  pairingLimiter,
  async (req, res, next) => {
    try {
      const phoneNumber = normalizePhoneNumber(
        req.body?.phone
      );

      const visitor = await getOrCreateVisitor(req, res);

      const session = await createSession(
        visitor.id,
        phoneNumber
      );

      await prepareSessionForPairing(session.id);

      const pairing = await createPairingRequest(
        visitor.id,
        phoneNumber
      );

      clearPairingCode(visitor.id);

      await sessionQueue.add(
        "claim-session",
        { sessionId: session.id },
        {
          jobId: `pair-${crypto.randomUUID()}`
        }
      );

      return res.status(202).json({
        success: true,
        requestId: pairing.id,
        message: "آپ کی درخواست شروع ہو گئی ہے۔ Pairing code آنے کا انتظار کریں۔"
      });
    } catch (error) {
      if (
        error.message &&
        error.message.includes("WhatsApp")
      ) {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }

      next(error);
    }
  }
);

router.get(
  "/api/pairing/status/:requestId",
  statusLimiter,
  async (req, res, next) => {
    try {
      const visitorId = getCookie(req, VISITOR_COOKIE);
      const requestId = req.params.requestId;

      if (
        !visitorId ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(visitorId) ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)
      ) {
        return res.status(404).json({
          success: false,
          message: "Pairing request نہیں ملی۔"
        });
      }

      const pairing = await getPairingRequest(
        requestId,
        visitorId
      );

      if (!pairing) {
        return res.status(404).json({
          success: false,
          message: "Pairing request نہیں ملی۔"
        });
      }

      const session = await getSessionByVisitorId(visitorId);

      if (
        pairing.status === "pending" &&
        new Date(pairing.expires_at).getTime() <= Date.now()
      ) {
        await updatePairingStatus(pairing.id, "expired");

        return res.json({
          success: true,
          status: "expired",
          message: "Pairing code کی مدت ختم ہو گئی۔ دوبارہ کوشش کریں۔"
        });
      }

      if (
        session &&
        session.status === "connected" &&
        ["pending", "completed"].includes(pairing.status)
      ) {
        const browser = await createBrowserSession(visitorId);

        setBrowserSessionCookie(res, browser.token);

        if (pairing.status !== "completed") {
          await updatePairingStatus(pairing.id, "completed");
        }

        clearPairingCode(visitorId);

        return res.json({
          success: true,
          status: "completed",
          message: "WhatsApp کامیابی سے لنک ہو گیا ہے۔"
        });
      }

      if (
        session &&
        ["error", "logged_out"].includes(session.status) &&
        pairing.status === "pending"
      ) {
        await updatePairingStatus(pairing.id, "failed");

        return res.json({
          success: true,
          status: "failed",
          message: "WhatsApp کنکشن مکمل نہیں ہوا۔ دوبارہ کوشش کریں۔"
        });
      }

      const pairingCode = getPairingCode(visitorId);

      return res.json({
        success: true,
        status: pairing.status,
        pairingCode,
        message: pairing.status !== "pending"
          ? pairing.status
          : pairingCode
            ? "اپنے WhatsApp میں یہ Pairing code درج کریں۔"
            : "Pairing code بن رہا ہے، انتظار کریں..."
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
