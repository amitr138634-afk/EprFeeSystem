import React, { useEffect, useState, useCallback } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Image,
} from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { teacherApi } from '../api'
import { useAuth } from '../store/auth'

// See HomeworkScreen.js for why this must branch by platform — web needs the
// real browser File object (asset.file), native needs {uri, name, type}.
const toFilePart = (asset) => {
  if (Platform.OS === 'web' && asset.file) return asset.file
  return { uri: asset.uri, name: asset.name, type: asset.mimeType || 'application/octet-stream' }
}
const isImage = (asset) => !!asset?.mimeType?.startsWith('image/')

export default function NewsfeedScreen() {
  const { teacher } = useAuth()
  const notClassTeacher = !teacher?.class_assigned_id || !teacher?.section_assigned_id

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [postStatus, setPostStatus] = useState('published')
  const [files, setFiles] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState(null)
  const [comments, setComments] = useState([])
  const [loadingComments, setLoadingComments] = useState(false)
  const [replyText, setReplyText] = useState({}) // { [commentId]: text }
  const [newComment, setNewComment] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await teacherApi.newsfeedList()
      setPosts(data.results || data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load newsfeed.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (!notClassTeacher) load() }, [load, notClassTeacher])

  const resetForm = () => { setTitle(''); setDescription(''); setPostStatus('published'); setFiles([]) }

  const pickFiles = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: true, copyToCacheDirectory: true })
    if (!res.canceled) setFiles(prev => [...prev, ...(res.assets || [])])
  }
  const removeFile = (idx) => setFiles(prev => prev.filter((_, i) => i !== idx))

  const onSave = async () => {
    setError(''); setSuccess('')
    if (!title.trim()) { setError('Title is required.'); return }

    const form = new FormData()
    form.append('title', title.trim())
    form.append('description', description.trim())
    form.append('status', postStatus)
    files.forEach(f => form.append('attachments', toFilePart(f)))

    setSaving(true)
    try {
      await teacherApi.createNewsfeed(form)
      setSuccess('Newsfeed posted.')
      resetForm()
      load()
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not post newsfeed.')
    } finally {
      setSaving(false)
    }
  }

  const onDelete = (p) => {
    Alert.alert('Delete post', `Delete "${p.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try { await teacherApi.deleteNewsfeed(p.id); load() }
          catch (_) { Alert.alert('Error', 'Could not delete post.') }
        },
      },
    ])
  }

  const toggleExpand = async (p) => {
    if (expandedId === p.id) { setExpandedId(null); return }
    setExpandedId(p.id)
    setLoadingComments(true)
    try {
      const { data } = await teacherApi.newsfeedComments(p.id)
      setComments(data)
    } catch (_) {
      setComments([])
    } finally {
      setLoadingComments(false)
    }
  }

  const refreshComments = async (postId) => {
    const { data } = await teacherApi.newsfeedComments(postId)
    setComments(data)
  }

  const sendComment = async (postId) => {
    if (!newComment.trim()) return
    try {
      await teacherApi.createNewsfeedComment(postId, { comment: newComment.trim() })
      setNewComment('')
      refreshComments(postId)
    } catch (_) { Alert.alert('Error', 'Could not post comment.') }
  }

  const sendReply = async (postId, parentId) => {
    const text = (replyText[parentId] || '').trim()
    if (!text) return
    try {
      await teacherApi.createNewsfeedComment(postId, { comment: text, parent: parentId })
      setReplyText(r => ({ ...r, [parentId]: '' }))
      refreshComments(postId)
    } catch (_) { Alert.alert('Error', 'Could not post reply.') }
  }

  const togglePin = async (postId, commentId) => {
    try {
      await teacherApi.pinNewsfeedComment(commentId)
      refreshComments(postId)
    } catch (_) { Alert.alert('Error', 'Could not update pin.') }
  }

  const deleteComment = (postId, commentId) => {
    Alert.alert('Delete comment', 'Delete this comment?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try { await teacherApi.deleteNewsfeedComment(commentId); refreshComments(postId) }
          catch (_) { Alert.alert('Error', 'Could not delete comment.') }
        },
      },
    ])
  }

  if (notClassTeacher) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Not a Class Teacher</Text>
        <Text style={styles.muted}>You aren't assigned as the Class Teacher of any class-section, so Newsfeed isn't available.</Text>
      </View>
    )
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Newsfeed</Text>
        <Text style={styles.sub}>Post an update — visible to your whole class-section.</Text>

        <View style={styles.fixedRow}>
          <View style={styles.fixedField}>
            <Text style={styles.fixedLabel}>Class</Text>
            <Text style={styles.fixedValue}>{teacher.class_assigned_name}</Text>
          </View>
          <View style={styles.fixedField}>
            <Text style={styles.fixedLabel}>Section</Text>
            <Text style={styles.fixedValue}>{teacher.section_assigned_name}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Title</Text>
          <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="e.g. Sports Day Photos" placeholderTextColor="#9ca3af" />

          <Text style={styles.label}>Description</Text>
          <TextInput style={[styles.input, styles.inputMultiline]} value={description} onChangeText={setDescription} placeholder="Details..." placeholderTextColor="#9ca3af" multiline />

          <View style={styles.rowInline}>
            <TouchableOpacity style={styles.fileButton} onPress={pickFiles}>
              <Text style={styles.fileButtonText}>📎 Attach Photos / Videos / Documents</Text>
            </TouchableOpacity>
          </View>
          {files.length > 0 && (
            <View style={styles.filesGrid}>
              {files.map((f, i) => (
                <View key={i} style={styles.fileChip}>
                  {isImage(f)
                    ? <Image source={{ uri: f.uri }} style={styles.fileThumb} resizeMode="cover" />
                    : <View style={[styles.fileThumb, styles.fileThumbDoc]}><Text style={{ fontSize: 18 }}>📄</Text></View>}
                  <Text style={styles.fileChipName} numberOfLines={1}>{f.name}</Text>
                  <TouchableOpacity onPress={() => removeFile(i)}><Text style={styles.clearFile}>✕</Text></TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <View style={styles.statusRow}>
            {['published', 'draft'].map(s => (
              <TouchableOpacity key={s} style={[styles.statusChip, postStatus === s && styles.statusChipActive]} onPress={() => setPostStatus(s)}>
                <Text style={[styles.statusChipText, postStatus === s && styles.statusChipTextActive]}>{s === 'published' ? 'Published' : 'Draft'}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}
          {!!success && <Text style={styles.success}>{success}</Text>}

          <TouchableOpacity style={[styles.saveButton, saving && { opacity: 0.7 }]} onPress={onSave} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Post</Text>}
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Posts for {teacher.class_assigned_name}-{teacher.section_assigned_name}</Text>
        {loading ? (
          <ActivityIndicator color="#2563eb" />
        ) : posts.length === 0 ? (
          <View style={styles.emptyCard}><Text style={styles.muted}>No posts yet.</Text></View>
        ) : (
          posts.map(p => (
            <View key={p.id} style={styles.postCard}>
              <View style={styles.postTop}>
                <Text style={styles.postTitle}>{p.title}</Text>
                <TouchableOpacity onPress={() => onDelete(p)}><Text style={styles.deleteIcon}>🗑️</Text></TouchableOpacity>
              </View>
              <Text style={styles.postMeta}>{p.status} · 👍 {p.like_count} · 💬 {p.comment_count} · 👥 {p.assigned_count}</Text>
              {!!p.description && <Text style={styles.postDesc}>{p.description}</Text>}
              {p.attachments?.length > 0 && (
                <View style={styles.filesGrid}>
                  {p.attachments.map(a => (
                    a.file_type === 'image'
                      ? <Image key={a.id} source={{ uri: a.file_url }} style={styles.attThumb} resizeMode="cover" />
                      : <View key={a.id} style={[styles.attThumb, styles.fileThumbDoc]}><Text style={{ fontSize: 18 }}>{a.file_type === 'video' ? '🎬' : '📄'}</Text></View>
                  ))}
                </View>
              )}

              <TouchableOpacity onPress={() => toggleExpand(p)}>
                <Text style={styles.commentsToggle}>{expandedId === p.id ? 'Hide comments ▲' : 'View comments ▼'}</Text>
              </TouchableOpacity>

              {expandedId === p.id && (
                <View style={styles.commentsBox}>
                  {loadingComments ? <ActivityIndicator color="#2563eb" /> : comments.length === 0 ? (
                    <Text style={styles.muted}>No comments yet.</Text>
                  ) : comments.map(c => (
                    <View key={c.id} style={styles.commentRow}>
                      <View style={styles.commentTop}>
                        <Text style={styles.commentAuthor}>{c.commenter_name} <Text style={styles.commentType}>({c.commenter_type})</Text>{c.is_pinned ? ' 📌' : ''}</Text>
                        <View style={{ flexDirection: 'row', gap: 12 }}>
                          <TouchableOpacity onPress={() => togglePin(p.id, c.id)}>
                            <Text style={styles.pinText}>{c.is_pinned ? 'Unpin' : 'Pin'}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => deleteComment(p.id, c.id)}>
                            <Text style={styles.deleteIcon}>🗑️</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Text style={styles.commentText}>{c.comment}</Text>
                      {c.replies?.map(r => (
                        <View key={r.id} style={styles.replyRow}>
                          <View style={styles.commentTop}>
                            <Text style={styles.commentAuthor}>{r.commenter_name} <Text style={styles.commentType}>({r.commenter_type})</Text></Text>
                            <TouchableOpacity onPress={() => deleteComment(p.id, r.id)}>
                              <Text style={styles.deleteIcon}>🗑️</Text>
                            </TouchableOpacity>
                          </View>
                          <Text style={styles.commentText}>{r.comment}</Text>
                        </View>
                      ))}
                      <View style={styles.rowInline}>
                        <TextInput
                          style={[styles.input, { flex: 1 }]}
                          placeholder="Reply..."
                          placeholderTextColor="#9ca3af"
                          value={replyText[c.id] || ''}
                          onChangeText={t => setReplyText(r => ({ ...r, [c.id]: t }))}
                        />
                        <TouchableOpacity style={styles.replyBtn} onPress={() => sendReply(p.id, c.id)}>
                          <Text style={styles.replyBtnText}>Send</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                  <View style={styles.rowInline}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="Add a comment..."
                      placeholderTextColor="#9ca3af"
                      value={newComment}
                      onChangeText={setNewComment}
                    />
                    <TouchableOpacity style={styles.replyBtn} onPress={() => sendComment(p.id)}>
                      <Text style={styles.replyBtnText}>Send</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6', padding: 24 },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 14 },
  fixedRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  fixedField: { flex: 1, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#e5e7eb' },
  fixedLabel: { fontSize: 10, color: '#9ca3af', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.3 },
  fixedValue: { fontSize: 15, color: '#111827', fontWeight: '700', marginTop: 2 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 20 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 6, marginTop: 12 },
  muted: { fontSize: 13, color: '#9ca3af' },
  error: { color: '#dc2626', fontSize: 13, marginTop: 10 },
  success: { color: '#16a34a', fontSize: 13, marginTop: 10, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: '#111827', backgroundColor: '#fff' },
  inputMultiline: { minHeight: 70, textAlignVertical: 'top' },
  rowInline: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  fileButton: { flex: 1, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#f9fafb' },
  fileButtonText: { fontSize: 12, color: '#374151', fontWeight: '600' },
  filesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  fileChip: { width: 84, alignItems: 'center' },
  fileThumb: { width: 64, height: 64, borderRadius: 10, backgroundColor: '#f3f4f6' },
  fileThumbDoc: { alignItems: 'center', justifyContent: 'center' },
  fileChipName: { fontSize: 10, color: '#6b7280', marginTop: 2, maxWidth: 80 },
  attThumb: { width: 72, height: 72, borderRadius: 10, backgroundColor: '#f3f4f6' },
  clearFile: { color: '#dc2626', fontSize: 13, fontWeight: '800', marginTop: 2 },
  statusRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  statusChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#f9fafb' },
  statusChipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  statusChipText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  statusChipTextActive: { color: '#fff' },
  saveButton: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  saveButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#111827', marginBottom: 10 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#111827', marginBottom: 6 },
  postCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  postTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  postTitle: { fontSize: 14, fontWeight: '700', color: '#111827', flex: 1, marginRight: 8 },
  deleteIcon: { fontSize: 14 },
  postMeta: { fontSize: 11, color: '#9ca3af', marginTop: 4 },
  postDesc: { fontSize: 13, color: '#374151', marginTop: 8 },
  commentsToggle: { fontSize: 12, color: '#2563eb', fontWeight: '700', marginTop: 10 },
  commentsBox: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  commentRow: { marginBottom: 10, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#f9fafb' },
  commentTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  commentAuthor: { fontSize: 12, fontWeight: '700', color: '#111827' },
  commentType: { fontSize: 10, fontWeight: '600', color: '#9ca3af' },
  commentText: { fontSize: 13, color: '#374151', marginTop: 2 },
  pinText: { fontSize: 11, fontWeight: '700', color: '#d97706' },
  replyRow: { marginLeft: 14, marginTop: 6, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: '#f3f4f6' },
  replyBtn: { backgroundColor: '#2563eb', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  replyBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
})
