// src/components/card/CardModal.jsx
import { useState, useEffect } from 'react'
import { X, Calendar, Tag, Users, MessageSquare, GitBranch, Trash2, Edit3, Save } from 'lucide-react'
import api from '../../services/api'
import Avatar from '../ui/Avatar'
import Badge from '../ui/Badge'
import GiteaPanel from './GiteaPanel'
import CommentList from './CommentList'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { id } from 'date-fns/locale'

export default function CardModal({ card, board, onClose, onUpdated }) {
  const [detail, setDetail] = useState(card)
  const [editingTitle, setEditingTitle] = useState(false)
  const [editingDesc, setEditingDesc] = useState(false)
  const [title, setTitle] = useState(card?.title || '')
  const [description, setDescription] = useState(card?.description || '')
  const [activeTab, setActiveTab] = useState('comments')

  useEffect(() => {
    if (!card) return
    const fetchDetail = async () => {
      try {
        const { data } = await api.get(`/cards/${card.id}`)
        setDetail(data.card)
        setTitle(data.card.title)
        setDescription(data.card.description || '')
      } catch {}
    }
    fetchDetail()
  }, [card])

  if (!card || !detail) return null

  const updateTitle = async () => {
    if (!title.trim()) return
    try {
      await api.patch(`/cards/${card.id}`, { title })
      setEditingTitle(false)
      onUpdated?.()
      toast.success('Judul diperbarui')
    } catch { toast.error('Gagal') }
  }

  const updateDescription = async () => {
    try {
      await api.patch(`/cards/${card.id}`, { description })
      setEditingDesc(false)
      onUpdated?.()
    } catch { toast.error('Gagal') }
  }

  const deleteCard = async () => {
    if (!confirm('Hapus card ini?')) return
    try {
      await api.delete(`/cards/${card.id}`)
      toast.success('Card dihapus')
      onClose()
      onUpdated?.()
    } catch { toast.error('Gagal menghapus') }
  }

  const toggleLabel = async (labelId, isAttached) => {
    try {
      if (isAttached) {
        // Find cardLabel to remove
        await api.delete(`/cards/${card.id}/labels/${labelId}`)
      } else {
        await api.post(`/cards/${card.id}/labels`, { labelId })
      }
      onUpdated?.()
      const { data } = await api.get(`/cards/${card.id}`)
      setDetail(data.card)
    } catch { toast.error('Gagal mengubah label') }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-[8vh]">
      <div className="relative w-full max-w-4xl rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex-1">
            {editingTitle ? (
              <div className="flex items-center gap-2">
                <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} className="input text-lg font-semibold" onKeyDown={(e) => e.key === 'Enter' && updateTitle()} />
                <button onClick={updateTitle} className="btn-primary p-1.5"><Save size={16} /></button>
                <button onClick={() => setEditingTitle(false)} className="btn-ghost p-1.5"><X size={16} /></button>
              </div>
            ) : (
              <h2 className="text-xl font-semibold text-slate-900" onDoubleClick={() => setEditingTitle(true)}>{detail.title}</h2>
            )}
            <p className="mt-1 text-xs text-slate-400">di list <strong>{detail.list?.title}</strong></p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={deleteCard} className="btn-ghost p-2 text-red-500 hover:bg-red-50"><Trash2 size={16} /></button>
            <button onClick={onClose} className="btn-ghost p-2"><X size={18} /></button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row">
          {/* Main Content */}
          <div className="flex-1 p-6">
            {/* Labels */}
            {detail.labels?.length > 0 && (
              <div className="mb-4">
                <p className="label"><Tag size={12} className="mr-1 inline" /> Label</p>
                <div className="flex flex-wrap gap-1">
                  {detail.labels.map((cl) => (
                    <span key={cl.labelId} className="badge" style={{ backgroundColor: cl.label?.color + '20', color: cl.label?.color }}>
                      {cl.label?.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Description */}
            <div className="mb-4">
              <div className="mb-1 flex items-center justify-between">
                <p className="label">Deskripsi</p>
                {!editingDesc && (
                  <button onClick={() => setEditingDesc(true)} className="btn-ghost p-1 text-xs text-slate-400"><Edit3 size={12} /></button>
                )}
              </div>
              {editingDesc ? (
                <div>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="input min-h-[100px] resize-y"
                    placeholder="Tambahkan deskripsi..."
                  />
                  <div className="mt-2 flex gap-2">
                    <button onClick={updateDescription} className="btn-primary text-xs"><Save size={12} /> Simpan</button>
                    <button onClick={() => { setDescription(detail.description || ''); setEditingDesc(false) }} className="btn-ghost text-xs">Batal</button>
                  </div>
                </div>
              ) : (
                <div className="min-h-[60px] rounded-lg bg-slate-50 p-3 text-sm text-slate-600" onDoubleClick={() => setEditingDesc(true)}>
                  {detail.description || <span className="text-slate-400 italic">Klik untuk menambah deskripsi...</span>}
                </div>
              )}
            </div>

            {/* Tabs */}
            <div className="mb-3 border-b border-slate-200">
              <div className="flex gap-4">
                <button
                  onClick={() => setActiveTab('comments')}
                  className={`border-b-2 pb-2 text-sm font-medium transition ${activeTab === 'comments' ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                >
                  <MessageSquare size={14} className="mr-1 inline" /> Komentar
                </button>
                <button
                  onClick={() => setActiveTab('gitea')}
                  className={`border-b-2 pb-2 text-sm font-medium transition ${activeTab === 'gitea' ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                >
                  <GitBranch size={14} className="mr-1 inline" /> Gitea
                </button>
              </div>
            </div>

            {activeTab === 'comments' && <CommentList cardId={card.id} comments={detail.comments} onReload={async () => { const { data } = await api.get(`/cards/${card.id}`); setDetail(data.card) }} />}
            {activeTab === 'gitea' && <GiteaPanel cardId={card.id} links={detail.giteaLinks} onReload={async () => { const { data } = await api.get(`/cards/${card.id}`); setDetail(data.card) }} />}
          </div>

          {/* Sidebar */}
          <div className="w-full border-t border-slate-200 p-6 md:w-64 md:border-l md:border-t-0">
            <div className="space-y-4">
              <div>
                <p className="label"><Calendar size={12} className="mr-1 inline" /> Due Date</p>
                <p className="text-sm text-slate-600">{detail.dueDate ? format(new Date(detail.dueDate), 'd MMM yyyy', { locale: id }) : '-'}</p>
              </div>
              <div>
                <p className="label"><Tag size={12} className="mr-1 inline" /> Priority</p>
                <Badge color={detail.priority === 'urgent' ? 'red' : detail.priority === 'high' ? 'orange' : 'slate'}>{detail.priority}</Badge>
              </div>
              <div>
                <p className="label"><Users size={12} className="mr-1 inline" /> Assignees</p>
                {detail.assignees?.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {detail.assignees.map((a) => (
                      <div key={a.userId} className="flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-2 text-xs">
                        <Avatar name={a.user?.name} size="sm" />
                        <span className="text-slate-600">{a.user?.name}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">Belum ada</p>
                )}
              </div>
              {board?.labels?.length > 0 && (
                <div>
                  <p className="label"><Tag size={12} className="mr-1 inline" /> Label Tersedia</p>
                  <div className="flex flex-wrap gap-1">
                    {board.labels.map((label) => {
                      const isAttached = detail.labels?.some((cl) => cl.labelId === label.id)
                      return (
                        <button
                          key={label.id}
                          onClick={() => toggleLabel(label.id, isAttached)}
                          className={`rounded px-2 py-0.5 text-xs transition ${isAttached ? 'ring-2 ring-offset-1 ring-slate-400' : 'opacity-60 hover:opacity-100'}`}
                          style={{ backgroundColor: label.color + '20', color: label.color }}
                        >
                          {label.name}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
