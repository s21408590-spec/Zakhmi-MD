
const statusText = document.getElementById("connectionStatus");
const phoneText = document.getElementById("phoneNumber");
const messageText = document.getElementById("dashboardMessage");

async function loadDashboard() {
  try {
    const response = await fetch("/api/dashboard", {
      credentials: "same-origin"
    });

    const data = await response.json();

    if (response.status === 401) {
      window.location.href = "/";
      return;
    }

    if (!response.ok) {
      throw new Error(data.message || "Dashboard نہیں کھل سکا۔");
    }

    statusText.textContent = "Connection: " + data.status;
    phoneText.textContent = data.phoneNumber
      ? "WhatsApp: " + data.phoneNumber
      : "";
  } catch (error) {
    messageText.textContent = error.message;
  }
}

document.getElementById("refreshBtn").addEventListener(
  "click",
  loadDashboard
);

document.getElementById("logoutBtn").addEventListener(
  "click",
  async () => {
    try {
      const response = await fetch("/api/dashboard/logout", {
        method: "POST",
        credentials: "same-origin"
      });

      if (!response.ok) {
        throw new Error("Logout نہیں ہو سکا۔");
      }

      window.location.href = "/";
    } catch (error) {
      messageText.textContent = error.message;
    }
  }
);

loadDashboard();
