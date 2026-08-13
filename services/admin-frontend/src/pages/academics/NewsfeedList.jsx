import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Newspaper, Search, Trash2, Eye, X, Heart, Pin, PinOff,
  Image as ImageIcon, Film, FileText, Send, RefreshCw, Pencil, Save, UploadCloud,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { academicsApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data || []
const fmtDateTime = (d) => d ? new Date(d).toLocaleString() : '—'

const KindIcon = { image: ImageIcon, video: Film, document: FileText }

function AttachmentPreview({ a }) {
  const Icon = KindIcon[a.file_type] || FileText
  if (a.file_type === 'image') return <img src={a.file_url} alt="" className="w-full h-32 object-cover rounded-lg" />
  if (a.file_type === 'video') return <video src={a.file_url} controls className="w-full h-32 object-cover rounded-lg" />
  return (
    <a href={a.file_url} target="_blank" rel="noreferrer" className="flex flex-col items-center justify-center h-32 bg-gray-50 rounded-lg border border-gray-200 hover:bg-gray-100">
      <Icon size={28} className="text-gray-400 mb-1" />
      <span className="text-[11px] text-gray-500 px-2 truncate max-w-full">{a.original_name || 'Document'}</span>
    </a>
  )
}

function CommentThread({ comment, onPin, onReply, onDelete }) {
  const [replyOpen, setReplyOpen] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [sending, setSending] = useState(false)

  const submitReply = async () => {
    if (!replyText.trim()) return
    setSending(true)
    try { await onReply(comment.id, replyText.trim()); setReplyText(''); setReplyOpen(false) }
    finally { setSending(false) }
  }

  return (
    <div className="border border-gray-100 rounded-xl p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-gray-800">
            {comment.commenter_name || 'Unknown'}
            <span className={`ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded ${comment.commenter_type === 'student' ? 'bg-blue-50 text-blue-600' : 'bg-purple-50 text-purple-600'}`}>
              {comment.commenter_type}
            </span>
            {comment.is_pinned && <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded bg-yellow-50 text-yellow-700">Pinned</span>}
          </p>
          <p className="text-sm text-gray-600 mt-0.5">{comment.comment}</p>
          <p className="text-[11px] text-gray-400 mt-1">{fmtDateTime(comment.created_at)}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => setReplyOpen(o => !o)} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700" title="Reply">
            <Send size={13} />
          </button>
          <button onClick={() => onPin(comment)} className="p-1.5 rounded-lg text-gray-400 hover:bg-yellow-50 hover:text-yellow-600" title={comment.is_pinned ? 'Unpin' : 'Pin'}>
            {comment.is_pinned ? <PinOff size={13} /> : <Pin size={13} />}
          </button>
          <button onClick={() => onDelete(comment)} className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600" title="Delete">
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {replyOpen && (
        <div className="flex gap-2 mt-2 pl-2">
          <input className="form-input flex-1 text-sm" placeholder="Write a reply..." value={replyText} onChange={e => setReplyText(e.target.value)} />
          <button onClick={submitReply} disabled={sending} className="btn-primary px-3">{sending ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}</button>
        </div>
      )}

      {comment.replies?.length > 0 && (
        <div className="mt-3 pl-4 border-l-2 border-gray-100 space-y-2">
          {comment.replies.map(r => (
            <div key={r.id} className="flex items-start justify-between gap-2 text-sm">
              <div>
                <p className="font-semibold text-gray-800">
                  {r.commenter_name || 'Unknown'}
                  <span className={`ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded ${r.commenter_type === 'student' ? 'bg-blue-50 text-blue-600' : 'bg-purple-50 text-purple-600'}`}>
                    {r.commenter_type}
                  </span>
                </p>
                <p className="text-gray-600 mt-0.5">{r.comment}</p>
                <p className="text-[11px] text-gray-400 mt-1">{fmtDateTime(r.created_at)}</p>
              </div>
              <button onClick={() => onDelete(r)} className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 shrink-0" title="Delete">
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function NewsfeedDetailModal({ post, onClose, onUpdated }) {
  const { data: likes = [] } = useQuery({
    queryKey: ['newsfeed-likes', post.id],
    queryFn: () => academicsApi.newsfeedLikes(post.id).then(r => r.data),
  })
  const { data: comments = [], refetch: refetchComments } = useQuery({
    queryKey: ['newsfeed-comments', post.id],
    queryFn: () => academicsApi.newsfeedComments(post.id).then(r => r.data),
  })

  const [tab, setTab] = useState('details') // details | likes | comments
  const [newComment, setNewComment] = useState('')
  const [sending, setSending] = useState(false)

  // Draft posts stay fully editable after saving — title/description/status
  // can be changed any time (including flipping draft -> published) via
  // NewsfeedDetailView's PATCH; only targets/attachments are fixed once
  // created (re-picking classes or attachments isn't supported here).
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({ title: post.title, description: post.description, status: post.status })
  const [savingEdit, setSavingEdit] = useState(false)

  const saveEdit = async () => {
    if (!editForm.title.trim()) { toast.error('Title is required'); return }
    setSavingEdit(true)
    try {
      const { data } = await academicsApi.updateNewsfeed(post.id, editForm)
      toast.success('Post updated')
      setEditing(false)
      onUpdated?.(data)
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to update post')
    } finally {
      setSavingEdit(false)
    }
  }

  const sendComment = async () => {
    if (!newComment.trim()) return
    setSending(true)
    try {
      await academicsApi.createNewsfeedComment(post.id, { comment: newComment.trim() })
      setNewComment('')
      refetchComments()
    } catch { toast.error('Failed to post comment') } finally { setSending(false) }
  }

  const onReply = async (parentId, text) => {
    try {
      await academicsApi.createNewsfeedComment(post.id, { comment: text, parent: parentId })
      refetchComments()
    } catch { toast.error('Failed to post reply') }
  }

  const onPin = async (comment) => {
    try {
      await academicsApi.pinNewsfeedComment(comment.id)
      refetchComments()
    } catch { toast.error('Failed to update pin') }
  }

  const onDeleteComment = async (comment) => {
    if (!(await confirmDelete('This comment will be permanently deleted.'))) return
    try {
      await academicsApi.deleteNewsfeedComment(comment.id)
      refetchComments()
    } catch { toast.error('Failed to delete comment') }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-gray-900">{post.title}</h3>
            <span className={post.status === 'published' ? 'badge-green' : 'badge-gray'}>{post.status}</span>
          </div>
          <div className="flex items-center gap-1">
            {!editing && (
              <button onClick={() => { setEditForm({ title: post.title, description: post.description, status: post.status }); setEditing(true); setTab('details') }} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500" title="Edit"><Pencil size={16} /></button>
            )}
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400"><X size={18} /></button>
          </div>
        </div>

        <div className="flex gap-1 px-6 pt-3 border-b border-gray-100">
          {[
            { key: 'details', label: 'Details' },
            { key: 'likes', label: `Likes (${likes.length})` },
            { key: 'comments', label: `Comments (${comments.length})` },
          ].map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-3 py-2 text-sm font-semibold border-b-2 -mb-px ${tab === t.key ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="px-6 py-4 overflow-y-auto flex-1 space-y-4">
          {tab === 'details' && (
            editing ? (
              <div className="space-y-3">
                <div>
                  <label className="form-label">Title *</label>
                  <input className="form-input" value={editForm.title} onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))} />
                </div>
                <div>
                  <label className="form-label">Description</label>
                  <textarea className="form-input" rows={4} value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} />
                </div>
                <div>
                  <label className="form-label">Status</label>
                  <select className="form-select" value={editForm.status} onChange={e => setEditForm(f => ({ ...f, status: e.target.value }))}>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                  <p className="text-xs text-gray-400 mt-1">A draft is only visible here in the Admin Panel — switch to Published to make it visible in the Teacher App / Student App.</p>
                </div>
                <p className="text-xs text-gray-400">Target classes/sections and attachments can't be changed after posting — delete and re-create if those need to change.</p>
                <div className="flex justify-end gap-2 pt-2">
                  <button onClick={() => setEditing(false)} className="btn-secondary">Cancel</button>
                  <button onClick={saveEdit} disabled={savingEdit} className="btn-primary">
                    {savingEdit ? <><RefreshCw size={14} className="animate-spin" /> Saving...</> : <><Save size={14} /> Save</>}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {post.description && <p className="text-sm text-gray-700 whitespace-pre-wrap">{post.description}</p>}
                <div>
                  <p className="text-xs font-semibold text-gray-500 mb-1">Targeted</p>
                  <div className="flex flex-wrap gap-1.5">
                    {post.targets.map(t => (
                      <span key={t.id} className="badge badge-purple">{t.class_display} - {t.section_display}</span>
                    ))}
                  </div>
                </div>
                {post.attachments.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1">Attachments</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {post.attachments.map(a => <AttachmentPreview key={a.id} a={a} />)}
                    </div>
                  </div>
                )}
              </>
            )
          )}

          {tab === 'likes' && (
            likes.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">No likes yet.</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {likes.map(l => (
                  <div key={l.stu_id} className="flex items-center justify-between py-2">
                    <div className="flex items-center gap-2">
                      <Heart size={14} className="text-red-500 fill-red-500" />
                      <span className="text-sm font-medium text-gray-800">{l.student_name}</span>
                      <span className="text-xs text-gray-400">({l.admission_no})</span>
                    </div>
                    <span className="text-xs text-gray-400">{fmtDateTime(l.liked_at)}</span>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'comments' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input className="form-input flex-1 text-sm" placeholder="Add a comment..." value={newComment} onChange={e => setNewComment(e.target.value)} />
                <button onClick={sendComment} disabled={sending} className="btn-primary px-3">{sending ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}</button>
              </div>
              {comments.length === 0 ? (
                <p className="text-sm text-gray-400 py-6 text-center">No comments yet.</p>
              ) : (
                <div className="space-y-2">
                  {comments.map(c => <CommentThread key={c.id} comment={c} onPin={onPin} onReply={onReply} onDelete={onDeleteComment} />)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function NewsfeedList() {
  const [filters, setFilters] = useState({ status: '', search: '' })
  const [viewing, setViewing] = useState(null)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['newsfeed-list', filters],
    queryFn: () => academicsApi.newsfeedList({
      status: filters.status || undefined,
      search: filters.search || undefined,
    }).then(listOf),
  })
  const posts = data || []

  const onDelete = async (post) => {
    if (!(await confirmDelete(`"${post.title}" will be permanently deleted.`))) return
    try { await academicsApi.deleteNewsfeed(post.id); toast.success('Deleted'); refetch() }
    catch { toast.error('Failed to delete') }
  }

  const quickPublish = async (post) => {
    try {
      await academicsApi.updateNewsfeed(post.id, { status: 'published' })
      toast.success('Post published')
      refetch()
    } catch { toast.error('Failed to publish') }
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600"><Newspaper size={20} /></div>
          <div>
            <h1 className="page-title">Newsfeed</h1>
            <p className="page-sub">All posted updates, with likes &amp; comments</p>
          </div>
        </div>
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="form-label">Status</label>
            <select className="form-select" value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
              <option value="">All</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="form-label flex items-center gap-1"><Search size={12} /> Search</label>
            <input className="form-input" placeholder="Title or description..." value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} />
          </div>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Title</th><th>Status</th><th>Classes/Sections</th><th>Created By</th>
              <th>Posted</th><th className="text-center">Students</th><th className="text-center">Likes</th>
              <th className="text-center">Comments</th><th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={9} className="text-center py-6 text-gray-400">Loading...</td></tr>}
            {!isLoading && posts.length === 0 && <tr><td colSpan={9} className="text-center py-6 text-gray-400">No newsfeed posts found.</td></tr>}
            {posts.map(post => (
              <tr key={post.id}>
                <td className="font-medium max-w-[220px] truncate" title={post.title}>{post.title}</td>
                <td><span className={post.status === 'published' ? 'badge-green' : 'badge-gray'}>{post.status}</span></td>
                <td className="max-w-[200px]">
                  <div className="flex flex-wrap gap-1">
                    {post.targets.map(t => <span key={t.id} className="badge badge-purple">{t.class_display}-{t.section_display}</span>)}
                  </div>
                </td>
                <td className="text-sm text-gray-600">{post.sender_name || '—'} <span className="text-xs text-gray-400">({post.sender_type})</span></td>
                <td className="text-xs text-gray-500">{fmtDateTime(post.created_at)}</td>
                <td className="text-center"><span className="badge badge-blue">{post.assigned_count}</span></td>
                <td className="text-center"><span className="badge badge-red">{post.like_count}</span></td>
                <td className="text-center"><span className="badge badge-yellow">{post.comment_count}</span></td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    {post.status === 'draft' && (
                      <button onClick={() => quickPublish(post)} className="p-1.5 rounded-lg text-gray-500 hover:bg-green-50 hover:text-green-700" title="Publish"><UploadCloud size={14} /></button>
                    )}
                    <button onClick={() => setViewing(post)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800" title="View / Edit"><Eye size={14} /></button>
                    <button onClick={() => onDelete(post)} className="p-1.5 hover:bg-red-50 rounded text-red-500" title="Delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {viewing && (
        <NewsfeedDetailModal
          post={viewing}
          onClose={() => setViewing(null)}
          onUpdated={(updated) => { setViewing(updated); refetch() }}
        />
      )}
    </div>
  )
}
