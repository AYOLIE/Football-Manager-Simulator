import type { MatchWeatherInfo, MatchWeatherType, RefereeProfile } from '../types';

function hashStr(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rand01(seed: number): number {
  let a = (seed + 0x9e3779b9) | 0;
  let t = Math.imul(a ^ (a >>> 16), 0x21f0aaad);
  t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
  return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
}

export const REFEREE_POOL: readonly RefereeProfile[] = [
  { id: 'ref-01', name: 'Felix Brandner', strictness: 8, cardTendency: 'Kleinlich', homeBias: 0.2 },
  { id: 'ref-02', name: 'Sascha Steger', strictness: 4, cardTendency: 'Großzügig', homeBias: 0.4 },
  { id: 'ref-03', name: 'Daniel Sieber', strictness: 6, cardTendency: 'Ausgewogen', homeBias: 0.3 },
  { id: 'ref-04', name: 'Tobias Welser', strictness: 9, cardTendency: 'Kleinlich', homeBias: -0.2 },
  { id: 'ref-05', name: 'Marco Fröhlich', strictness: 5, cardTendency: 'Ausgewogen', homeBias: 0.5 },
  { id: 'ref-06', name: 'Harm Osmann', strictness: 7, cardTendency: 'Kleinlich', homeBias: 0.1 },
  { id: 'ref-07', name: 'Deniz Aytekiner', strictness: 3, cardTendency: 'Großzügig', homeBias: 0.0 },
  { id: 'ref-08', name: 'Christian Dinger', strictness: 6, cardTendency: 'Ausgewogen', homeBias: 0.8 },
  { id: 'ref-09', name: 'Bastian Danker', strictness: 5, cardTendency: 'Ausgewogen', homeBias: 0.2 },
  { id: 'ref-10', name: 'Robert Schröder', strictness: 8, cardTendency: 'Kleinlich', homeBias: -0.3 },
  { id: 'ref-11', name: 'Patrick Ittrich', strictness: 4, cardTendency: 'Großzügig', homeBias: 0.7 },
  { id: 'ref-12', name: 'Florian Badstube', strictness: 6, cardTendency: 'Ausgewogen', homeBias: 0.3 },
  { id: 'ref-13', name: 'Matthias Jöllner', strictness: 7, cardTendency: 'Kleinlich', homeBias: 0.1 },
  { id: 'ref-14', name: 'Sven Jablonski', strictness: 5, cardTendency: 'Ausgewogen', homeBias: 0.9 },
  { id: 'ref-15', name: 'Martin Peters', strictness: 3, cardTendency: 'Großzügig', homeBias: 0.4 },
  { id: 'ref-16', name: 'Timo Geracher', strictness: 9, cardTendency: 'Kleinlich', homeBias: 0.2 },
] as const;

export function pickRefereeForFixture(fixtureId: string): RefereeProfile {
  const idx = hashStr(`ref-${fixtureId}`) % REFEREE_POOL.length;
  return { ...REFEREE_POOL[idx] };
}

export function getRefereeModifiers(referee?: RefereeProfile): {
  cardMultiplier: number;
  homeAdvantageDelta: number;
} {
  if (!referee) return { cardMultiplier: 1.0, homeAdvantageDelta: 0 };
  const cardMultiplier = 0.65 + (referee.strictness - 1) * 0.1; // 0.65..1.55
  return {
    cardMultiplier,
    homeAdvantageDelta: referee.homeBias,
  };
}

export function generateWeatherForFixture(fixtureId: string, isoDate: string): MatchWeatherInfo {
  const seed = hashStr(`weather-${fixtureId}-${isoDate}`);
  const r = rand01(seed + 7);
  const rTemp = rand01(seed + 19);
  const month = Number(isoDate.slice(5, 7)) || 8;

  let type: MatchWeatherType = 'Trocken & Ideal';
  let temperatureC = 17;
  let pitchCondition: MatchWeatherInfo['pitchCondition'] = 'Optimal';
  let summary = 'Gute Bedingungen für Kurzpassspiel und hohes Tempo.';

  if (month === 12 || month === 1 || month === 2) {
    if (r < 0.24) {
      type = 'Schnee & Frost';
      temperatureC = -2 + Math.round(rTemp * 4);
      pitchCondition = 'Rutschig';
      summary = 'Gefrorener, rutschiger Boden: erhöhtes Verletzungsrisiko, Passspiel erschwert.';
    } else if (r < 0.56) {
      type = 'Starkregen & Schlamm';
      temperatureC = 2 + Math.round(rTemp * 5);
      pitchCondition = 'Tief & Schwer';
      summary = 'Tiefer Rasen kostet deutlich mehr Energie und bremst Flachpässe.';
    } else if (r < 0.78) {
      type = 'Windig';
      temperatureC = 3 + Math.round(rTemp * 6);
      pitchCondition = 'Optimal';
      summary = 'Starke Böen stören lange Bälle und Flanken.';
    } else {
      type = 'Trocken & Ideal';
      temperatureC = 5 + Math.round(rTemp * 4);
      pitchCondition = 'Optimal';
      summary = 'Kühl, aber trockener und gut bespielbarer Rasen.';
    }
  } else if (month === 10 || month === 11 || month === 3 || month === 4) {
    if (r < 0.34) {
      type = 'Regen';
      temperatureC = 9 + Math.round(rTemp * 6);
      pitchCondition = 'Nass';
      summary = 'Schneller, nasser Rasen – Schüsse und Pässe gewinnen an Fahrt.';
    } else if (r < 0.52) {
      type = 'Starkregen & Schlamm';
      temperatureC = 7 + Math.round(rTemp * 5);
      pitchCondition = 'Tief & Schwer';
      summary = 'Schwerer Boden: hoher Kraftverschleiß, direktes Spiel im Vorteil.';
    } else if (r < 0.70) {
      type = 'Windig';
      temperatureC = 10 + Math.round(rTemp * 6);
      pitchCondition = 'Optimal';
      summary = 'Böiger Wind beeinflusst hohe Zuspiele.';
    } else {
      type = 'Trocken & Ideal';
      temperatureC = 12 + Math.round(rTemp * 6);
      pitchCondition = 'Optimal';
      summary = 'Beste Platzverhältnisse.';
    }
  } else {
    // Sommer / Frühherbst (Mai–September)
    if (r < 0.16) {
      type = 'Regen';
      temperatureC = 18 + Math.round(rTemp * 5);
      pitchCondition = 'Nass';
      summary = 'Sommerschauer sorgt für schnellen, nassen Rasen.';
    } else if (r < 0.25) {
      type = 'Windig';
      temperatureC = 19 + Math.round(rTemp * 5);
      pitchCondition = 'Optimal';
      summary = 'Leichter bis kräftiger Seitenwind bei hohen Bällen.';
    } else {
      type = 'Trocken & Ideal';
      temperatureC = 20 + Math.round(rTemp * 9);
      pitchCondition = 'Optimal';
      summary = 'Top-Rasenbedingungen für Kombinationsfußball.';
    }
  }

  return { type, temperatureC, pitchCondition, summary };
}

export function getWeatherModifiers(weather?: MatchWeatherInfo): {
  shortPassMod: number;
  directPlayMod: number;
  tempoEnergyMult: number;
  injuryRiskMult: number;
  goalRateMult: number;
} {
  if (!weather) {
    return {
      shortPassMod: 0,
      directPlayMod: 0,
      tempoEnergyMult: 1.0,
      injuryRiskMult: 1.0,
      goalRateMult: 1.0,
    };
  }
  switch (weather.type) {
    case 'Regen':
      return { shortPassMod: -0.4, directPlayMod: 0.5, tempoEnergyMult: 1.06, injuryRiskMult: 1.15, goalRateMult: 1.04 };
    case 'Starkregen & Schlamm':
      return { shortPassMod: -1.6, directPlayMod: 1.1, tempoEnergyMult: 1.24, injuryRiskMult: 1.45, goalRateMult: 0.92 };
    case 'Schnee & Frost':
      return { shortPassMod: -1.8, directPlayMod: 0.6, tempoEnergyMult: 1.22, injuryRiskMult: 1.65, goalRateMult: 0.9 };
    case 'Windig':
      return { shortPassMod: 0.2, directPlayMod: -0.9, tempoEnergyMult: 1.04, injuryRiskMult: 1.0, goalRateMult: 0.96 };
    default:
      return { shortPassMod: 0.4, directPlayMod: 0, tempoEnergyMult: 1.0, injuryRiskMult: 1.0, goalRateMult: 1.0 };
  }
}
