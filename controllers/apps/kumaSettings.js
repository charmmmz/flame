const App = require('../../models/App');
const asyncWrapper = require('../../middleware/asyncWrapper');
const {
  bindingForApp, connectionFromInput, currentMetrics, fetchMetrics, getSettings, saveSettings,
} = require('../../utils/kuma');

function listApps() {
  return App.findAll({ attributes: ['id', 'name', 'url'], order: [['name', 'ASC']] });
}

function listMonitors(metrics) {
  return Array.from(metrics.values()).sort((left, right) => left.name.localeCompare(right.name));
}

function settingsView(settings, apps, metrics, connectionError = '') {
  return {
    revision: settings.revision,
    enabled: settings.enabled,
    url: settings.url,
    keyConfigured: Boolean(settings.apiKey),
    connectionError,
    apps: apps.map((app) => ({
      id: app.id,
      name: app.name,
      monitor: bindingForApp(settings, app),
    })),
    monitors: listMonitors(metrics),
  };
}

function respond(res, data) {
  res.set('Cache-Control', 'no-store').json({ data });
}

const get = asyncWrapper(async (req, res) => {
  const [settings, apps] = await Promise.all([getSettings(), listApps()]);
  let metrics = new Map();
  let connectionError = '';
  if (settings.enabled) {
    try {
      metrics = await currentMetrics(settings);
    } catch (error) {
      connectionError = error.message;
    }
  }
  respond(res, settingsView(settings, apps, metrics, connectionError));
});

const test = asyncWrapper(async (req, res) => {
  const settings = await getSettings();
  const connection = connectionFromInput(settings, req.body ?? {});
  const metrics = await fetchMetrics(connection);
  respond(res, { url: connection.url, monitors: listMonitors(metrics) });
});

const update = asyncWrapper(async (req, res) => {
  const apps = await listApps();
  const { settings, metrics } = await saveSettings(req.body ?? {}, apps);
  respond(res, settingsView(settings, apps, metrics));
});

module.exports = { get, test, update };
