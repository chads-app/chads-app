/**
 * Chads Phygital Attribution Pixel (Tiendanube & Shopify)
 * Embed in storefront / checkout <head>:
 *   <script src="https://id.chads.mx/chads-pixel.js" data-org="mi-marca" defer></script>
 */
(function () {
  "use strict";

  var STORAGE_KEY = "chads_pid_v1";
  var TTL_MS = 30 * 24 * 60 * 60 * 1000;
  var UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  var currentScript = document.currentScript;
  var scriptOrigin = (function () {
    try {
      if (currentScript && currentScript.src) {
        return new URL(currentScript.src).origin;
      }
    } catch (_) {}
    return "https://id.chads.mx";
  })();

  var orgSlug =
    (currentScript && currentScript.getAttribute("data-org")) || undefined;
  var apiEndpoint = scriptOrigin + "/api/identity/link";
  var lastSentKey = "";

  function readStoredPid() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.pid === "string" &&
        UUID_RE.test(parsed.pid) &&
        typeof parsed.exp === "number" &&
        parsed.exp > Date.now()
      ) {
        return parsed.pid;
      }
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    return null;
  }

  function persistPid(pid) {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ pid: pid, exp: Date.now() + TTL_MS })
      );
    } catch (_) {}
    try {
      document.cookie =
        "chads_pid=" +
        encodeURIComponent(pid) +
        "; path=/; max-age=" +
        Math.floor(TTL_MS / 1000) +
        "; SameSite=Lax";
    } catch (_) {}
  }

  function resolvePid() {
    try {
      var params = new URLSearchParams(window.location.search);
      var fromUrl = params.get("chads_pid");
      if (fromUrl && UUID_RE.test(fromUrl)) {
        persistPid(fromUrl);
        return fromUrl;
      }
    } catch (_) {}
    return readStoredPid();
  }

  function cleanPhone(value) {
    if (!value) return null;
    var digits = String(value).replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15 ? digits : null;
  }

  function cleanEmail(value) {
    if (!value) return null;
    var trimmed = String(value).trim().toLowerCase();
    return EMAIL_RE.test(trimmed) ? trimmed : null;
  }

  function sendIdentity(email, phone) {
    var pid = resolvePid();
    if (!pid) return;

    var normalizedEmail = cleanEmail(email);
    var normalizedPhone = cleanPhone(phone);
    if (!normalizedEmail && !normalizedPhone) return;

    var dedupKey = pid + "|" + (normalizedEmail || "") + "|" + (normalizedPhone || "");
    if (dedupKey === lastSentKey) return;
    lastSentKey = dedupKey;

    var payload = JSON.stringify({
      chads_pid: pid,
      org_slug: orgSlug,
      email: normalizedEmail || undefined,
      phone: normalizedPhone || undefined,
      source: "checkout_pixel",
    });

    try {
      if (navigator.sendBeacon) {
        var blob = new Blob([payload], { type: "application/json" });
        if (navigator.sendBeacon(apiEndpoint, blob)) return;
      }
    } catch (_) {}

    try {
      window.fetch(apiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
        mode: "cors",
      });
    } catch (_) {}
  }

  function inspectInput(el) {
    if (!el || el.tagName !== "INPUT") return;
    var type = (el.type || "").toLowerCase();
    var name = ((el.name || "") + " " + (el.id || "") + " " + (el.autocomplete || "")).toLowerCase();
    var value = el.value || "";
    if (!value) return;

    if (type === "email" || name.indexOf("email") !== -1 || name.indexOf("correo") !== -1) {
      sendIdentity(value, null);
    } else if (
      type === "tel" ||
      name.indexOf("phone") !== -1 ||
      name.indexOf("tel") !== -1 ||
      name.indexOf("whatsapp") !== -1 ||
      name.indexOf("celular") !== -1
    ) {
      sendIdentity(null, value);
    }
  }

  // Capture chads_pid immediately on page load
  resolvePid();

  // Passive delegated listeners for Tiendanube & Shopify checkout fields
  document.addEventListener(
    "change",
    function (event) {
      inspectInput(event.target);
    },
    true
  );

  document.addEventListener(
    "blur",
    function (event) {
      inspectInput(event.target);
    },
    true
  );

  // Public helper for custom storefront integrations
  window.ChadsPixel = {
    getPid: resolvePid,
    identify: function (opts) {
      if (!opts) return;
      sendIdentity(opts.email || null, opts.phone || null);
    },
  };
})();
