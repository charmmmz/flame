const App = require('../../models/App');
const asyncWrapper = require('../../middleware/asyncWrapper');
const { bindingForApp, currentMetrics, getSettings } = require('../../utils/kuma');

module.exports = asyncWrapper(async (req, res) => {
  res.set('Cache-Control', 'no-store');

  const settings = await getSettings();
  if (!settings.enabled) return res.json({ data: {} });

  const apps = await App.findAll({
    attributes: ['id', 'url'],
    where: req.isAuthenticated ? {} : { isPublic: true },
  });
  const matched = apps
    .map((app) => [app.id, bindingForApp(settings, app)])
    .filter(([, monitor]) => monitor !== null);
  const metrics = matched.length ? await currentMetrics(settings).catch(() => new Map()) : new Map();
  return res.json({
    data: Object.fromEntries(matched.map(([id, monitor]) => [id, metrics.get(monitor)?.status ?? 'unknown'])),
  });
});
