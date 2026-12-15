// The Scam Check server this extension talks to. Change it in Options if you run your own.
export const DEFAULT_SERVER = "https://scam-check-5dce31.vercel.app";

export async function server() {
  const { server } = await chrome.storage.sync.get("server");
  return (server || DEFAULT_SERVER).replace(/\/+$/, "");
}
