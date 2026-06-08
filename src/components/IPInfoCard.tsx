import { useState, useCallback, useRef } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import './IPInfoCard.css';

// ─── Types ───────────────────────────────────────────────────────────────────

type QueryState =
  | { type: 'idle' }
  | { type: 'loading' }
  | { type: 'success'; data: IPInfo }
  | { type: 'invalid'; message: string }
  | { type: 'rate_limited' }
  | { type: 'error'; message: string };

interface IPInfo {
  query: string;
  continent: string;
  continentCode: string;
  country: string;
  countryCode: string;
  region: string;
  regionName: string;
  city: string;
  district: string;
  zip: string;
  lat: number;
  lon: number;
  timezone: string;
  isp: string;
  org: string;
  as: string;
  asname: string;
  reverse: string;
  mobile: boolean;
  proxy: boolean;
  hosting: boolean;
}

interface APIResponse {
  status: 'success' | 'fail';
  message?: string;
  query?: string;
  continent?: string;
  continentCode?: string;
  country?: string;
  countryCode?: string;
  region?: string;
  regionName?: string;
  city?: string;
  district?: string;
  zip?: string;
  lat?: number;
  lon?: number;
  timezone?: string;
  isp?: string;
  org?: string;
  as?: string;
  asname?: string;
  reverse?: string;
  mobile?: boolean;
  proxy?: boolean;
  hosting?: boolean;
}

// ─── Validation ──────────────────────────────────────────────────────────────

const IPV4_RE =
  /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

const IPV6_RE =
  /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]+|::(ffff(:0{1,4})?:)?((25[0-5]|(2[0-4]|1?\d)?\d)\.){3}(25[0-5]|(2[0-4]|1?\d)?\d)|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1?\d)?\d)\.){3}(25[0-5]|(2[0-4]|1?\d)?\d))$/;

function validateIP(ip: string): string | null {
  const trimmed = ip.trim();
  if (!trimmed) return null; // empty is valid (will query caller's own IP)
  if (IPV4_RE.test(trimmed)) return trimmed;
  if (IPV6_RE.test(trimmed)) return trimmed;
  return null;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function IPInfoCard() {
  const [inputValue, setInputValue] = useState('');
  const [state, setState] = useState<QueryState>({ type: 'idle' });
  const abortRef = useRef<AbortController | null>(null);

  const handleInputChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  }, []);

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();

      const trimmed = inputValue.trim();
      const validIP = validateIP(trimmed);

      // If user typed something and it doesn't match IPv4/IPv6 → invalid
      if (trimmed && validIP === null) {
        setState({
          type: 'invalid',
          message: `"${trimmed}" is not a valid IPv4 or IPv6 address.`,
        });
        return;
      }

      // Cancel any in-flight request
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setState({ type: 'loading' });

      try {
        const fields = [
          'status', 'message', 'query', 'continent', 'continentCode',
          'country', 'countryCode', 'region', 'regionName', 'city',
          'district', 'zip', 'lat', 'lon', 'timezone', 'isp', 'org',
          'as', 'asname', 'reverse', 'mobile', 'proxy', 'hosting',
        ].join(',');

        const url = validIP
          ? `http://ip-api.com/json/${validIP}?fields=${fields}`
          : `http://ip-api.com/json/?fields=${fields}`;

        const res = await fetch(url, { signal: controller.signal });

        if (!res.ok) {
          // 429 = rate limited at HTTP level
          if (res.status === 429) {
            setState({ type: 'rate_limited' });
            return;
          }
          setState({
            type: 'error',
            message: `HTTP ${res.status}: ${res.statusText}`,
          });
          return;
        }

        const json: APIResponse = await res.json();

        if (json.status === 'fail') {
          const msg = (json.message ?? '').toLowerCase();
          if (msg.includes('rate')) {
            setState({ type: 'rate_limited' });
          } else if (msg.includes('invalid') || msg.includes('query')) {
            setState({
              type: 'invalid',
              message: `API rejected the query: ${json.message ?? 'unknown'}`,
            });
          } else {
            setState({
              type: 'error',
              message: json.message ?? 'Unknown API error',
            });
          }
          return;
        }

        // status === 'success'
        const info: IPInfo = {
          query: json.query ?? '',
          continent: json.continent ?? '',
          continentCode: json.continentCode ?? '',
          country: json.country ?? '',
          countryCode: json.countryCode ?? '',
          region: json.region ?? '',
          regionName: json.regionName ?? '',
          city: json.city ?? '',
          district: json.district ?? '',
          zip: json.zip ?? '',
          lat: json.lat ?? 0,
          lon: json.lon ?? 0,
          timezone: json.timezone ?? '',
          isp: json.isp ?? '',
          org: json.org ?? '',
          as: json.as ?? '',
          asname: json.asname ?? '',
          reverse: json.reverse ?? '',
          mobile: json.mobile ?? false,
          proxy: json.proxy ?? false,
          hosting: json.hosting ?? false,
        };

        setState({ type: 'success', data: info });
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const message =
          err instanceof Error ? err.message : 'Network request failed';
        setState({ type: 'error', message });
      }
    },
    [inputValue],
  );

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    setInputValue('');
    setState({ type: 'idle' });
  }, []);

  return (
    <div className="ip-card">
      <h2 className="ip-card__title">IP Info Lookup</h2>

      <form className="ip-card__form" onSubmit={handleSubmit}>
        <input
          className="ip-card__input"
          type="text"
          placeholder="Enter IPv4 or IPv6 address (empty = your IP)"
          value={inputValue}
          onChange={handleInputChange}
          disabled={state.type === 'loading'}
          autoComplete="off"
          spellCheck={false}
        />
        <div className="ip-card__actions">
          <button
            className="ip-card__btn ip-card__btn--primary"
            type="submit"
            disabled={state.type === 'loading'}
          >
            {state.type === 'loading' ? 'Searching…' : 'Search'}
          </button>
          <button
            className="ip-card__btn ip-card__btn--secondary"
            type="button"
            onClick={handleReset}
          >
            Clear
          </button>
        </div>
      </form>

      {/* ── State rendering ── */}
      {state.type === 'idle' && (
        <p className="ip-card__hint">
          Enter an IP address and click <strong>Search</strong>, or leave blank
          to look up your own IP.
        </p>
      )}

      {state.type === 'loading' && (
        <div className="ip-card__loading">
          <span className="ip-card__spinner" aria-hidden="true" />
          <span>Fetching IP information…</span>
        </div>
      )}

      {state.type === 'invalid' && (
        <div className="ip-card__alert ip-card__alert--invalid" role="alert">
          <strong>Invalid IP</strong>
          <p>{state.message}</p>
        </div>
      )}

      {state.type === 'rate_limited' && (
        <div className="ip-card__alert ip-card__alert--rate" role="alert">
          <strong>Rate Limited</strong>
          <p>
            The ip-api.com free tier allows 45 requests per minute. Please wait
            a moment and try again.
          </p>
        </div>
      )}

      {state.type === 'error' && (
        <div className="ip-card__alert ip-card__alert--error" role="alert">
          <strong>Error</strong>
          <p>{state.message}</p>
        </div>
      )}

      {state.type === 'success' && <ResultCard data={state.data} />}
    </div>
  );
}

