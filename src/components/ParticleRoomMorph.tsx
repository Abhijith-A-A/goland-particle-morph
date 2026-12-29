import { useEffect, useRef, useState } from 'react'

export interface RoomSpec {
  id: string
  label: string
  title: string
  subtitle: string
  image: string
  duration: string
  price: string
}

interface ParticleRoomMorphProps {
  rooms: RoomSpec[]
  /** 0 .. rooms.length - 1 continuously mapped from scroll */
  progressRef: React.MutableRefObject<number>
  /** Notify parent when active room index snaps/changes */
  onActiveChange: (index: number) => void
}

interface RoomPixels {
  r: Uint8Array
  g: Uint8Array
  b: Uint8Array
  img: HTMLImageElement
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function ParticleRoomMorph({
  rooms,
  progressRef,
  onActiveChange,
}: ParticleRoomMorphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const activeIdxRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    let rafId = 0

    const isMobile = window.innerWidth < 768
    const COLS = isMobile ? 76 : 112
    const ROWS = isMobile ? 44 : 64
    const COUNT = COLS * ROWS

    // Precompute deterministic organic swirl seeds per particle
    const rng = mulberry32(2026)
    const swirlX = new Float32Array(COUNT)
    const swirlY = new Float32Array(COUNT)
    const swirlZ = new Float32Array(COUNT)
    const phase = new Float32Array(COUNT)
    const sizeJitter = new Float32Array(COUNT)
    const delaySeed = new Float32Array(COUNT)
    // Shuffle destination mapping between rooms so particles fly across the whole frame
    const shuffleIdx = new Uint16Array(COUNT)

    for (let i = 0; i < COUNT; i++) {
      const ang = rng() * Math.PI * 2
      const rad = 0.25 + rng() * 0.95
      swirlX[i] = Math.cos(ang) * rad
      swirlY[i] = Math.sin(ang) * rad - 0.15 // slight upward wind drift
      swirlZ[i] = (rng() - 0.5) * 2
      phase[i] = rng() * Math.PI * 2
      sizeJitter[i] = 0.72 + rng() * 0.68
      delaySeed[i] = rng() * 0.36
      shuffleIdx[i] = i
    }
    // Fisher-Yates shuffle for dramatic swirling cross-flight between rooms
    for (let i = COUNT - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      const tmp = shuffleIdx[i]
      shuffleIdx[i] = shuffleIdx[j]
      shuffleIdx[j] = tmp
    }

    const pointer = { x: -9999, y: -9999, active: false }
    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.active = true
    }
    const onLeave = () => {
      pointer.active = false
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerleave', onLeave)

    const sampleRoom = (src: string): Promise<RoomPixels> =>
      new Promise((resolve, reject) => {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
          const off = document.createElement('canvas')
          off.width = COLS
          off.height = ROWS
          const octx = off.getContext('2d')!
          // Center-crop image into 16:9 canvas grid
          const targetRatio = COLS / ROWS
          const imgRatio = img.naturalWidth / img.naturalHeight
          let sx = 0
          let sy = 0
          let sw = img.naturalWidth
          let sh = img.naturalHeight
          if (imgRatio > targetRatio) {
            sw = sh * targetRatio
            sx = (img.naturalWidth - sw) / 2
          } else {
            sh = sw / targetRatio
            sy = (img.naturalHeight - sh) / 2
          }
          octx.drawImage(img, sx, sy, sw, sh, 0, 0, COLS, ROWS)
          const data = octx.getImageData(0, 0, COLS, ROWS).data
          const r = new Uint8Array(COUNT)
          const g = new Uint8Array(COUNT)
          const b = new Uint8Array(COUNT)
          for (let i = 0; i < COUNT; i++) {
            const p = i * 4
            r[i] = data[p]
            g[i] = data[p + 1]
            b[i] = data[p + 2]
          }
          resolve({ r, g, b, img })
        }
        img.onerror = reject
        img.src = src
      })

    const drawRoundedImage = (
      ctx: CanvasRenderingContext2D,
      img: HTMLImageElement,
      x: number,
      y: number,
      w: number,
      h: number,
      radius: number,
      alpha: number
    ) => {
      if (alpha <= 0.01) return
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, radius)
      ctx.clip()

