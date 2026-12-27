import { motion } from 'framer-motion';
import { PackageCheck } from 'lucide-react';
import { useAddFxStore } from './food/addFx';

/**
 * Plays the "food flies into a branded takeaway box and lands in the cart"
 * effect. Purely decorative — the real cart is updated by the caller and the
 * navbar badge reflects it. Rendered once, at the portal root.
 */
export function AddToCartOverlay() {
  const flyer = useAddFxStore((s) => s.flyer);
  if (!flyer) return null;

  const { accent, from, to } = flyer;

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {/* The dish chip arcs from the tapped card into the cart. */}
      <motion.div
        className="absolute left-0 top-0 -ml-6 -mt-6 flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border-2 bg-card shadow-2xl"
        style={{ borderColor: accent }}
        initial={{ x: from.x, y: from.y, scale: 1, opacity: 1, rotate: 0 }}
        animate={{
          x: [from.x, (from.x + to.x) / 2, to.x],
          y: [from.y, Math.min(from.y, to.y) - 110, to.y],
          scale: [1, 1.25, 0.35],
          opacity: [1, 1, 0],
          rotate: [0, -14, 10],
        }}
        transition={{ duration: 0.72, ease: 'easeInOut', times: [0, 0.5, 1] }}
      >
        {flyer.imageUrl ? (
          <img src={flyer.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="h-full w-full" style={{ background: accent }} />
        )}
      </motion.div>

      {/* The takeaway box pops open where the cart button sits. */}
      <motion.div
        className="absolute left-0 top-0"
        style={{ x: to.x, y: to.y }}
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.6, type: 'spring', stiffness: 420, damping: 17 }}
      >
        <div className="-ml-7 -mt-7 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/25 bg-gradient-to-br from-[#C79A5B] to-[#7E5227] shadow-2xl">
          <PackageCheck className="h-7 w-7 text-white" />
        </div>
      </motion.div>

      {/* Accent burst ring. */}
      <motion.span
        className="absolute left-0 top-0 -ml-10 -mt-10 h-20 w-20 rounded-full border-2"
        style={{ x: to.x, y: to.y, borderColor: accent }}
        initial={{ scale: 0.25, opacity: 0.85 }}
        animate={{ scale: 2.1, opacity: 0 }}
        transition={{ delay: 0.6, duration: 0.7, ease: 'easeOut' }}
      />

      <motion.span
        className="absolute left-0 top-0 font-display text-sm font-extrabold"
        style={{ color: accent }}
        initial={{ opacity: 0, x: to.x, y: to.y }}
        animate={{ opacity: [0, 1, 0], y: to.y - 46 }}
        transition={{ delay: 0.62, duration: 0.9, ease: 'easeOut' }}
      >
        +1
      </motion.span>
    </div>
  );
}
