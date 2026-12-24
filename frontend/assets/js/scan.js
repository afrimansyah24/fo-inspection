/* QR / barcode scan helpers for FO inspection start flow */
(function () {
  'use strict';

  const FOScan = { _detector: null, _stream: null, _timer: null, _canvas: null };

  FOScan.isFoToken = (raw) => /^FOI\|(area|eq)\|/i.test(FOScan.normalize(raw));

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

  /**
   * Baca QR dari <video> lewat canvas + jsQR.
   * cropCenter: fokus ke kotak tengah ~70% frame (lebih akurat untuk label kecil).
   */
  function decodeWithJsQr(videoEl, cropCenter) {
    if (typeof window.jsQR !== 'function') return null;
    const vw = videoEl.videoWidth || 0;
    const vh = videoEl.videoHeight || 0;
    if (!vw || !vh) return null;

    let sx = 0; let sy = 0; let sw = vw; let sh = vh;
    if (cropCenter) {
      sw = Math.floor(vw * 0.72);
      sh = Math.floor(vh * 0.72);
      sx = Math.floor((vw - sw) / 2);
      sy = Math.floor((vh - sh) / 2);
    }

    const scale = Math.min(1, 720 / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    const c = FOScan._canvas || (FOScan._canvas = document.createElement('canvas'));
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const tryParse = (inv) => window.jsQR(img.data, w, h, { inversionAttempts: inv });
    let res = tryParse('attemptBoth');
    if (!res || !res.data) res = tryParse('dontInvert');
    return res && res.data ? res.data : null;
  }

  async function detectNative(videoEl) {
    if (!FOScan._detector) return null;
    const codes = await FOScan._detector.detect(videoEl);
    if (!codes || !codes.length) return null;
    return FOScan.normalize(codes[0].rawValue);
  }

  /**
   * Attach camera preview; onToken dipanggil sekali saat token FO stabil terbaca (2 frame sama).
   */
  FOScan.startCamera = async (videoEl, onToken, onError) => {
    FOScan.stop();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (onError) onError(new Error('Kamera tidak didukung di perangkat ini. Tempel kode QR manual.'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
          focusMode: { ideal: 'continuous' },
        },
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
    let lastRaw = '';
    let stable = 0;
    const NEED_STABLE = 2;

    FOScan._timer = setInterval(async () => {
      if (locked || videoEl.readyState < 2) return;
      try {
        let raw = await detectNative(videoEl);
        if (!raw) raw = FOScan.normalize(decodeWithJsQr(videoEl, true));
        if (!raw) raw = FOScan.normalize(decodeWithJsQr(videoEl, false));
        if (!raw) { lastRaw = ''; stable = 0; return; }

        if (!FOScan.isFoToken(raw)) {
          lastRaw = '';
          stable = 0;
          return;
        }

        if (raw === lastRaw) stable += 1;
        else { lastRaw = raw; stable = 1; }
        if (stable < NEED_STABLE) return;

        locked = true;
        FOScan.stop();
        onToken(raw);
      } catch (err) {
        /* ignore frame errors */
      }
    }, 180);
  };

  window.FOScan = FOScan;
})();