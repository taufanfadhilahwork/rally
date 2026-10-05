import { useEffect, useRef, useState } from 'react'
import { Button, Icon } from './ui'

const placeholders = ['Bowo', 'Ian', 'Edy', 'Oki']

export default function RosterForm({
  onAdd,
  onClose,
}: {
  onAdd: (names: string[]) => void
  onClose: () => void
}) {
  const [rows, setRows] = useState(() => placeholders.map((_, id) => ({ id, name: '' })))
  const nextId = useRef(placeholders.length)
  const inputs = useRef(new Map<number, HTMLInputElement>())
  const addButton = useRef<HTMLButtonElement>(null)
  const focusNext = useRef<number | 'add' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const names = rows.map((row) => row.name.trim()).filter(Boolean)

  useEffect(() => {
    const target = focusNext.current
    if (target === null) return
    if (target === 'add') addButton.current?.focus()
    else inputs.current.get(target)?.focus()
    focusNext.current = null
  }, [rows])

  return (
    <form
      className="roster-form"
      onSubmit={(e) => {
        e.preventDefault()
        try {
          onAdd(names)
          onClose()
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not add players.')
        }
      }}
    >
      <h2 className="sheet-title">Add players</h2>
      <p className="sheet-sub">Enter each player’s name. Add as many players as you need, now or later.</p>
      <div className="roster-inputs">
        {rows.map((row, index) => (
          <div className="roster-input-row" key={row.id}>
            <label className="field">
              <span className="field-label">Player {index + 1}</span>
              <input
                ref={(input) => {
                  if (input) inputs.current.set(row.id, input)
                  else inputs.current.delete(row.id)
                }}
                autoFocus={index === 0}
                value={row.name}
                onChange={(e) => {
                  setError(null)
                  setRows((prev) => prev.map((p) => p.id === row.id ? { ...p, name: e.target.value } : p))
                }}
                placeholder={placeholders[index] ?? `Player ${index + 1} name`}
                autoComplete="off"
              />
            </label>
            <Button
              type="button"
              variant="ghost"
              className="roster-remove"
              aria-label={`Remove player ${index + 1} input`}
              onClick={() => {
                setError(null)
                focusNext.current = rows[index + 1]?.id ?? rows[index - 1]?.id ?? 'add'
                setRows((prev) => prev.filter((p) => p.id !== row.id))
              }}
            >
              Remove
            </Button>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="btn btn-secondary"
        ref={addButton}
        onClick={() => {
          setError(null)
          const id = nextId.current++
          focusNext.current = id
          setRows((prev) => [...prev, { id, name: '' }])
        }}
      >
        <Icon.Plus /> Add another player
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="sheet-actions">
        <Button type="submit" disabled={!names.length}>Add players</Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
