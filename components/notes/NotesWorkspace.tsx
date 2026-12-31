'use client'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import s from './notes.module.css'

type Note = { id: string; title: string; body: string; company: string; category: string; author_id: string | null; updated_at: string }
type Draft = Pick<Note, 'title' | 'body' | 'company' | 'category'> & { id?: string; updated_at?: string }

const CATEGORIES = ['Meeting notes', 'General', 'Research', 'Internal']
const COLUMNS = 'id, title, body, company, category, author_id, updated_at'
const day = (iso: string) => new Date(iso).toLocaleDateString()

export default function NotesWorkspace({ initial, unavailable, companies, authors }: { initial: Note[]; unavailable: boolean; companies: string[]; authors: Record<string, string> }) {
  const [notes, setNotes] = useState(initial)
  const [filter, setFilter] = useState('All notes')
  const [company, setCompany] = useState('')
  const [query, setQuery] = useState('')
  const [byTitle, setByTitle] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)

  const editing = draft !== null
  useEffect(() => {
    if (editing && !dialog.current?.open) dialog.current?.showModal()
    else if (!editing && dialog.current?.open) dialog.current.close()
  }, [editing])

  const companyOptions = Array.from(new Set([...companies, ...notes.map((n) => n.company)])).filter(Boolean)
  const visible = notes
    .filter((n) => (filter === 'All notes' || n.category === filter) && (!company || n.company === company))
    .filter((n) => [n.title, n.body, n.company, n.category].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (byTitle ? a.title.localeCompare(b.title) : Date.parse(b.updated_at) - Date.parse(a.updated_at)))

  function open(next: Draft) {
    setError('')
    setDirty(false)
    setDraft(next)
  }
  function close() {
    if (busy || (dirty && !window.confirm('Discard your unsaved changes?'))) return
    setDraft(null)
  }
  function change(part: Partial<Draft>) {
    setDraft((d) => d && { ...d, ...part })
    setDirty(true)
  }

  async function save() {
    if (!draft?.title.trim() || busy) return
    setBusy(true)
    setError('')
    const values = { title: draft.title.trim(), body: draft.body, company: draft.company, category: draft.category }
    try {
      const table = createClient().from('notes')
      // Matching on updated_at stops one admin silently overwriting another.
      const { data, error } = draft.id
        ? await table.update(values).eq('id', draft.id).eq('updated_at', draft.updated_at!).select(COLUMNS).maybeSingle()
        : await table.insert(values).select(COLUMNS).single()
      if (error) throw error
      if (!data) {
        setError('Someone else changed or deleted this note. Copy your text, then refresh the page.')
        return
      }
      setNotes((old) => [data, ...old.filter((n) => n.id !== data.id)])
      setDraft(null)
    } catch {
      setError('Your note was not saved. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!draft?.id || busy || !window.confirm(`Delete "${draft.title}"? This can't be undone.`)) return
    setBusy(true)
    setError('')
    try {
      const { error } = await createClient().from('notes').delete().eq('id', draft.id)
      if (error) throw error
      setNotes((old) => old.filter((n) => n.id !== draft.id))
      setDraft(null)
    } catch {
      setError('The note was not deleted. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={s.workspace}>
      <div className={s.toolbar}>
        <div className={s.tabs}>
          {['All notes', ...CATEGORIES].map((c) => (
            <button key={c} aria-pressed={filter === c} onClick={() => setFilter(c)}>
              {c} <small>{notes.filter((n) => c === 'All notes' || n.category === c).length}</small>
            </button>
          ))}
        </div>
        <div className={s.actions}>
          <input aria-label="Search notes" placeholder="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select aria-label="Filter by company" value={company} onChange={(e) => setCompany(e.target.value)}>
            <option value="">All companies</option>
            {companyOptions.map((c) => <option key={c}>{c}</option>)}
          </select>
          <button className={s.primary} disabled={unavailable} onClick={() => open({ title: '', body: '', company, category: filter === 'All notes' ? 'General' : filter })}>
            ＋ New note
          </button>
        </div>
      </div>

      {unavailable && <p role="alert" className={s.alert}>Notes could not be loaded. Refresh to try again.</p>}
      {!unavailable && visible.length === 0 && (
        <p className={s.empty}>{notes.length ? 'No matching notes.' : 'No notes yet. Create your first one.'}</p>
      )}
      {visible.length > 0 && (
        <div className={s.scroll} tabIndex={0} role="region" aria-label="Notes table">
          <table className={s.table}>
            <thead>
              <tr>
                <th scope="col" aria-sort={byTitle ? 'ascending' : 'none'}>
                  <button onClick={() => setByTitle(!byTitle)}>Note {byTitle ? '↑' : '↕'}</button>
                </th>
                {['Company', 'Category', 'Description', 'Created by', 'Updated'].map((h) => <th scope="col" key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {visible.map((n) => (
                <tr key={n.id}>
                  <td><button className={s.noteLink} onClick={() => open({ ...n })}><span aria-hidden="true">▤</span> {n.title}</button></td>
                  <td>{n.company || '—'}</td>
                  <td><span className={s.tag}>{n.category}</span></td>
                  <td className={s.description}>{n.body || '—'}</td>
                  <td>{(n.author_id && authors[n.author_id]) || 'Former admin'}</td>
                  <td suppressHydrationWarning>{day(n.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <dialog ref={dialog} className={s.dialog} aria-label="Note" onCancel={(e) => { e.preventDefault(); close() }}>
        {draft && (
          <form onSubmit={(e) => { e.preventDefault(); void save() }}>
            <header>
              <h2>{draft.id ? 'Edit note' : 'New note'}</h2>
              <button type="button" aria-label="Close note" onClick={close}>×</button>
            </header>
            <label>Title<input required maxLength={200} value={draft.title} onChange={(e) => change({ title: e.target.value })} /></label>
            <div className={s.fields}>
              <label>
                Company
                <select value={draft.company} onChange={(e) => change({ company: e.target.value })}>
                  <option value="">No company</option>
                  {companyOptions.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label>
                Category
                <select value={draft.category} onChange={(e) => change({ category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
            </div>
            <label>Note<textarea rows={9} maxLength={50000} value={draft.body} onChange={(e) => change({ body: e.target.value })} /></label>
            {error && <p role="alert" className={s.alert}>{error}</p>}
            <footer>
              <button type="submit" className={s.primary} disabled={busy || !draft.title.trim()}>{busy ? 'Saving…' : 'Save note'}</button>
              <button type="button" disabled={busy} onClick={close}>Cancel</button>
              {draft.id && <button type="button" className={s.delete} disabled={busy} onClick={() => void remove()}>Delete</button>}
            </footer>
          </form>
        )}
      </dialog>
    </section>
  )
}
