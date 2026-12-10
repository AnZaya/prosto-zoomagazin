/**
 * Компактный чистый генератор QR-кодов (ISO/IEC 18004, Version 2-L / 3-L / 4-L Byte mode)
 * Генерирует сканируемый SVG без внешних зависимостей.
 */
window.QRCodeSVG = (function () {
  // GF(256) tables with polynomial 0x11d
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Version specs (Level M, 1 block)
  const SPECS = [
    { ver: 2, size: 25, dataBytes: 28, ecBytes: 16, align: [6, 18] },
    { ver: 3, size: 29, dataBytes: 44, ecBytes: 26, align: [6, 22] },
    { ver: 4, size: 33, dataBytes: 64, ecBytes: 36, align: [6, 26] },
  ];

  function pickSpec(byteLen) {
    for (const s of SPECS) {
      if (byteLen + 2 <= s.dataBytes) return s;
    }
    return SPECS[SPECS.length - 1];
  }

  function buildCodewords(bytes, spec) {
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(Math.min(bytes.length, spec.dataBytes - 2), 8);
    for (let i = 0; i < Math.min(bytes.length, spec.dataBytes - 2); i++) {
      pushBits(bytes[i], 8);
    }
    const maxBits = spec.dataBytes * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    const pads = [0xec, 0x11];
    let p = 0;
    while (data.length < spec.dataBytes) {
      data.push(pads[p++ % 2]);
    }
    const ec = rsEncode(new Uint8Array(data), spec.ecBytes);
    return [...data, ...ec];
  }

  function makeMatrix(spec) {
    const n = spec.size;
    const mat = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
    const fixed = Array.from({ length: n }, () => new Uint8Array(n));

    const setFixed = (r, c, v) => {
      if (r >= 0 && r < n && c >= 0 && c < n) {
        mat[r][c] = v ? 1 : 0;
        fixed[r][c] = 1;
      }
    };

    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r, cc = c0 + c;
          if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setFixed(rr, cc, inOuter && (border || inner));
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // Alignment
    const [a0, a1] = spec.align;
    for (const ar of [a0, a1]) {
      for (const ac of [a0, a1]) {
        if ((ar === a0 && ac === a0) || (ar === a0 && ac === a1) || (ar === a1 && ac === a0)) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const on = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
            setFixed(ar + r, ac + c, on);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      setFixed(6, i, i % 2 === 0);
      setFixed(i, 6, i % 2 === 0);
    }

    // Dark module + reserve format info
    setFixed(n - 8, 8, 1);
    for (let i = 0; i < 9; i++) {
      if (!fixed[8][i]) fixed[8][i] = 1;
      if (!fixed[i][8]) fixed[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      if (!fixed[8][n - 1 - i]) fixed[8][n - 1 - i] = 1;
      if (!fixed[n - 1 - i][8]) fixed[n - 1 - i][8] = 1;
    }

    return { mat, fixed, n };
  }

  function placeData(mat, fixed, n, codewords) {
    const bits = [];
    for (const cw of codewords) {
      for (let b = 7; b >= 0; b--) bits.push((cw >> b) & 1);
    }
    let idx = 0;
    let up = true;
    for (let col = n - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < n; i++) {
        const row = up ? n - 1 - i : i;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!fixed[row][c]) {
            const bit = idx < bits.length ? bits[idx++] : 0;
            // Mask 0: (row + col) % 2 === 0
            mat[row][c] = bit ^ ((row + c) % 2 === 0 ? 1 : 0);
          }
        }
      }
      up = !up;
    }

    // Format info for Level M (00) + Mask 0 (000) => 5-bit 00000 -> BCH + XOR 0x5412 = 101010000010010 (0x5412)
    const fmt = 0x5412;
    const fmtBits = [];
    for (let i = 14; i >= 0; i--) fmtBits.push((fmt >> i) & 1);

    const coordsA = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    const coordsB = [
      [n - 1, 8], [n - 2, 8], [n - 3, 8], [n - 4, 8], [n - 5, 8], [n - 6, 8], [n - 7, 8],
      [8, n - 8], [8, n - 7], [8, n - 6], [8, n - 5], [8, n - 4], [8, n - 3], [8, n - 2], [8, n - 1],
    ];
    for (let i = 0; i < 15; i++) {
      mat[coordsA[i][0]][coordsA[i][1]] = fmtBits[i];
      mat[coordsB[i][0]][coordsB[i][1]] = fmtBits[i];
    }
  }

  function render(text, options = {}) {
    const sizePx = options.size || 220;
    const fg = options.fg || '#1B1B1B';
    const bg = options.bg || '#FFFFFF';
    const bytes = new TextEncoder().encode(String(text));
    const spec = pickSpec(bytes.length);
    const codewords = buildCodewords(bytes, spec);
    const { mat, fixed, n } = makeMatrix(spec);
    placeData(mat, fixed, n, codewords);

    const quiet = 2;
    const total = n + quiet * 2;
    let paths = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) {
          paths += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${total} ${total}" role="img" aria-label="QR-код заказа ${String(text)}">
      <rect width="${total}" height="${total}" rx="1.5" fill="${bg}"/>
      <path d="${paths}" fill="${fg}"/>
    </svg>`;
  }

  return { render };
})();
