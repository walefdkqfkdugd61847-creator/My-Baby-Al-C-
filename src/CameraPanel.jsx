import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, ScanFace, ShieldCheck, Sparkles } from 'lucide-react';
import { useT } from './lib/i18n.js';
import { classifyEmotion, makeSmoother, EMOTION_EMOJI } from './lib/emotion.js';

export default function CameraPanel({ onFacePose, onCameraChange, onEmotion, emotionAware = false, onToggleEmotion }) {
  const t = useT();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const rafRef = useRef(0);
  const sessionRef = useRef(0);
  const lastDetectRef = useRef(0);
  const awareRef = useRef(emotionAware);
  const onEmotionRef = useRef(onEmotion);
  const smoothRef = useRef(makeSmoother());
  const [seen, setSeen] = useState('');
  useEffect(() => { awareRef.current = emotionAware; if (!emotionAware) setSeen(''); }, [emotionAware]);
  useEffect(() => { onEmotionRef.current = onEmotion; }, [onEmotion]);

  const [cameraOn, setCameraOn] = useState(false);
  const [starting, setStarting] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [faceFound, setFaceFound] = useState(false);
  const [status, setStatus] = useState('Camera is off');
  const [error, setError] = useState('');

  // Let the parent show a "camera is on" dot even while this panel is hidden.
  useEffect(() => { onCameraChange?.(cameraOn); }, [cameraOn, onCameraChange]);

  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      try { landmarkerRef.current?.close(); } catch {}
      landmarkerRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, []);

  function stopTracking() {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    try { landmarkerRef.current?.close(); } catch {}
    landmarkerRef.current = null;
    setTracking(false);
    setTrackingBusy(false);
    setFaceFound(false);
    onFacePose?.(null);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function stopCamera() {
    sessionRef.current += 1;
    stopTracking();
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
    setStarting(false);
    setError('');
    setStatus('Camera is off');
  }

  async function startCamera() {
    if ((starting || cameraOn)) return;
    setStarting(true);
    setError('');
    setStatus('Waiting for camera permission…');
    const session = ++sessionRef.current;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access requires HTTPS and a supported browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 480 },
          height: { ideal: 360 },
          frameRate: { ideal: 15, max: 20 }
        }
      });

      if (sessionRef.current !== session) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error('The camera preview element is missing.');

      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();

      if (sessionRef.current !== session) return;

      setCameraOn(true);
      setStarting(false);
      setStatus('Camera preview is running');
    } catch (err) {
      if (sessionRef.current !== session) return;
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setCameraOn(false);
      setStarting(false);
      setStatus('Camera could not start');
      setError(err?.message || 'Camera could not start. Check browser permissions.');
    }
  }

  async function startFaceTracking() {
    if (!cameraOn || trackingBusy || tracking) return;
    setTrackingBusy(true);
    setError('');
    setStatus('Loading face tracking separately…');
    const session = sessionRef.current;

    try {
      // Load MediaPipe only after the camera preview is already visible.
      const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );

      if (sessionRef.current !== session || !streamRef.current) return;

      const model = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'CPU'
        },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true
      });

      if (sessionRef.current !== session || !streamRef.current) {
        model.close();
        return;
      }

      landmarkerRef.current = model;
      setTracking(true);
      setTrackingBusy(false);
      setStatus('Camera and face tracking are running');
      trackFrames(session);
    } catch (err) {
      if (sessionRef.current !== session) return;
      console.error('Face tracking unavailable:', err);
      setTrackingBusy(false);
      setTracking(false);
      setStatus('Camera preview is running · tracking unavailable');
      setError('The camera is working. Face tracking could not load on this attempt; the preview remains active.');
    }
  }

  function trackFrames(session) {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const model = landmarkerRef.current;
    if (!video || !canvas || !model) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setError('Face overlay is not supported by this browser.');
      return;
    }

    const draw = (now) => {
      if (sessionRef.current !== session || !streamRef.current || !landmarkerRef.current) return;

      if (video.readyState < 2 || !video.videoWidth) {
        rafRef.current = requestAnimationFrame(draw);
        return;
      }

      if (now - lastDetectRef.current >= 120) {
        lastDetectRef.current = now;
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        try {
          const result = landmarkerRef.current.detectForVideo(video, now);
          const points = result.faceLandmarks?.[0];
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          if (points) {
            setFaceFound(v => v || true);
            const left = points[33];
            const right = points[263];
            const nose = points[1];
            const midX = (left.x + right.x) / 2;
            const midY = (left.y + right.y) / 2;
            const eyeWidth = Math.max(Math.abs(right.x - left.x), 0.001);

            onFacePose?.({
              yaw: Math.max(-1, Math.min(1, (nose.x - midX) / eyeWidth)),
              pitch: Math.max(-1, Math.min(1, (nose.y - midY) / eyeWidth)),
              roll: Math.atan2(right.y - left.y, right.x - left.x),
              x: (0.5 - nose.x) * 2,
              y: (0.5 - nose.y) * 2
            });

            if (awareRef.current) {
              const { emotion } = classifyEmotion(result.faceBlendshapes?.[0]?.categories);
              const stable = smoothRef.current(emotion);
              if (stable) { setSeen(stable); onEmotionRef.current?.(stable); }
            }

            ctx.fillStyle = '#ff8af2';
            for (let i = 0; i < points.length; i += 6) {
              ctx.beginPath();
              ctx.arc(points[i].x * canvas.width, points[i].y * canvas.height, 2, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            setFaceFound(v => v ? false : v);
            onFacePose?.(null);
          }
        } catch (err) {
          console.warn('A face-tracking frame was skipped:', err);
        }
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    lastDetectRef.current = 0;
    rafRef.current = requestAnimationFrame(draw);
  }

  return (
    <section className="panel camera-panel">
      <h3><Camera size={17} /> {t('Camera & face tracking')}</h3>

      <div className="camera-preview">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={cameraOn ? 'visible' : ''}
        />
        <canvas
          ref={canvasRef}
          className={cameraOn && tracking ? 'visible overlay' : 'overlay'}
        />
        {!cameraOn && (
          <div className="camera-placeholder">
            <CameraOff size={28} />
            <span>{starting ? 'Starting camera…' : 'Camera preview is off'}</span>
          </div>
        )}
        {cameraOn && <span className="camera-live"><i /> LIVE</span>}
      </div>

      <div className="camera-status">
        <ScanFace size={15} />
        <span>{status}</span>
        <b className={faceFound ? 'on' : ''}>
          {faceFound ? 'FACE FOUND' : tracking ? 'SEARCHING' : cameraOn ? 'PREVIEW' : 'OFF'}
        </b>
      </div>

      {!cameraOn ? (
        <button className="camera-toggle" onClick={startCamera} disabled={starting}>
          <Camera size={16} /> {starting ? 'Starting…' : t('Open camera')}
        </button>
      ) : (
        <div className="camera-controls">
          <button className="camera-toggle" onClick={stopCamera}>
            <CameraOff size={16} /> {t('Turn camera off')}
          </button>
          <button
            className="camera-toggle tracking-toggle"
            onClick={tracking ? stopTracking : startFaceTracking}
            disabled={trackingBusy}
          >
            <Sparkles size={16} />
            {trackingBusy ? 'Loading tracker…' : tracking ? t('Stop face tracking') : t('Enable face tracking')}
          </button>
        </div>
      )}

      <label className="check emo-toggle">
        <input type="checkbox" checked={emotionAware} onChange={(e) => onToggleEmotion?.(e.target.checked)} />
        <span>{t('Let her notice my mood (needs face tracking)')}</span>
      </label>
      {emotionAware && tracking && (
        <p className="muted emo-seen">She sees: {seen ? `${EMOTION_EMOJI[seen]} ${seen}` : '…'}</p>
      )}

      {error && <p className="camera-error" role="status">{error}</p>}

      <p className="privacy-note">
        <ShieldCheck size={13} />
        Camera starts only after permission. Video processing stays in this browser.
      </p>
      <p className="muted">
        First open the camera preview. Face tracking is an optional second step.
      </p>
    </section>
  );
}
