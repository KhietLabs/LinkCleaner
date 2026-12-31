import assert from "node:assert/strict";
import test from "node:test";
import { assessSecurity, cleanInput, cleanURL, host } from "../extension/clean.mjs";
import { renderQrSvg } from "../extension/qr.mjs";

test("bulk message cleaning strips trackers across multiple links and renders offline SVG QR", () => {
  const msg = "Check https://example.org/a?id=1&utm_source=fb and https://docs.example.org/b?fbclid=xyz123!";
  const res = cleanInput(msg);
  assert.equal(res.bulkCount, 2);
  assert.equal(res.cleaned, "Check https://example.org/a?id=1 and https://docs.example.org/b!");
  assert.deepEqual(res.removed, ["utm_source", "fbclid"]);

  const svg = renderQrSvg("https://khietlabs.github.io/linkcleaner/");
  assert.ok(svg.startsWith("<svg ") && svg.includes("<path ") && svg.endsWith("</svg>"));
});

test("preserves byte representation of unrelated repeated parameters and fragments", () => {
  assert.equal(
    cleanURL("https://e.test/a?x=%20&x=+&utm_source=test&flag&z=%7e#utm_x=1")
      .cleaned,
    "https://e.test/a?x=%20&x=+&flag&z=%7e#utm_x=1",
  );
});

test("handles encoded keys; leaves malformed and ambiguous keys alone", () => {
  assert.equal(
    cleanURL("https://e.test/?%75tm_source=x&ref=1&%xx=z&GCLID=5").cleaned,
    "https://e.test/?ref=1&%xx=z",
  );
});

test("protects signed and auth URLs and exact allowlisted hosts", () => {
  for (const v of ["X-Amz-Signature", "state", "code", "token", "sig"])
    assert.equal(
      cleanURL("https://e.test/?utm_id=x&" + v + "=z").reason,
      "protected",
    );
  assert.equal(
    cleanURL("https://example.org/?utm_x=a", { allowed: [host("EXAMPLE.org")] })
      .reason,
    "allowed",
  );
});

test("redirect inspection supports Google, Outlook SafeLinks and does not switch by default", () => {
  const url =
    "https://www.google.com/url?q=" +
    encodeURIComponent("https://example.org/p?a=%20&utm_x=y");
  const inspected = cleanURL(url);
  assert.equal(inspected.original, inspected.cleaned);
  assert.equal(inspected.redirects.length, 1);
  assert.equal(
    cleanURL(url, { unwrap: true }).cleaned,
    "https://example.org/p?a=%20",
  );

  const safeLink =
    "https://nam12.safelinks.protection.outlook.com/?url=" +
    encodeURIComponent("https://docs.example.org/guide?mkt_tok=xyz&id=42");
  assert.equal(
    cleanURL(safeLink, { unwrap: true }).cleaned,
    "https://docs.example.org/guide?id=42",
  );
});

test("only known exact HTTPS wrappers unwrap", () => {
  for (const v of [
    "http://www.google.com",
    "https://www.google.com.e.test",
    "https://www.google.com:81",
  ])
    assert.equal(
      cleanURL(v + "/url?q=https://e.test", { unwrap: true }).redirects.length,
      0,
    );
});

test("rejects unsafe input, credentials and ambiguous backslashes", () => {
  for (const v of [
    "",
    "file:///a",
    "//e.test",
    "https://u:p@e.test",
    "javascript:alert(1)",
    "https://e.test\\@z.test/",
  ])
    assert.throws(() => cleanURL(v));
  assert.throws(() => host("example.org/path"));
});

test("idempotent for a large real-world shaped query", () => {
  const url =
    "https://e.test/?" +
    Array.from({ length: 700 }, (_, i) =>
      i % 2 ? "utm_medium=x" : "item=" + i,
    ).join("&");
  const o = cleanURL(url);
  assert.equal(o.removed.length, 350);
  assert.equal(cleanURL(o.cleaned).cleaned, o.cleaned);
});

test("OAuth fragment tokens preserve the complete original URL", () => {
  const url =
    "https://example.org/callback?utm_medium=x#access_token=token&expires_in=600";
  assert.deepEqual(
    [cleanURL(url).reason, cleanURL(url).cleaned],
    ["protected", url],
  );
});

test("preserves route-based OAuth fragments and rejects directional controls", () => {
  const url = "https://example.org/?utm_id=x#/return?access_token=example";
  assert.equal(cleanURL(url).reason, "protected");
  assert.equal(cleanURL(url).cleaned, url);
  for (const c of ["\u202e", "\u2066"])
    assert.throws(() => cleanURL("https://example.org/" + c + "item"));
});

test("detects Punycode homographs, deceptive subdomains, executable payloads and plain HTTP", () => {
  const homograph = cleanURL("https://xn--pple-43d.com/login?utm_source=mail");
  assert.equal(homograph.security.level, "high");
  assert.ok(homograph.security.signals.includes("punycode_homograph"));

  const spoof = assessSecurity("https://login.paypal.com.verify-session.xyz/auth");
  assert.equal(spoof.level, "high");
  assert.ok(spoof.signals.includes("deceptive_subdomain"));

  const payload = assessSecurity("https://cdn.example.org/files/invoice.scr");
  assert.equal(payload.level, "high");
  assert.ok(payload.signals.includes("executable_download"));

  const plainIp = assessSecurity("http://198.51.100.24:8080/portal");
  assert.equal(plainIp.level, "caution");
  assert.deepEqual(plainIp.signals, [
    "raw_ip_host",
    "unencrypted_http",
    "non_standard_port",
  ]);

  const clean = assessSecurity("https://github.com/KhietLabs/KhietLabs-Ops");
  assert.deepEqual(clean, { level: "safe", signals: [] });
});
