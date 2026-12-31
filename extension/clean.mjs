const identifiers = new Set([
  "gclid",
  "dclid",
  "fbclid",
  "msclkid",
  "gbraid",
  "wbraid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "ttclid",
  "yclid",
  "twclid",
  "li_fat_id",
  "_hsenc",
  "_hsmi",
  "mkt_tok",
  "oly_anon_id",
  "oly_enc_id",
  "vero_id",
  "rb_clickid",
  "s_kwcid",
  "spm",
]);
const sensitive =
  /^(?:x-amz-.+|x-goog-.+|signature|sig|token|access_token|refresh_token|id_token|code|state|client_secret|oauth_.+|samlrequest|samlresponse|relaystate|policy|key-pair-id|hmac)$/i;
const wrappers = new Map([
  ["www.google.com/url", ["url", "q"]],
  ["l.facebook.com/l.php", ["u"]],
  ["lm.facebook.com/l.php", ["u"]],
  ["www.youtube.com/redirect", ["q"]],
  ["out.reddit.com/", ["url"]],
  ["steamcommunity.com/linkfilter/", ["u", "url"]],
  ["t.umblr.com/redirect", ["z"]],
]);
const dangerousExt = /\.(?:exe|msi|scr|bat|cmd|ps1|vbs|hta|apk|jar|pif)$/i;
const embeddedTld = /\.(?:com|net|org|gov|edu|bank|vn|io|co)\.[a-z0-9-]+\.[a-z]{2,}$/i;

