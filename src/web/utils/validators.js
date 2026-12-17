
function normalizePhoneNumber(value) {
  if (typeof value !== "string") {
    throw new Error("WhatsApp نمبر درست درج کریں۔");
  }

  const phone = value.replace(/[\s+\-()]/g, "");

  if (!/^[1-9][0-9]{7,14}$/.test(phone)) {
    throw new Error(
      "ملک کے کوڈ سمیت درست WhatsApp نمبر درج کریں۔"
    );
  }

  return phone;
}

function validatePrefix(value) {
  if (
    typeof value !== "string" ||
    value.length < 1 ||
    value.length > 5 ||
    /\s/.test(value)
  ) {
    throw new Error("Prefix ایک سے پانچ حروف کا ہونا چاہیے۔");
  }

  return value;
}

function validateBotName(value) {
  if (
    typeof value !== "string" ||
    value.trim().length < 2 ||
    value.trim().length > 100
  ) {
    throw new Error("Bot name دو سے سو حروف کے درمیان ہونا چاہیے۔");
  }

  return value.trim();
}

function validateBotMode(value) {
  if (!["public", "private"].includes(value)) {
    throw new Error("Mode صرف public یا private ہو سکتا ہے۔");
  }

  return value;
}

module.exports = {
  normalizePhoneNumber,
  validatePrefix,
  validateBotName,
  validateBotMode
};
