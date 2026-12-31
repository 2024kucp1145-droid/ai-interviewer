/**
 * Face & Candidate Behavior Detection Module for FlexHire Proctoring.
 *
 * Uses MediaPipe Tasks Vision FaceDetector (loaded from CDN) with graceful
 * fallback to the browser-native Shape Detection API (window.FaceDetector)
 * when available, and clear error reporting if neither can load.
 *
 * Detects:
 * - Face presence / absence (FACE_NOT_DETECTED -> escalates to FACE_ABSENCE)
 * - Multiple faces in frame (MULTIPLE_FACES_DETECTED)
 * - Advisory looking-away heuristic based on keypoint/bounding-box geometry
 *   (never treated as definitive evidence of cheating)
 *
 * Privacy: Runs 100% locally in the browser; never uploads video frames.
 */

export class FaceDetectionMonitor {
  constructor({
    videoElement,
    eventClient,
    checkIntervalMs = 500,
    absenceWarningSeconds = 5,
    prolongedAbsenceSeconds = 15,
    lookingAwayThresholdSeconds = 6,
    minConfidence = 0.65,
    onStatusChange = null,
    onMetricsUpdate = null,
    onError = null,
  }) {
    this.videoElement = videoElement;
    this.eventClient = eventClient;
    this.checkIntervalMs = checkIntervalMs;
    this.absenceWarningSeconds = absenceWarningSeconds;
    this.prolongedAbsenceSeconds = prolongedAbsenceSeconds;
    this.lookingAwayThresholdSeconds = lookingAwayThresholdSeconds;
    this.minConfidence = minConfidence;
    this.onStatusChange = onStatusChange;
    this.onMetricsUpdate = onMetricsUpdate;
    this.onError = onError;

    this.detector = null;
    this.detectorBackend = null; // "mediapipe" | "native"
    this.active = false;
    this.status = 'INACTIVE';
    this._timer = null;
    this._noFaceSinceMs = null;
    this._lookingAwaySinceMs = null;
    this._absenceEscalated = false;
  }

  _setStatus(newStatus, message = '') {
    this.status = newStatus;
    if (this.onStatusChange) {
      this.onStatusChange(newStatus, message);
    }
    if (this.eventClient?.sessionId) {
      this.eventClient.updateMonitorStates({ face_detection: newStatus });
    }
  }

  _reportError(msg, err) {
    console.error('[FaceDetectionMonitor]', msg, err);
    if (this.onError) this.onError(msg, err);
  }

