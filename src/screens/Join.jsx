import { useState } from 'react'
import { emit } from '../socket.js'
import { Button, ErrorText, Screen, TopBar } from '../ui.jsx'

export default function Join({ onJoined, onBack }) {
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '')
  const [nickname, setNickname] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    const clean = code.trim().toUpperCase()
    if (clean.length < 4) return setError('Room codes are 4 characters. Ask your host for it.')
    setBusy(true)
    setError('')
    const res = await emit('player:join', { code: clean, nickname: nickname.trim() })
    setBusy(false)
    if (res.error) return setError(res.error)
    onJoined({ role: 'player', code: res.code, playerId: res.playerId, playerToken: res.playerToken })
  }

  return (
    <Screen>
      <TopBar right={<button onClick={onBack} className="min-h-11 px-2 text-white/70">← Back</button>} />
      <h1 className="text-3xl font-bold">Join a room</h1>
      <form onSubmit={submit} className="mt-8 flex flex-1 flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="text-base text-white/70">Room code</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^a-z0-9]/gi, '').toUpperCase())}
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            placeholder="ABCD"
            className="h-20 rounded-2xl border-2 border-line bg-panel text-center font-mono text-4xl font-bold tracking-[0.4em] uppercase placeholder:text-white/20 focus:border-accent focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-base text-white/70">
            Nickname <span className="text-white/40">(optional, only the host sees it)</span>
          </span>
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={24}
            autoComplete="nickname"
            placeholder="e.g. Dana"
            className="h-14 rounded-2xl border-2 border-line bg-panel px-4 text-lg placeholder:text-white/30 focus:border-accent focus:outline-none"
          />
        </label>
        <ErrorText>{error}</ErrorText>
        <div className="mt-auto">
          <Button type="submit" disabled={busy}>{busy ? 'Joining…' : 'Join'}</Button>
        </div>
      </form>
    </Screen>
  )
}
