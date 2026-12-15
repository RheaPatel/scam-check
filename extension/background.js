// Right-click a link or selected text → "Check with Scam Check".
// Only what you right-clicked is sent; nothing is read in the background.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "link", title: "Check this link with Scam Check", contexts: ["link"] });
  chrome.contextMenus.create({ id: "text", title: "Check this text with Scam Check", contexts: ["selection"] });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  const value = info.menuItemId === "link" ? info.linkUrl : info.selectionText;
  if (!value) return;
  await chrome.storage.session.set({ pending: { kind: info.menuItemId, value: String(value).slice(0, 5000) } });
  chrome.windows.create({ url: "popup.html?window=1", type: "popup", width: 420, height: 640 });
});
