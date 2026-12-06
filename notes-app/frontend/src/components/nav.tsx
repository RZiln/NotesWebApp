export default function Nav() {
  return (
    <nav>
      <a href={import.meta.env.BASE_URL + 'home'}>Notes</a>
      <a href={import.meta.env.BASE_URL + 'about'}>About</a>
    </nav>
  )
}