'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import BoardEditor from './BoardEditor'
import TemplateCenter, { templateScene } from './TemplateCenter'
import type { Template } from './TemplateCenter'
import { BOARD_COLUMNS } from './types'
import type { Board } from './types'
import s from './whiteboards.module.css'

function Thumbnail({ board }: { board: Board }) {
  const { nodes } = board.scene
  if (!nodes.length) return <span className={s.blank}>Empty board</span>
  const left = Math.min(...nodes.map((n) => n.x)), top = Math.min(...nodes.map((n) => n.y))
  const width = Math.max(...nodes.map((n) => n.x + n.w)) - left, height = Math.max(...nodes.map((n) => n.y + n.h)) - top
  return (
    <svg viewBox={`${left - 20} ${top - 20} ${width + 40} ${height + 40}`} aria-hidden="true">
      {nodes.map((n) => <rect key={n.id} x={n.x} y={n.y} width={n.w} height={n.h} rx="6" fill={n.color || '#555'} />)}
    </svg>
  )
}

export default function WhiteboardsWorkspace({ initial, unavailable, companies, authors }: { initial: Board[]; unavailable: boolean; companies: string[]; authors: Record<string, string> }) {
  const [boards, setBoards] = useState(initial)
  const [openedId, setOpenedId] = useState<string | null>(null)
  const [filter, setFilter] = useState('All')
  const [layout, setLayout] = useState('Grid')
  const [sort, setSort] = useState('Recent')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<string | null>(null) // board id, or 'new'
  const [name, setName] = useState('')
  const [showTemplates, setShowTemplates] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const matches = (b: Board, f: string) => (f === 'Archived' ? b.archived : !b.archived && (f !== 'Favorites' || b.favorite))
  const visible = boards
    .filter((b) => matches(b, filter) && [b.title, b.company].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (sort === 'Name' ? a.title.localeCompare(b.title) : Date.parse(b.updated_at) - Date.parse(a.updated_at)))
  const replace = (board: Board) => setBoards((old) => old.map((b) => (b.id === board.id ? board : b)))

  async function create(title: string, template?: Template, company = '') {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { data, error } = await createClient()
        .from('whiteboards')
        .insert({ title, company, template: template?.name ?? '', scene: template ? templateScene(template) : { nodes: [], edges: [] } })
        .select(BOARD_COLUMNS)
        .single()
      if (error) throw error
      setBoards((old) => [data as Board, ...old])
      setEditing(null)
      setOpenedId(data.id)
    } catch {
      setError('The board was not created. Please try again.')
    } finally {
      setBusy(false)
      setShowTemplates(false)
    }
  }

  async function patch(id: string, change: Partial<Pick<Board, 'title' | 'favorite' | 'archived'>>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { data, error } = await createClient().from('whiteboards').update(change).eq('id', id).select(BOARD_COLUMNS).single()
      if (error) throw error
      replace(data as Board)
      setEditing(null)
    } catch {
      setError('That change was not saved. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const opened = boards.find((b) => b.id === openedId)
  if (opened) return <BoardEditor key={opened.id} board={opened} onSaved={replace} onClose={() => setOpenedId(null)} />

  return (
    <section className={s.workspace}>
      <div className={s.toolbar}>
        <div className={s.tabs}>
          {['All', 'Favorites', 'Archived'].map((f) => (
            <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f} <small>{boards.filter((b) => matches(b, f)).length}</small></button>
          ))}
        </div>
        <div className={s.tools}>
          <input aria-label="Search whiteboards" placeholder="Search whiteboards" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option>Recent</option><option>Name</option></select>
          {['Grid', 'List'].map((v) => <button key={v} aria-pressed={layout === v} onClick={() => setLayout(v)}>{v}</button>)}
          <button disabled={unavailable || busy} onClick={() => setShowTemplates(true)}>▤ Templates</button>
          <button className={s.primary} disabled={unavailable || busy} onClick={() => { setEditing('new'); setName('') }}>＋ New board</button>
        </div>
      </div>

      {unavailable && <p role="alert" className={s.alert}>Whiteboards could not be loaded. Refresh to try again.</p>}
      {error && <p role="alert" className={s.alert}>{error}</p>}
      {showTemplates && (
        <TemplateCenter customers={companies} busy={busy} onClose={() => setShowTemplates(false)} onUse={(t, company) => void create(company ? `${company} · ${t.name}` : t.name, t, company)} />
      )}
      {editing !== null && (
        <form
          className={s.editor}
          onSubmit={(e) => { e.preventDefault(); const title = name.trim(); if (title) void (editing === 'new' ? create(title) : patch(editing, { title })) }}
          onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null) }}
        >
          <label>Whiteboard name <input autoFocus value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} /></label>
          <button type="submit" disabled={busy || !name.trim()}>Save</button>
          <button type="button" onClick={() => setEditing(null)}>Cancel</button>
        </form>
      )}

      <div className={layout === 'Grid' ? s.grid : s.list}>
        {visible.map((b) => (
          <article key={b.id} className={s.card}>
            <button className={s.open} onClick={() => setOpenedId(b.id)}>
              <div className={s.preview} aria-hidden="true"><Thumbnail board={b} /></div>
              <span className={s.info}>
                <strong>{b.title}</strong>
                <small suppressHydrationWarning>{b.company || 'No customer'} · {new Date(b.updated_at).toLocaleDateString()} · {(b.author_id && authors[b.author_id]) || 'Former admin'}</small>
              </span>
            </button>
            <div className={s.actions}>
              <button disabled={busy} aria-label={(b.favorite ? 'Remove favorite: ' : 'Favorite: ') + b.title} aria-pressed={b.favorite} onClick={() => void patch(b.id, { favorite: !b.favorite })}>{b.favorite ? '★' : '☆'}</button>
              <button disabled={busy} aria-label={'Rename ' + b.title} onClick={() => { setEditing(b.id); setName(b.title) }}>Rename</button>
              <button disabled={busy} aria-label={(b.archived ? 'Restore ' : 'Archive ') + b.title} onClick={() => void patch(b.id, { archived: !b.archived })}>{b.archived ? 'Restore' : 'Archive'}</button>
            </div>
          </article>
        ))}
      </div>
      {!unavailable && !visible.length && <p className={s.empty}>{boards.length ? 'No matching whiteboards.' : 'No whiteboards yet. Start blank or pick a template.'}</p>}
    </section>
  )
}
