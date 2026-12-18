const phoneInput = document.getElementById("phone");
const connectBtn = document.getElementById("connectBtn");
const pairResult = document.getElementById("pairResult");
const pairMessage = document.getElementById("pairMessage");
const pairCode = document.getElementById("pairCode");
const pairStatus = document.getElementById("pairStatus");

// How long to wait for the real code before offering a retry.
const CODE_TIMEOUT_MS = 60 * 1000;
// A WhatsApp pairing code is only valid for a couple of minutes.
const POLL_LIMIT_MS = 5 * 60 * 1000;
const POLL_INTERVAL_MS = 3000;
const BUTTON_LABEL = "Get Pairing Code";

let pollTimer = null;
let pollStartedAt = 0;
let polling = false;

function showMessage(message, code = "") {
  pairResult.classList.remove("hidden");
  pairMessage.textContent = message;
  pairCode.textContent = code;
}

function stopPolling() {
  clearInterval(pollTimer);
  pollTimer = null;
  polling = false;
}

function setButton(disabled, label) {
  connectBtn.disabled = disabled;
  connectBtn.textContent = label;
}

// Stops waiting and lets the user try again.
function failWith(message) {
  stopPolling();
  pairCode.textContent = "";
  pairMessage.textContent = message;
  pairStatus.textContent = "";
  setButton(false, "Try again");
}

async function checkPairing(requestId) {
  if (polling) return;
  polling = true;

  try {
    const elapsed = Date.now() - pollStartedAt;
    const response = await fetch(
      `/api/pairing/status/${encodeURIComponent(requestId)}`,
      { credentials: "same-origin" }
    );

    const data = await response.json().catch(() => ({}));

    if (response.status === 429) {
      pairStatus.textContent = data.message || "";
      return;
    }

    if (!response.ok) {
      throw new Error(data.message || "Pairing status معلوم نہیں ہو سکا۔");
    }

    if (data.status === "completed") {
      stopPolling();
      pairCode.textContent = "";
      pairMessage.textContent = "WhatsApp کامیابی سے لنک ہو گیا!";
      window.location.href = "/dashboard.html";
      return;
    }

    if (["expired", "failed"].includes(data.status)) {
      failWith(
        data.message || "Pairing مکمل نہیں ہوئی۔ دوبارہ کوشش کریں۔"
      );
      return;
    }

    if (data.pairingCode) {
      pairCode.textContent = data.pairingCode;
      pairMessage.textContent = "یہ کوڈ اپنے WhatsApp میں درج کریں۔";
      pairStatus.textContent =
        "WhatsApp > Linked Devices > Link with phone number";
      setButton(false, "Get a new code");

      if (elapsed > POLL_LIMIT_MS) {
        failWith("کوڈ کی مدت ختم ہو گئی۔ نیا کوڈ حاصل کریں۔");
      }
      return;
    }

    pairStatus.textContent = data.message || "";

    if (elapsed > CODE_TIMEOUT_MS) {
      failWith(
        "Pairing code نہیں بن سکا۔ نمبر چیک کریں اور دوبارہ کوشش کریں۔"
      );
    }
  } catch (error) {
    pairStatus.textContent = error.message;
  } finally {
    polling = false;
  }
}

connectBtn.addEventListener("click", async () => {
  const phone = phoneInput.value.trim().replace(/[\s+\-()]/g, "");

  if (!/^[1-9][0-9]{7,14}$/.test(phone)) {
    showMessage("ملک کے کوڈ سمیت درست نمبر درج کریں۔ مثال: 923001234567");
    return;
  }

  stopPolling();
  setButton(true, "Generating code...");
  showMessage("Pairing code بن رہا ہے، انتظار کریں...");
  pairStatus.textContent = "";

  try {
    const response = await fetch("/api/pairing/start", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || "Pairing شروع نہیں ہو سکی۔");
    }

    if (!data.requestId) {
      throw new Error("Pairing request شروع نہیں ہو سکی۔");
    }

    pollStartedAt = Date.now();
    await checkPairing(data.requestId);

    if (!connectBtn.disabled && connectBtn.textContent === "Try again") {
      return;
    }

    pollTimer = setInterval(
      () => checkPairing(data.requestId),
      POLL_INTERVAL_MS
    );
  } catch (error) {
    failWith(error.message);
  }
});
