import { describe, expect, it } from 'vitest';
import { findPlaces, fold, parseLatLon, type Place } from './places.ts';

describe('coordinates', () => {
  it('reads the usual ways to write them', () => {
    expect(parseLatLon('41.0256, 28.9741')).toEqual([41.0256, 28.9741]);
    expect(parseLatLon('  41.0256 28.9741 ')).toEqual([41.0256, 28.9741]);
    expect(parseLatLon('https://www.openstreetmap.org/#map=17/41.02560/28.97410')).toEqual([41.0256, 28.9741]);
    expect(parseLatLon('41.0256° N, 28.9741° E')).toEqual([41.0256, 28.9741]);
  });
  it('refuses everything else', () => {
    expect(parseLatLon('Galata')).toBeNull();
    expect(parseLatLon('28.9741, 41.0256')).toBeNull();
    expect(parseLatLon('12, 5')).toBeNull();
  });
});

describe('names', () => {
  const places: Place[] = ['Kız Kulesi', 'Galata Kulesi', 'Galata', 'Ortaköy Camii', 'Çamlıca Kulesi'].map((name) => ({ name, about: name.startsWith('Kız') ? 'Üsküdar' : 'x', at: [41, 29] }));
  it('ignores case and Turkish marks', () => {
    expect(fold('KIZ KULESİ')).toBe('kiz kulesi');
    expect(findPlaces('kiz kul', places)[0]!.name).toBe('Kız Kulesi');
    expect(findPlaces('camlica', places)[0]!.name).toBe('Çamlıca Kulesi');
  });
  it('puts the best match first', () => {
    expect(findPlaces('galata', places).map((p) => p.name)).toEqual(['Galata', 'Galata Kulesi']);
    expect(findPlaces('kulesi', places)).toHaveLength(3);
    expect(findPlaces('uskudar', places)[0]!.name).toBe('Kız Kulesi');
    expect(findPlaces('  ', places)).toEqual([]);
  });
});
