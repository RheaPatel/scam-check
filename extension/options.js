import { DEFAULT_SERVER } from "./config.js";

const input = document.getElementById("server"), msg = document.getElementById("msg");
chrome.storage.sync.get("server").then(({ server }) => (input.value = server || ""));

document.getElementById("save").onclick = async () => {
  const value = input.value.trim().replace(/\/+$/, "");
  if (!value) return reset();
  let url;
  try { url = new URL(value) } catch { return (msg.textContent = "That isn't a web address.") }
  if (url.protocol !== "https:") return (msg.textContent = "Use an https:// address.");
  // Ask Chrome for permission to talk to this one server only.
  const ok = await chrome.permissions.request({ origins: [`${url.origin}/*`] });
  if (!ok) return (msg.textContent = "Permission wasn't given, so the setting wasn't saved.");
  await chrome.storage.sync.set({ server: url.origin });
  msg.textContent = `Saved. Scam Check will use ${url.origin}.`;
};
async function reset() {
  await chrome.storage.sync.remove("server");
  input.value = "";
  msg.textContent = `Using the default server, ${DEFAULT_SERVER}.`;
}
document.getElementById("reset").onclick = reset;
