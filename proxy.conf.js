const target = process.env.QUARK_API_URL || "http://127.0.0.1:8080";

module.exports = ["/api", "/tickets", "/me", "/health"].reduce(
  (config, path) => ({ ...config, [path]: { target, secure: false } }),
  {},
);
