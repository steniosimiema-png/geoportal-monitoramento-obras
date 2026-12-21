import type { RasterPeriodItem } from '../types/catalog';

const MONTHS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatDateTimeBR(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return '—';
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return isoTimestamp;
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatQuinzenaLabel(quinzena: string): string {
  const match = /^(\d{4})-(\d{2})-Q([12])$/.exec(quinzena);
  if (!match) return quinzena;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const qNum = match[3];
  const monthName = MONTHS_PT[monthIdx] ?? match[2];
  return `${qNum}ª Quinz. ${monthName}/${year}`;
}

export function formatAreaM2(m2: number | null | undefined): string {
  if (m2 == null || Number.isNaN(m2)) return '—';
  return `${m2.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m²`;
}

export function formatAreaHa(m2: number | null | undefined): string {
  if (m2 == null || Number.isNaN(m2)) return '—';
  const ha = m2 / 10000;
  return `${ha.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha`;
}

export function formatMeters(m: number | null | undefined): string {
  if (m == null || Number.isNaN(m)) return '—';
  return `${m.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || Number.isNaN(bytes)) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toLocaleString('pt-BR', { minimumFractionDigits: idx === 0 ? 0 : 2, maximumFractionDigits: 2 })} ${units[idx]}`;
}

export interface FortnightSlot {
  quinzena: string;
  ano: number;
  mes: number;
  slot: 1 | 2;
  label: string;
  periodo: RasterPeriodItem | null;
}

/**
 * Gera a grade completa de quinzenas entre a primeira e a última campanha real,
 * destacando automaticamente quinzenas sem levantamento registrado.
 */
export function buildFortnightSlots(periods: RasterPeriodItem[]): FortnightSlot[] {
  if (!periods.length) return [];
  const sorted = [...periods].sort((a, b) => a.data_referencia.localeCompare(b.data_referencia));
  const byQuinzena = new Map<string, RasterPeriodItem>();
  for (const p of sorted) {
    byQuinzena.set(p.quinzena, p);
  }

  const parseQ = (q: string) => {
    const m = /^(\d{4})-(\d{2})-Q([12])$/.exec(q);
    if (!m) return { y: 2026, mo: 1, s: 1 as 1 | 2 };
    return { y: Number(m[1]), mo: Number(m[2]), s: Number(m[3]) as 1 | 2 };
  };

  const start = parseQ(sorted[0].quinzena);
  const end = parseQ(sorted[sorted.length - 1].quinzena);

  const slots: FortnightSlot[] = [];
  let y = start.y;
  let mo = start.mo;
  let s: 1 | 2 = start.s;

  for (let guard = 0; guard < 120; guard += 1) {
    const qKey = `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-Q${s}`;
    slots.push({
      quinzena: qKey,
      ano: y,
      mes: mo,
      slot: s,
      label: formatQuinzenaLabel(qKey),
      periodo: byQuinzena.get(qKey) ?? null,
    });

    if (y === end.y && mo === end.mo && s === end.s) break;
    if (s === 1) {
      s = 2;
    } else {
      s = 1;
      mo += 1;
      if (mo > 12) {
        mo = 1;
        y += 1;
      }
    }
  }
  return slots;
}
