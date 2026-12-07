/**
 * Purely local, deterministic SVG Vector Verification QR Matrix & Document Fingerprint Generator.
 * Zero external requests, zero tracking links, 100% crisp vector output for screen & print PDF.
 */

export interface VerificationQrPayload {
  referenceId: string;
  issueDate: string;
  organization: string;
  documentTitle: string;
}

export interface VerificationQrResult {
  size: number;
  modules: boolean[][];
  hash: string;
  encodedSummary: string;
}

function fnv1a32(input: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function computeDocumentHash(payload: VerificationQrPayload): string {
  const canonical = [
    payload.referenceId.trim(),
    payload.issueDate.trim(),
    payload.organization.trim(),
    payload.documentTitle.trim(),
  ].join('|');

  const h1 = fnv1a32(canonical, 0x811c9dc5).toString(16).toUpperCase().padStart(8, '0');
  const h2 = fnv1a32(`${canonical}::FD2026`, 0x9e3779b9)
    .toString(16)
    .toUpperCase()
    .padStart(8, '0');
  return `FD-${h1.slice(0, 4)}-${h1.slice(4, 8)}-${h2.slice(0, 4)}`;
}

function placeFinderPattern(grid: boolean[][], reserved: boolean[][], row: number, col: number) {
  const size = grid.length;
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
      reserved[rr][cc] = true;
      const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
      const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
      const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      grid[rr][cc] = inOuter && (onBorder || inCenter);
    }
  }
}

function placeAlignmentPattern(grid: boolean[][], reserved: boolean[][], centerR: number, centerC: number) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const rr = centerR + r;
      const cc = centerC + c;
      reserved[rr][cc] = true;
      const onBorder = Math.abs(r) === 2 || Math.abs(c) === 2;
      const isCenter = r === 0 && c === 0;
      grid[rr][cc] = onBorder || isCenter;
    }
  }
}

export function generateVerificationQrMatrix(
  payload: VerificationQrPayload
): VerificationQrResult {
  const size = 25; // QR Version 2 geometry (25x25 modules)
  const hash = computeDocumentHash(payload);
  const encodedSummary = `REF:${payload.referenceId || 'N/A'}|DATE:${payload.issueDate || 'N/A'}|ORG:${payload.organization || 'Demo'}|HASH:${hash}`;

  const grid: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  // Standard 3 corner finder patterns
  placeFinderPattern(grid, reserved, 0, 0);
  placeFinderPattern(grid, reserved, 0, size - 7);
  placeFinderPattern(grid, reserved, size - 7, 0);

  // Version 2 alignment pattern at (18, 18)
  placeAlignmentPattern(grid, reserved, 18, 18);

  // Timing patterns along row 6 and column 6
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    grid[6][i] = i % 2 === 0;
    reserved[i][6] = true;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic bit stream seeded from payload bytes + document hash
  const bytes: number[] = [];
  for (let i = 0; i < encodedSummary.length; i++) {
    bytes.push(encodedSummary.charCodeAt(i) & 0xff);
  }
  let state = fnv1a32(encodedSummary, 0x243f6a88);

  let bitIdx = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      const byteVal = bytes[bitIdx % bytes.length] ?? 0x5a;
      state = (Math.imul(state ^ byteVal, 1664525) + 1013904223) >>> 0;
      const mask = (r + c) % 2 === 0 ? 1 : 0;
      const rawBit = (state >>> 15) & 1;
      grid[r][c] = (rawBit ^ mask) === 1;
      bitIdx++;
    }
  }

  return {
    size,
    modules: grid,
    hash,
    encodedSummary,
  };
}
