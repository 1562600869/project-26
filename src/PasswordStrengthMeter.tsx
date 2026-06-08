import { useState, useMemo } from 'react'

const MAX_PASSWORD_LENGTH = 128

interface Requirement {
  label: string
  test: (password: string) => boolean
}

const requirements: Requirement[] = [
  { label: '至少 8 个字符', test: (p) => p.length >= 8 },
  { label: '包含小写字母 (a-z)', test: (p) => /[a-z]/.test(p) },
  { label: '包含大写字母 (A-Z)', test: (p) => /[A-Z]/.test(p) },
  { label: '包含数字 (0-9)', test: (p) => /[0-9]/.test(p) },
  {
    label: '包含特殊字符 (!@#$%^&*...)',
    test: (p) => /[^a-zA-Z0-9\s]/.test(p) && !/[\uFF01-\uFF60\uFFE0-\uFFE6\uFF00\u3000-\u303F]/.test(p)
      ? true
      : /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(p),
  },
]

function hasFullwidthChars(password: string): boolean {
  return /[\uFF01-\uFF60\uFFE0-\uFFE6\uFF00\u3000-\u303F\uFF61-\uFF9F]/.test(password) ||
    /[\uFF10-\uFF19]/.test(password) || // 全角数字 ０-９
    /[\uFF21-\uFF3A]/.test(password) || // 全角大写 Ａ-Ｚ
    /[\uFF41-\uFF5A]/.test(password)    // 全角小写 ａ-ｚ
}

type Strength = 'weak' | 'medium' | 'strong'

function getStrength(passedCount: number): Strength {
  if (passedCount <= 2) return 'weak'
  if (passedCount <= 4) return 'medium'
  return 'strong'
}

const strengthConfig: Record<Strength, { label: string; color: string; barWidth: string }> = {
  weak: { label: '弱', color: '#ef4444', barWidth: '33%' },
  medium: { label: '中', color: '#f59e0b', barWidth: '66%' },
  strong: { label: '强', color: '#22c55e', barWidth: '100%' },
}

export function PasswordStrengthMeter() {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const results = useMemo(() => {
    return requirements.map((req) => ({
      label: req.label,
      passed: password.length > 0 && req.test(password),
    }))
  }, [password])

  const passedCount = results.filter((r) => r.passed).length
  const strength = getStrength(passedCount)
  const config = strengthConfig[strength]
  const isTooLong = password.length > MAX_PASSWORD_LENGTH
  const hasFullwidth = password.length > 0 && hasFullwidthChars(password)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value)
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>密码强度检测</h2>

      {/* 输入区域 */}
      <div style={styles.inputWrapper}>
        <input
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={handleChange}
          placeholder="请输入密码"
          style={styles.input}
          autoComplete="new-password"
        />
        <button
          type="button"
          onClick={() => setShowPassword((v) => !v)}
          style={styles.toggleBtn}
          aria-label={showPassword ? '隐藏密码' : '显示密码'}
        >
          {showPassword ? '🙈' : '👁'}
        </button>
      </div>

      {/* 字符计数 */}
      <div style={styles.charCount}>
        <span>{password.length} 个字符</span>
        {isTooLong && (
          <span style={styles.warning}>密码过长，建议不超过 {MAX_PASSWORD_LENGTH} 个字符</span>
        )}
      </div>

      {/* 全角字符警告 */}
      {hasFullwidth && (
        <div style={styles.fullwidthWarning}>
          ⚠ 检测到全角字符，请使用半角输入（切换到英文输入法）
        </div>
      )}

      {/* 强度条 */}
      {password.length > 0 && (
        <div style={styles.strengthSection}>
          <div style={styles.strengthHeader}>
            <span>强度：</span>
            <span style={{ color: config.color, fontWeight: 700 }}>{config.label}</span>
          </div>
          <div style={styles.barTrack}>
            <div
              style={{
                ...styles.barFill,
                width: config.barWidth,
                backgroundColor: config.color,
              }}
            />
          </div>
        </div>
      )}

      {/* 要求清单 */}
      <ul style={styles.requirementList}>
        {results.map((r, i) => (
          <li key={i} style={styles.requirementItem}>
            <span style={{
              ...styles.icon,
              color: password.length === 0 ? '#9ca3af' : r.passed ? '#22c55e' : '#ef4444',
            }}>
              {password.length === 0 ? '○' : r.passed ? '✓' : '✗'}
            </span>
            <span style={{
              color: password.length === 0 ? '#6b7280' : r.passed ? '#374151' : '#991b1b',
            }}>
              {r.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: 420,
    margin: '0 auto',
    padding: '2rem',
    background: '#fff',
    borderRadius: 12,
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  title: {
    fontSize: '1.25rem',
    fontWeight: 700,
    marginBottom: '1.25rem',
    color: '#111827',
    textAlign: 'center',
  },
  inputWrapper: {
    display: 'flex',
    alignItems: 'center',
    border: '2px solid #d1d5db',
    borderRadius: 8,
    overflow: 'hidden',
    transition: 'border-color 0.2s',
  },
  input: {
    flex: 1,
    padding: '0.75rem 1rem',
    fontSize: '1rem',
    border: 'none',
    outline: 'none',
    background: 'transparent',
  },
  toggleBtn: {
    padding: '0.75rem',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '1.1rem',
    lineHeight: 1,
  },
  charCount: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '0.5rem',
    fontSize: '0.8rem',
    color: '#6b7280',
  },
  warning: {
    color: '#dc2626',
    fontWeight: 600,
  },
  fullwidthWarning: {
    marginTop: '0.5rem',
    padding: '0.5rem 0.75rem',
    background: '#fef3c7',
    border: '1px solid #f59e0b',
    borderRadius: 6,
    fontSize: '0.85rem',
    color: '#92400e',
  },
  strengthSection: {
    marginTop: '1rem',
  },
  strengthHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '0.4rem',
    fontSize: '0.9rem',
    color: '#374151',
  },
  barTrack: {
    height: 8,
    background: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
    transition: 'width 0.3s ease, background-color 0.3s ease',
  },
  requirementList: {
    listStyle: 'none',
    marginTop: '1.25rem',
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  requirementItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.9rem',
  },
  icon: {
    fontWeight: 700,
    fontSize: '1rem',
    width: '1.2rem',
    textAlign: 'center',
  },
}
