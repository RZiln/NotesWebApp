import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { loadNoteCategories, saveNoteCategory } from '../categoryStorage'

type Note = {
  id: string
  title: string | null
  content: string | null
}

type NoteDialog =
  | { mode: 'create' }
  | { mode: 'view'; note: Note }
  | { mode: 'edit'; note: Note }

type NotesContainerProps = {
  userId: string
  accessToken: string
  categories: string[]
  selectedCategory: string | null
}

function noteTitle(note: Note) {
  return note.title?.trim() || 'Untitled note'
}

async function requestNotes<T>(url: string, accessToken: string, options: RequestInit, errorMessage: string) {
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${accessToken}`)

  const response = await fetch(url, { ...options, headers }).catch(() => {
    throw new Error(errorMessage)
  })
  if (response.status === 204) return null as T

  const body = await response.json().catch(() => null)

  if (!response.ok) {
    const message = body?.error ?? body?.message
    throw new Error(typeof message === 'string' ? message : `${errorMessage} (HTTP ${response.status})`)
  }
  if (body === null) throw new Error(errorMessage)
  return body as T
}

export default function NotesContainer({ userId, accessToken, categories, selectedCategory }: NotesContainerProps) {
  const [notes, setNotes] = useState<Note[]>([])
  const [noteCategories, setNoteCategories] = useState(() => loadNoteCategories(userId))
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [error, setError] = useState('')
  const [activeDialog, setActiveDialog] = useState<NoteDialog | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const createNoteButton = useRef<HTMLButtonElement>(null)
  const cancelDeleteButton = useRef<HTMLButtonElement>(null)
  const notesSavedWhileLoading = useRef<Note[] | null>(null)
  const busy = creating || saving || deleting

  useLayoutEffect(() => {
    const frame = dialog.current
    if (!activeDialog || !frame) return
    if (frame.open) {
      if (activeDialog.mode === 'edit') {
        frame.querySelector<HTMLInputElement>('input[name="title"]')?.focus()
      } else {
        frame.querySelector<HTMLElement>('button, select')?.focus()
      }
    } else {
      frame.showModal()
    }
  }, [activeDialog])

  useLayoutEffect(() => {
    if (confirmingDelete) cancelDeleteButton.current?.focus()
  }, [confirmingDelete])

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

  function assignCategory(noteId: string, category: string) {
    try {
      saveNoteCategory(userId, noteId, category)
    } catch {
      return false
    }

    setNoteCategories(current => {
      const updated = new Map(current)
      if (category) updated.set(noteId, category)
      else updated.delete(noteId)
      return updated
    })
    return true
  }

  function readNoteForm(formElement: HTMLFormElement) {
    const form = new FormData(formElement)
    const title = String(form.get('title') ?? '').trim()
    const content = String(form.get('content') ?? '')
    const hasCategory = form.has('category')
    const category = String(form.get('category') ?? '')
    if (!title) {
      setError('Enter a title for your note.')
      return null
    }
    return { title, content, hasCategory, category }
  }

  async function createNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const values = readNoteForm(event.currentTarget)
    if (!values) return

    setCreating(true)
    setError('')

    try {
      const note = await requestNotes<Note>('/api/notes', accessToken, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: values.title, content: values.content }),
      }, 'Could not create the note. Try again.')

      notesSavedWhileLoading.current?.unshift(note)
      setNotes(current => [note, ...current.filter(existing => existing.id !== note.id)])
      if (values.category && !assignCategory(note.id, values.category)) {
        setConfirmingDelete(false)
        setActiveDialog({ mode: 'view', note })
        setError('The note was saved. Its category could not be saved in this browser.')
        return
      }

      closeDialog()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the note. Try again.')
    } finally {
      setCreating(false)
    }
  }

  async function updateNote(event: FormEvent<HTMLFormElement>, note: Note) {
    event.preventDefault()
    if (busy) return

    const values = readNoteForm(event.currentTarget)
    if (!values) return

    setSaving(true)
    setError('')

    try {
      const updated = await requestNotes<Note>(`/api/notes/${encodeURIComponent(note.id)}`, accessToken, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: values.title, content: values.content }),
      }, 'Could not update the note. Try again.')

      if (notesSavedWhileLoading.current) {
        notesSavedWhileLoading.current = notesSavedWhileLoading.current.map(existing =>
          existing.id === updated.id ? updated : existing,
        )
      }
      setNotes(current => current.map(existing => (existing.id === updated.id ? updated : existing)))

      const currentCategory = noteCategories.get(updated.id) ?? ''
      setConfirmingDelete(false)
      setActiveDialog({ mode: 'view', note: updated })
      if (values.hasCategory && values.category !== currentCategory && !assignCategory(updated.id, values.category)) {
        setError('The note was updated. Its category could not be saved in this browser.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the note. Try again.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteNote(note: Note) {
    if (busy) return

    setDeleting(true)
    setError('')

    try {
      await requestNotes<null>(`/api/notes/${encodeURIComponent(note.id)}`, accessToken, {
        method: 'DELETE',
      }, 'Could not delete the note. Try again.')

      if (notesSavedWhileLoading.current) {
        notesSavedWhileLoading.current = notesSavedWhileLoading.current.filter(existing => existing.id !== note.id)
      }
      setNotes(current => current.filter(existing => existing.id !== note.id))
      assignCategory(note.id, '')
      closeDialog()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the note. Try again.')
    } finally {
      setDeleting(false)
    }
  }

  const visibleNotes = selectedCategory === null
    ? notes
    : notes.filter(note => noteCategories.get(note.id) === selectedCategory)

  const categoryOptions = (
    <>
      <option value="">No category</option>
      {categories.map(name => <option key={name} value={name}>{name}</option>)}
    </>
  )

  return (
    <main className="notes-container" aria-labelledby="notes-heading">
      <h1 id="notes-heading">Notes</h1>
      <button
        ref={createNoteButton}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setConfirmingDelete(false)
          setError('')
          setActiveDialog({ mode: 'create' })
        }}
      >
        Create Note
      </button>
      <dialog
        ref={dialog}
        className="app-dialog"
        aria-label={activeDialog?.mode === 'create' ? 'New note' : activeDialog?.mode === 'edit' ? 'Edit note' : undefined}
        aria-labelledby={activeDialog?.mode === 'view' ? 'view-note-title' : undefined}
        onCancel={event => {
          if (busy) event.preventDefault()
        }}
        onClose={event => {
          if (event.currentTarget.open) return
          setActiveDialog(null)
          setConfirmingDelete(false)
          setError('')
          if (document.activeElement === document.body) createNoteButton.current?.focus()
        }}
      >
        {(activeDialog?.mode === 'create' || activeDialog?.mode === 'edit') && (
          <form
            key={activeDialog.mode === 'edit' ? `edit-${activeDialog.note.id}` : 'create'}
            onSubmit={event => {
              if (activeDialog.mode === 'edit') void updateNote(event, activeDialog.note)
              else void createNote(event)
            }}
          >
            <label>
              Title
              <input
                name="title"
                defaultValue={activeDialog.mode === 'edit' ? activeDialog.note.title ?? '' : ''}
                required
                disabled={busy}
              />
            </label>
            <label>
              Content
              <textarea
                name="content"
                defaultValue={activeDialog.mode === 'edit' ? activeDialog.note.content ?? '' : ''}
                disabled={busy}
              />
            </label>
            {categories.length > 0 && (
              <label>
                Category
                <select
                  name="category"
                  defaultValue={
                    activeDialog.mode === 'edit'
                      ? noteCategories.get(activeDialog.note.id) ?? ''
                      : selectedCategory ?? ''
                  }
                  disabled={busy}
                >
                  {categoryOptions}
                </select>
              </label>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <div className="dialog-actions">
              <button type="submit" disabled={busy}>
                {busy ? 'Saving…' : activeDialog.mode === 'edit' ? 'Save changes' : 'Save note'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (activeDialog.mode === 'edit') {
                    setError('')
                    setActiveDialog({ mode: 'view', note: activeDialog.note })
                  } else {
                    closeDialog()
                  }
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        {activeDialog?.mode === 'view' && (
          <div className="note-view">
            <div className="note-view-header">
              <h2 id="view-note-title">{noteTitle(activeDialog.note)}</h2>
              <div className="note-view-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setConfirmingDelete(false)
                    setError('')
                    setActiveDialog({ mode: 'edit', note: activeDialog.note })
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="danger-button"
                  disabled={busy || confirmingDelete}
                  onClick={() => {
                    setError('')
                    setConfirmingDelete(true)
                  }}
                >
                  Delete
                </button>
                <button type="button" onClick={closeDialog} disabled={busy}>Close</button>
              </div>
            </div>
            {confirmingDelete && (
              <div className="delete-confirm" role="region" aria-label="Confirm deletion">
                <p>Delete this note?</p>
                <div className="dialog-actions">
                  <button
                    type="button"
                    className="danger-button"
                    disabled={busy}
                    onClick={() => void deleteNote(activeDialog.note)}
                  >
                    {deleting ? 'Deleting…' : 'Confirm delete'}
                  </button>
                  <button
                    ref={cancelDeleteButton}
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmingDelete(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {categories.length > 0 && (
              <label>
                Category
                <select
                  value={noteCategories.get(activeDialog.note.id) ?? ''}
                  disabled={busy}
                  onChange={event => {
                    const saved = assignCategory(activeDialog.note.id, event.currentTarget.value)
                    setError(saved ? '' : 'Could not save this note’s category in this browser.')
                  }}
                >
                  {categoryOptions}
                </select>
              </label>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            {activeDialog.note.content && <p className="note-view-content">{activeDialog.note.content}</p>}
          </div>
        )}
      </dialog>
      {loading && <p role="status">Loading notes…</p>}
      {loadError && <p className="error" role="alert">{loadError}</p>}
      {!loading && !loadError && selectedCategory !== null && visibleNotes.length === 0 && (
        <p role="status">No notes in this category yet.</p>
      )}
      {visibleNotes.length > 0 && (
        <ul className="notes-list" aria-label="Saved notes">
          {visibleNotes.map(note => (
            <li key={note.id}>
              <button
                type="button"
                className="note-card"
                aria-haspopup="dialog"
                aria-labelledby={`note-title-${note.id}`}
                onClick={() => {
                  setConfirmingDelete(false)
                  setError('')
                  setActiveDialog({ mode: 'view', note })
                }}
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
