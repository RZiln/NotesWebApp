import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

type Note = {
  id: string
  title: string | null
  content: string | null
}

type NoteDialog = { mode: 'create' } | { mode: 'view'; note: Note }

function noteTitle(note: Note) {
  return note.title?.trim() || 'Untitled note'
}

async function requestNotes<T>(url: string, accessToken: string, options: RequestInit, errorMessage: string) {
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${accessToken}`)

  const response = await fetch(url, { ...options, headers }).catch(() => {
    throw new Error(errorMessage)
  })
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    const message = body?.error ?? body?.message
    throw new Error(typeof message === 'string' ? message : `${errorMessage} (HTTP ${response.status})`)
  }
  if (body === null) throw new Error(errorMessage)
  return body as T
}

export default function NotesContainer({ accessToken }: { accessToken: string }) {
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [activeDialog, setActiveDialog] = useState<NoteDialog | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const notesSavedWhileLoading = useRef<Note[] | null>(null)

  useLayoutEffect(() => {
    if (activeDialog) dialog.current?.showModal()
  }, [activeDialog])

  useEffect(() => {
    const controller = new AbortController()
    const savedNotes: Note[] = []
    notesSavedWhileLoading.current = savedNotes

    async function loadNotes() {
      const pageSize = 100
      const loadedNotes = new Map<string, Note>()

      try {
        for (let offset = 0; ; offset += pageSize) {
          const page = await requestNotes<Note[]>(
            `/api/notes?limit=${pageSize}&offset=${offset}`,
            accessToken,
            { signal: controller.signal },
            'Could not load saved notes.',
          )
          for (const note of page) loadedNotes.set(note.id, note)
          if (page.length < pageSize) break
        }

        if (!controller.signal.aborted) {
          setNotes([...savedNotes.filter(note => !loadedNotes.has(note.id)), ...loadedNotes.values()])
          setLoadError('')
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(error instanceof Error ? error.message : 'Could not load saved notes.')
        }
      } finally {
        if (!controller.signal.aborted) {
          notesSavedWhileLoading.current = null
          setLoading(false)
        }
      }
    }

    void loadNotes()
    return () => controller.abort()
  }, [accessToken])

  function closeDialog() {
    dialog.current?.close()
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
      const note = await requestNotes<Note>('/api/notes', accessToken, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content }),
      }, 'Could not create the note. Try again.')

      notesSavedWhileLoading.current?.unshift(note)
      setNotes(current => [note, ...current.filter(existing => existing.id !== note.id)])
      closeDialog()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not create the note. Try again.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <main className="notes-container" aria-labelledby="notes-heading">
      <h1 id="notes-heading">Notes</h1>
      <button type="button" aria-haspopup="dialog" onClick={() => setActiveDialog({ mode: 'create' })}>
        Create Note
      </button>
      <dialog
        ref={dialog}
        className="note-dialog"
        aria-label={activeDialog?.mode === 'create' ? 'New note' : undefined}
        aria-labelledby={activeDialog?.mode === 'view' ? 'view-note-title' : undefined}
        onCancel={event => {
          if (creating) event.preventDefault()
        }}
        onClose={event => {
          if (event.currentTarget.open) return
          setActiveDialog(null)
          setError('')
        }}
      >
        {activeDialog?.mode === 'create' && (
          <form className="note-form" onSubmit={createNote}>
            <label>
              Title
              <input name="title" required disabled={creating} />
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
              <button type="button" onClick={closeDialog} disabled={creating}>
                Cancel
              </button>
            </div>
          </form>
        )}
        {activeDialog?.mode === 'view' && (
          <div className="note-view">
            <div className="note-view-header">
              <h2 id="view-note-title">{noteTitle(activeDialog.note)}</h2>
              <button type="button" onClick={closeDialog}>Close</button>
            </div>
            {activeDialog.note.content && <p>{activeDialog.note.content}</p>}
          </div>
        )}
      </dialog>
      {loading && <p role="status">Loading notes…</p>}
      {loadError && <p className="error" role="alert">{loadError}</p>}
      {notes.length > 0 && (
        <ul className="notes-list" aria-label="Saved notes">
          {notes.map(note => (
            <li key={note.id}>
              <button
                type="button"
                className="note-card"
                aria-haspopup="dialog"
                aria-labelledby={`note-title-${note.id}`}
                onClick={() => setActiveDialog({ mode: 'view', note })}
              >
                <span className="note-card-title" id={`note-title-${note.id}`}>{noteTitle(note)}</span>
                {note.content && <span className="note-card-preview">{note.content}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
