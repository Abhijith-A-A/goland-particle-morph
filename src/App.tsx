import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { ArrowDown, Check, X } from 'lucide-react'
import { ParticleRoomMorph, type RoomSpec } from './components/ParticleRoomMorph'

const ROOMS: RoomSpec[] = [
  {
    id: 'bowling',
    label: 'Bowling',
    title: 'Daylight Bowling & Bar',
    subtitle: 'Maple lanes, cognac booths, hillside windows.',
    image: './images/bowling-lanes.jpg',
    duration: '60 min',
    price: '$14',
  },
  {
    id: 'vr',
    label: 'VR Arena',
    title: 'GO.Land VR Arena',
    subtitle: 'Untethered free-roam play in the main hall.',
    image: './images/vr-arena.jpg',
    duration: '30 min',
    price: '$18',
  },
  {
    id: 'saloon',
    label: 'Laser Tag',
    title: 'Western Saloon Laser Tag',
    subtitle: 'Two-story timber frontier built for squads.',
    image: './images/saloon-laser-tag.jpg',
    duration: '25 min',
    price: '$15',
  },
  {
    id: 'events',
    label: 'Mezzanine',
    title: 'Upstairs Event Mezzanine',
    subtitle: 'Birthdays and team socials above the lanes.',
    image: './images/events-mezzanine.jpg',
    duration: '2.5 hrs',
    price: 'From $390',
  },
]

export function App() {
  const progressRef = useRef(0)
  const [activeIdx, setActiveIdx] = useState(0)
  const [reserveOpen, setReserveOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [savedRef, setSavedRef] = useState<string | null>(null)
  const [error, setError] = useState('')

  // Map vertical scroll cleanly across 0 .. ROOMS.length - 1
  useEffect(() => {
    const update = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const norm = Math.max(0, Math.min(1, window.scrollY / maxScroll))
      progressRef.current = norm * (ROOMS.length - 1)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  const handleActiveChange = useCallback((idx: number) => {
    setActiveIdx(idx)
  }, [])

  const jumpToRoom = (idx: number) => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    const targetY = (idx / (ROOMS.length - 1)) * maxScroll
    window.scrollTo({ top: targetY, behavior: 'smooth' })
  }

  const room = ROOMS[activeIdx]

  const submitReserve = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Enter your name.')
    if (!email.includes('@')) return setError('Enter a valid email.')
    setError('')
    setSavedRef(`GL-${Math.floor(1000 + Math.random() * 9000)}`)
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative bg-[#FAF9F6] text-[#1C1C1A]">
        {/* Fixed full-screen particle canvas — wide empty margins around centered room */}
        <ParticleRoomMorph
          rooms={ROOMS}
          progressRef={progressRef}
          onActiveChange={handleActiveChange}
        />

        {/* Minimal top header */}
        <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex justify-center px-6 pt-5">
          <div className="frosted-pill pointer-events-auto flex h-[50px] w-full max-w-[920px] items-center justify-between rounded-full px-5">
            <a
              href="#top"
              translate="no"
              onClick={(e) => {
                e.preventDefault()
                jumpToRoom(0)
              }}
              className="font-display text-[17px] font-extrabold tracking-[-0.03em] text-[#1C1C1A]"
            >
              GO.Land
            </a>
            <span className="hidden text-[12.5px] font-medium text-[#5F5C55] sm:inline">
              Scroll past 70% to break room into particles
            </span>
            <button
              type="button"
              onClick={() => {
                setSavedRef(null)
                setError('')
                setReserveOpen(true)
              }}
              className="rounded-full bg-[#233D30] px-4 py-1.5 text-[13px] font-semibold text-[#F7F5F0] transition-transform active:scale-95 hover:bg-[#192C23]"
            >
              Reserve
            </button>
          </div>
        </header>

        {/* Scroll runway giving generous morph dwell between every room */}
        <div
          id="top"
          aria-label="Scroll through GO.Land rooms"
          className="relative z-0"
          style={{ height: `${ROOMS.length * 145}vh` }}
        />

        {/* Minimal floating bottom HUD centered under the living room */}
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex flex-col items-center gap-3 px-5">
          <div className="frosted-pill pointer-events-auto flex w-full max-w-[560px] flex-col items-center rounded-[24px] px-5 py-4 text-center sm:px-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={room.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
              >
                <h1 className="font-display text-[19px] font-bold tracking-[-0.025em] text-[#1C1C1A] sm:text-[22px]">
                  {room.title}
                </h1>
                <p className="mt-0.5 text-[13.5px] text-[#5F5C55]">
                  {room.subtitle} <span className="font-medium text-[#233D30]">· {room.price}</span> · {room.duration}
                </p>
              </motion.div>
            </AnimatePresence>

            {/* Clickable room chapter pills */}
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
              {ROOMS.map((rm, idx) => {
                const active = idx === activeIdx
                return (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => jumpToRoom(idx)}
                    aria-current={active ? 'step' : undefined}
                    className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#233D30] text-[#F7F5F0]'
                        : 'text-[#5F5C55] hover:bg-black/5 hover:text-[#1C1C1A]'
                    }`}
                  >
                    {rm.label}
                  </button>
                )
              })}
            </div>
          </div>

          {activeIdx < ROOMS.length - 1 && (
            <button
              type="button"
              onClick={() => jumpToRoom(activeIdx + 1)}
              className="pointer-events-auto inline-flex items-center gap-1 text-[12px] font-medium text-[#5F5C55] transition-colors hover:text-[#1C1C1A]"
            >
              <span>Next room</span>
              <ArrowDown size={13} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Minimal frosted reservation dialog */}
        <AnimatePresence>
          {reserveOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setReserveOpen(false)}
                className="fixed inset-0 bg-black/25 backdrop-blur-sm"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                className="frosted-pill relative z-10 w-full max-w-[400px] rounded-[26px] p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display text-[20px] font-bold text-[#1C1C1A]">
                      Reserve {room.label}
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[#5F5C55]">
                      Pay at the lodge desk on arrival.
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => setReserveOpen(false)}
                    className="rounded-full p-1.5 text-[#5F5C55] hover:bg-black/5"
                  >
                    <X size={16} />
                  </button>
                </div>

                {savedRef ? (
                  <div className="py-7 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#233D30] text-white">
                      <Check size={18} />
                    </div>
                    <p className="mt-3 font-display text-[18px] font-bold">Hold saved · {savedRef}</p>
                    <button
                      type="button"
                      onClick={() => setReserveOpen(false)}
                      className="mt-5 w-full rounded-full bg-[#233D30] py-2.5 text-[14px] font-semibold text-white"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <form onSubmit={submitReserve} className="mt-5 space-y-3" noValidate>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Name"
                      aria-label="Name"
                      className="w-full rounded-xl border border-black/12 bg-white px-4 py-2.5 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#233D30]"
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email"
                      aria-label="Email"
                      className="w-full rounded-xl border border-black/12 bg-white px-4 py-2.5 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#233D30]"
                    />
                    {error && <p role="alert" className="text-[12.5px] text-[#9A3412]">{error}</p>}
                    <button
                      type="submit"
                      className="w-full rounded-full bg-[#233D30] py-2.5 text-[14px] font-semibold text-white hover:bg-[#192C23]"
                    >
                      Hold Spot
                    </button>
                  </form>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

export default App
