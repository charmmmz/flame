const { createHash, randomUUID } = require('node:crypto');
const { readFile, rename, unlink, writeFile } = require('node:fs/promises');
const ErrorResponse = require('./ErrorResponse');

const settingsFile = './data/.kuma-settings.json';
const monitorSeedFile = './data/.kuma-monitors.json';
const statusNames = ['down', 'up', 'pending', 'maintenance'];

function normalizeMonitorUrl(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

function monitorId(name, url) {
  const identity = JSON.stringify([name, normalizeMonitorUrl(url)]);
  return createHash('sha256').update(identity).digest('hex');
}

async function loadDefaultBindings() {
  try {
    const monitors = JSON.parse(await readFile(monitorSeedFile, 'utf8'));
    const bindings = new Map();
    for (const { cardUrl, name, monitorUrl } of monitors) {
      const appUrl = normalizeMonitorUrl(cardUrl);
      if (!appUrl || typeof name !== 'string' || !name) {
        throw new Error('Invalid monitor binding');
      }
      bindings.set(appUrl, monitorId(name, monitorUrl));
    }
    return bindings;
  } catch (error) {
    if (error.code === 'ENOENT') return new Map();
    throw new ErrorResponse('Flame could not read its Kuma monitor seed.', 500);
  }
}

function bindingForApp(settings, app) {
  if (Object.hasOwn(settings.bindings, app.id)) return settings.bindings[app.id];
  return settings.defaultBindings.get(normalizeMonitorUrl(app.url)) ?? null;
}

async function readSettings() {
  const defaultBindings = await loadDefaultBindings();
  try {
    return { ...JSON.parse(await readFile(settingsFile, 'utf8')), defaultBindings };
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw new ErrorResponse('Flame could not read its Kuma settings.', 500);
    }
  }

  const url = process.env.FLAME_KUMA_URL
    ? new URL(process.env.FLAME_KUMA_URL).origin
    : '';
  let apiKey = '';
  const keyFile = process.env.FLAME_KUMA_API_KEY_FILE;
  if (keyFile) {
    try {
      apiKey = (await readFile(keyFile, 'utf8')).trim();
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw new ErrorResponse('Flame could not read its Kuma API key.', 500);
      }
    }
  }
  return { revision: 'default', enabled: Boolean(url && apiKey), url, apiKey, bindings: {}, defaultBindings };
}

let settingsPromise;
let updates = Promise.resolve();

function getSettings() {
  if (!settingsPromise) {
    settingsPromise = readSettings().catch((error) => {
      settingsPromise = undefined;
      throw error;
    });
  }
  return settingsPromise;
}

function serializeUpdate(operation) {
  const update = updates.then(operation);
  updates = update.catch(() => {});
  return update;
}

async function storeSettings(settings) {
  const tempFile = settingsFile + '.' + randomUUID();
  const { defaultBindings, ...persistedSettings } = settings;
  try {
    await writeFile(tempFile, JSON.stringify(persistedSettings), { mode: 0o600, flag: 'wx' });
    await rename(tempFile, settingsFile);
  } catch {
    await unlink(tempFile).catch(() => {});
    throw new ErrorResponse('Flame could not save its Kuma settings.', 500);
  }
  settingsPromise = Promise.resolve(settings);
}

function connectionFromInput(saved, input) {
  if (typeof input.url !== 'string' || (input.apiKey !== undefined && typeof input.apiKey !== 'string')) {
    throw new ErrorResponse('Enter a valid Uptime Kuma address and API key.', 400);
  }

  let url = '';
  if (input.url.trim()) {
    try {
      const parsed = new URL(input.url.trim());
      if (!['http:', 'https:'].includes(parsed.protocol) ||
          parsed.username || parsed.password || parsed.pathname !== '/' ||
          parsed.search || parsed.hash) {
        throw new Error();
      }
      url = parsed.origin;
    } catch {
      throw new ErrorResponse('Enter an HTTP or HTTPS server address, such as http://kuma:3001.', 400);
    }
  }

  const suppliedKey = input.apiKey?.trim();
  if (suppliedKey && (suppliedKey.length > 512 || /\s/.test(suppliedKey))) {
    throw new ErrorResponse('Enter a valid Uptime Kuma API key.', 400);
  }
  const apiKey = suppliedKey || (url === saved.url ? saved.apiKey : '');
  return { url, apiKey };
}