  async initializeModel() {
    if (this.detector) return true;

    // Primary: MediaPipe Tasks Vision BlazeFace Short Range
    try {
      const vision = await import(
        /* @vite-ignore */
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'
      );
      if (this.disposed) return false;
      const fileset = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
      );
      if (this.disposed) return false;
      this.detector = await vision.FaceDetector.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        minDetectionConfidence: this.minConfidence,
      });
      this.detectorBackend = 'mediapipe';
      return true;
    } catch (mpErr) {
      console.warn(
        '[FaceDetectionMonitor] MediaPipe load failed, trying native FaceDetector:',
        mpErr,
      );
    }

    // Secondary fallback: Browser experimental Shape Detection API
    if (typeof window !== 'undefined' && 'FaceDetector' in window) {
      try {
        this.detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 5 });
        this.detectorBackend = 'native';
        return true;
      } catch (nativeErr) {
        console.warn('[FaceDetectionMonitor] Native FaceDetector failed:', nativeErr);
      }
    }

    const errMsg =
      'Face-detection model failed to load (offline or CDN blocked). Camera monitoring remains active, but automated face detection is unavailable.';
    this._setStatus('WARNING', errMsg);
    this._reportError(errMsg, new Error('Face detection model unavailable'));
    return false;
  }

  async start() {
    const loaded = await this.initializeModel();
    if (this.disposed) {
      this.stop();
      return false;
    }
    if (!loaded) return false;

    this.active = true;
    this._noFaceSinceMs = null;
    this._lookingAwaySinceMs = null;
    this._absenceEscalated = false;
    this._setStatus('NORMAL', `Face detection active (${this.detectorBackend})`);

    this._timer = setInterval(() => this._tick(), this.checkIntervalMs);
    return true;
  }

  async _tick() {
    if (
      this.busy ||
      document.hidden ||
      !this.active ||
      !this.videoElement ||
      this.videoElement.readyState < 2
    ) {
      return;
    }

    try {
      this.busy = true;
      const detections = await this._detectFaces();
      if (!this.active) return;
      const faceCount = detections.length;
      const nowMs = Date.now();

      if (this.onMetricsUpdate) {
        this.onMetricsUpdate({ faceCount, backend: this.detectorBackend });
      }

      if (faceCount === 0) {
        this._lookingAwaySinceMs = null;
        if (!this._noFaceSinceMs) {
          this._noFaceSinceMs = nowMs;
        }
        const absentSeconds = (nowMs - this._noFaceSinceMs) / 1000;

        if (absentSeconds >= this.prolongedAbsenceSeconds) {
          this._setStatus('CRITICAL', `Prolonged face absence (${Math.round(absentSeconds)}s)`);
          this._absenceEscalated = true;
          await this.eventClient.emitEvent({
            eventType: 'FACE_ABSENCE',
            description: `Candidate face absent from camera frame for ${Math.round(absentSeconds)}s.`,
            severity: 'High',
            incidentKey: 'face_absence',
            cooldownMs: 15000,
            metadata: { absent_seconds: Math.round(absentSeconds) },
          });
        } else if (absentSeconds >= this.absenceWarningSeconds) {
          this._setStatus('WARNING', 'Face not detected in frame');
          await this.eventClient.emitEvent({
            eventType: 'FACE_NOT_DETECTED',
            description: 'Candidate face is not visible in the camera frame.',
            severity: 'Medium',
            incidentKey: 'face_not_detected',
            cooldownMs: 8000,
          });
        }
      } else {
        // Face(s) returned -> resolve any active absence incidents
        if (this._noFaceSinceMs) {
          const absentSeconds = (nowMs - this._noFaceSinceMs) / 1000;
          if (absentSeconds >= this.absenceWarningSeconds) {
            await this.eventClient.emitEvent({
              eventType: this._absenceEscalated ? 'FACE_ABSENCE' : 'FACE_NOT_DETECTED',
              incidentKey: this._absenceEscalated ? 'face_absence' : 'face_not_detected',
              resolveActive: true,
            });
          }
          this._noFaceSinceMs = null;
          this._absenceEscalated = false;
        }

        if (faceCount > 1) {
          this._lookingAwaySinceMs = null;
          this._setStatus('CRITICAL', `Multiple faces detected (${faceCount})`);
          await this.eventClient.emitEvent({
            eventType: 'MULTIPLE_FACES_DETECTED',
            description: `${faceCount} faces detected in the camera frame.`,
            severity: 'High',
            incidentKey: 'multiple_faces',
            cooldownMs: 10000,
            metadata: { face_count: faceCount },
          });
        } else {
          // Single face: check advisory looking-away heuristic
          const lookingAway = this._isLikelyLookingAway(detections[0]);
          if (lookingAway) {
            if (!this._lookingAwaySinceMs) this._lookingAwaySinceMs = nowMs;
            const awaySec = (nowMs - this._lookingAwaySinceMs) / 1000;
            if (awaySec >= this.lookingAwayThresholdSeconds) {
              this._setStatus('WARNING', 'Looking away (advisory)');
              await this.eventClient.emitEvent({
                eventType: 'LOOKING_AWAY',
                description: `Candidate appeared to look away for ${Math.round(awaySec)}s (advisory only).`,
                severity: 'Low',
                incidentKey: 'looking_away',
                cooldownMs: 12000,
              });
            }
          } else {
            this._lookingAwaySinceMs = null;
            this._setStatus('NORMAL', 'One face in frame');
          }
        }
      }
    } catch (err) {
      this.stop();
      this._setStatus('WARNING', 'Face detection unavailable');
      this.onError?.('Detection stopped', err);
    } finally {
      this.busy = false;
    }
  }

  async _detectFaces() {
    if (this.detectorBackend === 'mediapipe') {
      const result = this.detector.detectForVideo(this.videoElement, performance.now());
      return result?.detections || [];
    }
    if (this.detectorBackend === 'native') {
      return await this.detector.detect(this.videoElement);
    }
    return [];
  }

  _isLikelyLookingAway(detection) {
    // MediaPipe provides boundingBox + keypoints (rightEye, leftEye, noseTip)
    const box = detection.boundingBox;
    if (!box || !this.videoElement.videoWidth) return false;

    const frameW = this.videoElement.videoWidth;
    const centerX = ((box.originX ?? box.x) + box.width / 2) / frameW;
    // Far off-center horizontally
    if (centerX < 0.18 || centerX > 0.82) return true;

    const keypoints = detection.keypoints;
    if (keypoints && keypoints.length >= 3) {
      const rightEye = keypoints[0];
      const leftEye = keypoints[1];
      const nose = keypoints[2];
      const eyeMidX = (rightEye.x + leftEye.x) / 2;
      const eyeSpan = Math.abs(leftEye.x - rightEye.x);
      if (eyeSpan > 0.01) {
        const yawRatio = Math.abs(nose.x - eyeMidX) / eyeSpan;
        if (yawRatio > 0.45) return true;
      }
    }
    return false;
  }

  stop() {
    this.disposed = true;
    this.active = false;
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    if (this.detector && typeof this.detector.close === 'function') {
      try {
        this.detector.close();
      } catch {
        // Ignore close errors
      }
    }
    this.detector = null;
    this._setStatus('INACTIVE', 'Face detection stopped');
  }
}
