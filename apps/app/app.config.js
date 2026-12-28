/** app.json, plus the folder of the web build when it is not at the root of its domain, e.g. SCROSYNC_WEB_BASE=/app. */
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, baseUrl: process.env.SCROSYNC_WEB_BASE || undefined },
});
