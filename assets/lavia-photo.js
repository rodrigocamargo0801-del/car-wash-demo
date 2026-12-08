/* Local-only, bounded photo preparation. No upload, storage or external URL. */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LavIAPhoto = api;
}(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  var MAX_BYTES = 25 * 1024 * 1024;
  var MAX_EDGE = 1200;
  var MAX_URL_LENGTH = 1333350;
  var TIMEOUT_MS = 20000;
  // Preserve the former .8 / while(quality > .35) decrement behavior, including .3.
  var QUALITIES = [0.8, 0.7, 0.6, 0.5, 0.4, 0.3];
  var MESSAGES = {
    INVALID_FILE: 'Escolha uma imagem JPEG, PNG, WebP ou GIF.',
    TOO_LARGE: 'A imagem selecionada ultrapassa 25 MB. Escolha uma cópia menor.',
    UNSUPPORTED_FORMAT: 'Não reconheci o formato da imagem. Use JPEG, PNG, WebP ou GIF.',
    READ_FAILED: 'Não foi possível abrir o arquivo selecionado. Escolha a foto novamente.',
    DECODE_FAILED: 'Não foi possível abrir esta imagem. Use outra cópia JPEG ou PNG.',
    INVALID_DIMENSIONS: 'A imagem não tem dimensões válidas. Escolha outra foto.',
    INVALID_CROP: 'Não foi possível recortar o original com segurança. Selecione a foto novamente.',
    CANVAS_UNAVAILABLE: 'O navegador não conseguiu preparar a foto.',
    ENCODE_FAILED: 'Não foi possível gerar a cópia JPEG. Escolha outra foto.',
    OUTPUT_TOO_LARGE: 'Esta foto continua muito grande. Escolha uma imagem menor.',
    TIMEOUT: 'A foto demorou demais para abrir. Tente novamente ou escolha uma cópia menor.',
    PREPARE_FAILED: 'Não foi possível preparar a foto. Use outra cópia JPEG ou PNG.'
  };

  function failure(code) {
    var error = new Error(MESSAGES[code]);
    error.name = 'LavIAPhotoError';
    error.code = 'PHOTO_' + code;
    return error;
  }
  function safeError(error) {
    var code = error && typeof error.code === 'string' && error.code.indexOf('PHOTO_') === 0 ? error.code.slice(6) : '';
    return error && error.name === 'LavIAPhotoError' && Object.prototype.hasOwnProperty.call(MESSAGES, code)
      ? failure(code) : failure('PREPARE_FAILED');
  }
  function signature(bytes) {
    if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
    if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every(function (v, i) { return bytes[i] === v; })) return 'image/png';
    var ascii = function (start, end) { return String.fromCharCode.apply(null, bytes.subarray(start, end)); };
    if (bytes.length >= 6 && ['GIF87a', 'GIF89a'].indexOf(ascii(0, 6)) !== -1) return 'image/gif';
    if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
    return '';
  }

  async function prepare(file, options) {
    options = options || {};
    // Snapshot crop coordinates before asynchronous decoding. This path reuses
    // the original file, never an enlarged copy of the 1200-pixel preview.
    var crop = options.crop ? { ...options.crop } : null;
    var expected = options.expectedDimensions ? { ...options.expectedDimensions } : null;
    if (crop && (!['x','y','width','height'].every(function (k) { return Number.isFinite(crop[k]); }) ||
        crop.x < 0 || crop.y < 0 || crop.width <= 0 || crop.height <= 0 ||
        crop.x + crop.width > 1.00000001 || crop.y + crop.height > 1.00000001 ||
        !expected || !Number.isInteger(expected.width) || !Number.isInteger(expected.height) ||
        expected.width < 1 || expected.height < 1 || expected.width > 8192 || expected.height > 8192 ||
        expected.width * expected.height > 16000000)) throw failure('INVALID_CROP');
    // Validate the byte bound before reading a header, creating a Blob or decoding.
    if (!file || !Number.isFinite(file.size) || file.size <= 0 || typeof file.slice !== 'function') throw failure('INVALID_FILE');
    if (file.size > MAX_BYTES) throw failure('TOO_LARGE');
    var declaredType = typeof file.type === 'string' ? file.type.trim().toLowerCase() : '';
    if (declaredType && declaredType !== 'application/octet-stream' && declaredType.indexOf('image/') !== 0) throw failure('INVALID_FILE');

    var bitmap = null, image = null, objectUrl = null, canvas = null, reader = null;
    var finished = false, expired = false, deadline = Date.now() + TIMEOUT_MS, timer;
    function stage(value) {
      // Observability never includes the file name, MIME, bytes, image or URL.
      if (typeof options.onStage === 'function') try { options.onStage(value); } catch { /* UI feedback cannot prevent cleanup. */ }
    }
    function active() {
      if (finished || expired || Date.now() >= deadline) { expired = true; throw failure('TIMEOUT'); }
    }
    function closeBitmap(value) { try { if (value && typeof value.close === 'function') value.close(); } catch { /* Best-effort resource cleanup. */ } }
    function cleanup() {
      closeBitmap(bitmap); bitmap = null;
      if (reader) { reader.onload = null; reader.onerror = null; reader.onabort = null; try { reader.abort(); } catch { /* Already complete. */ } reader = null; }
      if (image) { image.onload = null; image.onerror = null; try { image.removeAttribute('src'); } catch { /* Detached image. */ } image = null; }
      if (objectUrl) { try { root.URL.revokeObjectURL(objectUrl); } catch { /* Already revoked. */ } objectUrl = null; }
      if (canvas) { try { canvas.width = 0; canvas.height = 0; } catch { /* Best effort. */ } canvas = null; }
    }
    async function header() {
      try {
        var part = file.slice(0, 16), buffer;
        if (typeof part.arrayBuffer === 'function') buffer = await part.arrayBuffer();
        else if (typeof root.FileReader === 'function') buffer = await new Promise(function (resolve, reject) {
          reader = new root.FileReader();
          reader.onload = function () { resolve(reader.result); };
          reader.onerror = reader.onabort = function () { reject(failure('READ_FAILED')); };
          reader.readAsArrayBuffer(part);
        });
        else throw failure('READ_FAILED');
        active();
        return new Uint8Array(buffer);
      } catch { active(); throw failure('READ_FAILED'); }
    }
    async function decode(blob) {
      stage('decoding'); active();
      if (typeof root.createImageBitmap === 'function') {
        try {
          var decoded = await root.createImageBitmap(blob);
          if (finished || expired || Date.now() >= deadline) { closeBitmap(decoded); active(); }
          bitmap = decoded;
          return bitmap;
        } catch { active(); }
      }
      stage('fallback'); active();
      if (typeof root.Image !== 'function' || !root.URL || typeof root.URL.createObjectURL !== 'function') throw failure('DECODE_FAILED');
      return new Promise(function (resolve, reject) {
        try {
          objectUrl = root.URL.createObjectURL(blob);
          if (typeof objectUrl !== 'string' || objectUrl.indexOf('blob:') !== 0) throw failure('DECODE_FAILED');
          image = new root.Image();
          image.onload = function () { resolve(image); };
          image.onerror = function () { reject(failure('DECODE_FAILED')); };
          image.src = objectUrl;
        } catch { reject(failure('DECODE_FAILED')); }
      });
    }
    async function work() {
      stage('checking'); active();
      var type = signature(await header()); active();
      if (!type) throw failure('UNSUPPORTED_FORMAT');
      // Trust recognized file bytes, never an extension. Normalize missing/generic or incorrect image MIME locally.
      var blob = declaredType === type ? file : new root.Blob([file], { type: type });
      var decoded = await decode(blob); active();
      var width = decoded === image ? decoded.naturalWidth : decoded.width;
      var height = decoded === image ? decoded.naturalHeight : decoded.height;
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw failure('INVALID_DIMENSIONS');
      if (crop && (width !== expected.width || height !== expected.height)) throw failure('INVALID_CROP');
      stage('resizing'); active();
      var sx = crop ? Math.floor(crop.x * width) : 0;
      var sy = crop ? Math.floor(crop.y * height) : 0;
      var sw = crop ? Math.min(width, Math.ceil((crop.x + crop.width) * width)) - sx : width;
      var sh = crop ? Math.min(height, Math.ceil((crop.y + crop.height) * height)) - sy : height;
      var scale = crop ? MAX_EDGE / Math.max(sw, sh) : Math.min(1, MAX_EDGE / Math.max(width, height));
      canvas = root.document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(sw * scale));
      canvas.height = Math.max(1, Math.round(sh * scale));
      var context = canvas.getContext('2d');
      if (!context) throw failure('CANVAS_UNAVAILABLE');
      context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
      if (crop) { context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high'; context.drawImage(decoded, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height); }
      else context.drawImage(decoded, 0, 0, canvas.width, canvas.height);
      active();
      for (var i = 0; i < QUALITIES.length; i++) {
        var url;
        try { url = canvas.toDataURL('image/jpeg', QUALITIES[i]); } catch { throw failure('ENCODE_FAILED'); }
        active();
        if (typeof url !== 'string' || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(url) || (url.length - 23) % 4 !== 0) throw failure('ENCODE_FAILED');
        if (url.length <= MAX_URL_LENGTH) {
          // Separate transient callback, not progress/logging or serialized photo data.
          if (!crop && typeof options.onPrepared === 'function') try { options.onPrepared({ blob: blob, width: width, height: height }); } catch { /* Retention is optional. */ }
          return url;
        }
      }
      throw failure('OUTPUT_TOO_LARGE');
    }
    try {
      var timeout = new Promise(function (_resolve, reject) {
        timer = root.setTimeout(function () { expired = true; reject(failure('TIMEOUT')); }, TIMEOUT_MS);
      });
      return await Promise.race([work(), timeout]);
    } catch (error) { throw safeError(error); }
    finally { finished = true; root.clearTimeout(timer); cleanup(); }
  }
  return Object.freeze({ prepare: prepare });
}));
