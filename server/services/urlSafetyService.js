// server/services/urlSafetyService.js

const dns = require("dns").promises;
const net = require("net");
const http = require("http");
const https = require("https");

// Configurable domain policies (neutral is default)
const BLOCKED_DOMAINS = [
  "example-blocked-domain.com",
  "spam-source.net",
  "malicious-site.org"
];

const ALLOWED_REFERENCE_DOMAINS = [
  "akdn.org",
  "unesco.org",
  "loc.gov",
  "archive.org",
  "britannica.com",
  "wikipedia.org",
  "doi.org"
];

/**
 * Check if an IPv4 address is in a private, loopback, link-local, or cloud metadata range.
 */
function isPrivateIPv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return true; // Treat malformed IP as unsafe
  }

  const [b0, b1, b2, b3] = parts;

  // 0.0.0.0/8 (Current network)
  if (b0 === 0) return true;

  // 127.0.0.0/8 (Loopback)
  if (b0 === 127) return true;

  // 10.0.0.0/8 (Class A private)
  if (b0 === 10) return true;

  // 172.16.0.0/12 (Class B private: 172.16.x.x - 172.31.x.x)
  if (b0 === 172 && b1 >= 16 && b1 <= 31) return true;

  // 192.168.0.0/16 (Class C private)
  if (b0 === 192 && b1 === 168) return true;

  // 169.254.0.0/16 (Link-local & AWS/GCP/Azure Cloud Metadata 169.254.169.254)
  if (b0 === 169 && b1 === 254) return true;

  // 100.64.0.0/10 (Carrier grade NAT)
  if (b0 === 100 && b1 >= 64 && b1 <= 127) return true;

  // 192.0.0.0/24 (IETF Protocol Assignments)
  if (b0 === 192 && b1 === 0 && b2 === 0) return true;

  // 198.18.0.0/15 (Network benchmark tests)
  if (b0 === 198 && (b1 === 18 || b1 === 19)) return true;

  // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved)
  if (b0 >= 224) return true;

  return false;
}

/**
 * Check if an IPv6 address is loopback, unique local, link-local, or IPv4-mapped private.
 */
function isPrivateIPv6(ip) {
  const normalized = ip.toLowerCase();

  // ::1 (Loopback)
  if (normalized === "::1" || normalized === "0:0:0:0:0:0:0:1") return true;
  // :: (Unspecified)
  if (normalized === "::" || normalized === "0:0:0:0:0:0:0:0") return true;

  // fe80::/10 (Link-local)
  if (normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb")) {
    return true;
  }

  // fc00::/7 (Unique local address fc00:: - fdff::)
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) {
    return true;
  }

  // IPv4-mapped IPv6 ::ffff:a.b.c.d
  if (normalized.includes("::ffff:")) {
    const ipv4Part = normalized.split("::ffff:")[1];
    if (net.isIPv4(ipv4Part)) {
      return isPrivateIPv4(ipv4Part);
    }
  }

  return false;
}

/**
 * Comprehensive SSRF protection validating URL format, protocol, hostname, and resolved IP.
 * 
 * @param {string} rawUrl - Candidate URL string
 * @returns {Promise<{ isSafe: boolean, error?: string, parsedUrl?: URL, resolvedIp?: string }>}
 */
async function validateUrlSafety(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { isSafe: false, error: "Empty or invalid URL" };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl.trim());
  } catch {
    return { isSafe: false, error: "Malformed URL syntax" };
  }

  // 1. Protocol check
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    return { isSafe: false, error: `Disallowed protocol: '${parsedUrl.protocol}'` };
  }

  const hostname = parsedUrl.hostname.toLowerCase();

  // 2. Direct hostname string checks
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname === "metadata.google.internal"
  ) {
    return { isSafe: false, error: "Blocked internal host or loopback address" };
  }

  // 3. Domain policy check
  if (BLOCKED_DOMAINS.includes(hostname)) {
    return { isSafe: false, error: "Domain not accepted by regional verification policy" };
  }

  // 4. IP check (if hostname is raw IP)
  const isDirectIp = net.isIP(hostname);
  if (isDirectIp === 4) {
    if (isPrivateIPv4(hostname)) {
      return { isSafe: false, error: "Blocked private or link-local IP address" };
    }
    return { isSafe: true, parsedUrl, resolvedIp: hostname };
  } else if (isDirectIp === 6) {
    if (isPrivateIPv6(hostname)) {
      return { isSafe: false, error: "Blocked private or loopback IPv6 address" };
    }
    return { isSafe: true, parsedUrl, resolvedIp: hostname };
  }

  // 5. DNS resolution check (prevent DNS rebinding to internal addresses)
  try {
    const addresses = await dns.resolve(hostname);
    if (!addresses || addresses.length === 0) {
      return { isSafe: false, error: "Hostname could not be resolved" };
    }

    for (const addr of addresses) {
      if (net.isIPv4(addr) && isPrivateIPv4(addr)) {
        return { isSafe: false, error: `Resolved host points to private network IP (${addr})` };
      }
      if (net.isIPv6(addr) && isPrivateIPv6(addr)) {
        return { isSafe: false, error: `Resolved host points to private IPv6 (${addr})` };
      }
    }

    return { isSafe: true, parsedUrl, resolvedIp: addresses[0] };
  } catch (dnsErr) {
    return { isSafe: false, error: `DNS lookup failed: ${dnsErr.code || dnsErr.message}` };
  }
}

