
const {
  findBrowserSession,
  revokeBrowserSession
} = require("../../db/repositories/browser-sessions");

const COOKIE_NAME = "shahzad_md_session";

function getCookie(req, name) {
  const header = req.headers.cookie || "";

  for (const item of header.split(";")) {
    const index = item.indexOf("=");
    if (index === -1) continue;

    const key = item.slice(0, index).trim();
    const value = item.slice(index + 1).trim();

    if (key === name) {
      return decodeURIComponent(value);
    }
  }

  return null;
}

function cookieOptions() {
  return [
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${60 * 60 * 24 * 7}`,
    ...(process.env.NODE_ENV === "production" ? ["Secure"] : [])
  ].join("; ");
}

async function requireBrowserSession(req, res, next) {
  try {
    const token = getCookie(req, COOKIE_NAME);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "براہ کرم پہلے اپنا WhatsApp اکاؤنٹ لنک کریں۔"
      });
    }

    const session = await findBrowserSession(token);

    if (!session) {
      res.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
      );

      return res.status(401).json({
        success: false,
        message: "آپ کا سیشن ختم ہو گیا ہے۔ دوبارہ لنک کریں۔"
      });
    }

    req.visitor = {
      id: session.visitor_id
    };

    req.browserSession = session;

    next();
  } catch (error) {
    next(error);
  }
}

async function logoutBrowserSession(req, res) {
  try {
    const token = getCookie(req, COOKIE_NAME);

    if (token) {
      await revokeBrowserSession(token);
    }

    res.setHeader(
      "Set-Cookie",
      `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
    );

    return res.json({
      success: true,
      message: "آپ کا ڈیش بورڈ سیشن بند کر دیا گیا ہے۔"
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Logout نہیں ہو سکا۔"
    });
  }
}

function setBrowserSessionCookie(res, token) {
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(token)}; ${cookieOptions()}`
  );
}

module.exports = {
  COOKIE_NAME,
  getCookie,
  requireBrowserSession,
  logoutBrowserSession,
  setBrowserSessionCookie
};
