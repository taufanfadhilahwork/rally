import type { Match } from './types'

const CURRENT = 'rally:current'
const HISTORY = 'rally:history'
const HISTORY_LIMIT = 30
const INSTALL_DISMISSED = 'rally:install-dismissed'

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage unavailable (private mode etc.) — the app still works in memory.
  }
}

export function loadCurrent(): Match | null {
  return read<Match>(CURRENT)
}

export function saveCurrent(m: Match | null) {
  write(CURRENT, m)
}

export function loadHistory(): Match[] {
  return read<Match[]>(HISTORY) ?? []
}

export function pushHistory(m: Match): Match[] {
  const next = [m, ...loadHistory().filter((x) => x.id !== m.id)].slice(0, HISTORY_LIMIT)
  write(HISTORY, next)
  return next
}

export function isInstallPromptDismissed(): boolean {
  return read<boolean>(INSTALL_DISMISSED) === true
}

export function dismissInstallPrompt() {
  write(INSTALL_DISMISSED, true)
}
