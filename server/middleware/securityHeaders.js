// server/middleware/securityHeaders.js

/**
 * 8bloggen Security Headers Middleware (Phase 10 Part 11)
 * 
 * Provides defense-in-depth HTTP security headers compatible with the React/Vite
 * client, Google Fonts, and media asset delivery.
 */

function securityHeaders(req, res, next) {
  // Prevent MIME-sniffing
  res.setHeader("X-Content-Type-Options", "nosniff");

  // Prevent clickjacking via iframes
  res.setHeader("X-Frame-Options", "SAMEORIGIN");

  // Modern referrer policy: sends full URL on same-origin, domain-only on HTTPS cross-origin
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

  // Modern XSS auditor disabling per OWASP recommendations
  res.setHeader("X-XSS-Protection", "0");

  // Restrict sensitive browser permissions
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()"
  );

  // Cross-origin isolation
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");

  // Content Security Policy
  // Configured to permit Vite/React client assets, Google Fonts, and external/R2 media
  const cspDirectives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https: blob:",
    "connect-src 'self' http: https: ws: wss:",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'"
  ];

  res.setHeader("Content-Security-Policy", cspDirectives.join("; "));

  next();
}

module.exports = securityHeaders;