      const targetRatio = w / h
      const imgRatio = img.naturalWidth / img.naturalHeight
      let sx = 0
      let sy = 0
      let sw = img.naturalWidth
      let sh = img.naturalHeight
      if (imgRatio > targetRatio) {
        sw = sh * targetRatio
        sx = (img.naturalWidth - sw) / 2
      } else {
        sh = sw / targetRatio
        sy = (img.naturalHeight - sh) / 2
      }
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
      ctx.restore()
    }

    const start = async () => {
      const sampled = await Promise.all(rooms.map((rm) => sampleRoom(rm.image)))
      if (cancelled) return
      setReady(true)

      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d', { alpha: true })!

      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      let vw = 0
      let vh = 0
      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        vw = window.innerWidth
        vh = window.innerHeight
        canvas.width = Math.floor(vw * dpr)
        canvas.height = Math.floor(vh * dpr)
        canvas.style.width = `${vw}px`
        canvas.style.height = `${vh}px`
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      resize()
      window.addEventListener('resize', resize)

      let smoothProgress = progressRef.current
      let time = 0

      const render = () => {
        time += 0.016
        const target = Math.max(0, Math.min(rooms.length - 1, progressRef.current))
        smoothProgress += (target - smoothProgress) * (reduceMotion ? 1 : 0.14)

        const fromIdx = Math.min(rooms.length - 1, Math.floor(smoothProgress))
        const toIdx = Math.min(rooms.length - 1, fromIdx + 1)
        const rawT = smoothProgress - fromIdx // 0 .. 1

        // 70% hold plateau: room stays 100% razor-sharp until scroll passes 70%,
        // then ONLY between 0.70 .. 1.00 does it shatter into particles & reform!
        const HOLD_THRESHOLD = 0.7
        const morphT =
          fromIdx === toIdx
            ? 0
            : rawT <= HOLD_THRESHOLD
              ? 0
              : Math.min(1, (rawT - HOLD_THRESHOLD) / (1 - HOLD_THRESHOLD))

        // Notify parent active chapter cleanly (switch label once morph crosses halfway)
        const nearest = morphT > 0.55 ? toIdx : fromIdx
        if (nearest !== activeIdxRef.current) {
          activeIdxRef.current = nearest
          onActiveChange(nearest)
        }

        ctx.clearRect(0, 0, vw, vh)

        // Centered room frame geometry (leaves generous empty left & right margins!)
        const frameW = Math.min(vw * (vw < 640 ? 0.9 : 0.66), 880)
        const frameH = frameW * (ROWS / COLS)
        const frameX = (vw - frameW) / 2
        const frameY = (vh - frameH) / 2 - (vh > 720 ? 18 : 0)
        const cellW = frameW / COLS
        const cellH = frameH / ROWS
        const radius = vw < 640 ? 20 : 28

        // Bell curve strictly inside the 70–100% morph window
        const morphBell = Math.sin(morphT * Math.PI)
        // Sharp photo stays at full opacity throughout 0–70% scroll
        const sharpAlphaFrom =
          morphT === 0 ? 1 : Math.max(0, 1 - morphT * 4.5)
        const sharpAlphaTo =
          morphT === 0 ? 0 : Math.max(0, 1 - (1 - morphT) * 4.5)

        // Very soft daylight shadow under the centered floating room
        const restStrength = Math.max(sharpAlphaFrom, sharpAlphaTo)
        if (restStrength > 0.05) {
          ctx.save()
          ctx.globalAlpha = restStrength * 0.14
          ctx.fillStyle = '#2A2F2C'
          ctx.filter = 'blur(24px)'
          ctx.beginPath()
          ctx.roundRect(frameX + 18, frameY + 24, frameW - 36, frameH - 12, radius)
          ctx.fill()
          ctx.restore()
        }

        // Draw crisp resting room photography
        if (fromIdx === toIdx || morphT === 0) {
          drawRoundedImage(ctx, sampled[fromIdx].img, frameX, frameY, frameW, frameH, radius, 1)
        } else {
          drawRoundedImage(ctx, sampled[fromIdx].img, frameX, frameY, frameW, frameH, radius, sharpAlphaFrom)
          drawRoundedImage(ctx, sampled[toIdx].img, frameX, frameY, frameW, frameH, radius, sharpAlphaTo)
        }

        // Draw shattering / swirling particles strictly past 70% scroll threshold
        const showParticles = !reduceMotion && morphT > 0 && morphT < 1 && morphBell > 0.01
        if (showParticles) {
          const fromData = sampled[fromIdx]
          const toData = sampled[toIdx]
          const spreadX = Math.min(vw * 0.42, 420)
          const spreadY = Math.min(vh * 0.34, 290)

          // Particle opacity snaps in cleanly as crisp photo dissolves
          const baseAlpha = Math.min(1, morphBell * 3.0)

          for (let i = 0; i < COUNT; i++) {
            const col = i % COLS
            const row = Math.floor(i / COLS)

            // Per-particle staggered start so the room peels apart organically
            const d = delaySeed[i]
            const localT = Math.max(0, Math.min(1, (morphT - d * 0.35) / (1 - d * 0.35)))
            // Smooth ease-in-out cubic
            const ease =
              localT < 0.5
                ? 4 * localT * localT * localT
                : 1 - Math.pow(-2 * localT + 2, 3) / 2

            const arc = Math.sin(localT * Math.PI)

            // Source coordinate (from room)
            const sx = frameX + (col + 0.5) * cellW
            const sy = frameY + (row + 0.5) * cellH

            // Shuffled destination coordinate (to room)
            const dstIndex = shuffleIdx[i]
            const dCol = dstIndex % COLS
            const dRow = Math.floor(dstIndex / COLS)
            const dx = frameX + (dCol + 0.5) * cellW
            const dy = frameY + (dRow + 0.5) * cellH

            // Interpolate + swirl outward into the empty left/right space!
            let x = sx + (dx - sx) * ease + swirlX[i] * spreadX * arc
            let y =
              sy +
              (dy - sy) * ease +
              swirlY[i] * spreadY * arc +
              Math.sin(time * 2.2 + phase[i]) * 10 * arc

            // Subtle interactive pointer repulsion when mouse sweeps through the flying cloud
            if (pointer.active && arc > 0.08) {
              const pdx = x - pointer.x
              const pdy = y - pointer.y
              const distSq = pdx * pdx + pdy * pdy
              if (distSq < 19000 && distSq > 1) {
                const dist = Math.sqrt(distSq)
                const push = ((138 - dist) / 138) * 34 * arc
                x += (pdx / dist) * push
                y += (pdy / dist) * push
              }
            }

            // Blend true RGB color directly from source photo to destination photo
            const cr = Math.round(fromData.r[i] + (toData.r[dstIndex] - fromData.r[i]) * ease)
            const cg = Math.round(fromData.g[i] + (toData.g[dstIndex] - fromData.g[i]) * ease)
            const cb = Math.round(fromData.b[i] + (toData.b[dstIndex] - fromData.b[i]) * ease)

            // Particles swell softly in mid-air then sharpen back to pixel squares on landing
            const size = (cellW * 0.88 + arc * 3.8 * sizeJitter[i]) * (1 + swirlZ[i] * 0.25 * arc)
            ctx.fillStyle = `rgba(${cr},${cg},${cb},${(baseAlpha * (0.72 + 0.28 * (1 - arc))).toFixed(3)})`
            ctx.fillRect(x - size * 0.5, y - size * 0.5, size, size)
          }
        }

        // Fallback calm crossfade for reduced motion users
        if (reduceMotion && fromIdx !== toIdx && morphT > 0) {
          drawRoundedImage(ctx, sampled[fromIdx].img, frameX, frameY, frameW, frameH, radius, 1 - morphT)
          drawRoundedImage(ctx, sampled[toIdx].img, frameX, frameY, frameW, frameH, radius, morphT)
        }

        rafId = requestAnimationFrame(render)
      }

      rafId = requestAnimationFrame(render)

      return () => {
        window.removeEventListener('resize', resize)
      }
    }

    let cleanupResize: (() => void) | undefined
    start()
      .then((fn) => {
        cleanupResize = fn
      })
      .catch(console.error)

    return () => {
      cancelled = true
      cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
      cleanupResize?.()
    }
  }, [rooms, progressRef, onActiveChange])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 z-10 h-full w-full transition-opacity duration-700 ${
        ready ? 'opacity-100' : 'opacity-0'
      }`}
    />
  )
}
