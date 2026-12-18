import express from 'express'
import { createServer } from 'node:http'
import { randomBytes, randomInt } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { Server } from 'socket.io'

const PORT = Number(process.env.PORT) || 3001
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 4
const MIN_NAMES = 1
const MAX_NAMES = 10
const MAX_NAME_LENGTH = 60
const MAX_NICKNAME_LENGTH = 24
const ROOM_TTL_MS = 6 * 60 * 60 * 1000

const app = express()
const httpServer = createServer(app)
const io = new Server(httpServer)

const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
if (existsSync(distDir)) {
  app.use(express.static(distDir))
  app.get(/.*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')))
}

const rooms = new Map()

const token = () => randomBytes(16).toString('hex')

function newCode() {
  for (;;) {
    let code = ''
    for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
    if (!rooms.has(code)) return code
  }
}

function shuffle(list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const clampCount = (n) => Math.min(MAX_NAMES, Math.max(MIN_NAMES, Math.round(Number(n)) || 2))
const normalizeCode = (c) => String(c || '').trim().toUpperCase()

function hostView(room) {
  const players = [...room.players.values()].map((p) => ({
    id: p.id,
    nickname: p.nickname,
    connected: p.sockets.size > 0,
    typing: p.typing,
    submitted: p.submitted,
  }))
  return {
    code: room.code,
    phase: room.phase,
    namesPerPlayer: room.namesPerPlayer,
    players,
    reveal: room.phase === 'lobby' ? null : { names: room.revealList, index: room.revealIndex },
  }
}

function playerView(room, player) {
  return {
    code: room.code,
    phase: room.phase,
    namesPerPlayer: room.namesPerPlayer,
    nickname: player.nickname,
    submitted: player.submitted,
    hostConnected: room.hostSockets.size > 0,
  }
}

function broadcast(room) {
  room.touched = Date.now()
  io.to(`host:${room.code}`).emit('host:state', hostView(room))
  for (const p of room.players.values()) {
    for (const sid of p.sockets) io.to(sid).emit('player:state', playerView(room, p))
  }
}

function requireHost(socket, cb) {
  const room = rooms.get(socket.data.hostOf)
  if (!room) {
    cb?.({ error: 'Room not found.' })
    return null
  }
  return room
}

io.on('connection', (socket) => {
  socket.on('host:create', ({ namesPerPlayer } = {}, cb) => {
    const room = {
      code: newCode(),
      hostToken: token(),
      hostSockets: new Set([socket.id]),
      namesPerPlayer: clampCount(namesPerPlayer ?? 2),
      phase: 'lobby',
      players: new Map(),
      revealList: [],
      revealIndex: 0,
      touched: Date.now(),
    }
    rooms.set(room.code, room)
    socket.data.hostOf = room.code
    socket.join(`host:${room.code}`)
    cb?.({ code: room.code, hostToken: room.hostToken })
    broadcast(room)
  })

  socket.on('host:resume', ({ code, hostToken } = {}, cb) => {
    const room = rooms.get(normalizeCode(code))
    if (!room || room.hostToken !== hostToken) return cb?.({ error: 'That room no longer exists.' })
    room.hostSockets.add(socket.id)
    socket.data.hostOf = room.code
    socket.join(`host:${room.code}`)
    cb?.({ ok: true })
    broadcast(room)
  })

  socket.on('host:setCount', ({ namesPerPlayer } = {}, cb) => {
    const room = requireHost(socket, cb)
    if (!room || room.phase !== 'lobby') return
    room.namesPerPlayer = clampCount(namesPerPlayer)
    broadcast(room)
  })

  socket.on('host:kick', ({ playerId } = {}) => {
    const room = requireHost(socket)
    const player = room?.players.get(playerId)
    if (!player) return
    for (const sid of player.sockets) io.to(sid).emit('player:kicked')
    room.players.delete(playerId)
    broadcast(room)
  })

  socket.on('host:reveal', (_ = {}, cb) => {
    const room = requireHost(socket, cb)
    if (!room || room.phase !== 'lobby') return
    const all = [...room.players.values()].flatMap((p) => p.names)
    if (all.length === 0) return cb?.({ error: 'No names have been submitted yet.' })
    room.revealList = shuffle(all)
    room.revealIndex = 0
    room.phase = 'reveal'
    for (const p of room.players.values()) p.names = []
    cb?.({ ok: true })
    broadcast(room)
  })

  socket.on('host:shuffle', () => {
    const room = requireHost(socket)
    if (!room || room.phase !== 'reveal' || room.revealIndex !== 0) return
    room.revealList = shuffle(room.revealList)
    broadcast(room)
  })

  socket.on('host:next', () => {
    const room = requireHost(socket)
    if (!room || room.phase !== 'reveal') return
    if (room.revealIndex < room.revealList.length - 1) room.revealIndex++
    else room.phase = 'done'
    broadcast(room)
  })

  socket.on('host:prev', () => {
    const room = requireHost(socket)
    if (!room) return
    if (room.phase === 'done') room.phase = 'reveal'
    else if (room.phase === 'reveal' && room.revealIndex > 0) room.revealIndex--
    broadcast(room)
  })

  socket.on('host:newRound', () => {
    const room = requireHost(socket)
    if (!room) return
    room.phase = 'lobby'
    room.revealList = []
    room.revealIndex = 0
    for (const p of room.players.values()) {
      p.names = []
      p.submitted = false
      p.typing = false
    }
    broadcast(room)
  })

  socket.on('player:join', ({ code, nickname, playerId, playerToken } = {}, cb) => {
    const room = rooms.get(normalizeCode(code))
    if (!room) return cb?.({ error: `No room with code "${normalizeCode(code) || '—'}". Check the code with your host.` })

    let player = playerId && room.players.get(playerId)
    if (player && player.token !== playerToken) player = null
    if (!player) {
      const fallback = `Player ${room.players.size + 1}`
      player = {
        id: token().slice(0, 12),
        token: token(),
        nickname: String(nickname || '').trim().slice(0, MAX_NICKNAME_LENGTH) || fallback,
        names: [],
        submitted: false,
        typing: false,
        sockets: new Set(),
      }
      room.players.set(player.id, player)
    }
    player.sockets.add(socket.id)
    socket.data.playerOf = { code: room.code, playerId: player.id }
    cb?.({ code: room.code, playerId: player.id, playerToken: player.token })
    broadcast(room)
  })

  function currentPlayer() {
    const ref = socket.data.playerOf
    const room = ref && rooms.get(ref.code)
    const player = room?.players.get(ref.playerId)
    return player ? { room, player } : null
  }

  socket.on('player:typing', (typing) => {
    const ctx = currentPlayer()
    if (!ctx || ctx.player.submitted || ctx.player.typing === !!typing) return
    ctx.player.typing = !!typing
    broadcast(ctx.room)
  })

  socket.on('player:submit', ({ names } = {}, cb) => {
    const ctx = currentPlayer()
    if (!ctx) return cb?.({ error: 'You are not in a room anymore.' })
    const { room, player } = ctx
    if (room.phase !== 'lobby') return cb?.({ error: 'The host already started revealing names.' })
    if (player.submitted) return cb?.({ error: 'You already submitted.' })
    if (!Array.isArray(names) || names.length !== room.namesPerPlayer) {
      return cb?.({ error: `Please enter exactly ${room.namesPerPlayer} name(s).` })
    }
    const cleaned = names.map((n) => String(n ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH))
    if (cleaned.some((n) => !n)) return cb?.({ error: 'Names cannot be blank.' })
    player.names = cleaned
    player.submitted = true
    player.typing = false
    cb?.({ ok: true })
    broadcast(room)
  })

  socket.on('player:leave', () => {
    const ctx = currentPlayer()
    if (!ctx) return
    ctx.room.players.delete(ctx.player.id)
    socket.data.playerOf = null
    broadcast(ctx.room)
  })

  socket.on('disconnect', () => {
    const hostRoom = rooms.get(socket.data.hostOf)
    if (hostRoom) {
      hostRoom.hostSockets.delete(socket.id)
      broadcast(hostRoom)
    }
    const ctx = currentPlayer()
    if (ctx) {
      ctx.player.sockets.delete(socket.id)
      if (ctx.player.sockets.size === 0) ctx.player.typing = false
      broadcast(ctx.room)
    }
  })
})

setInterval(() => {
  const now = Date.now()
  for (const [code, room] of rooms) if (now - room.touched > ROOM_TTL_MS) rooms.delete(code)
}, 10 * 60 * 1000).unref()

httpServer.listen(PORT, () => {
  console.log(`Mefursamim server on http://localhost:${PORT}`)
})
