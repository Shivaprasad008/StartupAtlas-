'use client'

import { useEffect, useRef, useState } from 'react'
import type * as THREE from 'three'
import { getCompanyBrandAccent } from '@/lib/branding'

interface StartupHub {
  name: string
  lat: number
  lng: number
  color: string
  jobCount?: number
  isIndia: boolean
}

const STARTUP_HUBS: StartupHub[] = [
  // Major Indian Startup Hubs
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946, color: '#8B5CF6', isIndia: true, jobCount: 14 },
  { name: 'Hyderabad', lat: 17.3850, lng: 78.4867, color: '#10B981', isIndia: true, jobCount: 8 },
  { name: 'Delhi NCR', lat: 28.6139, lng: 77.2090, color: '#FF9F43', isIndia: true, jobCount: 6 },
  { name: 'Mumbai', lat: 19.0760, lng: 72.8777, color: '#06B6D4', isIndia: true, jobCount: 5 },
  { name: 'Pune', lat: 18.5204, lng: 73.8567, color: '#EC4899', isIndia: true, jobCount: 4 },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707, color: '#FACC15', isIndia: true, jobCount: 3 },
  // Global Ecosystem Connection Points
  { name: 'Singapore', lat: 1.3521, lng: 103.8198, color: '#38BDF8', isIndia: false },
  { name: 'Dubai', lat: 25.2048, lng: 55.2708, color: '#F472B6', isIndia: false },
  { name: 'London', lat: 51.5074, lng: -0.1278, color: '#A78BFA', isIndia: false },
  { name: 'San Francisco', lat: 37.7749, lng: -122.4194, color: '#34D399', isIndia: false },
]

interface StartupGlobeProps {
  interactive?: boolean
  isHeroMode?: boolean
  triggerTransition?: boolean
  onTransitionComplete?: () => void
  onSkip?: () => void
}

