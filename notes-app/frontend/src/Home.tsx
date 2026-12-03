import Nav from './components/nav'
import NotesContainer from './components/NotesContainer'

type HomeProps = {
  email: string | undefined
  accessToken: string
  onLogOut: () => void
  busy: boolean
}

export default function Home({ email, accessToken, onLogOut, busy }: HomeProps) {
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
        <aside aria-label="Sidebar">My notes</aside>

        <NotesContainer accessToken={accessToken} />
      </div>
    </div>
  )
}
