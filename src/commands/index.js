
const pingCommand = require("./ping");
const modeCommand = require("./mode");

const commands = {
  ping: pingCommand,
  mode: modeCommand
};

const aliases = {
  p: "ping",
  m: "menu"
};

async function handleCommand({
  text,
  sender,
  reply,
  isOwner
}) {
  if (!text || !text.startsWith(".")) {
    return false;
  }

  const parts = text.trim().slice(1).split(/\s+/);
  const inputCommand = (parts.shift() || "").toLowerCase();
  const args = parts;

  const commandName = aliases[inputCommand] || inputCommand;
  const command = commands[commandName];

  if (!command) {
    return false;
  }

  try {
    if (commandName === "ping") {
      await command({ reply });
      return true;
    }

    if (commandName === "mode") {
      await command({
        args,
        sender,
        isOwner,
        reply
      });
      return true;
    }

    await reply("Command چلانے میں مسئلہ پیش آیا۔");
    return false;
  } catch (error) {
    console.error("Command Error:", error);
    await reply("❌ کمانڈ چلانے میں خرابی آگئی۔");
    return false;
  }
}

function registerCommand(name, handler) {
  if (!name || typeof handler !== "function") {
    throw new Error("Invalid command registration");
  }

  commands[name.toLowerCase()] = handler;
}

module.exports = {
  commands,
  aliases,
  handleCommand,
  registerCommand
};
