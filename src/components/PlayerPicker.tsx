import { useId, useState } from 'react'
import type { SessionPlayer } from '../types'

interface Props {
  label: string
  players: SessionPlayer[]
  counts: Map<string, number>
  value: string
  selected: string[]
  onChange: (id: string) => void
}

export default function PlayerPicker({ label, players, counts, value, selected, onChange }: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const current = players.find((p) => p.id === value)
  const text = (p: SessionPlayer) => {
    const count = counts.get(p.id) ?? 0
    return `${p.name} – ${count} ${count === 1 ? 'game' : 'games'}`
  }
  const filtered = [...players]
    .sort((a, b) => a.name.localeCompare(b.name))
    .filter((p) => p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  const available = filtered.filter((p) => p.id === value || !selected.includes(p.id))
  const choose = (playerId: string) => {
    onChange(playerId)
    setOpen(false)
    setQuery('')
  }
  return (
    <div
      className="field player-picker"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={`${id}-options`}
        aria-activedescendant={
          open && available[active] ? `${id}-${available[active].id}` : undefined
        }
        autoComplete="off"
        placeholder="Search players…"
        value={open ? query : current ? text(current) : ''}
        onFocus={() => {
          setOpen(true)
          setQuery('')
          setActive(0)
        }}
        onClick={() => {
          if (!open) {
            setOpen(true)
            setQuery('')
            setActive(0)
          }
        }}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setOpen(false)
            return
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setOpen(true)
            const next = Math.max(
              0,
              Math.min(available.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)),
            )
            setActive(next)
            document
              .getElementById(`${id}-${available[next]?.id}`)
              ?.scrollIntoView({ block: 'nearest' })
          }
          if (e.key === 'Enter' && open) {
            e.preventDefault()
            if (available[active]) choose(available[active].id)
          }
        }}
      />
      {current && !open && (
        <button
          type="button"
          className="picker-clear"
          aria-label={`Clear ${label}`}
          onClick={() => choose('')}
        >
          ×
        </button>
      )}
      {open && (
        <div className="player-options" id={`${id}-options`} role="listbox" aria-label={label}>
          {filtered.length === 0 && <div className="picker-empty">No players found.</div>}
          {filtered.map((p) => {
            const disabled = p.id !== value && selected.includes(p.id)
            return (
              <button
                key={p.id}
                id={`${id}-${p.id}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={p.id === value}
                aria-disabled={disabled}
                disabled={disabled}
                className={available[active]?.id === p.id ? 'picker-active' : ''}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(p.id)}
              >
                {text(p)}
                {disabled && <span className="muted">Selected</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