export function host(value) {
  const raw = value.trim();
  if (!raw || /[\s/@?#:\\]/.test(raw)) throw Error("host");
  const parsed = new URL("https://" + raw);
  if (!parsed.hostname) throw Error("host");
  return parsed.hostname.toLowerCase();
}

function checked(value) {
  if (
    typeof value !== "string" ||
    value.length > 32768 ||
    /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\\]/.test(value) ||
    !/^https?:\/\//i.test(value)
  )
    throw Error("url");
  const parsed = new URL(value);
  if (parsed.username || parsed.password || !parsed.hostname)
    throw Error("url");
  return parsed;
}

export function assessSecurity(input) {
  const u = input instanceof URL ? input : checked(input);
  const h = u.hostname.toLowerCase();
  const labels = h.split(".");
  const isLoopback = h === "localhost" || h === "127.0.0.1" || h === "[::1]";
  const isIp = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(h) || h.startsWith("[");
  const high = [];
  const caution = [];

  if (labels.some((l) => l.startsWith("xn--"))) high.push("punycode_homograph");
  if (dangerousExt.test(u.pathname)) high.push("executable_download");
  if (!isIp && embeddedTld.test(h) && !h.endsWith(".safelinks.protection.outlook.com")) {
    const parts = h.split(".");
    // Flag deceptive patterns like login.paypal.com.verify-account.xyz (embedded TLD before registrable domain)
    if (parts.length >= 4 && /^(?:com|net|org|gov|edu|bank)$/.test(parts[parts.length - 3])) {
      high.push("deceptive_subdomain");
    }
  }

  if (!isLoopback && isIp) caution.push("raw_ip_host");
  if (!isLoopback && u.protocol === "http:") caution.push("unencrypted_http");
  if (u.port && u.port !== "80" && u.port !== "443") caution.push("non_standard_port");
  if (!isIp && labels.length >= 5 && !h.endsWith(".safelinks.protection.outlook.com")) {
    caution.push("deep_subdomain");
  }

  const level = high.length ? "high" : caution.length ? "caution" : "safe";
  return { level, signals: [...high, ...caution] };
}

function key(raw) {
  try {
    return decodeURIComponent(
      raw.split("=", 1)[0].replaceAll("+", " "),
    ).toLowerCase();
  } catch {
    return null;
  }
}

function wrapperParams(u) {
  const h = u.hostname.toLowerCase();
  if (h.endsWith(".safelinks.protection.outlook.com") && u.pathname === "/") {
    return ["url"];
  }
  return wrappers.get(h + u.pathname);
}

function inspect(value, allowed) {
  const u = checked(value);
  const hash = value.indexOf("#"),
    end = hash < 0 ? value.length : hash;
  const index = value.indexOf("?");
  const parts =
    index < 0 || index > end ? [] : value.slice(index + 1, end).split("&");
  const keys = parts.map(key);
  const fragmentKeys = u.hash.slice(1).split(/[?&]/).map(key);
  const guarded = allowed.has(u.hostname.toLowerCase())
    ? "allowed"
    : [...keys, ...fragmentKeys].some((k) => k !== null && sensitive.test(k)) ||
        /\/(?:oauth2?|authorize|saml)(?:\/|$)/i.test(u.pathname)
      ? "protected"
      : null;
  return { u, end, index, parts, keys, guarded };
}

export function cleanURL(input, { allowed = [], unwrap = false } = {}) {
  if (typeof input !== "string") throw Error("url");
  const original = input.trim(),
    hosts = new Set(allowed);
  let value = original,
    view = inspect(value, hosts);
  const redirects = [];
  // Inspection decodes only parameters belonging to known HTTPS wrapper endpoints.
  const visited = new Set([original]);
  while (!view.guarded && redirects.length < 4) {
    const names = wrapperParams(view.u);
    if (!names || view.u.protocol !== "https:" || view.u.port) break;
    const candidate = names
      .map((n) => view.u.searchParams.get(n))
      .find(Boolean);
    if (!candidate || visited.has(candidate)) break;
    let next;
    try {
      next = inspect(candidate, hosts);
    } catch {
      break;
    }
    visited.add(candidate);
    redirects.push({
      from: view.u.hostname,
      to: next.u.hostname,
      destination: candidate,
    });
    if (!unwrap) break;
    value = candidate;
    view = next;
  }
  const targetForRisk =
    !unwrap && redirects.length
      ? redirects[redirects.length - 1].destination
      : value;
  if (view.guarded)
    return {
      original,
      cleaned: value,
      removed: [],
      reason: view.guarded,
      redirects,
      security: assessSecurity(targetForRisk),
    };
  const removed = [],
    keep = [];
  for (let i = 0; i < view.parts.length; i++) {
    const k = view.keys[i];
    if (k && (k.startsWith("utm_") || identifiers.has(k))) removed.push(k);
    else keep.push(view.parts[i]);
  }
  const cleaned = removed.length
    ? value.slice(0, view.index) +
      (keep.length ? "?" + keep.join("&") : "") +
      value.slice(view.end)
    : value;
  return {
    original,
    cleaned,
    removed,
    reason: removed.length || cleaned !== original ? "changed" : "unchanged",
    redirects,
    security: assessSecurity(!unwrap && redirects.length ? targetForRisk : cleaned),
  };
}

const RANK = { safe: 0, caution: 1, high: 2 };
export function cleanInput(input, opts = {}) {
  if (typeof input !== "string" || !input.trim()) throw Error("url");
  try {
    return { ...cleanURL(input, opts), bulkCount: 1 };
  } catch (singleErr) {
    const matches = [...input.matchAll(/https?:\/\/[^\s<>"')\]]+/gi)];
    if (!matches.length) throw singleErr;
    let cursor = 0,
      out = "",
      validLinks = 0,
      worst = "safe";
    const removed = [],
      redirects = [],
      signals = new Set();
    for (const m of matches) {
      const raw = m[0];
      const trailing = raw.match(/[.,;:!?]+$/)?.[0] ?? "";
      const candidate = trailing ? raw.slice(0, -trailing.length) : raw;
      out += input.slice(cursor, m.index);
      try {
        const res = cleanURL(candidate, opts);
        validLinks++;
        out += res.cleaned + trailing;
        removed.push(...res.removed);
        redirects.push(...res.redirects);
        if (RANK[res.security.level] > RANK[worst]) worst = res.security.level;
        for (const s of res.security.signals) signals.add(s);
      } catch {
        out += raw;
      }
      cursor = m.index + raw.length;
    }
    out += input.slice(cursor);
    if (!validLinks) throw singleErr;
    return {
      original: input,
      cleaned: out,
      removed,
      reason: removed.length || out !== input ? "changed" : "unchanged",
      redirects,
      security: { level: worst, signals: [...signals] },
      bulkCount: validLinks,
    };
  }
}
