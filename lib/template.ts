// Template kertas: satu sumber untuk posisi slot, footer, dan ukuran teks.
// Komponen tidak boleh menghitung grid sendiri.

import { PAPERS, paperPixels, type PaperId, type PaperOrientation } from './paper';

export interface TemplateSlot {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PrintTemplate {
  id: string;
  paperId: PaperId;
  width: number;
  height: number;
  columns: number;
  rows: number;
  margin: number;
  gap: number;
  footer: number;
  /** Rasio slot yang dituju. Foto yang berbeda rasio akan dipotong (cover). */
  slotRatio: number;
  slots: TemplateSlot[];
  fonts: {
    title: number;
    meta: number;
  };
}

export interface TemplateOptions {
  id: string;
  paperId: PaperId;
  columns: number;
  rows: number;
  margin: number;
  gap: number;
  footer: number;
  /** Kalau diisi, lebar atau tinggi slot disesuaikan supaya rasio persis. */
  slotRatio?: number;
  orientation?: PaperOrientation;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

export function buildTemplate(options: TemplateOptions): PrintTemplate {
  const { width, height } = paperPixels(PAPERS[options.paperId], options.orientation ?? 'portrait');
  const { columns, rows, margin, gap, footer } = options;

  let cellWidth = (width - margin * 2 - gap * (columns - 1)) / columns;
  let cellHeight = (height - margin - footer - gap * (rows - 1)) / rows;

  if (options.slotRatio) {
    if (cellWidth / cellHeight > options.slotRatio) {
      cellWidth = cellHeight * options.slotRatio;
    } else {
      cellHeight = cellWidth / options.slotRatio;
    }
  }

  const gridWidth = cellWidth * columns + gap * (columns - 1);
  const startX = (width - gridWidth) / 2;
  const startY = margin;

  const slots: TemplateSlot[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      slots.push({
        index: slots.length,
        x: round2(startX + column * (cellWidth + gap)),
        y: round2(startY + row * (cellHeight + gap)),
        width: round2(cellWidth),
        height: round2(cellHeight),
      });
    }
  }

  return {
    id: options.id,
    paperId: options.paperId,
    width,
    height,
    columns,
    rows,
    margin,
    gap,
    footer,
    slotRatio: round2(cellWidth / cellHeight),
    slots,
    fonts: {
      title: Math.round(width * 0.0333),
      meta: Math.round(width * 0.02),
    },
  };
}

const TOLERANCE = 0.01;

/** Daftar masalah pada template. Kosong berarti template sah. */
export function checkTemplate(template: PrintTemplate): string[] {
  const errors: string[] = [];
  const { width, height, slots } = template;

  if (slots.length === 0) {
    errors.push('template tanpa slot');
    return errors;
  }

  for (const slot of slots) {
    if (slot.width <= 0 || slot.height <= 0) {
      errors.push(`slot ${slot.index}: ukuran tidak positif`);
    }
    if (slot.x < 0 || slot.y < 0) {
      errors.push(`slot ${slot.index}: keluar batas kiri atau atas`);
    }
    if (slot.x + slot.width > width + TOLERANCE) {
      errors.push(`slot ${slot.index}: melewati lebar kertas`);
    }
    if (slot.y + slot.height > height - template.footer + TOLERANCE) {
      errors.push(`slot ${slot.index}: menabrak area footer`);
    }
    const ratio = slot.width / slot.height;
    if (Math.abs(ratio - template.slotRatio) > TOLERANCE) {
      errors.push(`slot ${slot.index}: rasio ${ratio.toFixed(3)} bukan ${template.slotRatio}`);
    }
  }

  for (let a = 0; a < slots.length; a += 1) {
    for (let b = a + 1; b < slots.length; b += 1) {
      const first = slots[a];
      const second = slots[b];
      const overlapX = first.x < second.x + second.width - TOLERANCE && second.x < first.x + first.width - TOLERANCE;
      const overlapY = first.y < second.y + second.height - TOLERANCE && second.y < first.y + first.height - TOLERANCE;
      if (overlapX && overlapY) {
        errors.push(`slot ${first.index} bertumpuk dengan slot ${second.index}`);
      }
    }
  }

  return errors;
}

// Strip 2R: 600x1800, empat slot 580x400 (rasio 1,45).
// Margin 10, jarak 26, footer 112: 10 + 4x400 + 3x26 + 112 = 1800.
export const STRIP_TEMPLATE = buildTemplate({
  id: 'strip-4',
  paperId: 'strip2r',
  columns: 1,
  rows: 4,
  margin: 10,
  gap: 26,
  footer: 112,
});

// 4R: 1800x1200, grid 2x2 dengan slot 693,33x520 (rasio 4:3, tanpa potong).
export const R4_TEMPLATE = buildTemplate({
  id: '4r-4',
  paperId: '4r',
  columns: 2,
  rows: 2,
  margin: 40,
  gap: 24,
  footer: 96,
  slotRatio: 4 / 3,
  orientation: 'landscape',
});

export const TEMPLATES: Record<PaperId, PrintTemplate> = {
  strip2r: STRIP_TEMPLATE,
  '4r': R4_TEMPLATE,
};

export function getTemplate(paperId: PaperId): PrintTemplate {
  return TEMPLATES[paperId];
}
