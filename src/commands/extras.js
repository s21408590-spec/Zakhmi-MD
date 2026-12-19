
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const config = require("../config");

const {
  generateForwardMessageContent,
  generateWAMessageFromContent
} = require("@whiskeysockets/baileys");

const SHAYARI = [
  "ہر درد چھپا کر ہونٹوں پر مسکراہٹ رکھنی پڑتی ہے\nیہ دنیا ہے شہزاد، یہاں ہر بات چھپانی پڑتی ہے۔",
  "خاموشی بھی کبھی کبھی بہت کچھ کہہ جاتی ہے\nجو بات لفظ نہ کہہ سکیں، وہ آنکھیں بتا جاتی ہیں۔",
  "وقت بدلتا ہے تو انداز بدل جاتے ہیں\nکچھ اپنے بھی حالات کے ساتھ بدل جاتے ہیں۔"
];

const JOKES = [
  "استاد: سب سے زیادہ تیز کیا چلتا ہے؟ شاگرد: موبائل کی بیٹری، جب چارجر دور ہو!",
  "دوست: تم اتنے خاموش کیوں ہو؟ دوسرا: موبائل silent پر ہے، میں نہیں!"
];

const FACTS = [
  "شہد صحیح طرح محفوظ ہو تو بہت طویل عرصے تک خراب نہیں ہوتا۔",
  "آکٹوپس کے تین دل ہوتے ہیں۔",
  "روشنی خلا میں تقریباً 299,792 کلومیٹر فی سیکنڈ سفر کرتی ہے۔"
];

const pick = list => list[Math.floor(Math.random() * list.length)];

function findAudioFiles() {
  const roots = [
    path.join(__dirname, "media", "me"),
    path.join(process.cwd(), "src", "commands", "media", "me"),
    path.join(process.cwd(), "media", "me")
  ];

  const extensions = new Set([
    ".mp3", ".opus", ".ogg", ".m4a", ".wav"
  ]);

  const found = [];

  for (const root of roots) {
    if (!fs.existsSync(root)) continue;

    for (const entry of fs.readdirSync(root, {
      withFileTypes: true
    })) {
      if (
        entry.isFile() &&
        extensions.has(path.extname(entry.name).toLowerCase())
      ) {
        found.push(path.join(root, entry.name));
      }
    }
  }

  return [...new Set(found)];
}

function getQuoted(msg) {
  const message = msg?.message || {};

  const context =
    message.extendedTextMessage?.contextInfo ||
    message.imageMessage?.contextInfo ||
    message.videoMessage?.contextInfo ||
    message.audioMessage?.contextInfo ||
    message.documentMessage?.contextInfo;

  if (!context?.quotedMessage) return null;

  return {
    key: {
      remoteJid: msg.key.remoteJid,
      id: context.stanzaId,
      participant: context.participant,
      fromMe: false
    },
    message: context.quotedMessage
  };
}

async function forwardToChannel({
  sock,
  msg,
  reply,
  isOwner
}) {
  if (!isOwner) {
    return reply("⛔ صرف بوٹ اونر فارورڈ کمانڈ استعمال کر سکتا ہے۔");
  }

  const channel = config.CHANNEL_JID;

  if (!channel || !channel.endsWith("@newsletter")) {
    return reply("❌ CHANNEL_JID درست نہیں ہے۔");
  }

  const source = getQuoted(msg);

  if (!source) {
    return reply(
      "📢 جس میسج کو چینل پر بھیجنا ہے اس پر Reply کرکے .forward لکھیں۔"
    );
  }

  try {
    const forwardContent =
      generateForwardMessageContent(source, true);

    const generated = generateWAMessageFromContent(
      channel,
      forwardContent,
      {
        userJid: sock.user?.id
      }
    );

    await sock.relayMessage(
      channel,
      generated.message,
      {
        messageId: generated.key.id
      }
    );

    return reply("✅ میسج آپ کے آفیشل چینل پر فارورڈ کر دیا گیا۔");

  } catch (error) {
    console.error("Channel forward error:", error);

    return reply(
      "❌ چینل پر فارورڈ نہیں ہو سکا۔ بوٹ کو چینل کا ایڈمن بنائیں اور CHANNEL_JID چیک کریں۔"
    );
  }
}