function parseStatusMetrics(body) {
  if (!/^# TYPE monitor_status gauge\s*$/m.test(body)) {
    throw new ErrorResponse('The server did not return Uptime Kuma monitor metrics.', 502);
  }

  const monitors = new Map();
  for (const line of body.split(/\r?\n/)) {
    const sample = /^monitor_status\{(.*)\}\s+([0-3])(?:\s|$)/.exec(line);
    if (!sample) continue;
    const labels = Object.fromEntries(
      Array.from(sample[1].matchAll(/(?:^|,)\s*([a-z_]\w*)="((?:\\.|[^"\\])*)"/gi),
        ([, key, value]) => [key, value.replace(/\\([\\n"])/g, (_, escaped) => escaped === 'n' ? '\n' : escaped)])
    );
    if (!labels.monitor_name) continue;
    const id = monitorId(labels.monitor_name, labels.monitor_url);
    const url = normalizeMonitorUrl(labels.monitor_url);
    monitors.set(id, {
      id,
      name: labels.monitor_name,
      target: url ? new URL(url).host : labels.monitor_hostname ?? '',
      status: statusNames[Number(sample[2])],
    });
  }
  return monitors;
}

async function fetchMetrics({ url, apiKey }) {
  if (!url || !apiKey) {
    throw new ErrorResponse('Enter the Kuma address and its API key. A new address requires a key.', 400);
  }

  let response;
  const chunks = [];
  try {
    response = await fetch(new URL('/metrics', url), {
      headers: { Authorization: 'Basic ' + Buffer.from(':' + apiKey).toString('base64') },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) {
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > 4 * 1024 * 1024) {
          throw new ErrorResponse('The Kuma metrics response exceeds 4 MB.', 502);
        }
        chunks.push(chunk);
      }
    } else {
      await response.body?.cancel();
    }
  } catch (error) {
    if (error instanceof ErrorResponse) throw error;
    throw new ErrorResponse('Flame could not connect to Kuma. Check the server address and network.', 502);
  }

  if (response.status === 401 || response.status === 403) {
    throw new ErrorResponse('Kuma rejected the API key.', 422);
  }
  if (!response.ok) {
    throw new ErrorResponse(`Kuma returned HTTP ${response.status}.`, 502);
  }
  return parseStatusMetrics(Buffer.concat(chunks).toString('utf8'));
}

let cache;
function currentMetrics(settings) {
  if (cache?.settings !== settings || Date.now() >= cache.expires) {
    cache = { settings, expires: Date.now() + 30_000, result: fetchMetrics(settings) };
  }
  return cache.result;
}

function saveSettings(input, apps) {
  return serializeUpdate(async () => {
    const saved = await getSettings();
    if (input.revision !== saved.revision) {
      throw new ErrorResponse('Kuma settings were updated elsewhere. Reopen the page and try again.', 409);
    }
    if (typeof input.enabled !== 'boolean' || !input.bindings ||
        typeof input.bindings !== 'object' || Array.isArray(input.bindings)) {
      throw new ErrorResponse('Enter valid Kuma settings.', 400);
    }

    const connection = connectionFromInput(saved, input);
    const appIds = new Set(apps.map(({ id }) => String(id)));
    const bindings = {};
    for (const [appId, value] of Object.entries(input.bindings)) {
      if (!appIds.has(appId) || (value !== null && (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)))) {
        throw new ErrorResponse('Select valid application and monitor bindings.', 400);
      }
      bindings[appId] = value;
    }

    const needsCatalog = Object.values(bindings).some((id) => id !== null);
    const metrics = input.enabled || needsCatalog ? await fetchMetrics(connection) : new Map();
    for (const id of Object.values(bindings)) {
      if (id !== null && !metrics.has(id)) {
        throw new ErrorResponse('One of the selected monitors is no longer available. Test the connection and select it again.', 400);
      }
    }
    const settings = {
      ...connection,
      revision: randomUUID(),
      enabled: input.enabled,
      bindings: { ...saved.bindings, ...bindings },
      defaultBindings: saved.defaultBindings,
    };
    await storeSettings(settings);
    cache = { settings, expires: Date.now() + 30_000, result: Promise.resolve(metrics) };
    return { settings, metrics };
  });
}

module.exports = {
  bindingForApp,
  connectionFromInput,
  currentMetrics,
  fetchMetrics,
  getSettings,
  saveSettings,
};
