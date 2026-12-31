import { cleanInput, host } from "./clean.mjs";
import { renderQrSvg } from "./qr.mjs";
const SAMPLES = {
  tracker:
    "https://github.com/KhietLabs/KhietLabs-Ops?utm_source=newsletter&utm_medium=email&utm_campaign=q4_launch&fbclid=IwAR3x9demo#architecture",
  redirect:
    "https://www.google.com/url?q=" +
    encodeURIComponent(
      "https://docs.cloudflare.com/workers/runtime-apis/?utm_source=search&gclid=Cj0KCQjw_demo&page=2",
    ),
  phishing:
    "https://xn--pple-43d.com/account-verify?utm_source=sms&redirect=login",
};
const words = {
  trySample: ["Test:", "Thử mẫu:"],
  sampleTracker: ["UTM Trackers", "Tham số UTM"],
  sampleRedirect: ["Redirect Wrapper", "Bóc chuyển hướng"],
  samplePhishing: ["IDN Phishing", "Giả mạo Punycode"],
  trustHost: ["+ Allow host", "+ Giữ nguyên trang này"],
  source: ["Original URL", "Liên kết gốc"],
  unwrap: [
    "Unwrap verified redirect wrappers (Google, SafeLinks)",
    "Bóc đích chuyển hướng đã kiểm tra (Google, SafeLinks)",
  ],
  result: ["Clean URL ready to share", "Liên kết sạch để chia sẻ"],
  copy: ["Copy Clean", "Sao chép"],
  qrBtn: ["📱 QR", "📱 Mã QR"],
  qrCaption: [
    "100% Offline QR · Generated locally in memory (0 network calls)",
    "Mã QR Offline 100% · Tạo trực tiếp tại máy (không gửi mạng)",
  ],
  bulkLinks: ["links cleaned", "liên kết đã dọn"],
  open: ["Open", "Mở"],
  undo: ["Original", "Bản gốc"],
  exceptions: ["Trusted site exceptions", "Danh sách trang ngoại lệ"],
  host: [
    "Preserve all query parameters on this exact hostname",
    "Giữ nguyên mọi tham số trên đúng tên miền này",
  ],
  add: ["Add", "Thêm"],
  remove: ["Remove", "Xóa"],
  empty: ["Paste an HTTP or HTTPS link above.", "Dán liên kết HTTP hoặc HTTPS ở trên."],
  invalid: ["This link cannot be processed.", "Không thể xử lý liên kết này."],
  changed: ["Stripped", "Đã gỡ"],
  unchanged: ["Clean · No tracking parameters found.", "Liên kết sạch · Không có tham số theo dõi."],
  protected: [
    "Protected · Signed or OAuth authentication URL kept intact.",
    "Được bảo vệ · Giữ nguyên liên kết có chữ ký số hoặc xác thực.",
  ],
  allowed: [
    "Allowlisted · This hostname is in your site exceptions.",
    "Ngoại lệ · Tên miền nằm trong danh sách giữ nguyên.",
  ],
  destination: ["Unwrapped redirect", "Đích chuyển hướng"],
  copied: ["✓ Copied clean URL to clipboard", "✓ Đã sao chép liên kết sạch"],
  autoCopyBlocked: [
    "⛔ Auto-copy blocked: High phishing risk detected!",
    "⛔ Đã chặn tự động chép: Phát hiện nguy cơ giả mạo cao!",
  ],
  failed: [
    "Clipboard unavailable. Select and copy manually.",
    "Không thể chép tự động. Hãy bôi đen để sao chép.",
  ],
  badHost: [
    "Enter an exact hostname such as docs.example.org.",
    "Nhập đúng tên miền, ví dụ docs.example.org.",
  ],
  reverted: ["Restored original unmodified URL.", "Đã chuyển về liên kết gốc."],
  metricTrackers: ["trackers stripped", "tham số đã gỡ"],
  metricShorter: ["shorter", "ngắn hơn"],
  risk_safe: [
    "✓ Security Shield · Verified domain & clean URL structure",
    "✓ Lá chắn bảo mật · Cấu trúc tên miền an toàn, không giả mạo",
  ],
  risk_caution: ["⚠ Security Caution", "⚠ Cần lưu ý bảo mật"],
  risk_high: ["⛔ High Phishing / Malware Risk", "⛔ Cảnh báo nguy cơ giả mạo / mã độc cao"],
  punycode_homograph: ["Punycode IDN lookalike domain (xn--)", "Tên miền Punycode giả mạo ký tự (xn--)"],
  executable_download: ["Direct executable/script download", "Tải trực tiếp tệp thực thi (.exe/.scr)"],
  deceptive_subdomain: ["Brand/TLD spoofed in subdomain", "Tên miền phụ giả danh thương hiệu (.com/.org)"],
  raw_ip_host: ["Raw IP address instead of domain", "Dùng địa chỉ IP thô thay vì tên miền"],
  unencrypted_http: ["Unencrypted HTTP connection", "Kết nối HTTP không mã hóa TLS"],
  non_standard_port: ["Non-standard network port", "Cổng mạng phi tiêu chuẩn"],
  deep_subdomain: ["Suspicious multi-level subdomain", "Chuỗi tên miền phụ nhiều tầng bất thường"],
};
const $ = (id) => document.getElementById(id);
let lang = "auto",
  allowed = [],
  data,
  original = false;
