import { useRef, useState } from 'react'
import type { FormEvent } from 'react'

type CategoriesSidebarProps = {
  categories: string[]
  selectedCategory: string | null
  onSelectCategory: (category: string | null) => void
  onCreateCategory: (name: string) => string | undefined
}

export default function CategoriesSidebar({
  categories,
  selectedCategory,
  onSelectCategory,
  onCreateCategory,
}: CategoriesSidebarProps) {
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)

  function openDialog() {
    setError('')
    dialog.current?.querySelector('form')?.reset()
    dialog.current?.showModal()
  }

  function closeDialog() {
    dialog.current?.close()
  }

  function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name')).trim()
    if (!name) {
      setError('Enter a category name.')
      return
    }

    const error = onCreateCategory(name)
    if (error) {
      setError(error)
      return
    }

    closeDialog()
  }

  return (
    <aside className="notes-sidebar" aria-label="Sidebar">
      <p>My notes</p>
      <button type="button" aria-haspopup="dialog" onClick={openDialog}>Create Category</button>
      <ul className="category-list" aria-label="Categories">
        <li>
          <button type="button" aria-pressed={selectedCategory === null} onClick={() => onSelectCategory(null)}>
            ALL
          </button>
        </li>
        {categories.map(name => (
          <li key={name}>
            <button type="button" aria-pressed={selectedCategory === name} onClick={() => onSelectCategory(name)}>
              {name}
            </button>
          </li>
        ))}
      </ul>
      <dialog ref={dialog} className="app-dialog" aria-label="New category">
        <form onSubmit={createCategory}>
          <label>
            Category name
            <input name="name" required />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button type="submit">Create category</button>
            <button type="button" onClick={closeDialog}>Cancel</button>
          </div>
        </form>
      </dialog>
    </aside>
  )
}
