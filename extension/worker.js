chrome.runtime.onInstalled.addListener(() => {
  const vi = chrome.i18n.getUILanguage().startsWith("vi");
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "copy-clean",
      contexts: ["link"],
      title: vi
        ? "Làm sạch & sao chép liên kết (LinkCleaner)"
        : "Clean & copy link (LinkCleaner)",
    });
    chrome.contextMenus.create({
      id: "inspect",
      contexts: ["link"],
      title: vi
        ? "Kiểm tra bảo mật liên kết trong LinkCleaner"
        : "Inspect link security in LinkCleaner",
    });
  });
});
chrome.contextMenus.onClicked.addListener(async (info) => {
  if (
    (info.menuItemId !== "inspect" && info.menuItemId !== "copy-clean") ||
    !info.linkUrl ||
    !/^https?:\/\//i.test(info.linkUrl)
  )
    return;
  // An opaque nonce in the extension URL keeps the selected link out of browser history.
  const id = crypto.randomUUID(),
    key = "draft-" + id;
  await chrome.storage.session.set({
    [key]: {
      value: info.linkUrl,
      autoCopy: info.menuItemId === "copy-clean",
      expires: Date.now() + 60000,
    },
  });
  try {
    await chrome.tabs.create({
      url: chrome.runtime.getURL("panel.html") + "#" + id,
    });
  } catch {
    await chrome.storage.session.remove(key);
  }
});
chrome.tabs.onRemoved.addListener(async () => {
  const drafts = await chrome.storage.session.get(null);
  const expired = Object.keys(drafts).filter(
    (key) => key.startsWith("draft-") && drafts[key].expires < Date.now(),
  );
  if (expired.length) await chrome.storage.session.remove(expired);
});
