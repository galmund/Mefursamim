import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'

export const socket = io()

export function emit(event, payload) {
  return new Promise((resolve) => {
    socket.timeout(8000).emit(event, payload, (err, res) => {
      resolve(err ? { error: 'Connection problem. Please try again.' } : res ?? {})
    })
  })
}


export function useConnected() {
  const [connected, setConnected] = useState(socket.connected)
  useEffect(() => {
    const on = () => setConnected(true)
    const off = () => setConnected(false)
    socket.on('connect', on)
    socket.on('disconnect', off)
    return () => {
      socket.off('connect', on)
      socket.off('disconnect', off)
    }
  }, [])
  return connected
}
