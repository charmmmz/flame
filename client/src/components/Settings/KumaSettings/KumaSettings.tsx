import { FormEvent, useEffect, useState } from 'react';
import axios from 'axios';
import { InputGroup, SettingsHeadline, Spinner } from '../../UI';
import { applyAuth } from '../../../utility';
import classes from './KumaSettings.module.css';

const endpoint = '/api/apps/kuma-settings';

interface Monitor {
  id: string;
  name: string;
  target: string;
}

interface Settings {
  revision: string;
  enabled: boolean;
  url: string;
  keyConfigured: boolean;
  connectionError: string;
  apps: { id: number; name: string; monitor: string | null }[];
  monitors: Monitor[];
}

type Bindings = Partial<Record<number, string | null>>;

function errorText(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const message: unknown = error.response?.data?.error;
    return typeof message === 'string' && message ? message : fallback;
  }
  return fallback;
}

export const KumaSettings = (): JSX.Element => {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [url, setUrl] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [catalog, setCatalog] = useState<{ url: string; monitors: Monitor[] }>({ url: '', monitors: [] });
  const [bindings, setBindings] = useState<Bindings>({});
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<'test' | 'save' | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    axios.get<{ data: Settings }>(endpoint, {
      headers: applyAuth(),
      signal: controller.signal,
      timeout: 8000,
    }).then(({ data: { data } }) => {
      setSettings(data);
      setUrl(data.url);
      setEnabled(data.enabled);
      setCatalog({ url: data.url, monitors: data.monitors });
      setError(data.connectionError);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setError(errorText(error, 'Could not load Kuma settings.'));
    });
    return () => controller.abort();
  }, []);

  const currentUrl = url.trim().replace(/\/$/, '');
  const monitors = currentUrl === catalog.url ? catalog.monitors : [];
  const savedKeyApplies = settings?.keyConfigured && currentUrl === settings.url;

  const testConnection = async () => {
    setBusy('test');
    setMessage('');
    setError('');
    try {
      const { data: { data } } = await axios.post<{ data: typeof catalog }>(
        endpoint + '/test',
        { url, apiKey },
        { headers: applyAuth(), timeout: 8000 },
      );
      setUrl(data.url);
      setCatalog(data);
      setMessage(`Connected to Kuma. Found ${data.monitors.length} monitors.`);
    } catch (error) {
      setError(errorText(error, 'Could not test the Kuma connection.'));
    } finally {
      setBusy(null);
    }
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!settings || busy) return;
    setBusy('save');
    setMessage('');
    setError('');
    try {
      const { data: { data } } = await axios.put<{ data: Settings }>(
        endpoint,
        { revision: settings.revision, enabled, url, apiKey, bindings },
        { headers: applyAuth(), timeout: 12000 },
      );
      setSettings(data);
      setUrl(data.url);
      setEnabled(data.enabled);
      setApiKey('');
      setBindings({});
      setCatalog({ url: data.url, monitors: data.monitors });
      setMessage('Kuma settings saved.');
    } catch (error) {
      setError(errorText(error, 'Could not save Kuma settings.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className={classes.Section} aria-label="Uptime Kuma">
      <SettingsHeadline text="Uptime Kuma" />
      {settings ? (
        <form onSubmit={save}>
          <fieldset disabled={busy !== null} className={classes.Fields}>
            <label className={classes.Toggle}>
              <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
              Show service status on app cards
            </label>

            <InputGroup>
              <label htmlFor="kuma-url">Server address</label>
              <input
                id="kuma-url"
                type="url"
                placeholder="http://kuma:3001"
                autoComplete="off"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
              />
            </InputGroup>

            <InputGroup>
              <label htmlFor="kuma-api-key">API key</label>
              <input
                id="kuma-api-key"
                type="password"
                autoComplete="new-password"
                placeholder={savedKeyApplies ? 'Configured' : 'Enter a Kuma API key'}
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
              />
            </InputGroup>

            <details className={classes.Bindings}>
              <summary>Application bindings</summary>
              <InputGroup>
                <label htmlFor="kuma-app-search">Find an application</label>
                <input
                  id="kuma-app-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </InputGroup>
              {settings.apps
                .filter((app) => app.name.toLowerCase().includes(search.trim().toLowerCase()))
                .map((app) => {
                  const monitor = bindings[app.id] === undefined ? app.monitor : bindings[app.id];
                  const available = monitors.some(({ id }) => id === monitor);
                  return (
                    <div className={classes.Row} key={app.id}>
                      <InputGroup>
                        <label htmlFor={`kuma-monitor-${app.id}`}>{app.name}</label>
                        <select
                          id={`kuma-monitor-${app.id}`}
                          value={monitor ?? ''}
                          onChange={(event) => {
                            const id = event.target.value || null;
                            setBindings((previous) => ({ ...previous, [app.id]: id }));
                          }}
                        >
                          <option value="">Unmonitored</option>
                          {monitor && !available && <option value={monitor}>Saved monitor</option>}
                          {monitors.map(({ id, name, target }) => (
                            <option key={id} value={id}>{target ? `${name} · ${target}` : name}</option>
                          ))}
                        </select>
                      </InputGroup>
                    </div>
                  );
                })}
            </details>

            <div className={classes.Actions}>
              <button
                className={classes.Secondary}
                type="button"
                disabled={!url.trim() || (!apiKey.trim() && !savedKeyApplies)}
                onClick={testConnection}
              >
                {busy === 'test' ? 'Testing…' : 'Test connection'}
              </button>
              <button className={classes.Primary} type="submit">
                {busy === 'save' ? 'Saving…' : 'Save Kuma settings'}
              </button>
            </div>
          </fieldset>
        </form>
      ) : !error && <Spinner />}
      {error && <p className={classes.Error} role="alert">{error}</p>}
      {message && <p className={classes.Status} role="status">{message}</p>}
    </section>
  );
};
