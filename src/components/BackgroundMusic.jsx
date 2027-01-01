import { useEffect, useRef, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Volume2, VolumeX } from 'lucide-react'
import { cn } from '@/lib/utils'

// Música de fondo del sitio. Montado en App.jsx por fuera de <Routes>,
// así no se corta al navegar entre páginas.
// - Arranca en silencio y se activa al primer clic del visitante (los navegadores
//   bloquean el autoplay con sonido hasta que hay un gesto del usuario).
// - Recuerda si el usuario la apagó (localStorage) y respeta esa elección.
// - Reproduce los 3 tracks en secuencia, en loop infinito.

const TRACKS = [
  '/music/01-shiva-invocation.mp3',
  '/music/02-tribal-ritual.mp3',
  '/music/03-shaman-chant.mp3',
]

const VOLUME = 0.25
const MUTED_KEY = 'ge_music_muted'

export default function BackgroundMusic() {
  const audioRef = useRef(null)
  const trackIndexRef = useRef(0)
  // Si el usuario ya apagó la música en una visita anterior, arranca apagada.
  const [playing, setPlaying] = useState(false)

  // Crea el elemento de audio una sola vez.
  if (audioRef.current === null && typeof Audio !== 'undefined') {
    const audio = new Audio(TRACKS[0])
    audio.volume = VOLUME
    audio.preload = 'none'
    audioRef.current = audio
  }

  // Al terminar un track, pasa al siguiente (loop sobre los 3).
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const handleEnded = () => {
      trackIndexRef.current = (trackIndexRef.current + 1) % TRACKS.length
      audio.src = TRACKS[trackIndexRef.current]
      audio.play().catch(() => {})
    }
    audio.addEventListener('ended', handleEnded)
    return () => audio.removeEventListener('ended', handleEnded)
  }, [])

  const start = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.play().then(() => {
      setPlaying(true)
      localStorage.setItem(MUTED_KEY, 'false')
    }).catch(() => {})
  }, [])

  const stop = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.pause()
    setPlaying(false)
    localStorage.setItem(MUTED_KEY, 'true')
  }, [])

  // Arranque automático al primer clic, salvo que el usuario la haya apagado antes.
  useEffect(() => {
    if (localStorage.getItem(MUTED_KEY) === 'true') return
    const onFirstGesture = () => {
      start()
      cleanup()
    }
    const cleanup = () => {
      document.removeEventListener('click', onFirstGesture)
      document.removeEventListener('touchstart', onFirstGesture)
      document.removeEventListener('keydown', onFirstGesture)
    }
    document.addEventListener('click', onFirstGesture)
    document.addEventListener('touchstart', onFirstGesture)
    document.addEventListener('keydown', onFirstGesture)
    return cleanup
  }, [start])

  const toggle = () => (playing ? stop() : start())

  return (
    <motion.button
      type="button"
      onClick={toggle}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.6, duration: 0.4 }}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.92 }}
      aria-label={playing ? 'Silenciar música de fondo' : 'Activar música de fondo'}
      title={playing ? 'Silenciar música' : 'Activar música'}
      className={cn(
        'fixed bottom-5 right-5 z-[60] flex h-11 w-11 items-center justify-center',
        'rounded-full shadow-lg ring-1 ring-black/5 backdrop-blur',
        'transition-colors',
        playing
          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
          : 'bg-white/90 text-emerald-700 hover:bg-white'
      )}
    >
      {playing ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
    </motion.button>
  )
}
