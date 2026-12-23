/* QR / barcode scan helpers for FO inspection start flow */
(function () {
  'use strict';

  const FOScan = { _detector: null, _stream: null, _timer: null };

  FOScan.supported = () => typeof window.BarcodeDetector === 'function';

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
      await videoEl.play();
    } catch (e) {
      if (onError) onError(e);
      return;
    }
    if (!FOScan.supported()) {
      if (onError) onError(new Error('Browser tidak mendukung pemindaian otomatis. Tempel token QR di kolom manual.'));
      return;
    }
    try {
      FOScan._detector = new BarcodeDetector({ formats: ['qr_code'] });
    } catch (e) {
      if (onError) onError(e);
      return;
    }
    let locked = false;
    FOScan._timer = setInterval(async () => {
      if (locked || videoEl.readyState < 2) return;
      try {
        const codes = await FOScan._detector.detect(videoEl);
        if (!codes || !codes.length) return;
        const raw = FOScan.normalize(codes[0].rawValue);
        if (!raw) return;
        locked = true;
        FOScan.stop();
        onToken(raw);
      } catch (err) {
        /* ignore frame errors */
      }
    }, 350);
  };

  window.FOScan = FOScan;
})();