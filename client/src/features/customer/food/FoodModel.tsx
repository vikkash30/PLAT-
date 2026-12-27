import {
  Center,
  ContactShadows,
  Environment,
  Html,
  OrbitControls,
  useGLTF,
  useProgress,
} from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  Component,
  Suspense,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/utils';
import { usePrefers3d } from './prefers3d';
import { use3dSupport } from './use3dSupport';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Swallows any WebGL/asset failure and swaps in the photo fallback. */
class CanvasBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** The real .glb, loaded through drei's cached loader. */
function ModelMesh({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  return <primitive object={scene} />;
}

/** Progress overlay shown while a .glb streams in. */
function Loader3D() {
  const { progress } = useProgress();
  return (
    <Html center>
      <div className="flex flex-col items-center gap-2 text-white/85">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/50 border-t-transparent" />
        <span className="text-[11px] font-semibold tracking-wide">{Math.round(progress)}%</span>
      </div>
    </Html>
  );
}

/** True 3D stage: environment reflections, soft shadows and orbit controls. */
function GLBStage({
  url,
  accent,
  interactive,
  resetKey,
  className,
  fallback,
}: {
  url: string;
  accent: string;
  interactive: boolean;
  resetKey: number;
  className?: string;
  fallback: ReactNode;
}) {
  // Never let a stalled GLB/environment fetch pin the stage on a spinner:
  // after a few seconds we swap to the photographic fallback.
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    setTimedOut(false);
    const t = window.setTimeout(() => setTimedOut(true), 9000);
    return () => window.clearTimeout(t);
  }, [url]);

  if (timedOut) return <>{fallback}</>;

  return (
    <CanvasBoundary fallback={fallback}>
      <div className={cn('relative', className)}>
        <Canvas
          dpr={[1, 1.75]}
          camera={{ position: [0, 0.6, 3.4], fov: 40 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
        >
          <ambientLight intensity={0.55} />
          <directionalLight position={[4, 6, 4]} intensity={2.1} castShadow />
          <directionalLight position={[-4, 2, -3]} intensity={0.85} color={accent} />
          <Suspense fallback={<Loader3D />}>
            <Center>
              <ModelMesh url={url} />
            </Center>
            <Environment preset="city" />
            <ContactShadows position={[0, -0.85, 0]} opacity={0.5} scale={7} blur={2.6} far={3} />
          </Suspense>
          {interactive && (
            <OrbitControls
              key={resetKey}
              enablePan={false}
              enableZoom
              minDistance={1.8}
              maxDistance={6}
              minPolarAngle={0.5}
              maxPolarAngle={Math.PI / 1.9}
            />
          )}
        </Canvas>
      </div>
    </CanvasBoundary>
  );
}

export interface FoodModelProps {
  name: string;
  /** Always a real, resolvable photo URL (never empty). */
  imageUrl: string;
  accent: string;
  /** Optional real .glb — when present + WebGL available, renders true 3D. */
  modelUrl?: string | null;
  className?: string;
  /** Drag to rotate the dish. */
  interactive?: boolean;
  /** Wheel + on-image zoom controls. */
  zoom?: boolean;
  /** Pointer-tracking parallax tilt (used by the hero). */
  tilt?: boolean;
  /** Gentle idle float. */
  float?: boolean;
  /** Bump to reset rotation + zoom. */
  resetKey?: number;
}

/**
 * Premium food stage. Uses a real `.glb` model when one is available, otherwise
 * a high-quality food photograph presented with cinematic lighting, a soft
 * drop-shadow, floating motion and drag/zoom interaction — never a stand-in
 * primitive geometry. Loading and error states always resolve to real imagery.
 */
export function FoodModel({
  name,
  imageUrl,
  accent,
  modelUrl,
  className,
  interactive = false,
  zoom = false,
  tilt = false,
  float = false,
  resetKey = 0,
}: FoodModelProps) {
  const { webgl, reducedMotion } = use3dSupport();
  const pref3d = usePrefers3d((s) => s.enabled);

  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const rotX = useMotionValue(0);
  const rotY = useMotionValue(0);
  const springRotX = useSpring(rotX, { stiffness: 150, damping: 20 });
  const springRotY = useSpring(rotY, { stiffness: 150, damping: 20 });

  const enableTilt = tilt && !reducedMotion;
  const enableFloat = float && !reducedMotion;
  const canInteract = interactive && !reducedMotion;

  // Recentre whenever the inspection view is reset or the dish changes.
  useEffect(() => {
    rotX.set(0);
    rotY.set(0);
    setZoomLevel(1);
  }, [resetKey, rotX, rotY]);

  // Wheel zoom needs a non-passive listener so we can prevent page scroll.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !zoom) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoomLevel((z) => clamp(z - e.deltaY * 0.0014, 1, 2.4));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoom]);

  const go3d = Boolean(modelUrl) && webgl && pref3d && !reducedMotion;

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!canInteract) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY };
    setDragging(true);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      dragRef.current = { x: e.clientX, y: e.clientY };
      rotY.set(clamp(rotY.get() + dx * 0.5, -55, 55));
      rotX.set(clamp(rotX.get() - dy * 0.5, -32, 32));
      return;
    }
    if (!enableTilt) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    rotY.set(px * 20);
    rotX.set(-py * 14);
  };

  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
    if (!enableTilt) {
      rotX.set(0);
      rotY.set(0);
    }
  };

  const fallback = (
    <div className={cn('relative overflow-hidden', className)}>
      <PhotoBody
        name={name}
        imageUrl={imageUrl}
        accent={accent}
        loaded={loaded}
        failed={failed}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </div>
  );

  if (go3d && modelUrl) {
    return (
      <GLBStage
        url={modelUrl}
        accent={accent}
        interactive={canInteract}
        resetKey={resetKey}
        className={className}
        fallback={fallback}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative select-none overflow-hidden',
        canInteract && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
        className,
      )}
      style={{ touchAction: canInteract ? 'none' : undefined }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={() => {
        if (!dragRef.current && enableTilt) {
          rotX.set(0);
          rotY.set(0);
        }
      }}
    >
      {/* Cinematic accent light behind the dish. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(58% 58% at 50% 40%, ${accent}3d, transparent 72%)`,
        }}
      />

      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        style={{ rotateX: springRotX, rotateY: springRotY, transformPerspective: 1000 }}
        animate={enableFloat ? { y: [0, -14, 0] } : undefined}
        transition={enableFloat ? { duration: 6.5, repeat: Infinity, ease: 'easeInOut' } : undefined}
      >
        <motion.div
          className="relative h-full w-full"
          style={{ scale: zoomLevel }}
          transition={{ type: 'spring', stiffness: 200, damping: 26 }}
        >
          <PhotoBody
            name={name}
            imageUrl={imageUrl}
            accent={accent}
            loaded={loaded}
            failed={failed}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        </motion.div>
      </motion.div>

      {zoom && (
        <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1 rounded-full border border-white/15 bg-black/45 p-1 backdrop-blur">
          <button
            type="button"
            onClick={() => setZoomLevel((z) => clamp(z - 0.25, 1, 2.4))}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => clamp(z + 0.25, 1, 2.4))}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoomLevel(1);
              rotX.set(0);
              rotY.set(0);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15"
            aria-label="Reset view"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/** The photographic dish plus its loading shimmer and graceful error state. */
function PhotoBody({
  name,
  imageUrl,
  accent,
  loaded,
  failed,
  onLoad,
  onError,
}: {
  name: string;
  imageUrl: string;
  accent: string;
  loaded: boolean;
  failed: boolean;
  onLoad: () => void;
  onError: () => void;
}) {
  return (
    <div className="relative h-full w-full">
      {!loaded && !failed && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-white/10 via-white/5 to-transparent" />
      )}
      {failed ? (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-1 text-center"
          style={{ background: `linear-gradient(150deg, ${accent}33, transparent 70%)` }}
        >
          <span className="font-display text-sm font-bold text-white/85">{name}</span>
          <span className="text-[11px] text-white/50">Photo coming soon</span>
        </div>
      ) : (
        <img
          src={imageUrl}
          alt={name}
          draggable={false}
          onLoad={onLoad}
          onError={onError}
          className={cn(
            'h-full w-full object-cover transition-opacity duration-500',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
    </div>
  );
}
