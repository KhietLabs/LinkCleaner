import { cleanURL, host } from "./clean.mjs";
const words = {
  source: ["Original link", "Liên kết gốc"],
  unwrap: [
    "Use inspected redirect destination",
    "Dùng đích chuyển hướng đã kiểm tra",
  ],
  result: ["Link to share", "Liên kết để chia sẻ"],
  copy: ["Copy", "Sao chép"],
  open: ["Open", "Mở"],
  undo: ["Use original", "Dùng bản gốc"],
  exceptions: ["Site exceptions", "Trang ngoại lệ"],
  host: [
    "Keep all parameters on this exact host",
    "Giữ mọi tham số trên đúng tên máy chủ này",
  ],
  add: ["Add", "Thêm"],
  remove: ["Remove", "Xóa"],
  empty: ["Paste an HTTP or HTTPS link.", "Dán liên kết HTTP hoặc HTTPS."],
  invalid: ["This link cannot be processed.", "Không thể xử lý liên kết này."],
  changed: ["Removed", "Đã xóa"],
  unchanged: ["No tracking parameters found.", "Không thấy tham số theo dõi."],
  protected: [
    "Preserved a signed or authentication link.",
    "Đã giữ nguyên liên kết có chữ ký hoặc xác thực.",
  ],
  allowed: [
    "This host is on your exceptions list.",
    "Máy chủ nằm trong danh sách ngoại lệ.",
  ],
  destination: ["Redirect destination", "Đích chuyển hướng"],
  copied: ["Copied.", "Đã sao chép."],
  failed: [
    "Action unavailable. Select and copy the result manually.",
    "Không thể thực hiện. Bạn có thể chọn và sao chép kết quả.",
  ],
  badHost: [
    "Enter a host such as example.org.",
    "Nhập tên máy chủ, ví dụ example.org.",
  ],
  reverted: ["Original link selected.", "Đã chọn liên kết gốc."],
  risk_safe: ["Security check · No phishing heuristics triggered", "Kiểm tra bảo mật · Chưa thấy dấu hiệu giả mạo"],
  risk_caution: ["Caution", "Cần lưu ý"],
  risk_high: ["High phishing risk", "Cảnh báo rủi ro giả mạo cao"],
  punycode_homograph: ["Punycode IDN lookalike domain (xn--)", "Tên miền Punycode dễ giả mạo ký tự (xn--)"],
  executable_download: ["Direct executable/script download", "Liên kết tải tệp thực thi/kịch bản"],
  deceptive_subdomain: ["Deceptive brand/TLD embedded in subdomain", "Tên miền phụ nhúng đuôi .com/.org gây nhầm lẫn"],
  raw_ip_host: ["Raw IP address instead of domain", "Dùng địa chỉ IP trực tiếp thay vì tên miền"],
  unencrypted_http: ["Unencrypted HTTP connection", "Kết nối HTTP không mã hóa"],
  non_standard_port: ["Non-standard network port", "Cổng mạng không chuẩn"],
  deep_subdomain: ["Unusually deep subdomain chain", "Chuỗi tên miền phụ nhiều tầng bất thường"],
};
const $ = (id) => document.getElementById(id);
let lang = "auto",
  allowed = [],
  data,
  original = false;
const t = (k) =>
  words[k][
    (lang === "auto" ? navigator.language : lang).startsWith("vi") ? 1 : 0
  ];
function render() {
  document.documentElement.lang = (lang === "auto"
    ? navigator.language
    : lang
  ).startsWith("vi")
    ? "vi"
    : "en";
  document
    .querySelectorAll("[data-i]")
    .forEach((n) => (n.textContent = t(n.dataset.i)));
  $("lang").value = lang;
  try {
    data = cleanURL($("source").value, {
      allowed,
      unwrap: $("unwrap").checked,
    });
    $("result").value = original ? data.original : data.cleaned;
    const sec = data.security;
    $("security").dataset.risk = sec.level;
    $("security").textContent =
      sec.level === "safe"
        ? t("risk_safe")
        : t("risk_" + sec.level) + " · " + sec.signals.map((s) => t(s)).join(", ");
    $("summary").textContent = original
      ? t("reverted")
      : data.removed.length
        ? t("changed") + " · " + data.removed.join(", ")
        : data.reason === "changed"
          ? t("destination") + " · " + new URL(data.cleaned).hostname
          : t(data.reason);
    $("redirect").textContent = data.redirects
      .map((r) => t("destination") + " · " + r.from + " → " + r.destination)
      .join("\n");
  } catch {
    data = null;
    $("result").value = "";
    $("security").textContent = "";
    delete $("security").dataset.risk;
    $("summary").textContent = t($("source").value ? "invalid" : "empty");
    $("redirect").textContent = "";
  }
  $("copy").disabled = $("open").disabled = !data;
  $("undo").disabled = !data || original || data.original === data.cleaned;
  $("hosts").replaceChildren(
    ...allowed.map((name) => {
      const li = document.createElement("li"),
        button = document.createElement("button");
      li.append(name);
      button.textContent = t("remove");
      button.setAttribute("aria-label", t("remove") + " " + name);
      button.onclick = () => changeHost(name, false);
      li.append(button);
      return li;
    }),
  );
}
async function changeHost(name, enabled) {
  try {
    const h = host(name);
    await chrome.storage.local[enabled ? "set" : "remove"](
      enabled ? { ["host:" + h]: true } : "host:" + h,
    );
    $("host").value = "";
  } catch {
    $("notice").textContent = t("badHost");
  }
}
async function load() {
  const stored = await chrome.storage.local.get(null);
  lang = ["en", "vi"].includes(stored.lang) ? stored.lang : "auto";
  allowed = Object.keys(stored)
    .filter((k) => k.startsWith("host:") && stored[k] === true)
    .map((k) => k.slice(5))
    .sort();
  render();
}
$("source").oninput = $("unwrap").onchange = () => {
  original = false;
  $("notice").textContent = "";
  render();
};
$("undo").onclick = () => {
  original = true;
  render();
};
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("result").value);
    $("notice").textContent = t("copied");
  } catch {
    $("result").focus();
    $("result").select();
    $("notice").textContent = t("failed");
  }
};
$("open").onclick = async () => {
  if (data)
    try {
      await chrome.tabs.create({ url: $("result").value });
    } catch {
      $("notice").textContent = t("failed");
    }
};
$("add").onclick = () => changeHost($("host").value, true);
$("lang").onchange = () => chrome.storage.local.set({ lang: $("lang").value });
chrome.storage.onChanged.addListener((_, area) => {
  if (area === "local") void load();
});
async function init() {
  if (await chrome.tabs.getCurrent()) document.body.classList.add("in-tab");
  const nonce = location.hash.slice(1);
  if (/^[a-f0-9-]{36}$/i.test(nonce)) {
    const key = "draft-" + nonce,
      entry = (await chrome.storage.session.get(key))[key];
    await chrome.storage.session.remove(key);
    if (entry?.expires >= Date.now() && !$("source").value)
      $("source").value = entry.value;
    history.replaceState(null, "", location.pathname);
  } else {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!$("source").value && /^https?:\/\//i.test(tab?.url ?? ""))
      $("source").value = tab.url;
  }
  await load();
}
init().catch(() => {
  $("notice").textContent = t("failed");
  render();
});
