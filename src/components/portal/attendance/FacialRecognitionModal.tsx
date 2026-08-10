'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, ScanFace, ScanLine } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface FacialRecognitionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Phase = 'idle' | 'scanning' | 'success';

export function FacialRecognitionModal({ open, onOpenChange }: FacialRecognitionModalProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setPhase('idle');
      if (timerRef.current) window.clearTimeout(timerRef.current);
    }
  }, [open]);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  function startScan() {
    setPhase('scanning');
    timerRef.current = window.setTimeout(() => setPhase('success'), 2600);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanFace className="size-5 text-indigo-500" /> Facial Recognition Scan
          </DialogTitle>
          <DialogDescription>
            Camera-based attendance capture. This is a UI placeholder — no camera data is collected.
          </DialogDescription>
        </DialogHeader>

        {/* Camera viewport placeholder */}
        <div className="relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
          {/* Simulated camera grain */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(99,102,241,0.15),transparent_60%)]" />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center">
            {phase === 'success' ? (
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                className="flex flex-col items-center gap-3"
              >
                <CheckCircle2 className="size-16 text-emerald-400" />
                <p className="text-sm font-medium text-emerald-300">Face matched — check-in recorded</p>
              </motion.div>
            ) : (
              <>
                <div className="relative flex size-24 items-center justify-center rounded-full border-2 border-indigo-400/40 bg-indigo-500/10">
                  <ScanFace className="size-12 text-indigo-300" />
                  {phase === 'scanning' && (
                    <motion.span
                      className="absolute inset-0 rounded-full border-2 border-indigo-400"
                      animate={{ scale: [1, 1.5], opacity: [0.7, 0] }}
                      transition={{ repeat: Infinity, duration: 1.2 }}
                    />
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  {phase === 'scanning' ? 'Scanning… keep your face within the frame' : 'Camera stream preview'}
                </p>
              </>
            )}
          </div>

          {/* Scanning line */}
          {phase === 'scanning' && (
            <motion.div
              className="absolute left-0 right-0 top-1/3 h-0.5 bg-gradient-to-r from-transparent via-indigo-400 to-transparent shadow-[0_0_12px_rgba(129,140,248,0.9)]"
              animate={{ top: ['30%', '65%'] }}
              transition={{ repeat: Infinity, repeatType: 'reverse', duration: 1.4 }}
            />
          )}

          {phase === 'idle' && (
            <div className="absolute inset-0 flex items-center justify-center">
              <ScanLine className="size-6 animate-pulse text-slate-500" />
            </div>
          )}

          {/* Corner brackets */}
          {(['top-2 left-2 border-t-2 border-l-2', 'top-2 right-2 border-t-2 border-r-2', 'bottom-2 left-2 border-b-2 border-l-2', 'bottom-2 right-2 border-b-2 border-r-2'] as const).map(
            (pos) => (
              <span key={pos} className={cn('absolute size-6 rounded-sm border-indigo-300/70', pos)} />
            ),
          )}
        </div>

        <div
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm',
            phase === 'success'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-slate-100 text-slate-500',
          )}
        >
          <span className={cn('size-2 rounded-full', phase === 'scanning' ? 'animate-pulse bg-amber-400' : phase === 'success' ? 'bg-emerald-500' : 'bg-slate-400')} />
          {phase === 'success' ? 'Verified successfully' : phase === 'scanning' ? 'Initiating scan…' : 'Ready for scan'}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {phase !== 'success' && (
            <Button onClick={startScan} disabled={phase === 'scanning'}>
              {phase === 'scanning' ? 'Scanning…' : 'Start Scan'}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
