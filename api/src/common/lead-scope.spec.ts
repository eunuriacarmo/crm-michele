import { etapaVisivel, filtroEtapa, ehRestrito } from './lead-scope';

describe('visão limitada de SDR e Closer', () => {
  it('SDR vê etapas antes da reunião; Closer da reunião em diante', () => {
    expect(etapaVisivel('SDR', 1, 3)).toBe(true);
    expect(etapaVisivel('SDR', 3, 3)).toBe(false);
    expect(etapaVisivel('CLOSER', 2, 3)).toBe(false);
    expect(etapaVisivel('CLOSER', 3, 3)).toBe(true);
    expect(etapaVisivel('CLOSER', 6, 3)).toBe(true);
  });
  it('sem etapa de reunião, ambos veem todas as etapas', () => {
    expect(etapaVisivel('SDR', 5, null)).toBe(true);
    expect(filtroEtapa('CLOSER', undefined)).toBeUndefined();
  });
  it('filtro de listagem', () => {
    expect(filtroEtapa('SDR', 3)).toEqual({ position: { lt: 3 } });
    expect(filtroEtapa('CLOSER', 3)).toEqual({ position: { gte: 3 } });
  });
  it('administradores não são restritos', () => {
    expect(ehRestrito('ADMIN')).toBe(false);
    expect(ehRestrito('OWNER')).toBe(false);
    expect(ehRestrito('SDR')).toBe(true);
    expect(ehRestrito('CLOSER')).toBe(true);
  });
});