const isVi = () =>
  (lang === "auto" ? navigator.language : lang).startsWith("vi");
const t = (k) => words[k][isVi() ? 1 : 0];

function renderMetrics() {
  const box = $("metrics");
  box.replaceChildren();
  if (!data) return;
  const activeUrl = original ? data.original : data.cleaned;
  if (data.bulkCount > 1) {
    const bp = document.createElement("span");
    bp.className = "pill pill-emerald";
    bp.textContent = `${data.bulkCount} ${t("bulkLinks")}`;
    box.append(bp);
  } else {
    let parsed;
    try {
      parsed = new URL(activeUrl);
      const hostPill = document.createElement("span");
      hostPill.className = "pill";
      hostPill.textContent = parsed.protocol.replace(":", "").toUpperCase() + " · " + parsed.hostname;
      box.append(hostPill);
    } catch {}
  }

  if (!original && data.removed.length > 0) {
    const tr = document.createElement("span");
    tr.className = "pill pill-emerald";
    tr.textContent = `−${data.removed.length} ${t("metricTrackers")}`;
    box.append(tr);
  }
  const savedPct =
    data.original.length > 0
      ? Math.round(
          ((data.original.length - activeUrl.length) / data.original.length) *
            100,
        )
      : 0;
  if (!original && savedPct > 0) {
    const sh = document.createElement("span");
    sh.className = "pill pill-emerald";
    sh.textContent = `−${savedPct}% ${t("metricShorter")}`;
    box.append(sh);
  }
}

function render() {
  document.documentElement.lang = isVi() ? "vi" : "en";
  document
    .querySelectorAll("[data-i]")
    .forEach((n) => (n.textContent = t(n.dataset.i)));
  $("lang").value = lang;
  try {
    data = cleanInput($("source").value, {
      allowed,
      unwrap: $("unwrap").checked,
    });
    $("result").value = original ? data.original : data.cleaned;
    const sec = data.security;
    $("security").dataset.risk = sec.level;
    $("security").textContent =
      sec.level === "safe"
        ? t("risk_safe")
        : t("risk_" + sec.level) + " · " + sec.signals.map((s) => t(s)).join(" · ");
    $("summary").textContent = original
      ? t("reverted")
      : data.removed.length
        ? t("changed") + " · " + data.removed.join(", ")
        : data.reason === "changed"
          ? t("destination") + " · " + new URL(data.cleaned).hostname
          : t(data.reason);
    $("redirect").textContent = data.redirects
      .map((r) => t("destination") + ": " + r.from + " → " + new URL(r.destination).hostname)
      .join("\n");
    let currentHost = "";
    if (data.bulkCount === 1) {
      try { currentHost = new URL(data.cleaned).hostname; } catch {}
    }
    const canTrust = Boolean(currentHost) && !allowed.includes(currentHost) && sec.level === "safe";
    $("trustCurrent").hidden = !canTrust;
    $("trustCurrent").textContent = t("trustHost");
    $("trustCurrent").onclick = () => changeHost(currentHost, true);
  } catch {
    data = null;
    $("result").value = "";
    $("security").textContent = "";
    delete $("security").dataset.risk;
    $("summary").textContent = t($("source").value ? "invalid" : "empty");
    $("redirect").textContent = "";
    $("trustCurrent").hidden = true;
  }
  renderMetrics();
  const singleValid = Boolean(data && data.bulkCount === 1);
  $("copy").disabled = !data;
  $("open").disabled = !singleValid;
  const qrSvg = singleValid && data.security?.level !== "high" ? renderQrSvg(original ? data.original : data.cleaned) : "";
  $("qrBtn").disabled = !qrSvg;
  if (!qrSvg) $("qrCard").hidden = true;
  else if (!$("qrCard").hidden) $("qrSvgWrap").innerHTML = qrSvg;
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
document.querySelectorAll("[data-sample]").forEach((btn) => {
  btn.onclick = () => {
    $("source").value = SAMPLES[btn.dataset.sample] || "";
    original = false;
    $("notice").textContent = "";
    render();
  };
});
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
$("qrBtn").onclick = () => {
  if (!data || data.bulkCount !== 1) return;
  const svg = renderQrSvg(original ? data.original : data.cleaned);
  if (!svg) return;
  $("qrSvgWrap").innerHTML = svg;
  $("qrCard").hidden = !$("qrCard").hidden;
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
  let wantAutoCopy = false;
  if (/^[a-f0-9-]{36}$/i.test(nonce)) {
    const key = "draft-" + nonce,
      entry = (await chrome.storage.session.get(key))[key];
    await chrome.storage.session.remove(key);
    if (entry?.expires >= Date.now() && !$("source").value) {
      $("source").value = entry.value;
      wantAutoCopy = entry.autoCopy === true;
    }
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
  if (wantAutoCopy && data) {
    if (data.security?.level === "high") {
      $("notice").textContent = t("autoCopyBlocked");
    } else {
      try {
        await navigator.clipboard.writeText($("result").value);
        $("notice").textContent = t("copied");
      } catch {
        $("result").select();
      }
    }
  }
}
init().catch(() => {
  $("notice").textContent = t("failed");
  render();
});
