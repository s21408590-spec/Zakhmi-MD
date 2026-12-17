
const phoneInput = document.getElementById("phone");
const connectBtn = document.getElementById("connectBtn");
const pairResult = document.getElementById("pairResult");
const pairMessage = document.getElementById("pairMessage");
const pairCode = document.getElementById("pairCode");
const pairStatus = document.getElementById("pairStatus");

let pollTimer = null;

function showMessage(message, code = "") {
  pairResult.classList.remove("hidden");
  pairMessage.textContent = message;
  pairCode.textContent = code;
}

async function checkPairing(requestId) {
  try {
    const response = await fetch(
      `/api/pairing/status/${encodeURIComponent(requestId)}`,
      { credentials: "same-origin" }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Pairing status معلوم نہیں ہو سکا۔");
    }

    if (data.pairingCode) {
      pairCode.textContent = data.pairingCode;
      pairMessage.textContent = "یہ کوڈ اپنے WhatsApp میں درج کریں۔";
    }

    pairStatus.textContent = data.message || data.status || "";

    if (data.status === "completed") {
      clearInterval(pollTimer);
      pairCode.textContent = "";
      pairMessage.textContent = "WhatsApp کامیابی سے لنک ہو گیا!";
      window.location.href = "/dashboard.html";
    }

    if (["expired", "failed"].includes(data.status)) {
      clearInterval(pollTimer);
      pairMessage.textContent =
        data.message || "Pairing مکمل نہیں ہوئی۔ دوبارہ کوشش کریں۔";
    }
  } catch (error) {
    pairStatus.textContent = error.message;
  }
}

connectBtn.addEventListener("click", async () => {
  const phone = phoneInput.value.trim();

  if (!/^[1-9][0-9]{7,14}$/.test(phone)) {
    showMessage("ملک کے کوڈ سمیت درست نمبر درج کریں۔");
    return;
  }

  clearInterval(pollTimer);
  connectBtn.disabled = true;
  connectBtn.textContent = "Please wait...";
  pairStatus.textContent = "";

  try {
    const response = await fetch("/api/pairing/start", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Pairing شروع نہیں ہو سکی۔");
    }

    showMessage(
      data.message || "Pairing code آنے کا انتظار کریں۔"
    );

    if (data.requestId) {
      await checkPairing(data.requestId);
      pollTimer = setInterval(
        () => checkPairing(data.requestId),
        3000
      );
    }
  } catch (error) {
    showMessage(error.message);
  } finally {
    connectBtn.disabled = false;
    connectBtn.textContent = "Get Pairing Code";
  }
});
