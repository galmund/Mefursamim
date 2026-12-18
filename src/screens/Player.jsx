import { useEffect, useRef, useState } from 'react'
import { emit, socket, useConnected } from '../socket.js'
import { Button, ConnectionDot, ErrorText, Screen, TopBar } from '../ui.jsx'

const DRAFT_KEY = 'mefursamim:draft'

function loadDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY)) || []
  } catch {
    return []
  }
}

export default function Player({ session, onExit }) {
  const connected = useConnected()
  const [room, setRoom] = useState(null)

  useEffect(() => {
    const join = async () => {
      const res = await emit('player:join', session)
      if (res.error) onExit(res.error)
    }
    const kicked = () => onExit('The host removed you from the room.')
    socket.on('player:state', setRoom)
    socket.on('player:kicked', kicked)
    socket.on('connect', join)
    if (socket.connected) join()
    return () => {
      socket.off('player:state', setRoom)
      socket.off('player:kicked', kicked)
      socket.off('connect', join)
    }
  }, [session, onExit])

  const leave = () => {
    if (!confirm('Leave this room?')) return
    socket.emit('player:leave')
    onExit()
  }

  if (!room) {
    return <Screen className="items-center justify-center text-white/60">Joining room…</Screen>
  }

  const topBar = (
    <TopBar
      left={<ConnectionDot connected={connected} />}
      right={<button onClick={leave} className="min-h-11 px-2 text-white/60">Leave</button>}
    />
  )

  if (room.phase === 'lobby' && !room.submitted) return <NameForm room={room} topBar={topBar} />

  const message =
    room.phase === 'lobby'
      ? { emoji: '🙌', title: "You're in!", body: 'Put your phone on standby and wait for the host to read the names.' }
      : room.phase === 'reveal'
        ? room.submitted
          ? { emoji: '👂', title: 'Listen up!', body: 'The host is reading the names out loud.' }
          : { emoji: '⏳', title: 'Round in progress', body: "The host is already reading names. You'll be able to submit in the next round." }
        : { emoji: '🎉', title: 'All names revealed!', body: 'Put your phone away and start the game.' }

  return (
    <Screen>
      {topBar}
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="text-7xl" aria-hidden>{message.emoji}</div>
        <h1 className="mt-6 text-4xl font-black text-accent">{message.title}</h1>
        <p className="mt-4 max-w-xs text-xl text-white/80">{message.body}</p>
        <p className="mt-8 text-sm text-white/40">
          Room <span className="font-mono font-bold text-white/70">{room.code}</span> · {room.nickname}
        </p>
      </div>
    </Screen>
  )
}

function NameForm({ room, topBar }) {
  const count = room.namesPerPlayer
  const [names, setNames] = useState(loadDraft)
  const [showErrors, setShowErrors] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const typingRef = useRef(false)

  const fields = Array.from({ length: count }, (_, i) => names[i] ?? '')
  const blanks = fields.map((n) => !n.trim())

  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(names))
    const typing = names.some((n) => n?.trim())
    if (typing !== typingRef.current) {
      typingRef.current = typing
      socket.emit('player:typing', typing)
    }
  }, [names])

  const update = (i, value) => {
    setNames((prev) => {
      const next = [...prev]
      next[i] = value
      return next
    })
  }

  const submit = async (e) => {
    e.preventDefault()
    if (blanks.some(Boolean)) {
      setShowErrors(true)
      setError('Fill in every name before submitting.')
      return
    }
    setBusy(true)
    setError('')
    const res = await emit('player:submit', { names: fields.map((n) => n.trim()) })
    setBusy(false)
    if (res.error) return setError(res.error)
    sessionStorage.removeItem(DRAFT_KEY)
  }

  return (
    <Screen>
      {topBar}
      <h1 className="text-3xl font-bold">Your {count === 1 ? 'name' : `${count} names`}</h1>
      <p className="mt-2 text-white/60">
        Celebrities, characters, anyone. Nobody will know who wrote what.
      </p>
      <form onSubmit={submit} noValidate className="mt-6 flex flex-1 flex-col gap-3">
        {fields.map((value, i) => {
          const invalid = showErrors && blanks[i]
          return (
            <label key={i} className="flex flex-col gap-1">
              <span className="sr-only">Name {i + 1}</span>
              <input
                value={value}
                onChange={(e) => update(i, e.target.value)}
                maxLength={60}
                autoComplete="off"
                autoCorrect="off"
                enterKeyHint={i === count - 1 ? 'done' : 'next'}
                placeholder={`Name ${i + 1}`}
                aria-invalid={invalid}
                className={`h-14 rounded-2xl border-2 bg-panel px-4 text-lg placeholder:text-white/30 focus:outline-none ${
                  invalid ? 'border-red-400' : 'border-line focus:border-accent'
                }`}
              />
            </label>
          )
        })}
        <div className="mt-auto flex flex-col gap-3 pt-4">
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit Names'}</Button>
        </div>
      </form>
    </Screen>
  )
}