// ─── Result sub-component ────────────────────────────────────────────────────

function ResultCard({ data }: { data: IPInfo }) {
  const flag = data.countryCode
    ? String.fromCodePoint(
        ...data.countryCode
          .toUpperCase()
          .split('')
          .map((c) => 0x1f1e6 + c.charCodeAt(0) - 65),
      )
    : '';

  const badges: string[] = [];
  if (data.mobile) badges.push('Mobile');
  if (data.proxy) badges.push('Proxy/VPN');
  if (data.hosting) badges.push('Hosting/DC');

  return (
    <div className="ip-card__result">
      <div className="ip-card__result-header">
        <span className="ip-card__flag">{flag}</span>
        <div>
          <h3 className="ip-card__result-title">{data.query}</h3>
          <p className="ip-card__result-subtitle">
            {data.city}
            {data.regionName ? `, ${data.regionName}` : ''}
            {data.country ? `, ${data.country}` : ''}
          </p>
        </div>
      </div>

      {badges.length > 0 && (
        <div className="ip-card__badges">
          {badges.map((b) => (
            <span key={b} className="ip-card__badge">
              {b}
            </span>
          ))}
        </div>
      )}

      <dl className="ip-card__details">
        <DetailRow label="Continent" value={data.continent} />
        <DetailRow label="Country" value={`${data.country} (${data.countryCode})`} />
        <DetailRow label="Region" value={data.regionName} />
        <DetailRow label="City" value={data.city} />
        <DetailRow label="District" value={data.district} />
        <DetailRow label="ZIP" value={data.zip} />
        <DetailRow label="Coordinates" value={`${data.lat}, ${data.lon}`} />
        <DetailRow label="Timezone" value={data.timezone} />
        <DetailRow label="ISP" value={data.isp} />
        <DetailRow label="Organization" value={data.org} />
        <DetailRow label="AS" value={data.as} />
        <DetailRow label="AS Name" value={data.asname} />
        <DetailRow label="Reverse DNS" value={data.reverse} />
      </dl>

      <div className="ip-card__map-link">
        <a
          href={`https://www.openstreetmap.org/?mlat=${data.lat}&mlon=${data.lon}#map=12/${data.lat}/${data.lon}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View on OpenStreetMap ↗
        </a>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}
