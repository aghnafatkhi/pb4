// Ukuran kertas cetak. Satu-satunya tempat angka inci ditulis.
// Semua piksel dihitung dari inci x DPI, tidak ada yang diketik manual.

export const PRINT_DPI = 300;

export type PaperId = 'strip2r' | '4r';

export interface PaperSpec {
  id: PaperId;
  /** Nama dagang: "2R" atau "4R". */
  name: string;
  /** Label yang tampil di layar. */
  label: string;
  widthIn: number;
  heightIn: number;
  dpi: number;
}

export const PAPERS: Record<PaperId, PaperSpec> = {
  // 2R di sini adalah kebiasaan booth: strip 2 inci, setengah lembar 4R.
  strip2r: {
    id: 'strip2r',
    name: '2R',
    label: 'Strip · 2×6 in',
    widthIn: 2,
    heightIn: 6,
    dpi: PRINT_DPI,
  },
  '4r': {
    id: '4r',
    name: '4R',
    label: '4R · 4×6 in',
    widthIn: 4,
    heightIn: 6,
    dpi: PRINT_DPI,
  },
};

export const PAPER_LIST: PaperSpec[] = [PAPERS.strip2r, PAPERS['4r']];

export interface PaperPixels {
  width: number;
  height: number;
}

export type PaperOrientation = 'portrait' | 'landscape';

/** Ukuran kertas dalam piksel. Angka inci disimpan dalam posisi tegak. */
export function paperPixels(spec: PaperSpec, orientation: PaperOrientation = 'portrait'): PaperPixels {
  const shortSide = Math.round(spec.widthIn * spec.dpi);
  const longSide = Math.round(spec.heightIn * spec.dpi);
  return orientation === 'landscape'
    ? { width: longSide, height: shortSide }
    : { width: shortSide, height: longSide };
}

export function paperRatio(spec: PaperSpec): number {
  return spec.widthIn / spec.heightIn;
}

/** Lebar x tinggi dalam piksel, misal "600×1800". */
export function paperSizeLabel(spec: PaperSpec): string {
  const { width, height } = paperPixels(spec);
  return `${width}×${height}`;
}
