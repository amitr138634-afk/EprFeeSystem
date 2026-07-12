import { useEffect, useRef, useState } from 'react'
import { Camera, RefreshCw, X, Video } from 'lucide-react'

/**
 * Webcam photo capture.
 *  - `value`   : current photo (a base64 data URL from a fresh capture, OR an
 *                existing image URL when editing). Falsy = no photo yet.
 *  - `onChange`: called with the captured data URL, or '' when cleared.
 */
export default function WebcamCapture({ value, onChange, label = 'Photo' }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [live, setLive] = useState(false)
  const [error, setError] = useState('')

  const stop = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    setLive(false)
  }

  // Always stop the camera when the component unmounts.
  useEffect(() => () => stop(), [])

  const start = async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera not supported in this browser.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      streamRef.current = stream
      setLive(true)
      // videoRef is rendered once `live` is true; assign on next tick.
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => {})
        }
      })
    } catch (e) {
      setError('Camera access denied or unavailable.')
    }
  }

  const capture = () => {
    const video = videoRef.current
    if (!video) return
    const w = video.videoWidth || 480
    const h = video.videoHeight || 360
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d').drawImage(video, 0, 0, w, h)
    onChange(canvas.toDataURL('image/jpeg', 0.8))
    stop()
  }

  const clear = () => { onChange(''); setError('') }

  return (
    <div>
      <label className="form-label flex items-center gap-1"><Camera size={12} /> {label}</label>

      {/* Captured / existing photo */}
      {value && !live && (
        <div className="relative inline-block">
          <img src={value} alt="capture" className="w-48 h-36 object-cover rounded-xl border border-gray-200" />
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={start} className="btn-secondary text-xs py-1.5">
              <RefreshCw size={13} /> Retake
            </button>
            <button type="button" onClick={clear} className="btn-secondary text-xs py-1.5">
              <X size={13} /> Remove
            </button>
          </div>
        </div>
      )}

      {/* Live camera preview */}
      {live && (
        <div className="inline-block">
          <video ref={videoRef} autoPlay playsInline muted
            className="w-48 h-36 object-cover rounded-xl border border-gray-200 bg-black" />
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={capture} className="btn-primary text-xs py-1.5">
              <Camera size={13} /> Capture
            </button>
            <button type="button" onClick={stop} className="btn-secondary text-xs py-1.5">
              <X size={13} /> Cancel
            </button>
          </div>
        </div>
      )}

      {/* Idle placeholder */}
      {!value && !live && (
        <div>
          <div className="w-48 h-36 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 flex flex-col items-center justify-center text-gray-400">
            <Video size={26} />
            <span className="text-xs mt-1">No photo</span>
          </div>
          <button type="button" onClick={start} className="btn-secondary text-xs py-1.5 mt-2">
            <Camera size={13} /> Open Camera
          </button>
        </div>
      )}

      {!!error && <p className="text-xs text-red-500 mt-2">{error}</p>}
    </div>
  )
}
