"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Lock } from "lucide-react";

const GLYPHS = "█▓▒░▚▞▙▟";

/** Full-panel overlay shown while a real order POST is in flight. */
export function SealingOverlay({ show, label = "Sealing your order…" }: { show: boolean; label?: string }) {
  const [noise, setNoise] = useState("");
  useEffect(() => {
    if (!show) return;
    const id = setInterval(() => {
      let s = "";
      for (let i = 0; i < 18; i++) s += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      setNoise(s);
    }, 70);
    return () => clearInterval(id);
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 rounded-[inherit] bg-[#0A0A0B]/85 backdrop-blur-sm"
        >
          <motion.div
            animate={{ scale: [1, 1.08, 1], boxShadow: ["0 0 0px rgba(124,58,237,0.0)", "0 0 40px rgba(124,58,237,0.55)", "0 0 0px rgba(124,58,237,0.0)"] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#7C3AED]/40 bg-[#7C3AED]/15"
          >
            <Lock className="h-6 w-6 text-[#A78BFA]" />
          </motion.div>
          <p className="text-sm font-medium text-white">{label}</p>
          <p className="font-mono text-xs tracking-widest text-[#A78BFA]/70" aria-hidden>
            {noise}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
