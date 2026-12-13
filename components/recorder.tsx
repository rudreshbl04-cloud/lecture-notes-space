'use client'

import { useEffect, useRef, useState } from 'react'
import { AudioLines, Mic, Pause, Play, RotateCcw, Square } from 'lucide-react'
import { Waveform } from '@/components/waveform'
import { formatTimestamp } from '@/lib/utils'

type RecorderProps = {
  onUse: (file: File, meta?: { duration?: number; transcriptHint?: string }) => void
}

type RecordingState = 'idle' | 'recording' | 'paused' | 'ready' | 'error'

type SpeechRecognitionInstance = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: (() => void) | null
  start: () => void
  stop: () => void
}

function chooseMimeType() {
  if (typeof MediaRecorder === 'undefined') return ''
  const candidates = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? ''
}

function fileExtension(mime: string) {
  const normalized = mime.toLowerCase()
  if (normalized.includes('webm')) return 'webm'
  if (normalized.includes('mp4')) return 'm4a'
  if (normalized.includes('ogg')) return 'ogg'
  return null
}

function getRecorderState(recorder: MediaRecorder) {
  return recorder.state
}

export function Recorder({ onUse }: RecorderProps) {
  const [state, setState] = useState<RecordingState>('idle')
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const [mime, setMime] = useState('')
  const [liveTranscript, setLiveTranscript] = useState('')

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const mountedRef = useRef(true)
  const audioContextRef = useRef<AudioContext | null>(null)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const audioRef = useRef<HTMLAudioElement>(null)
  const objectUrlRef = useRef<string | null>(null)

  useEffect(() => {
    if (state !== 'recording') return
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [state])

  useEffect(
    () => () => {
      mountedRef.current = false
      try { recognitionRef.current?.stop() } catch { /* ignore */ }
      streamRef.current?.getTracks().forEach((track) => track.stop())
      if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop()
      void audioContextRef.current?.close()
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    },
    [],
  )

  const releaseMicrophone = () => {
    try { recognitionRef.current?.stop() } catch { /* ignore */ }
    recognitionRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setAnalyser(null)
    const context = audioContextRef.current
    audioContextRef.current = null
    if (context && context.state !== 'closed') void context.close()
  }

  const startSpeechCapture = () => {
    try {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance
      }
      const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition
      if (!Ctor) return
      const recognition = new Ctor()
      recognition.continuous = true
      recognition.interimResults = false
      recognition.onresult = (event) => {
        const finals: string[] = []
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i]
          if (result.isFinal && result[0]?.transcript) {
            finals.push(result[0].transcript.trim())
          }
        }
        if (finals.length > 0 && mountedRef.current) {
          setLiveTranscript((prev) => `${prev} ${finals.join(' ')}`.trim())
        }
      }
      recognition.onerror = () => { /* optional captioning; ignore unsupported environments */ }
      recognition.start()
      recognitionRef.current = recognition
    } catch {
      // SpeechRecognition is progressive enhancement only
    }
  }

  const start = async () => {
    setError('')
    setLiveTranscript('')
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setState('error')
      setError('This browser does not support microphone recording. Upload an audio file instead.')
      return
    }
    const selectedMime = chooseMimeType()
    if (!selectedMime) {
      setState('error')
      setError('No supported WebM, MP4, or Ogg recording format was found. Upload an audio file instead.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const context = new AudioContext()
      audioContextRef.current = context
      const source = context.createMediaStreamSource(stream)
      const meter = context.createAnalyser()
      meter.fftSize = 128
      source.connect(meter)
      setAnalyser(meter)
      const recorder = new MediaRecorder(stream, { mimeType: selectedMime })
      recorderRef.current = recorder
      chunksRef.current = []
      setMime(selectedMime)
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onerror = () => {
        setError('The recording was interrupted. Try again or upload an audio file.')
        setState('error')
        releaseMicrophone()
      }
      recorder.onstop = () => {
        const audio = new Blob(chunksRef.current, { type: recorder.mimeType || selectedMime })
        releaseMicrophone()
        if (!mountedRef.current) return
        if (audio.size === 0) {
          setError('No audio was captured. Check your microphone and record again.')
          setState('error')
          return
        }
        setBlob(audio)
        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = URL.createObjectURL(audio)
        setState('ready')
      }
      setSeconds(0)
      recorder.start(250)
      startSpeechCapture()
      setState('recording')
    } catch (reason) {
      releaseMicrophone()
      setState('error')
      const denied = reason instanceof DOMException && (reason.name === 'NotAllowedError' || reason.name === 'SecurityError')
      setError(
        denied
          ? 'Microphone access was denied. Allow microphone access in your browser, or upload an audio file instead.'
          : 'The microphone could not be started. Check that it is connected and try again.',
      )
    }
  }

  const pause = () => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state !== 'recording') return
    try {
      recorder.pause()
      if (getRecorderState(recorder) === 'paused') {
        try { recognitionRef.current?.stop() } catch { /* ignore */ }
        setState('paused')
      }
    } catch {
      setError('The recording could not be paused. Stop and try recording again.')
    }
  }

  const resume = () => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state !== 'paused') return
    try {
      recorder.resume()
      if (getRecorderState(recorder) === 'recording') {
        startSpeechCapture()
        setState('recording')
      }
    } catch {
      if (getRecorderState(recorder) === 'inactive') return
      setError('The recording could not be resumed. Stop and try recording again.')
    }
  }

  const stop = () => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }

  const reset = () => {
    if (audioRef.current) audioRef.current.pause()
    setBlob(null)
    setSeconds(0)
    setError('')
    setLiveTranscript('')
    setState('idle')
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    objectUrlRef.current = null
  }

  const useRecording = () => {
    if (!blob) return
    const detectedMime = blob.type || mime
    const extension = fileExtension(detectedMime)
    if (!extension) {
      setState('error')
      setError(`Unsupported recording format: ${detectedMime || 'unknown'}. Record again or upload an audio file.`)
      return
    }
    const stamp = new Date().toISOString().slice(0, 10)
    onUse(new File([blob], `class-recording-${stamp}.${extension}`, { type: detectedMime, lastModified: Date.now() }), {
      duration: Math.max(1, seconds),
      transcriptHint: liveTranscript.trim() || undefined,
    })
  }

  return (
    <section className="recorder-panel" aria-label="Audio recorder">
      <div className="recorder-orbit">
        <button
          type="button"
          className={`record-button ${state === 'recording' ? 'record-button-active recording-pulse' : ''}`}
          aria-label={state === 'recording' ? 'Stop recording' : 'Start recording'}
          onClick={state === 'idle' || state === 'error' ? start : state === 'recording' ? stop : undefined}
          disabled={state === 'paused' || state === 'ready'}
        >
          {state === 'recording' ? <Square size={19} fill="currentColor" aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}
        </button>
      </div>
      <div className="recorder-copy">
        <div className="eyebrow">
          {state === 'recording'
            ? 'Recording in progress'
            : state === 'paused'
              ? 'Recording paused'
              : state === 'ready'
                ? 'Recording ready'
                : 'Record a lecture'}
        </div>
        <div className="recorder-timer" aria-live="polite">
          {formatTimestamp(seconds)}
        </div>
        <p>For classes over 20 min, record on your phone and upload.</p>
      </div>
      <div className="waveform-wrap" style={{ ['--wave-color' as string]: state === 'recording' ? 'var(--danger)' : 'var(--primary)' }}>
        <Waveform analyser={analyser} active={state === 'recording'} />
        <AudioLines size={15} aria-hidden="true" className="waveform-icon" />
      </div>
      {liveTranscript && (
        <p className="live-caption-preview" aria-live="polite">
          Captured speech: “{liveTranscript.slice(-140)}”
        </p>
      )}
      <div className="recorder-controls">
        {state === 'recording' && (
          <button type="button" className="soft-button" onClick={pause}>
            <Pause size={15} aria-hidden="true" />
            Pause
          </button>
        )}
        {state === 'paused' && (
          <>
            <button type="button" className="soft-button" onClick={resume}>
              <Play size={15} aria-hidden="true" />
              Resume
            </button>
            <button type="button" className="soft-button" onClick={stop}>
              <Square size={14} aria-hidden="true" />
              Stop
            </button>
          </>
        )}
        {state === 'ready' && (
          <>
            <audio ref={audioRef} controls src={objectUrlRef.current ?? undefined} className="audio-preview" aria-label="Recording playback preview" />
            <button type="button" className="soft-button" onClick={reset}>
              <RotateCcw size={15} aria-hidden="true" />
              Record again
            </button>
            <button type="button" className="soft-button primary-button" onClick={useRecording}>
              Use this recording
            </button>
          </>
        )}
      </div>
      <p className="recorder-notice">Browser recording depends on microphone permissions and device limits.</p>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
