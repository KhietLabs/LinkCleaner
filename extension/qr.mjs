// Pure local ISO/IEC 18004 Byte-mode QR Code SVG encoder (Versions 1..12, ECC Level L, 0 external calls)
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const gfMul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function rsEncode(data, ecLen) {
  let gen = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], EXP[i]);
    }
    gen = next;
  }
  const rem = new Uint8Array(ecLen);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
  }
  return rem;
}

// [totalDataCodewords, ecCodewordsPerBlock, numBlocksGroup1, dataPerBlock1, numBlocksGroup2, dataPerBlock2] for ECC Level L, v1..v12
const V_L = [
  null,
  [19, 7, 1, 19, 0, 0],
  [34, 10, 1, 34, 0, 0],
  [55, 15, 1, 55, 0, 0],
  [80, 20, 1, 80, 0, 0],
  [108, 26, 1, 108, 0, 0],
  [136, 18, 2, 68, 0, 0],
  [156, 20, 2, 78, 0, 0],
  [194, 24, 2, 97, 0, 0],
  [232, 30, 2, 116, 0, 0],
  [274, 18, 2, 68, 2, 69],
  [324, 20, 4, 81, 0, 0],
  [370, 24, 2, 92, 2, 93],
];

const ALIGN = [
  [], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58],
];

function bchFormat(ecMaskBits) {
  let d = ecMaskBits << 10;
  for (let i = 14; i >= 10; i--) if ((d >> i) & 1) d ^= 0x537 << (i - 10);
  return ((ecMaskBits << 10) | d) ^ 0x5412;
}

function bchVersion(ver) {
  let d = ver << 12;
  for (let i = 17; i >= 12; i--) if ((d >> i) & 1) d ^= 0x1f25 << (i - 12);
  return (ver << 12) | d;
}

export function renderQrSvg(text) {
  const bytes = new TextEncoder().encode(text);
  let ver = 1;
  while (ver <= 12) {
    const cap = V_L[ver][0] - (ver >= 10 ? 3 : 2);
    if (bytes.length <= cap) break;
    ver++;
  }
  if (ver > 12) return "";

  const [totalData, ecLen, g1, d1, g2, d2] = V_L[ver];
  const bits = [];
  const pushBits = (val, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, ver >= 10 ? 16 : 8);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, totalData * 8 - bits.length));
  while (bits.length & 7) bits.push(0);
  const dataWords = new Uint8Array(totalData);
  for (let i = 0; i < bits.length >> 3; i++) {
    let w = 0;
    for (let j = 0; j < 8; j++) w = (w << 1) | bits[(i << 3) + j];
    dataWords[i] = w;
  }
  for (let i = bits.length >> 3, p = 0; i < totalData; i++, p ^= 1) {
    dataWords[i] = p ? 0x11 : 0xec;
  }

  const blocks = [], ecs = [];
  let offset = 0;
  for (let i = 0; i < g1; i++) {
    const slice = dataWords.subarray(offset, offset + d1);
    blocks.push(slice);
    ecs.push(rsEncode(slice, ecLen));
    offset += d1;
  }
  for (let i = 0; i < g2; i++) {
    const slice = dataWords.subarray(offset, offset + d2);
    blocks.push(slice);
    ecs.push(rsEncode(slice, ecLen));
    offset += d2;
  }
  const finalWords = [];
  const maxD = Math.max(d1, d2);
  for (let i = 0; i < maxD; i++) {
    for (const b of blocks) if (i < b.length) finalWords.push(b[i]);
  }
  for (let i = 0; i < ecLen; i++) {
    for (const e of ecs) finalWords.push(e[i]);
  }

  const size = ver * 4 + 17;
  const grid = Array.from({ length: size }, () => new Uint8Array(size));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));
  const setFn = (r, c, v) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      grid[r][c] = v ? 1 : 0;
      reserved[r][c] = 1;
    }
  };
  const finder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const in7 = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const on = in7 && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFn(r0 + dr, c0 + dc, on);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, !(i & 1));
    setFn(i, 6, !(i & 1));
  }
  const pts = ALIGN[ver];
  for (const r of pts) {
    for (const c of pts) {
      if (reserved[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFn(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = 1;
      reserved[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = 1;
    reserved[size - 1 - i][8] = 1;
  }
  setFn(size - 8, 8, 1);

  if (ver >= 7) {
    const vb = bchVersion(ver);
    for (let i = 0; i < 18; i++) {
      const bit = (vb >> i) & 1;
      const a = Math.floor(i / 3), b = (i % 3) + size - 11;
      setFn(a, b, bit);
      setFn(b, a, bit);
    }
  }

  let bitIdx = 0;
  const totalBits = finalWords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((size - 1 - right) & 2) === 0;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (reserved[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (finalWords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        // Mask 0: (r + c) % 2 === 0
        grid[r][c] = bit ^ (((r + c) & 1) === 0 ? 1 : 0);
      }
    }
  }

  // Format bits for ECC Level L (01) + Mask 0 (000) -> 0b01000 = 8
  const fmt = bchFormat(0b01000);
  const f1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
  for (let i = 0; i < 15; i++) {
    const v = (fmt >> i) & 1;
    grid[f1[i][0]][f1[i][1]] = v;
    if (i < 8) grid[8][size - 1 - i] = v;
    else grid[size - 15 + i][8] = v;
  }

  let paths = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c]) paths += `M${c + 2},${r + 2}h1v1h-1z`;
    }
  }
  const view = size + 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${view} ${view}" width="156" height="156" shape-rendering="crispEdges"><rect width="${view}" height="${view}" rx="2" fill="#ffffff"/><path d="${paths}" fill="#072327"/></svg>`;
}