export default function StartupGlobe({
  interactive = true,
  isHeroMode = false,
  triggerTransition = false,
  onTransitionComplete,
  onSkip
}: StartupGlobeProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [webGLSupported, setWebGLSupported] = useState(true)
  const [activeHub, setActiveHub] = useState<StartupHub | null>(null)
  const [transitionProgress, setTransitionProgress] = useState(0)

  useEffect(() => {
    // Check WebGL availability
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
    if (!gl) {
      setWebGLSupported(false)
      return
    }

    let animationFrameId: number
    let renderer: any
    let scene: any
    let camera: any
    let globeGroup: any
    let isTransitioning = false
    let transitionStartTime = 0

    async function initGlobe() {
      const THREE = await import('three')
      if (!mountRef.current) return

      const width = mountRef.current.clientWidth || 400
      const height = mountRef.current.clientHeight || 400

      // Scene & Camera
      scene = new THREE.Scene()
      camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000)
      camera.position.z = isHeroMode ? 260 : 280

      // Renderer
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setSize(width, height)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      mountRef.current.appendChild(renderer.domElement)

      globeGroup = new THREE.Group()
      scene.add(globeGroup)

      const GLOBE_RADIUS = 90

      // 1. Globe Core (Semi-translucent dark sphere with glow)
      const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 48, 48)
      const sphereMat = new THREE.MeshBasicMaterial({
        color: 0x0c101c,
        transparent: true,
        opacity: 0.85,
        wireframe: false,
      })
      const globeMesh = new THREE.Mesh(sphereGeo, sphereMat)
      globeGroup.add(globeMesh)

      // 2. Latitude/Longitude Grid Rings (Sophisticated sci-fi aesthetic)
      const gridGeo = new THREE.SphereGeometry(GLOBE_RADIUS + 0.5, 36, 18)
      const gridMat = new THREE.MeshBasicMaterial({
        color: 0x8b5cf6,
        wireframe: true,
        transparent: true,
        opacity: 0.12,
      })
      const gridMesh = new THREE.Mesh(gridGeo, gridMat)
      globeGroup.add(gridMesh)

      // 3. Ambient Star / Ecosystem Particle Cloud
      const particleCount = 600
      const particleGeo = new THREE.BufferGeometry()
      const positions = new Float32Array(particleCount * 3)
      const colors = new Float32Array(particleCount * 3)

      for (let i = 0; i < particleCount; i++) {
        // Random spherical coordinates slightly above globe surface
        const phi = Math.acos(-1 + (2 * i) / particleCount)
        const theta = Math.sqrt(particleCount * Math.PI) * phi
        const r = GLOBE_RADIUS + 4 + Math.random() * 20

        positions[i * 3] = r * Math.cos(theta) * Math.sin(phi)
        positions[i * 3 + 1] = r * Math.sin(theta) * Math.sin(phi)
        positions[i * 3 + 2] = r * Math.cos(phi)

        // Palette colors
        const c = new THREE.Color()
        const palette = [0x8b5cf6, 0x10b981, 0xff9f43, 0xec4899, 0x06b6d4]
        c.setHex(palette[Math.floor(Math.random() * palette.length)])
        colors[i * 3] = c.r
        colors[i * 3 + 1] = c.g
        colors[i * 3 + 2] = c.b
      }

      particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

      const particleMat = new THREE.PointsMaterial({
        size: 2.2,
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
      })
      const particleCloud = new THREE.Points(particleGeo, particleMat)
      globeGroup.add(particleCloud)

      // 4. Coordinates Converter: (Lat, Lng) to Vector3
      function latLngToVector(lat: number, lng: number, radius: number) {
        const phi = (90 - lat) * (Math.PI / 180)
        const theta = (lng + 180) * (Math.PI / 180)
        return new THREE.Vector3(
          -(radius * Math.sin(phi) * Math.cos(theta)),
          radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.sin(theta)
        )
      }

      // 5. Add Hub Markers & Glowing Rings
      const hubVectors: { hub: StartupHub; vec: THREE.Vector3 }[] = []
      const rings: any[] = []

      STARTUP_HUBS.forEach((hub) => {
        const vec = latLngToVector(hub.lat, hub.lng, GLOBE_RADIUS + 1.2)
        hubVectors.push({ hub, vec })

        // Marker Point
        const markerGeo = new THREE.SphereGeometry(hub.isIndia ? 2.2 : 1.4, 16, 16)
        const markerMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(hub.color),
        })
        const marker = new THREE.Mesh(markerGeo, markerMat)
        marker.position.copy(vec)
        globeGroup.add(marker)

        // Pulsing Ring for Indian Hubs
        if (hub.isIndia) {
          const ringGeo = new THREE.RingGeometry(2.4, 4.0, 24)
          const ringMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(hub.color),
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.6,
          })
          const ring = new THREE.Mesh(ringGeo, ringMat)
          ring.position.copy(vec)
          ring.lookAt(0, 0, 0)
          globeGroup.add(ring)
          rings.push({ ring, baseScale: 1 })
        }
      })

      // 6. Connect Hubs with Curved Arc Lines (Beziers)
      const indiaHubs = hubVectors.filter((h) => h.hub.isIndia)
      const blrVec = hubVectors.find((h) => h.hub.name === 'Bengaluru')?.vec
      const hydVec = hubVectors.find((h) => h.hub.name === 'Hyderabad')?.vec

      if (blrVec && hydVec) {
        // Connect domestic hubs together
        indiaHubs.forEach((target) => {
          if (target.hub.name !== 'Bengaluru') {
            const p1 = blrVec
            const p2 = target.vec
            const mid = p1.clone().add(p2).multiplyScalar(0.5)
            const midLength = mid.length()
            mid.normalize().multiplyScalar(midLength + 14) // Arch above globe

            const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2)
            const curvePoints = curve.getPoints(30)
            const curveGeo = new THREE.BufferGeometry().setFromPoints(curvePoints)
            const curveMat = new THREE.LineBasicMaterial({
              color: new THREE.Color(target.hub.color),
              transparent: true,
              opacity: 0.45,
            })
            const line = new THREE.Line(curveGeo, curveMat)
            globeGroup.add(line)
          }
        })

        // Connect global hubs to Bengaluru & Hyderabad
        const globalHubs = hubVectors.filter((h) => !h.hub.isIndia)
        globalHubs.forEach((globalTarget, idx) => {
          const destination = idx % 2 === 0 ? blrVec : hydVec
          const p1 = globalTarget.vec
          const p2 = destination
          const mid = p1.clone().add(p2).multiplyScalar(0.5)
          const midLength = mid.length()
          mid.normalize().multiplyScalar(midLength + 35)

          const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2)
          const curvePoints = curve.getPoints(40)
          const curveGeo = new THREE.BufferGeometry().setFromPoints(curvePoints)
          const curveMat = new THREE.LineBasicMaterial({
            color: 0x8b5cf6,
            transparent: true,
            opacity: 0.35,
          })
          const line = new THREE.Line(curveGeo, curveMat)
          globeGroup.add(line)
        })
      }

      // Initial angle: orient so India (lat ~20, lng ~78) faces forward
      // In our mapping, India faces forward when globeGroup.rotation.y is around -1.4 rad
      globeGroup.rotation.x = 0.28
      globeGroup.rotation.y = -1.25

      // Mouse drag controls for interactive inspection
      let isDragging = false
      let prevMousePos = { x: 0, y: 0 }

      const handleMouseDown = (e: MouseEvent) => {
        if (!interactive) return
        isDragging = true
        prevMousePos = { x: e.clientX, y: e.clientY }
      }

      const handleMouseMove = (e: MouseEvent) => {
        if (!isDragging || !interactive || isTransitioning) return
        const deltaX = e.clientX - prevMousePos.x
        const deltaY = e.clientY - prevMousePos.y

        globeGroup.rotation.y += deltaX * 0.006
        globeGroup.rotation.x += deltaY * 0.006
        prevMousePos = { x: e.clientX, y: e.clientY }
      }

      const handleMouseUp = () => {
        isDragging = false
      }

      const domElem = renderer.domElement
      domElem.addEventListener('mousedown', handleMouseDown)
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleMouseUp)

      // Resize handler
      const handleResize = () => {
        if (!mountRef.current || !renderer || !camera) return
        const w = mountRef.current.clientWidth
        const h = mountRef.current.clientHeight
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        renderer.setSize(w, h)
      }
      window.addEventListener('resize', handleResize)

      // Animation Loop
      let clock = new THREE.Clock()

      const animate = () => {
        animationFrameId = requestAnimationFrame(animate)
        const delta = clock.getDelta()
        const elapsedTime = clock.getElapsedTime()

        // Pulse rings
        rings.forEach(({ ring }, idx) => {
          const s = 1 + 0.3 * Math.sin(elapsedTime * 3 + idx)
          ring.scale.set(s, s, s)
        })

        // Active transition logic
        if (triggerTransition) {
          if (!isTransitioning) {
            isTransitioning = true
            transitionStartTime = performance.now()
          }

          const elapsedTransition = (performance.now() - transitionStartTime) / 1000
          const duration = 2.4 // 2.4 seconds smooth transition
          const t = Math.min(1, elapsedTransition / duration)
          setTransitionProgress(Math.floor(t * 100))

          // Ease in-out cubic
          const easeT = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

          // Target angles to orient India directly facing the camera
          const targetRotY = -1.35
          const targetRotX = 0.22

          globeGroup.rotation.y += (targetRotY - globeGroup.rotation.y) * (0.05 + 0.1 * easeT)
          globeGroup.rotation.x += (targetRotX - globeGroup.rotation.x) * (0.05 + 0.1 * easeT)

          // Zoom in camera toward India
          camera.position.z = THREE.MathUtils.lerp(280, 140, easeT)

          if (t >= 1) {
            onTransitionComplete?.()
          }
        } else if (!isDragging) {
          // Normal gentle continuous rotation
          globeGroup.rotation.y += 0.003
        }

        renderer.render(scene, camera)
      }

      animate()

      return () => {
        cancelAnimationFrame(animationFrameId)
        domElem.removeEventListener('mousedown', handleMouseDown)
        window.removeEventListener('mousemove', handleMouseMove)
        window.removeEventListener('mouseup', handleMouseUp)
        window.removeEventListener('resize', handleResize)
        if (mountRef.current && domElem) {
          mountRef.current.removeChild(domElem)
        }
        renderer.dispose()
      }
    }

    const cleanupPromise = initGlobe()

    return () => {
      cleanupPromise.then((cleanup) => cleanup && cleanup())
    }
  }, [triggerTransition, isHeroMode, interactive, onTransitionComplete])

  if (!webGLSupported) {
    // Elegant CSS Fallback if WebGL is disabled or unsupported
    return (
      <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center">
        <div className="w-56 h-56 rounded-full border-2 border-dashed border-startup-purple/40 flex items-center justify-center relative animate-pulse-subtle bg-charcoal-800/80">
          <div className="text-center">
            <span className="text-4xl">🇮🇳</span>
            <div className="text-xs font-bold text-white mt-2">India Startup Universe</div>
            <div className="text-[10px] text-muted">Bengaluru • Hyderabad • Mumbai • NCR</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center select-none overflow-hidden">
      {/* Three.js Canvas Container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Floating Startup Hub Highlights */}
      {!triggerTransition && isHeroMode && (
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] bg-charcoal-900/85 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/10 pointer-events-none">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-startup-emerald animate-ping" />
            <span className="font-semibold text-white">Live Startup Hubs</span>
          </div>
          <div className="flex items-center gap-3 text-muted">
            <span className="text-startup-purple font-medium">Bengaluru</span>
            <span>•</span>
            <span className="text-startup-emerald font-medium">Hyderabad</span>
            <span>•</span>
            <span className="text-startup-orange font-medium">Delhi NCR</span>
            <span>•</span>
            <span className="text-startup-pink font-medium">Pune</span>
          </div>
        </div>
      )}

      {/* Transitioning Overlay State */}
      {triggerTransition && (
        <div className="absolute inset-0 flex flex-col items-center justify-end pb-12 pointer-events-none bg-gradient-to-t from-charcoal-900 via-transparent to-transparent">
          <div className="text-center px-4 max-w-md animate-fade-in pointer-events-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-startup-purple/20 border border-startup-purple/40 text-startup-purple text-xs font-semibold mb-2">
              <span className="animate-spin">⚡</span> Connecting to India's Startup Ecosystem...
            </div>
            <p className="text-xs text-muted">
              Entering verified startup network across Bengaluru, Hyderabad, and major tech corridors
            </p>

            {onSkip && (
              <button
                onClick={onSkip}
                className="mt-4 text-xs text-muted hover:text-white underline transition-colors"
              >
                Skip animation →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
