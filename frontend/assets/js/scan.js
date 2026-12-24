/* QR / barcode scan helpers for FO inspection start flow */
(function () {
  'use strict';

  const FOScan = { _detector: null, _stream: null, _timer: null, _jsqr: false };

  // BarcodeDetector native (Chrome/Android) ATAU fallback jsQR (Safari/iOS/Firefox) — asal kamera browser ada.
  FOScan.supported = () => {
    const hasCam = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    return hasCam && (typeof window.BarcodeDetector === 'function' || typeof window.jsQR === 'function');
  };

  FOScan.normalize = (raw) => String(raw || '').trim();

  FOScan.qrFromHash = () => {
    const raw = (location.hash || '');
    const q = raw.indexOf('?');
    if (q < 0) return null;
    return FOScan.normalize(new URLSearchParams(raw.slice(q + 1)).get('qr'));
  };

  FOScan.stop = () => {
    if (FOScan._timer) { clearInterval(FOScan._timer); FOScan._timer = null; }
    if (FOScan._stream) {
      FOScan._stream.getTracks().forEach((t) => t.stop());
      FOScan._stream = null;
    }
  };

  /** Baca QR dari <video> lewat canvas + jsQR (fallback lintas browser). */
  function decodeWithJsQr(videoEl) {
    if (typeof window.jsQR !== 'function') return null;
    const vw = videoEl.videoWidth || 0, vh = videoEl.videoHeight || 0;
    if (!vw || !vh) return null;
    const scale = Math.min(1, 640 / Math.max(vw, vh));
    const w = Math.max(1, Math.round(vw * scale)), h = Math.max(1, Math.round(vh * scale));
    const c = FOScan._canvas || (FOScan._canvas = document.createElement('canvas'));
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(videoEl, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const res = window.jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
    return res && res.data ? res.data : null;
  }

  /**
   * Attach camera preview to videoEl; calls onToken once when a QR is read.
   */
  FOScan.startCamera = async (videoEl, onToken, onError) => {
    FOScan.stop();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (onError) onError(new Error('Kamera tidak didukung di perangkat ini. Tempel kode QR manual.'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      FOScan._stream = stream;
      videoEl.srcObject = stream;
      videoEl.setAttribute('playsinline', '');
      videoEl.muted = true;
      await videoEl.play();
    } catch (e) {
      const msg = (e && e.name === 'NotAllowedError')
        ? 'Izin kamera ditolak. Aktifkan izin kamera untuk situs ini di pengaturan browser, lalu coba lagi.'
        : (e && e.name === 'NotFoundError')
          ? 'Kamera tidak ditemukan di perangkat ini. Tempel kode QR manual.'
          : (e && e.message) || 'Kamera gagal dibuka';
      if (onError) onError(new Error(msg));
      return;
    }
    if (!FOScan.supported()) {
      if (onError) onError(new Error('Browser tidak mendukung pemindaian otomatis. Tempel token QR di kolom manual.'));
      return;
    }

    let native = null;
    if (typeof window.BarcodeDetector === 'function') {
      try { native = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { native = null; }
    }
    FOScan._detector = native;

    let locked = false;
    FOScan._timer = setInterval(async () => {
      if (locked || videoEl.readyState < 2) return;
      try {
        let raw = null;
        if (FOScan._detector) {
          const codes = await FOScan._detector.detect(videoEl);
          if (codes && codes.length) raw = FOScan.normalize(codes[0].rawValue);
        }
        if (!raw) raw = FOScan.normalize(decodeWithJsQr(videoEl));
        if (!raw) return;
        locked = true;
        FOScan.stop();
        onToken(raw);
      } catch (err) {
        /* ignore frame errors */
      }
    }, 300);
  };

  window.FOScan = FOScan;
})();
