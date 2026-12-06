import { createClient } from '@supabase/supabase-js'
import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import Home from './Home'
import About from './About'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const supabase = url && key?.startsWith('sb_publishable_') ? createClient(url, key) : null
const loginPath = import.meta.env.BASE_URL
const registerPath = loginPath + 'register'
const homePath = loginPath + 'home'
const aboutPath = loginPath + 'about'
const currentPath = window.location.pathname.replace(/\/$/, '')
const registering = currentPath === registerPath
const onHomePage = currentPath === homePath

function App() {
  const [session, setSession] = useState<Session | null>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmEmail, setConfirmEmail] = useState(false)
  const action = registering ? 'Create account' : 'Log in'
  const redirectTo = session && !onHomePage && currentPath !== aboutPath
  ? homePath
  : session === null && onHomePage
    ? loginPath
    : null

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (redirectTo && !busy) window.location.replace(redirectTo)
  }, [redirectTo, busy])

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return

    const form = new FormData(event.currentTarget)
    setMessage('')
    setBusy(true)
    try {
      const credentials = {
        email: String(form.get('email')).trim(),
        password: String(form.get('password')),
      }
      const { data, error } = registering
        ? await supabase.auth.signUp({
            ...credentials,
            options: { emailRedirectTo: new URL(loginPath, window.location.origin).href },
          })
        : await supabase.auth.signInWithPassword(credentials)

      if (error) {
        setMessage(error.message)
      } else if (registering && !data.session) {
        setConfirmEmail(true)
      }
    } catch {
      setMessage(registering ? 'Could not create your account. Try again.' : 'Could not log in. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function logOut() {
    if (!supabase || busy) return

    setMessage('')
    setBusy(true)
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) setMessage(error.message)
    } catch {
      setMessage('Could not log out. Try again.')
    } finally {
      setBusy(false)
    }
  }
  if (currentPath === aboutPath) {
  return <About />
}
  if (onHomePage && session) {
    return (
      <Home
        key={session.user.id}
        userId={session.user.id}
        email={session.user.email}
        accessToken={session.access_token}
        onLogOut={logOut}
        busy={busy}
      />
    )
  }
  return (
    <main className="auth-layout">
      <section className="auth-card" aria-labelledby="auth-heading">
        <h1 id="auth-heading">{onHomePage ? 'Notes' : action}</h1>
        {!supabase ? (
          <p role="alert">Check the Supabase configuration.</p>
        ) : session === undefined || redirectTo ? (
          <p role="status">Loading…</p>
        ) : confirmEmail ? (
          <p role="status">Check your email for a link to confirm your account.</p>
        ) : (
          <form onSubmit={submitCredentials}>
            <label>
              Email
              <input type="email" name="email" autoComplete="username" required />
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                autoComplete={registering ? 'new-password' : 'current-password'}
                required
              />
            </label>
            <button type="submit" disabled={busy}>
              {busy ? (registering ? 'Creating account…' : 'Logging in…') : action}
            </button>
          </form>
        )}
        {message && <p className="error" role="alert">{message}</p>}
        {supabase && session === null && !onHomePage && (
          <p className="auth-link">
            {registering ? (
              <a href={loginPath}>Back to log in</a>
            ) : (
              <a href={registerPath}>Create an account</a>
            )}
          </p>
        )}
      </section>
    </main>
  )
}

export default App
