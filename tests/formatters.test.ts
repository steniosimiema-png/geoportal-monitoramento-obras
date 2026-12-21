import { describe, expect, it } from 'vitest';
import realCatalog from '../public/data/catalog.json';
import {
  buildFortnightSlots,
  formatAreaHa,
  formatAreaM2,
  formatDateBR,
  formatMeters,
  formatQuinzenaLabel,
} from '../src/utils/formatters';
import { validateCatalogPayload } from '../src/services/catalogService';
import type { RasterPeriodItem } from '../src/types/catalog';

describe('formatters & fortnight timeline logic', () => {
  it('formats dates and quinzenas in Portuguese', () => {
    expect(formatDateBR('2026-10-21')).toBe('21/10/2026');
    expect(formatDateBR('2026-12-04')).toBe('04/12/2026');
    expect(formatQuinzenaLabel('2026-10-Q2')).toBe('2ª Quinz. Out/2026');
    expect(formatQuinzenaLabel('2026-12-Q1')).toBe('1ª Quinz. Dez/2026');
  });

  it('formats areas and lengths cleanly', () => {
    expect(formatAreaM2(13177.46)).toContain('13.177,46');
    expect(formatAreaHa(67282.06)).toContain('6,73');
    expect(formatMeters(190.46)).toContain('190,46');
  });

  it('detects missing fortnight periods between campaigns', () => {
    const mockPeriods = [
      { id: '2026-10-21', data_referencia: '2026-10-21', quinzena: '2026-10-Q2' },
      { id: '2026-12-04', data_referencia: '2026-12-04', quinzena: '2026-12-Q1' },
    ] as RasterPeriodItem[];
    const slots = buildFortnightSlots(mockPeriods);
    expect(slots).toHaveLength(4);
    expect(slots[0].periodo?.id).toBe('2026-10-21');
    expect(slots[1].periodo).toBeNull();
    expect(slots[2].periodo).toBeNull();
    expect(slots[3].periodo?.id).toBe('2026-12-04');
  });

  it('validates the real generated public/data/catalog.json', () => {
    const catalog = validateCatalogPayload(realCatalog);
    expect(catalog.projeto.nome).toBe('Projeto Assis Business');
    expect(catalog.projeto.crs_original).toBe('EPSG:31982');
    expect(catalog.projeto.crs_publicacao).toBe('EPSG:4326');
    expect(catalog.periodos).toHaveLength(4);
    expect(catalog.camadas_vetoriais.filter((l) => l.quantidade_feicoes > 0)).toHaveLength(12);
    expect(catalog.camadas_vetoriais.filter((l) => l.quantidade_feicoes === 0)).toHaveLength(4);
  });
});
