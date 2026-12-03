import { useState } from 'react'
import type { FormEvent } from 'react'

type Note = {
  id: string
  title: string
  content: string
}

export default function NotesContainer({ accessToken }: { accessToken: string }) {
  const [notes, setNotes] = useState<Note[]>([])
  const [composerOpen, setComposerOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  function closeComposer() {
    setComposerOpen(false)
    setError('')
  }

  async function createNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (creating) return

    const form = new FormData(event.currentTarget)
    const title = String(form.get('title')).trim()
    const content = String(form.get('content'))
    if (!title) {
      setError('Enter a title for your note.')
      return
    }

    setCreating(true)
    setError('')

    try {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title, content }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)
        const message = body?.error ?? body?.message
        setError(typeof message === 'string' ? message : `Could not create the note (HTTP ${response.status}).`)
        return
      }

      const note: Note = await response.json()
      setNotes(current => [note, ...current])
      closeComposer()
    } catch {
      setError('Could not create the note. Try again.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <main className="notes-container" aria-labelledby="notes-heading">
      <h1 id="notes-heading">Notes</h1>
      {composerOpen ? (
        <form className="note-form" onSubmit={createNote} aria-label="New note">
          <label>
            Title
            <input name="title" required autoFocus disabled={creating} />
          </label>
          <label>
            Content
            <textarea name="content" disabled={creating} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="note-form-actions">
            <button type="submit" disabled={creating}>
              {creating ? 'Saving…' : 'Save note'}
            </button>
            <button type="button" onClick={closeComposer} disabled={creating}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setComposerOpen(true)}>
          Create Note
        </button>
      )}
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
