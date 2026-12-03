import { useState } from 'react'

type Note = {
  id: string
  title: string
  content: string
}

const demoNote = {
  title: 'Demo note',
  content: 'This note was created from a template.',
}

export default function NotesContainer({ accessToken }: { accessToken: string }) {
  const [notes, setNotes] = useState<Note[]>([])
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  async function createNote() {
    if (creating) return
    setCreating(true)
    setError('')

    try {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(demoNote),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)
        const message = body?.error ?? body?.message
        setError(typeof message === 'string' ? message : `Could not create the note (HTTP ${response.status}).`)
        return
      }

      const note: Note = await response.json()
      setNotes(current => [note, ...current])
    } catch {
      setError('Could not create the note. Try again.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <main className="notes-container" aria-labelledby="notes-heading">
      <h1 id="notes-heading">Notes</h1>
      <button type="button" onClick={createNote} disabled={creating}>
        {creating ? 'Creating note…' : 'Create Note'}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      {notes.length > 0 && (
        <ul className="notes-list" aria-label="Created notes">
          {notes.map(note => (
            <li key={note.id}>
              <h2>{note.title}</h2>
              <p>{note.content}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
