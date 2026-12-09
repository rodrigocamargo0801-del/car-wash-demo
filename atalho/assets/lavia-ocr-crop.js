/* Local-only crop preparation for the existing LavIA photo. No storage or requests. */
(function (root) {
  'use strict';

  var MIN_SIZE = 0.03;
  var MAX_EDGE = 1200;
  var MAX_URL_LENGTH = 1333350;
  var DECODE_TIMEOUT_MS = 5000;
  var JPEG_QUALITIES = [0.90, 0.82, 0.74, 0.66, 0.58, 0.50, 0.42, 0.34, 0.26];

  function finiteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function object(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function clamp(value, low, high) {
    return Math.min(high, Math.max(low, value));
  }

  // Return a new rectangle; preserve its size where possible, then keep it inside the photo.
  function normalize(rect) {
    if (!object(rect) || !finiteNumber(rect.x) || !finiteNumber(rect.y) ||
        !finiteNumber(rect.width) || !finiteNumber(rect.height) ||
        rect.width <= 0 || rect.height <= 0) {
      throw new TypeError('Seleção de recorte inválida.');
    }
    var width = clamp(rect.width, MIN_SIZE, 1);
    var height = clamp(rect.height, MIN_SIZE, 1);
    return {
      x: clamp(rect.x, 0, 1 - width),
      y: clamp(rect.y, 0, 1 - height),
      width: width,
      height: height
    };
  }

  function fromPoints(a, b) {
    if (!object(a) || !object(b) || !finiteNumber(a.x) || !finiteNumber(a.y) ||
        !finiteNumber(b.x) || !finiteNumber(b.y)) {
      throw new TypeError('Pontos de recorte inválidos.');
    }
    var ax = clamp(a.x, 0, 1);
    var ay = clamp(a.y, 0, 1);
    var bx = clamp(b.x, 0, 1);
    var by = clamp(b.y, 0, 1);
    return normalize({
      x: Math.min(ax, bx),
      y: Math.min(ay, by),
      width: Math.abs(bx - ax),
      height: Math.abs(by - ay)
    });
  }

  function validateDataUrl(url, requiredType) {
    if (typeof url !== 'string' || url.length > MAX_URL_LENGTH) {
      throw new TypeError('A foto local excede o limite permitido ou é inválida.');
    }
    var match = /^data:image\/(jpeg|png);base64,/.exec(url);
    if (!match || (requiredType && match[1] !== requiredType)) {
      throw new TypeError('Use uma foto JPEG ou PNG local.');
    }
    var payload = url.slice(match[0].length);
    var base64Match = /^[A-Za-z0-9+/]+={0,2}$/.exec(payload);
    if (!payload || payload.length % 4 !== 0 || !base64Match || base64Match[0].length !== payload.length) {
      throw new TypeError('Dados da foto inválidos.');
    }
    // Decode only a short signature here; Image subsequently validates the whole file.
    var signature;
    try {
      signature = root.atob(payload.slice(0, Math.min(16, payload.length)));
    } catch {
      throw new TypeError('Dados da foto inválidos.');
    }
    var jpeg = signature.slice(0, 3) === '\xff\xd8\xff';
    var png = signature.slice(0, 8) === '\x89PNG\r\n\x1a\n';
    if ((match[1] === 'jpeg' && !jpeg) || (match[1] === 'png' && !png)) {
      throw new TypeError('O conteúdo da foto não corresponde ao formato informado.');
    }
    return url;
  }

  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      var image = new root.Image();
      var finished = false;
      var timer;

      function finish(error) {
        if (finished) return;
        finished = true;
        root.clearTimeout(timer);
        image.onload = null;
        image.onerror = null;
        if (error) {
          // Remove only this helper's source, without assigning an empty/network URL.
          if (typeof image.removeAttribute === 'function') image.removeAttribute('src');
          reject(error);
        } else {
          resolve(image);
        }
      }

      image.onload = function () { finish(); };
      image.onerror = function () { finish(new Error('Não foi possível abrir a foto local.')); };
      timer = root.setTimeout(function () {
        finish(new Error('A foto demorou demais para abrir. Tente novamente.'));
      }, DECODE_TIMEOUT_MS);
      try {
        image.src = url;
      } catch {
        finish(new Error('Não foi possível abrir a foto local.'));
      }
    });
  }

  async function render(url, rect) {
    // Snapshot all inputs before yielding. Caller changes cannot alter an in-flight crop.
    var selection = normalize(rect);
    var sourceUrl = validateDataUrl(url);
    var image = await loadImage(sourceUrl);
    var naturalWidth = image.naturalWidth;
    var naturalHeight = image.naturalHeight;
    if (!Number.isInteger(naturalWidth) || !Number.isInteger(naturalHeight) ||
        naturalWidth < 1 || naturalHeight < 1 ||
        naturalWidth > MAX_EDGE || naturalHeight > MAX_EDGE) {
      throw new Error('A foto deve ter entre 1 e 1200 pixels em cada dimensão.');
    }

    // Integer source bounds include the selected edge pixels and never leave the photo.
    var sx = Math.min(naturalWidth - 1, Math.floor(selection.x * naturalWidth));
    var sy = Math.min(naturalHeight - 1, Math.floor(selection.y * naturalHeight));
    var right = Math.min(naturalWidth, Math.ceil((selection.x + selection.width) * naturalWidth));
    var bottom = Math.min(naturalHeight, Math.ceil((selection.y + selection.height) * naturalHeight));
    var sw = Math.max(1, right - sx);
    var sh = Math.max(1, bottom - sy);
    var scale = MAX_EDGE / Math.max(sw, sh);
    var canvas = root.document.createElement('canvas');
    canvas.width = Math.min(MAX_EDGE, Math.max(1, Math.round(sw * scale)));
    canvas.height = Math.min(MAX_EDGE, Math.max(1, Math.round(sh * scale)));
    try {
      var context = canvas.getContext('2d');
      if (!context) throw new Error('Seu navegador não conseguiu preparar o recorte.');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      for (var i = 0; i < JPEG_QUALITIES.length; i += 1) {
        var result = canvas.toDataURL('image/jpeg', JPEG_QUALITIES[i]);
        if (typeof result !== 'string' || result.indexOf('data:image/jpeg;base64,') !== 0) {
          throw new Error('Seu navegador não conseguiu gerar o recorte JPEG.');
        }
        if (result.length <= MAX_URL_LENGTH) return validateDataUrl(result, 'jpeg');
      }
      throw new Error('O recorte excede o limite permitido. Selecione uma área menor.');
    } finally {
      // Release the temporary backing buffer. The original URL/photo is never changed.
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  root.LavIACrop = Object.freeze({ normalize: normalize, fromPoints: fromPoints, render: render });
}(window));