async function runExtraCommand({
  command,
  args = [],
  reply,
  sock,
  chat,
  msg,
  prefix = ".",
  isOwner
}) {
  const raw = args.join(" ").trim();

  switch (command) {
    case "forward":
      return forwardToChannel({
        sock, msg, reply, isOwner
      });

    case "time":
      await reply(
        `🕒 *پاکستان کا وقت*\n${
          new Intl.DateTimeFormat("ur-PK", {
            timeZone: "Asia/Karachi",
            dateStyle: "full",
            timeStyle: "medium"
          }).format(new Date())
        }`
      );
      return true;

    case "date":
      await reply(
        new Intl.DateTimeFormat("ur-PK", {
          timeZone: "Asia/Karachi",
          dateStyle: "full"
        }).format(new Date())
      );
      return true;

    case "joke":
      await reply(`😄 ${pick(JOKES)}`);
      return true;

    case "shayari":
      await reply(`✒️ *شاعری*\n\n${pick(SHAYARI)}`);
      return true;

    case "quote":
      await reply(
        "💬 *Quote*\nConsistency and patience build every real skill."
      );
      return true;

    case "fact":
      await reply(`🧠 *معلومات*\n${pick(FACTS)}`);
      return true;

    case "dice":
      await reply(`🎲 آپ کا نمبر: *${1 + Math.floor(Math.random() * 6)}*`);
      return true;

    case "coin":
    case "flip":
      await reply(
        `🪙 *${Math.random() < 0.5 ? "Heads" : "Tails"}*`
      );
      return true;

    case "count":
      if (!raw) {
        await reply(`استعمال: ${prefix}count اپنا متن`);
        return true;
      }

      await reply(
        `🔢 حروف: ${raw.length}\nالفاظ: ${raw.split(/\s+/).length}`
      );
      return true;

    case "upper":
      await reply(
        raw ? raw.toUpperCase() : `استعمال: ${prefix}upper text`
      );
      return true;

    case "lower":
      await reply(
        raw ? raw.toLowerCase() : `استعمال: ${prefix}lower TEXT`
      );
      return true;

    case "reverse":
      await reply(
        raw ? [...raw].reverse().join("") :
        `استعمال: ${prefix}reverse text`
      );
      return true;

    case "trim":
      await reply(
        raw ? raw.replace(/\s+/g, " ").trim() :
        `استعمال: ${prefix}trim text`
      );
      return true;

    case "encode":
    case "base64":
      if (!raw) {
        await reply(`استعمال: ${prefix}${command} text`);
        return true;
      }

      await reply(
        Buffer.from(raw, "utf8").toString("base64")
      );
      return true;

    case "decode":
      if (!raw || !/^[A-Za-z0-9+/]*={0,2}$/.test(raw)) {
        await reply("❌ درست Base64 متن دیں۔");
        return true;
      }

      await reply(
        Buffer.from(raw, "base64").toString("utf8")
      );
      return true;

    case "uuid":
      await reply(`🆔 ${crypto.randomUUID()}`);
      return true;

    case "random":
      await reply(
        `🎯 Random number: ${1 + Math.floor(Math.random() * 1000)}`
      );
      return true;

    case "calc": {
      if (!raw || !/^[0-9+*/().%\s-]+$/.test(raw)) {
        await reply(`استعمال: ${prefix}calc 12 * (5 + 2)`);
        return true;
      }

      const tokens = raw.match(/\d+(?:\.\d+)?|[()+*/%.-]/g) || [];

      if (tokens.join("") !== raw.replace(/\s+/g, "")) {
        await reply("❌ صرف نمبروں اور حسابی علامات کا استعمال کریں۔");
        return true;
      }

      try {
        const result = Function(
          `"use strict"; return (${raw});`
        )();

        if (!Number.isFinite(result)) {
          throw new Error("Invalid result");
        }

        await reply(`🧮 Result: *${result}*`);

      } catch {
        await reply("❌ حساب درست نہیں۔");
      }

      return true;
    }

    case "me": {
      const files = findAudioFiles();

      if (!files.length) {
        await reply("🎙️ آڈیو فائل نہیں ملی۔");
        return true;
      }

      const file = pick(files);
      const ext = path.extname(file).toLowerCase();

      const mimetype = ext === ".mp3"
        ? "audio/mpeg"
        : ext === ".m4a"
          ? "audio/mp4"
          : ext === ".wav"
            ? "audio/wav"
            : "audio/ogg; codecs=opus";

      await sock.sendMessage(
        chat,
        {
          audio: fs.readFileSync(file),
          mimetype,
          ptt: ext === ".opus" || ext === ".ogg"
        },
        { quoted: msg }
      );

      return true;
    }

    default:
      return false;
  }
}

module.exports = {
  runExtraCommand
};