/**
 * Probe a web source safely with SSRF protection, timeout, and redirect limit.
 * 
 * @param {string} url - Target URL
 * @param {number} maxRedirects - Max redirects allowed (default 3)
 * @returns {Promise<{ reachable: boolean, status?: number, latencyMs?: number, redirected?: boolean, finalUrl?: string, error?: string }>}
 */
async function probeWebSource(url, maxRedirects = 3) {
  const startTime = Date.now();

  const safetyCheck = await validateUrlSafety(url);
  if (!safetyCheck.isSafe) {
    return {
      reachable: false,
      error: safetyCheck.error,
      latencyMs: Date.now() - startTime
    };
  }

  return new Promise((resolve) => {
    let timeoutId;
    const protocolClient = safetyCheck.parsedUrl.protocol === "https:" ? https : http;

    const pinnedIp = safetyCheck.resolvedIp;
    const ipFamily = net.isIPv4(pinnedIp) ? 4 : 6;

    const reqOptions = {
      method: "HEAD",
      timeout: 5000,
      headers: {
        Host: safetyCheck.parsedUrl.host,
        "User-Agent": "8bloggen-SourceVerifier/1.0 (+https://www.8bloggen.com/verification)",
        Accept: "*/*"
      },
      // Pin outbound socket DNS lookup to the pre-validated IP to eliminate DNS rebinding (TOCTOU)
      lookup: (hostname, options, callback) => {
        if (typeof options === "function") {
          callback = options;
          options = {};
        }
        if (options && options.all) {
          callback(null, [{ address: pinnedIp, family: ipFamily }]);
        } else {
          callback(null, pinnedIp, ipFamily);
        }
      },
      // Explicitly preserve TLS SNI and certificate validation against parsed URL hostname
      servername: safetyCheck.parsedUrl.hostname
    };

    const req = protocolClient.request(safetyCheck.parsedUrl, reqOptions, async (res) => {
      clearTimeout(timeoutId);
      const latencyMs = Date.now() - startTime;

      // Handle Redirects (301, 302, 307, 308)
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
        if (maxRedirects <= 0) {
          return resolve({
            reachable: false,
            error: "Too many redirects",
            latencyMs
          });
        }

        try {
          const nextUrl = new URL(res.headers.location, safetyCheck.parsedUrl).href;
          // Recursively probe redirected URL with SSRF checks on every hop
          const redirectResult = await probeWebSource(nextUrl, maxRedirects - 1);
          return resolve({
            ...redirectResult,
            redirected: true,
            originalStatus: res.statusCode
          });
        } catch {
          return resolve({
            reachable: false,
            error: "Invalid redirect location",
            latencyMs
          });
        }
      }

      // If HEAD returns 403 or 405 Method Not Allowed (common bot blocking), fallback to a small GET
      if (res.statusCode === 403 || res.statusCode === 405) {
        return resolve(fallbackGetProbe(safetyCheck.parsedUrl, startTime, pinnedIp));
      }

      const reachable = (res.statusCode >= 200 && res.statusCode < 400) || res.statusCode === 401 || res.statusCode === 403;
      resolve({
        reachable,
        status: res.statusCode,
        latencyMs,
        error: reachable ? null : `HTTP status ${res.statusCode}`
      });
    });

    req.on("timeout", () => {
      req.destroy();
      resolve({
        reachable: false,
        error: "Connection timed out (5s limit)",
        latencyMs: Date.now() - startTime
      });
    });

    req.on("error", (err) => {
      clearTimeout(timeoutId);
      resolve({
        reachable: false,
        error: err.code || err.message,
        latencyMs: Date.now() - startTime
      });
    });

    timeoutId = setTimeout(() => {
      req.destroy();
      resolve({
        reachable: false,
        error: "Request timeout",
        latencyMs: Date.now() - startTime
      });
    }, 5500);

    req.end();
  });
}

/**
 * Fallback GET probe reading only first packet to avoid downloading large files.
 */
function fallbackGetProbe(parsedUrl, startTime, pinnedIp) {
  return new Promise((resolve) => {
    const protocolClient = parsedUrl.protocol === "https:" ? https : http;
    const ipFamily = pinnedIp && net.isIPv4(pinnedIp) ? 4 : 6;

    const reqOptions = {
      method: "GET",
      timeout: 5000,
      headers: {
        Host: parsedUrl.host,
        "User-Agent": "8bloggen-SourceVerifier/1.0"
      },
      servername: parsedUrl.hostname
    };

    if (pinnedIp) {
      reqOptions.lookup = (hostname, options, callback) => {
        if (typeof options === "function") {
          callback = options;
          options = {};
        }
        if (options && options.all) {
          callback(null, [{ address: pinnedIp, family: ipFamily }]);
        } else {
          callback(null, pinnedIp, ipFamily);
        }
      };
    }

    const req = protocolClient.request(
      parsedUrl,
      reqOptions,
      (res) => {
        req.destroy(); // Abort reading body immediately
        const latencyMs = Date.now() - startTime;
        const reachable = (res.statusCode >= 200 && res.statusCode < 400) || res.statusCode === 401 || res.statusCode === 403;
        resolve({
          reachable,
          status: res.statusCode,
          latencyMs,
          error: reachable ? null : `HTTP status ${res.statusCode}`
        });
      }
    );

    req.on("error", (err) => {
      resolve({
        reachable: false,
        error: err.code || err.message,
        latencyMs: Date.now() - startTime
      });
    });

    req.end();
  });
}

module.exports = {
  isPrivateIPv4,
  isPrivateIPv6,
  validateUrlSafety,
  probeWebSource,
  BLOCKED_DOMAINS,
  ALLOWED_REFERENCE_DOMAINS
};
