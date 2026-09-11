'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, ScanFace, X, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { fetchWithAuth } from '@/lib/api';
import { averageFaceDescriptors } from '@/utils/faceVector';
import {
  BlinkDetector,
  computeAverageEar,
  extractEyesFromLandmarks68,
  type LandmarkPoint,
} from '@/utils/blinkDetector';

interface FaceEnrollmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type Status = 'loading' | 'ready' | 'scanning' | 'success' | 'error';

type FaceApi = typeof import('@vladmandic/face-api');

/** Guided multi-frame capture sequence — one entry per sampled frame. */
const SCAN_STEPS = [
  { label: 'Look directly at camera…', progress: 33 },
  { label: 'Hold still, capturing angle 2…', progress: 66 },
  { label: 'Final scan…', progress: 100 },
];

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms),
    ),
  ]);
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function strokeEyeContour(
  ctx: CanvasRenderingContext2D,
  points: readonly LandmarkPoint[],
  color: string,
) {
  if (points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.stroke();
}

export function FaceEnrollmentModal({ isOpen, onClose, onSuccess }: FaceEnrollmentModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const faceapiRef = useRef<FaceApi | null>(null);
  const blinkDetectorRef = useRef<BlinkDetector>(new BlinkDetector());

  const [status, setStatus] = useState<Status>('loading');
  const [phase, setPhase] = useState('Initializing…');
  const [error, setError] = useState<string | null>(null);
  const [scanLabel, setScanLabel] = useState('');
  const [progress, setProgress] = useState(0);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const resetState = useCallback(() => {
    setStatus('loading');
    setPhase('Initializing…');
    setError(null);
    setScanLabel('');
    setProgress(0);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      resetState();
      return;
    }

    let cancelled = false;

    async function init() {
      if (cancelled) return;
      setStatus('loading');
      setPhase('Loading face-api.js…');

      try {
        const api = await withTimeout(import('@vladmandic/face-api'), 30_000, 'face-api import');
        if (cancelled) return;
        faceapiRef.current = api;

        // Pin an available tfjs backend — the auto-prioritised 'wasm'
        // backend cannot initialize in bundled environments where its
        // .wasm assets are not served. (Not part of face-api's typed
        // tf re-export, hence the narrow runtime shape.)
        const tfBackend = api.tf as unknown as {
          setBackend: (backend: string) => Promise<boolean>;
          ready: () => Promise<void>;
        };
        const hasWebGL = await tfBackend.setBackend('webgl').catch(() => false);
        if (!hasWebGL) {
          await tfBackend.setBackend('cpu');
        }
        await tfBackend.ready();

        setPhase('Loading face detection model…');
        await withTimeout(api.nets.ssdMobilenetv1.loadFromUri('/models'), 30_000, 'SSD model');
        if (cancelled) return;

        setPhase('Loading face landmark model…');
        await withTimeout(api.nets.faceLandmark68Net.loadFromUri('/models'), 30_000, 'Landmark model');
        if (cancelled) return;

        setPhase('Loading face recognition model…');
        await withTimeout(api.nets.faceRecognitionNet.loadFromUri('/models'), 30_000, 'Recognition model');
        if (cancelled) return;

        setPhase('Starting camera…');
        const stream = await withTimeout(
          navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480, facingMode: 'user' },
          }),
          15_000,
          'Camera access',
        );
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await withTimeout(video.play(), 10_000, 'Video playback');
        if (cancelled) return;

        setStatus('ready');
        setPhase('');
      } catch (err) {
        if (cancelled) return;
        console.error('[FaceEnrollment] init failed:', err);
        setStatus('error');
        setError(
          err instanceof Error ? err.message : 'Failed to initialize face enrollment.',
        );
      }
    }

    init();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, stopCamera, resetState]);

  /**
   * Live blink-detection loop — runs whenever the feed is ready and no
   * enrollment scan is in progress. Overlays eye contours, the current
   * EAR value and the running blink counter onto the video stream.
   */
  useEffect(() => {
    const faceApi = faceapiRef.current;
    if (!isOpen || status !== 'ready' || !faceApi) return;
    const detector = blinkDetectorRef.current;
    const overlayCanvas = canvasRef.current;

    let stopped = false;
    const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

    async function analyse() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;

      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const detection = await faceApi!.detectSingleFace(
        video,
        new faceApi!.SsdMobilenetv1Options({ minConfidence: 0.4 }),
      ).withFaceLandmarks();

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!detection) return;

      const { left, right } = extractEyesFromLandmarks68(detection.landmarks.positions);
      const metrics = detector.processFrame(computeAverageEar(left, right));

      // Eye contours — amber while the eyes are closed, emerald when open.
      const contourColor = metrics.isBlinking ? '#fbbf24' : '#34d399';
      ctx.lineWidth = 2;
      strokeEyeContour(ctx, left, contourColor);
      strokeEyeContour(ctx, right, contourColor);

      // HUD: EAR value + blink counter + last blink duration.
      const rows = [
        `EAR ${metrics.ear.toFixed(3)}`,
        `BLINKS ${metrics.blinkCount}`,
        metrics.lastBlinkDurationMs !== null
          ? `LAST ${Math.round(metrics.lastBlinkDurationMs)}ms`
          : 'LAST —',
      ];
      const pad = 8;
      const lineHeight = 17;
      const boxWidth = 116;
      const boxHeight = rows.length * lineHeight + pad * 2 - 5;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.fillRect(10, 10, boxWidth, boxHeight);
      ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'top';
      rows.forEach((row, index) => {
        ctx.fillStyle =
          index === 0 && metrics.isBlinking ? '#fbbf24' : '#e2e8f0';
        ctx.fillText(row, 10 + pad, 10 + pad + index * lineHeight);
      });
    }

    (async () => {
      while (!stopped) {
        try {
          await analyse();
        } catch (err) {
          console.error('[FaceEnrollment] live analysis failed:', err);
        }
        await sleep(70);
      }
    })();

    return () => {
      stopped = true;
      detector.reset();
      const ctx = overlayCanvas?.getContext('2d');
      if (overlayCanvas && ctx) ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    };
  }, [isOpen, status]);

  async function captureVector(faceapi: FaceApi, video: HTMLVideoElement): Promise<number[]> {
    const detection = await faceapi
      .detectSingleFace(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.4 }))
      .withFaceLandmarks()
      .withFaceDescriptor();
    if (!detection) {
      throw new Error('NO_FACE');
    }
    return Array.from(detection.descriptor);
  }

  async function handleStartScan() {
    const faceapi = faceapiRef.current;
    const video = videoRef.current;

    if (!faceapi || !video || video.readyState < 2) {
      setError('The camera feed is not ready yet. Please wait a moment.');
      return;
    }

    setStatus('scanning');
    setError(null);
    setProgress(0);

    try {
      // Guided 3-frame capture, spaced 1s apart.
      const vectors: number[][] = [];
      for (let i = 0; i < SCAN_STEPS.length; i += 1) {
        setScanLabel(SCAN_STEPS[i].label);
        vectors.push(await captureVector(faceapi, video));
        console.log(`[FaceEnrollment] frame ${i + 1} captured (${vectors[i].length}-d)`);
        setProgress(SCAN_STEPS[i].progress);
        if (i < SCAN_STEPS.length - 1) await delay(1000);
      }

      // Element-wise average → single higher-accuracy reference vector.
      const averaged = averageFaceDescriptors(vectors);
      console.log('[FaceEnrollment] averaged descriptor length:', averaged.length);

      setScanLabel('Saving your face template…');
      await fetchWithAuth<{ message: string }>('/profile/enroll-face', {
        method: 'POST',
        body: JSON.stringify({ faceDescriptor: averaged }),
      });

      setStatus('success');
      toast.success('Face ID registered successfully!');
      stopCamera();
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1400);
    } catch (err) {
      if (err instanceof Error && err.message === 'NO_FACE') {
        console.warn('[FaceEnrollment] no face detected during scan');
        setStatus('ready');
        setError('No face detected. Center your face in the frame with good lighting, then start the scan again.');
        setProgress(0);
        setScanLabel('');
        return;
      }
      console.error('[FaceEnrollment] enrollment failed:', err);
      setStatus('ready');
      setError(err instanceof Error ? err.message : 'Enrollment failed. Please try again.');
      setProgress(0);
      setScanLabel('');
    }
  }

  function handleClose() {
    stopCamera();
    onClose();
  }

  if (!isOpen) return null;

  const busy = status === 'loading' || status === 'scanning';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Set Up Face ID</h2>
            <p className="text-sm text-slate-500">
              We will capture 3 short samples to build your secure face template.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-4">
          {/* Camera feed */}
          <div className="relative overflow-hidden rounded-xl bg-slate-950">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              width={640}
              height={480}
              className="aspect-[4/3] w-full -scale-x-100 object-cover"
            />

            {/* Blink-detection debug overlay */}
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100"
            />

            {/* Loading overlay */}
            {status === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/80">
                <Loader2 className="size-8 animate-spin text-white" />
                <p className="text-sm text-white/80">{phase}</p>
              </div>
            )}

            {/* Ready hint */}
            {status === 'ready' && (
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-lg bg-black/50 px-3 py-2">
                <span className="text-xs text-white/80">Camera active — center your face, then start the scan</span>
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              </div>
            )}

            {/* Scanning overlay */}
            {status === 'scanning' && (
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-lg bg-indigo-600/70 px-3 py-2 backdrop-blur">
                <span className="text-xs font-medium text-white">{scanLabel}</span>
                <Loader2 className="size-4 animate-spin text-white" />
              </div>
            )}

            {/* Success overlay */}
            {status === 'success' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-emerald-950/80">
                <CheckCircle2 className="size-10 text-emerald-400" />
                <p className="text-sm font-medium text-white">Face ID registered!</p>
              </div>
            )}

            {/* Hard error overlay */}
            {status === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/90 px-6 text-center">
                <XCircle className="size-8 text-rose-400" />
                <p className="text-sm text-white/80">{error}</p>
              </div>
            )}
          </div>

          {/* Soft error below video */}
          {status === 'ready' && error && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* Progress bar */}
          {(status === 'scanning' || status === 'success') && (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-500">
                <span>{status === 'success' ? 'Enrolled successfully' : scanLabel}</span>
                <span className="tabular-nums">{progress}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-700 ease-out',
                    status === 'success' ? 'bg-emerald-500' : 'bg-indigo-600',
                  )}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="mt-4 flex gap-3">
            {status === 'ready' && (
              <button
                type="button"
                onClick={handleStartScan}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
              >
                <ScanFace className="size-4" /> Start Enrollment Scan
              </button>
            )}

            {(status === 'ready' || status === 'error') && (
              <button
                type="button"
                onClick={status === 'error' ? () => window.location.reload() : handleClose}
                className={cn(
                  'flex h-11 items-center justify-center rounded-xl border px-5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50',
                  status === 'error'
                    ? 'border-indigo-200 text-indigo-700 hover:bg-indigo-50'
                    : 'border-slate-200',
                )}
              >
                {status === 'error' ? 'Retry' : 'Cancel'}
              </button>
            )}

            {busy && (
              <button
                type="button"
                onClick={handleClose}
                className="flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
