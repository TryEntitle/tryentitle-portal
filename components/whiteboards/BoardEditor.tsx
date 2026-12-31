'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import BoardCanvas from './BoardCanvas'
import { catalog } from './TemplateCenter'
import { BOARD_COLUMNS } from './types'
import type { Board, Scene } from './types'

const STATUS = {
  saved: 'All changes saved',
  saving: 'Saving…',
  failed: 'Not saved. Retrying on your next change.',
  conflict: 'Not saved: someone else changed this board. Reopen it after refreshing.',
}

// Saves the canvas shortly after each change. Saves run one at a time, and each
// must match the last updated_at we saw so two admins can't overwrite each other.
export default function BoardEditor({ board, onSaved, onClose }: { board: Board; onSaved: (board: Board) => void; onClose: () => void }) {
  const [status, setStatus] = useState<keyof typeof STATUS>('saved')
  const pending = useRef<Scene | null>(null)
  const version = useRef(board.updated_at)
  const conflicted = useRef(false)
  const running = useRef<Promise<void> | null>(null)
  const timer = useRef<number>()
  const saved = useRef(onSaved)
  useEffect(() => { saved.current = onSaved }, [onSaved])

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    if (running.current) await running.current
    if (!pending.current || conflicted.current) return
    const run = async () => {
      while (pending.current) {
        const scene = pending.current
        pending.current = null
        setStatus('saving')
        const { data, error } = await createClient()
          .from('whiteboards').update({ scene }).eq('id', board.id).eq('updated_at', version.current).select(BOARD_COLUMNS).maybeSingle()
        if (error || !data) {
          pending.current ??= scene
          conflicted.current = !error
          setStatus(error ? 'failed' : 'conflict')
          return
        }
        version.current = data.updated_at
        saved.current(data as Board)
      }
      setStatus('saved')
    }
    running.current = run().finally(() => { running.current = null })
    await running.current
  }, [board.id])

  const change = useCallback((scene: Scene) => {
    pending.current = scene
    if (conflicted.current) return
    setStatus('saving')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), 800)
  }, [flush])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (pending.current || running.current) e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      void flush() // leaving through the menu still saves the last change
    }
  }, [flush])

  async function close() {
    await flush()
    if (pending.current && !window.confirm('Your latest changes are not saved. Close anyway?')) return
    pending.current = null
    onClose()
  }

  return (
    <BoardCanvas
      title={board.title}
      customer={board.company}
      template={catalog.find((t) => t.name === board.template)}
      initial={board.scene}
      status={STATUS[status]}
      onChange={change}
      onClose={() => void close()}
    />
  )
}
