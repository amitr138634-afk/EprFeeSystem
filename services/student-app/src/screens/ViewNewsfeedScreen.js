import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Image, Linking, TouchableOpacity, TextInput, Alert } from 'react-native'
import { studentAcademicsApi } from '../adminApi'
import { useAuth } from '../store/auth'

const fmtDate = (d) => {
  if (!d) return '—'
  const dt = new Date(d)
  return isNaN(dt) ? d : dt.toLocaleString()
}

// View-only feed + like/comment — newsfeed is posted from the Admin Panel or
// Teacher App to one or more class-sections; the backend filters straight
// off the logged-in student's own stu_id (NewsfeedStudent fan-out), no
// class/section matching here, same convention as ViewHomeworkScreen.
export default function ViewNewsfeedScreen() {
  const { student } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState(null)
  const [comments, setComments] = useState([])
  const [loadingComments, setLoadingComments] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [sendingComment, setSendingComment] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentAcademicsApi.myNewsfeed()
      setItems(data.results || data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load newsfeed.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const onToggleLike = async (post) => {
    // Optimistic update — the app never gets stuck on a slow network before
    // showing the tap registered.
    setItems(prev => prev.map(p => p.id === post.id
      ? { ...p, is_liked_by_me: !p.is_liked_by_me, like_count: p.like_count + (p.is_liked_by_me ? -1 : 1) }
      : p))
    try {
      const { data } = await studentAcademicsApi.toggleNewsfeedLike(post.id)
      setItems(prev => prev.map(p => p.id === post.id ? { ...p, is_liked_by_me: data.liked, like_count: data.like_count } : p))
    } catch (_) {
      // revert on failure
      setItems(prev => prev.map(p => p.id === post.id
        ? { ...p, is_liked_by_me: post.is_liked_by_me, like_count: post.like_count }
        : p))
    }
  }

  const toggleComments = async (post) => {
    if (expandedId === post.id) { setExpandedId(null); return }
    setExpandedId(post.id)
    setLoadingComments(true)
    try {
      const { data } = await studentAcademicsApi.newsfeedComments(post.id)
      setComments(data)
    } catch (_) {
      setComments([])
    } finally {
      setLoadingComments(false)
    }
  }

  const sendComment = async (postId) => {
    if (!newComment.trim()) return
    setSendingComment(true)
    try {
      await studentAcademicsApi.createNewsfeedComment(postId, { comment: newComment.trim() })
      setNewComment('')
      const { data } = await studentAcademicsApi.newsfeedComments(postId)
      setComments(data)
      setItems(prev => prev.map(p => p.id === postId ? { ...p, comment_count: p.comment_count + 1 } : p))
    } catch (_) {
      // silently ignore — comment box stays filled so the student can retry
    } finally {
      setSendingComment(false)
    }
  }

  const deleteComment = (postId, commentId) => {
    Alert.alert('Delete comment', 'Delete this comment?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await studentAcademicsApi.deleteNewsfeedComment(commentId)
            const { data } = await studentAcademicsApi.newsfeedComments(postId)
            setComments(data)
            setItems(prev => prev.map(p => p.id === postId ? { ...p, comment_count: Math.max(0, p.comment_count - 1) } : p))
          } catch (_) { Alert.alert('Error', 'Could not delete comment.') }
        },
      },
    ])
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Newsfeed</Text>
      <Text style={styles.sub}>Updates posted for your class</Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {items.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No posts yet.</Text></View>
      ) : (
        items.map(p => (
          <View key={p.id} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.title}>{p.title}</Text>
              <Text style={styles.date}>{fmtDate(p.created_at)}</Text>
            </View>
            <Text style={styles.sender}>{p.sender_name || 'School'}</Text>
            {!!p.description && <Text style={styles.desc}>{p.description}</Text>}

            {p.attachments?.map(a => {
              if (a.file_type === 'image') {
                return <Image key={a.id} source={{ uri: a.file_url }} style={styles.attImage} resizeMode="cover" />
              }
              return (
                <TouchableOpacity key={a.id} onPress={() => Linking.openURL(a.file_url)} style={styles.attLink}>
                  <Text style={styles.link}>{a.file_type === 'video' ? '🎬 Play video' : '📎'} {a.original_name || 'Attachment'}</Text>
                </TouchableOpacity>
              )
            })}

            <View style={styles.actionsRow}>
              <TouchableOpacity style={styles.actionBtn} onPress={() => onToggleLike(p)}>
                <Text style={[styles.actionText, p.is_liked_by_me && styles.actionTextActive]}>
                  {p.is_liked_by_me ? '❤️' : '🤍'} {p.like_count}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={() => toggleComments(p)}>
                <Text style={styles.actionText}>💬 {p.comment_count}</Text>
              </TouchableOpacity>
            </View>

            {expandedId === p.id && (
              <View style={styles.commentsBox}>
                {loadingComments ? <ActivityIndicator color="#16a34a" /> : comments.length === 0 ? (
                  <Text style={styles.muted}>No comments yet.</Text>
                ) : comments.map(c => {
                  const mine = c.commenter_type === 'student' && c.commenter_id === student?.id
                  return (
                    <View key={c.id} style={styles.commentRow}>
                      <View style={styles.commentTop}>
                        <Text style={styles.commentAuthor}>
                          {c.commenter_name} <Text style={styles.commentType}>({c.commenter_type})</Text>{c.is_pinned ? ' 📌' : ''}
                        </Text>
                        {mine && (
                          <TouchableOpacity onPress={() => deleteComment(p.id, c.id)}>
                            <Text style={styles.deleteIcon}>🗑️</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                      <Text style={styles.commentText}>{c.comment}</Text>
                      {c.replies?.map(r => {
                        const replyMine = r.commenter_type === 'student' && r.commenter_id === student?.id
                        return (
                          <View key={r.id} style={styles.replyRow}>
                            <View style={styles.commentTop}>
                              <Text style={styles.commentAuthor}>{r.commenter_name} <Text style={styles.commentType}>({r.commenter_type})</Text></Text>
                              {replyMine && (
                                <TouchableOpacity onPress={() => deleteComment(p.id, r.id)}>
                                  <Text style={styles.deleteIcon}>🗑️</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                            <Text style={styles.commentText}>{r.comment}</Text>
                          </View>
                        )
                      })}
                    </View>
                  )
                })}
                <View style={styles.commentInputRow}>
                  <TextInput
                    style={styles.commentInput}
                    placeholder="Add a comment..."
                    placeholderTextColor="#9ca3af"
                    value={newComment}
                    onChangeText={setNewComment}
                  />
                  <TouchableOpacity style={styles.sendBtn} onPress={() => sendComment(p.id)} disabled={sendingComment}>
                    <Text style={styles.sendBtnText}>{sendingComment ? '...' : 'Send'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        ))
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  error: { color: '#dc2626', fontSize: 13, marginBottom: 10 },
  muted: { fontSize: 13, color: '#9ca3af' },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  title: { fontSize: 15, fontWeight: '700', color: '#111827', flex: 1, marginRight: 8 },
  date: { fontSize: 10, color: '#9ca3af' },
  sender: { fontSize: 11, color: '#16a34a', fontWeight: '600', marginTop: 2 },
  desc: { fontSize: 13, color: '#374151', marginTop: 8 },
  attImage: { width: '100%', height: 180, borderRadius: 10, marginTop: 10, backgroundColor: '#f3f4f6' },
  attLink: { marginTop: 8 },
  link: { fontSize: 12, color: '#2563eb' },
  actionsRow: { flexDirection: 'row', gap: 20, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  actionBtn: { flexDirection: 'row', alignItems: 'center' },
  actionText: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
  actionTextActive: { color: '#dc2626' },
  commentsBox: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  commentRow: { marginBottom: 10 },
  commentTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  commentAuthor: { fontSize: 12, fontWeight: '700', color: '#111827' },
  commentType: { fontSize: 10, fontWeight: '600', color: '#9ca3af' },
  deleteIcon: { fontSize: 13 },
  commentText: { fontSize: 13, color: '#374151', marginTop: 2 },
  replyRow: { marginLeft: 14, marginTop: 6, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: '#f3f4f6' },
  commentInputRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  commentInput: { flex: 1, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: '#111827', backgroundColor: '#fff' },
  sendBtn: { backgroundColor: '#16a34a', borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center' },
  sendBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
})
