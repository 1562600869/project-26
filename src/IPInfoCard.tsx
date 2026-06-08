import { useState, useCallback } from 'react'

interface IPInfo {
  query: string
  country: string
  regionName: string
  city: string
  zip: string
  lat: number
  lon: number
  timezone: string
  isp: string
  org: string
  as: string
}

type Status = 'idle' | 'loading' | 'success' | 'error'

interface ErrorState {
  type: 'invalid_ip' | 'rate_limit' | 'network' | 'api_error'
  message: string
}

function isValidIPv4(ip: string): boolean {
  const parts = ip.split('.')
  if (parts.length !== 4) return false
  return parts.every(part => {
    if (!/^\d{1,3}$/.test(part)) return false
    const num = parseInt(part, 10)
    return num >= 0 && num <= 255 && String(num) === part
  })
}

function isValidIPv6(ip: string): boolean {
  // Handle :: shorthand
  const doubleColonCount = (ip.match(/::/g) || []).length
  if (doubleColonCount > 1) return false

  if (doubleColonCount === 1) {
    const parts = ip.split('::')
    const left = parts[0] ? parts[0].split(':') : []
    const right = parts[1] ? parts[1].split(':') : []
    if (left.length + right.length > 7) return false
    return [...left, ...right].every(g => /^[0-9a-fA-F]{1,4}$/.test(g))
  }

  const groups = ip.split(':')
  if (groups.length !== 8) return false
  return groups.every(g => /^[0-9a-fA-F]{1,4}$/.test(g))
}

function isValidIP(ip: string): boolean {
  return isValidIPv4(ip.trim()) || isValidIPv6(ip.trim())
}

export function IPInfoCard() {
  const [ip, setIp] = useState('')
  const [info, setInfo] = useState<IPInfo | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<ErrorState | null>(null)

  const handleLookup = useCallback(async () => {
    const trimmedIp = ip.trim()

    if (!trimmedIp) return

    if (!isValidIP(trimmedIp)) {
      setError({ type: 'invalid_ip', message: '无效的IP地址格式，请输入正确的IPv4或IPv6地址' })
      setStatus('error')
      setInfo(null)
      return
    }

    setStatus('loading')
    setError(null)
    setInfo(null)

    try {
      const response = await fetch(`http://ip-api.com/json/${trimmedIp}`)

      if (response.status === 429) {
        setError({ type: 'rate_limit', message: 'API请求过于频繁，请稍后再试（限制：45次/分钟）' })
        setStatus('error')
        return
      }

      if (!response.ok) {
        setError({ type: 'network', message: `请求失败：HTTP ${response.status}` })
        setStatus('error')
        return
      }

      const data = await response.json()

      if (data.status === 'fail') {
        setError({ type: 'api_error', message: data.message || '查询失败，请检查IP地址' })
        setStatus('error')
        return
      }

      setInfo(data as IPInfo)
      setStatus('success')
    } catch (err) {
      setError({
        type: 'network',
        message: err instanceof Error ? `网络错误：${err.message}` : '未知网络错误',
      })
      setStatus('error')
    }
  }, [ip])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleLookup()
  }

  return (
    <div style={styles.card}>
      <h2 style={styles.title}>IP 信息查询</h2>

      <div style={styles.inputRow}>
        <input
          type="text"
          value={ip}
          onChange={(e) => setIp(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入IP地址（如 8.8.8.8 或 2001:4860:4860::8888）"
          style={styles.input}
        />
        <button
          onClick={handleLookup}
          disabled={status === 'loading' || !ip.trim()}
          style={{
            ...styles.button,
            ...(status === 'loading' || !ip.trim() ? styles.buttonDisabled : {}),
          }}
        >
          {status === 'loading' ? '查询中...' : '查询'}
        </button>
      </div>

      {status === 'loading' && (
        <div style={styles.loadingBox}>
          <div style={styles.spinner} />
          <span>正在查询 IP 信息...</span>
        </div>
      )}

      {status === 'error' && error && (
        <div style={{
          ...styles.alertBox,
          background: error.type === 'rate_limit' ? '#fef3c7' : '#fee2e2',
          borderColor: error.type === 'rate_limit' ? '#f59e0b' : '#ef4444',
        }}>
          <span style={styles.alertIcon}>
            {error.type === 'rate_limit' ? '⚠️' : '❌'}
          </span>
          <span>{error.message}</span>
        </div>
      )}

      {status === 'success' && info && (
        <div style={styles.infoGrid}>
          <InfoRow label="IP地址" value={info.query} />
          <InfoRow label="国家" value={info.country} />
          <InfoRow label="地区" value={info.regionName} />
          <InfoRow label="城市" value={info.city} />
          <InfoRow label="邮编" value={info.zip || '-'} />
          <InfoRow label="坐标" value={`${info.lat}, ${info.lon}`} />
          <InfoRow label="时区" value={info.timezone} />
          <InfoRow label="ISP" value={info.isp} />
          <InfoRow label="组织" value={info.org || '-'} />
          <InfoRow label="AS" value={info.as || '-'} />
        </div>
      )}
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.infoRow}>
      <span style={styles.infoLabel}>{label}</span>
      <span style={styles.infoValue}>{value}</span>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    maxWidth: 520,
    margin: '0 auto',
    background: '#fff',
    borderRadius: 12,
    boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
    padding: '2rem',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  title: {
    margin: '0 0 1.5rem',
    fontSize: '1.5rem',
    fontWeight: 600,
    color: '#1f2937',
  },
  inputRow: {
    display: 'flex',
    gap: '0.5rem',
    marginBottom: '1rem',
  },
  input: {
    flex: 1,
    padding: '0.625rem 0.875rem',
    border: '1px solid #d1d5db',
    borderRadius: 8,
    fontSize: '0.95rem',
    outline: 'none',
    transition: 'border-color 0.2s',
  },
  button: {
    padding: '0.625rem 1.25rem',
    background: '#2563eb',
    color: '#fff',
    border: 'none',
    borderRadius: 8,
    fontSize: '0.95rem',
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  buttonDisabled: {
    background: '#93c5fd',
    cursor: 'not-allowed',
  },
  loadingBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '1rem',
    color: '#6b7280',
  },
  spinner: {
    width: 20,
    height: 20,
    border: '3px solid #e5e7eb',
    borderTop: '3px solid #2563eb',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  alertBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.75rem 1rem',
    borderRadius: 8,
    border: '1px solid',
    fontSize: '0.9rem',
  },
  alertIcon: {
    fontSize: '1.1rem',
  },
  infoGrid: {
    marginTop: '1rem',
    borderTop: '1px solid #e5e7eb',
    paddingTop: '1rem',
  },
  infoRow: {
    display: 'flex',
    padding: '0.5rem 0',
    borderBottom: '1px solid #f3f4f6',
  },
  infoLabel: {
    width: 80,
    fontWeight: 500,
    color: '#6b7280',
    flexShrink: 0,
  },
  infoValue: {
    color: '#1f2937',
    wordBreak: 'break-all',
  },
}
