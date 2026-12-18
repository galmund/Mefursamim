import { useCallback, useState } from 'react'
import { loadSession, saveSession } from './session.js'
import Home from './screens/Home.jsx'
import Host from './screens/Host.jsx'
import Join from './screens/Join.jsx'
import Player from './screens/Player.jsx'

const initialView = (session) => session?.role ?? (new URLSearchParams(location.search).has('room') ? 'join' : 'home')

export default function App() {
  const [session, setSession] = useState(loadSession)
  const [view, setView] = useState(() => initialView(session))
  const [notice, setNotice] = useState('')

  const start = useCallback((next) => {
    saveSession(next)
    setSession(next)
    setView(next.role)
    setNotice('')
  }, [])

  const exit = useCallback((message = '') => {
    saveSession(null)
    sessionStorage.removeItem('mefursamim:draft')
    history.replaceState(null, '', location.pathname)
    setSession(null)
    setView('home')
    setNotice(message)
  }, [])

  if (view === 'host' && session) return <Host session={session} onExit={exit} />
  if (view === 'player' && session) return <Player session={session} onExit={exit} />
  if (view === 'join') return <Join onJoined={start} onBack={() => setView('home')} />
  return <Home notice={notice} onHost={start} onJoin={() => setView('join')} />
}
