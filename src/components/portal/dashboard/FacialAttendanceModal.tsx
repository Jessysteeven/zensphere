'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, X, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ApiError, fetchWithAuth } from '@/lib/api';
import {
  BlinkDetector,
  computeAverageEar,
  extractEyesFromLandmarks68,
  type LandmarkPoint,
} from '@/utils/blinkDetector';

interface FacialAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  action: 'CHECK_IN' | 'CHECK_OUT';
  onSuccess: () => void;
}

type Status = 'loading' | 'ready' | 'verifying' | 'success' | 'error';

type FaceApi = typeof import('@vladmandic/face-api');

interface VerifyResponse {
  success: boolean;
  action: string;
  timestamp: string;
}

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

export function FacialAttendanceModal({
  isOpen,
  onClose,
  action,
  onSuccess,
}: FacialAttendanceModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const faceapiRef = useRef<FaceApi | null>(null);
  const blinkDetectorRef = useRef<BlinkDetector>(new BlinkDetector());

  const [status, setStatus] = useState<Status>('loading');
  const [phase, setPhase] = useState('Initializing…');
  const [error, setError] = useState<string | null>(null);

  const actionLabel = action === 'CHECK_IN' ? 'Check In' : 'Check Out';

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const resetState = useCallback(() => {
    setStatus('loading');
    setPhase('Initializing…');
    setError(null);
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
        // backend cannot initialize where its .wasm assets aren't served.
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
        console.error('[FacialAttendance] init failed:', err);
        setStatus('error');
        setError(
          err instanceof Error ? err.message : 'Failed to initialize face verification.',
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
   * Live blink-detection loop — draws eye contours, the current EAR
   * value and the running blink counter over the camera feed.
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

      const contourColor = metrics.isBlinking ? '#fbbf24' : '#34d399';
      ctx.lineWidth = 2;
      strokeEyeContour(ctx, left, contourColor);
      strokeEyeContour(ctx, right, contourColor);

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
        ctx.fillStyle = index === 0 && metrics.isBlinking ? '#fbbf24' : '#e2e8f0';
        ctx.fillText(row, 10 + pad, 10 + pad + index * lineHeight);
      });
    }

    (async () => {
      while (!stopped) {
        try {
          await analyse();
        } catch (err) {
          console.error('[FacialAttendance] live analysis failed:', err);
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

  async function handleCapture() {
    const faceapi = faceapiRef.current;
    const video = videoRef.current;

    if (!faceapi || !video) {
      setError('The face recognition engine is not loaded yet. Please wait.');
      return;
    }
    if (video.readyState < 2) {
      setError('The camera feed is not ready yet. Please wait a moment.');
      return;
    }

    setStatus('verifying');
    setError(null);

    try {
      const detection = await faceapi
        .detectSingleFace(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.4 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        console.warn('[FacialAttendance] no face detected in frame');
        setStatus('ready');
        setError('No face detected. Center your face in the frame with good lighting, then try again.');
        return;
      }

      const descriptor = Array.from(detection.descriptor);
      console.log('[FacialAttendance] captured descriptor length:', descriptor.length);

      await fetchWithAuth<VerifyResponse>('/attendance/facial-verify', {
        method: 'POST',
        body: JSON.stringify({ faceDescriptor: descriptor, action }),
      });

      setStatus('success');
      toast.success(`${actionLabel} recorded successfully!`);
      stopCamera();
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1200);
    } catch (err) {
      console.error('[FacialAttendance] verification failed:', err);
      setStatus('ready');
      if (err instanceof ApiError && err.status === 400) {
        setError('No Face ID is enrolled yet. Open Settings → Face ID and set it up first.');
      } else if (err instanceof ApiError && err.status === 401) {
        setError('Your face did not match the enrolled Face ID. Please re-enroll from Settings.');
      } else {
        setError(err instanceof Error ? err.message : 'Verification failed. Please try again.');
      }
    }
  }

  function handleClose() {
    stopCamera();
    onClose();
  }

  if (!isOpen) return null;

  const busy = status === 'loading' || status === 'verifying';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {actionLabel} — Face Verification
            </h2>
            <p className="text-sm text-slate-500">
              Position your face in the frame and click Capture.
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
            {status === 'ready' && !error && (
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-lg bg-black/50 px-3 py-2">
                <span className="text-xs text-white/80">Camera active — face the camera</span>
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              </div>
            )}

            {/* Verifying overlay */}
            {status === 'verifying' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/70">
                <Loader2 className="size-8 animate-spin text-white" />
                <p className="text-sm text-white/80">Verifying identity…</p>
              </div>
            )}

            {/* Success overlay */}
            {status === 'success' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-emerald-950/80">
                <CheckCircle2 className="size-10 text-emerald-400" />
                <p className="text-sm font-medium text-white">{actionLabel} recorded!</p>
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

          {/* Actions */}
          <div className="mt-4 flex gap-3">
            {(status === 'ready' || status === 'verifying') && (
              <button
                type="button"
                onClick={handleCapture}
                disabled={status === 'verifying'}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {status === 'verifying' ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Verifying…
                  </>
                ) : (
                  <>
                    <Camera className="size-4" /> Capture
                  </>
                )}
              </button>
            )}

            {status === 'error' && (
              <button
                type="button"
                onClick={() => {
                  resetState();
                  window.location.reload();
                }}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
              >
                Retry
              </button>
            )}

            {!busy && (
              <button
                type="button"
                onClick={handleClose}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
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
