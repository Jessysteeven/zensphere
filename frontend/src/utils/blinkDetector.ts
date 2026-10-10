/** A single 2-D landmark coordinate. */
export interface LandmarkPoint {
  x: number;
  y: number;
}

/**
 * Named bindings for one eye in the standard 68-point facial landmark
 * layout (dlib / iBUG 300-W — the same layout used by face-api.js
 * `faceLandmark68Net`). p1..p6 run around the eyelid from the outer
 * corner: p2/p3 form the upper lid, p5/p6 the lower lid, and p1<->p4
 * span the horizontal eye width.
 */
export interface EyeBinding {
  readonly p1: number;
  readonly p2: number;
  readonly p3: number;
  readonly p4: number;
  readonly p5: number;
  readonly p6: number;
  /** Contour indices in drawing order. */
  readonly contour: readonly number[];
}

export const LEFT_EYE_68: EyeBinding = {
  p1: 36,
  p2: 37,
  p3: 38,
  p4: 39,
  p5: 40,
  p6: 41,
  contour: [36, 37, 38, 39, 40, 41],
};

export const RIGHT_EYE_68: EyeBinding = {
  p1: 42,
  p2: 43,
  p3: 44,
  p4: 45,
  p5: 46,
  p6: 47,
  contour: [42, 43, 44, 45, 46, 47],
};

/** Extracts the six p1..p6 points for one eye from a full 68-point array. */
export function extractEyeFromLandmarks68(
  points: readonly LandmarkPoint[],
  eye: EyeBinding,
): LandmarkPoint[] {
  return [eye.p1, eye.p2, eye.p3, eye.p4, eye.p5, eye.p6].map((index) => points[index]);
}

export function extractEyesFromLandmarks68(points: readonly LandmarkPoint[]): {
  left: LandmarkPoint[];
  right: LandmarkPoint[];
} {
  return {
    left: extractEyeFromLandmarks68(points, LEFT_EYE_68),
    right: extractEyeFromLandmarks68(points, RIGHT_EYE_68),
  };
}

export function euclideanDistance(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Soukupová & Čech Eye Aspect Ratio for a single eye:
 *   EAR = (|p2 - p6| + |p3 - p5|) / (2 * |p1 - p4|)
 * Collapses when the eye closes (vertical spans shrink), stays stable
 * under head translation/rotation and scale.
 */
export function computeEyeAspectRatio(eye: readonly LandmarkPoint[]): number {
  if (eye.length !== 6) {
    throw new Error('Eye Aspect Ratio requires exactly six landmark points (p1..p6).');
  }
  const [p1, p2, p3, p4, p5, p6] = eye;
  const vertical = euclideanDistance(p2, p6) + euclideanDistance(p3, p5);
  const horizontal = euclideanDistance(p1, p4);
  if (horizontal < Number.EPSILON) return 0;
  return vertical / (2 * horizontal);
}

/** EAR averaged over both eyes — dampens squints and head-tilt noise. */
export function computeAverageEar(
  leftEye: readonly LandmarkPoint[],
  rightEye: readonly LandmarkPoint[],
): number {
  return (computeEyeAspectRatio(leftEye) + computeEyeAspectRatio(rightEye)) / 2;
}

export const DEFAULT_EAR_THRESHOLD = 0.21;

export const DEFAULT_CONSECUTIVE_FRAMES = 3;

export interface BlinkDetectorConfig {
  /** Eyes count as closed below this EAR. Tune 0.18–0.25 per camera/model. */
  earThreshold?: number;
  /** Closed frames required before a reopen registers as a valid blink. */
  consecutiveFrames?: number;
}

/** Structured per-frame output of the blink state engine. */
export interface BlinkMetrics {
  ear: number;
  isBlinking: boolean;
  blinkCount: number;
  lastBlinkDurationMs: number | null;
}

/**
 * Frame-by-frame blink detection state engine.
 *
 * Per frame: feed the averaged EAR into {@link processFrame}. While the
 * value sits under `earThreshold` a closed-frame counter increments;
 * once the eyes reopen after at least `consecutiveFrames` consecutive
 * closed frames, a single blink event is registered along with its
 * duration (t_open - t_closed).
 */
export class BlinkDetector {
  private readonly earThreshold: number;
  private readonly consecutiveFrames: number;
  private closedFrameCounter = 0;
  private totalBlinkCount = 0;
  private lastBlinkDurationMs: number | null = null;
  private closedAt: number | null = null;

  constructor(config: BlinkDetectorConfig = {}) {
    this.earThreshold = config.earThreshold ?? DEFAULT_EAR_THRESHOLD;
    this.consecutiveFrames = Math.max(1, config.consecutiveFrames ?? DEFAULT_CONSECUTIVE_FRAMES);
  }

  processFrame(ear: number, timestamp: number = performance.now()): BlinkMetrics {
    if (ear < this.earThreshold) {
      if (this.closedAt === null) this.closedAt = timestamp;
      this.closedFrameCounter += 1;
      return this.snapshot(ear, true);
    }

    if (this.closedAt !== null && this.closedFrameCounter >= this.consecutiveFrames) {
      this.totalBlinkCount += 1;
      this.lastBlinkDurationMs = Math.max(0, timestamp - this.closedAt);
    }
    this.closedFrameCounter = 0;
    this.closedAt = null;
    return this.snapshot(ear, false);
  }

  reset(): void {
    this.closedFrameCounter = 0;
    this.totalBlinkCount = 0;
    this.lastBlinkDurationMs = null;
    this.closedAt = null;
  }

  private snapshot(ear: number, isBlinking: boolean): BlinkMetrics {
    return {
      ear,
      isBlinking,
      blinkCount: this.totalBlinkCount,
      lastBlinkDurationMs: this.lastBlinkDurationMs,
    };
  }
}
