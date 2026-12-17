
const crypto = require("crypto");

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

function getEncryptionKey() {
  const encodedKey = process.env.AUTH_ENCRYPTION_KEY;

  if (!encodedKey) {
    throw new Error("AUTH_ENCRYPTION_KEY is missing.");
  }

  const key = Buffer.from(encodedKey, "base64");

  if (key.length !== 32) {
    throw new Error(
      "AUTH_ENCRYPTION_KEY must be a Base64-encoded 32-byte key."
    );
  }

  return key;
}

function encrypt(value) {
  if (value === undefined) {
    throw new Error("Cannot encrypt an undefined value.");
  }

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const plaintext = Buffer.from(
    JSON.stringify(value),
    "utf8"
  );

  const encrypted = Buffer.concat([
    cipher.update(plaintext),
    cipher.final()
  ]);

  const tag = cipher.getAuthTag();

  return [
    "v1",
    iv.toString("base64"),
    tag.toString("base64"),
    encrypted.toString("base64")
  ].join(".");
}

function decrypt(payload) {
  if (typeof payload !== "string") {
    throw new Error("Encrypted payload must be a string.");
  }

  const parts = payload.split(".");

  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Invalid or unsupported encrypted payload.");
  }

  const [, ivText, tagText, encryptedText] = parts;

  const iv = Buffer.from(ivText, "base64");
  const tag = Buffer.from(tagText, "base64");
  const encrypted = Buffer.from(encryptedText, "base64");

  if (iv.length !== IV_LENGTH || tag.length !== TAG_LENGTH) {
    throw new Error("Invalid encrypted payload.");
  }

  const key = getEncryptionKey();

  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    iv
  );

  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final()
  ]);

  return JSON.parse(decrypted.toString("utf8"));
}

module.exports = {
  encrypt,
  decrypt
};
