"use strict";

const form = document.getElementById("unlock-files");
const code = document.getElementById("download-code");
const statusText = document.getElementById("download-status");
const downloads = document.getElementById("downloads");
const password = document.getElementById("p12-password");
const signingLinks = {
  p12: document.getElementById("p12-download"),
  generalProfile: document.getElementById("general-profile-download"),
  ryuksignProfile: document.getElementById("ryuksign-profile-download"),
  vpnProfile: document.getElementById("vpn-profile-download"),
};
const unlockButton = form.querySelector("button");

function fromBase64(value) {
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
}

function lockFiles() {
  for (const link of Object.values(signingLinks)) {
    const url = link.getAttribute("href");
    if (url) URL.revokeObjectURL(url);
    link.removeAttribute("href");
  }
  password.value = "";
  downloads.hidden = true;
}

document.getElementById("lock-files").addEventListener("click", () => {
  lockFiles();
  statusText.textContent = "";
  code.focus();
});
window.addEventListener("pagehide", lockFiles);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  lockFiles();
  statusText.textContent = "";
  const value = code.value.trim();
  code.value = "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(value)) {
    statusText.textContent = "다운로드 코드를 확인해 주세요.";
    return;
  }
  unlockButton.disabled = true;
  try {
    const response = await fetch("signing-files-20261217-profiles.json");
    if (!response.ok) throw new Error("Unable to load signing files");
    const encrypted = await response.json();
    const key = await crypto.subtle.importKey("raw", fromBase64(value), "AES-GCM", false, ["decrypt"]);
    const bytes = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(encrypted.iv) }, key, fromBase64(encrypted.data)
    );
    const files = JSON.parse(new TextDecoder().decode(bytes));
    for (const [name, link] of Object.entries(signingLinks)) {
      const contents = fromBase64(files[name]);
      if (contents.length === 0) throw new Error("Missing signing file");
      link.href = URL.createObjectURL(new Blob([contents], { type: "application/octet-stream" }));
    }
    password.value = files.password;
    downloads.hidden = false;
    statusText.textContent = "서명 파일을 다운로드할 수 있습니다.";
  } catch (error) {
    lockFiles();
    statusText.textContent = error.name === "OperationError"
      ? "다운로드 코드가 일치하지 않습니다."
      : "서명 파일을 열 수 없습니다. Safari에서 페이지를 새로고침해 주세요.";
  } finally {
    unlockButton.disabled = false;
  }
});
