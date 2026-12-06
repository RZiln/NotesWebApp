import { useState } from 'react'
import { loadCategories, saveCategory } from './categoryStorage'
import Nav from './components/nav'
import NotesContainer from './components/NotesContainer'
import CategoriesSidebar from './components/CategoriesSidebar'

type HomeProps = {
  userId: string
  email: string | undefined
  accessToken: string
  onLogOut: () => void
  busy: boolean
}

export default function Home({ userId, email, accessToken, onLogOut, busy }: HomeProps) {
  const [categories, setCategories] = useState(() => loadCategories(userId))
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

  function createCategory(name: string) {
    const error = saveCategory(userId, name)
    if (!error) setCategories(loadCategories(userId))
    return error
  }

  return (
    <div className="home-layout">
      <header className="home-header">
        <Nav />
        <div className="home-account">
          {email && <p>{email}</p>}
          <button type="button" onClick={onLogOut} disabled={busy}>
            Log out
          </button>
        </div>
      </header>

      <div className="home-content">
        <CategoriesSidebar
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          onCreateCategory={createCategory}
        />

        <NotesContainer
          userId={userId}
          accessToken={accessToken}
          categories={categories}
          selectedCategory={selectedCategory}
        />
      </div>
    </div>
  )
}
