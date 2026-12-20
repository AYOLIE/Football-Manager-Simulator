import type { Country } from '../types';

/**
 * Länder-Pool mit 64 echten Fußballnationen (KEIN "Rest of the World"!).
 * Jeder Spieler, Verein, Staff-Mitarbeiter und jede Nationalmannschaft referenziert
 * einen gültigen Code aus diesem Pool.
 */
export const COUNTRIES_LIST: readonly Country[] = [
  // UEFA
  { code: 'DE', name: 'Deutschland', confederation: 'UEFA', fifaStrength: 88, scoutingCostMultiplier: 1.0, nameCulture: 'DE', flagEmoji: '🇩🇪' },
  { code: 'AT', name: 'Österreich', confederation: 'UEFA', fifaStrength: 79, scoutingCostMultiplier: 1.5, nameCulture: 'DE', flagEmoji: '🇦🇹' },
  { code: 'CH', name: 'Schweiz', confederation: 'UEFA', fifaStrength: 80, scoutingCostMultiplier: 1.6, nameCulture: 'DE', flagEmoji: '🇨🇭' },
  { code: 'EN', name: 'England', confederation: 'UEFA', fifaStrength: 90, scoutingCostMultiplier: 2.8, nameCulture: 'EN', flagEmoji: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { code: 'ES', name: 'Spanien', confederation: 'UEFA', fifaStrength: 91, scoutingCostMultiplier: 2.5, nameCulture: 'ES', flagEmoji: '🇪🇸' },
  { code: 'IT', name: 'Italien', confederation: 'UEFA', fifaStrength: 86, scoutingCostMultiplier: 2.4, nameCulture: 'IT', flagEmoji: '🇮🇹' },
  { code: 'FR', name: 'Frankreich', confederation: 'UEFA', fifaStrength: 92, scoutingCostMultiplier: 2.5, nameCulture: 'FR', flagEmoji: '🇫🇷' },
  { code: 'NL', name: 'Niederlande', confederation: 'UEFA', fifaStrength: 87, scoutingCostMultiplier: 2.0, nameCulture: 'NL', flagEmoji: '🇳🇱' },
  { code: 'PT', name: 'Portugal', confederation: 'UEFA', fifaStrength: 88, scoutingCostMultiplier: 2.3, nameCulture: 'PT', flagEmoji: '🇵🇹' },
  { code: 'BE', name: 'Belgien', confederation: 'UEFA', fifaStrength: 83, scoutingCostMultiplier: 1.9, nameCulture: 'FR', flagEmoji: '🇧🇪' },
  { code: 'DK', name: 'Dänemark', confederation: 'UEFA', fifaStrength: 80, scoutingCostMultiplier: 1.9, nameCulture: 'NORDIC', flagEmoji: '🇩🇰' },
  { code: 'SE', name: 'Schweden', confederation: 'UEFA', fifaStrength: 77, scoutingCostMultiplier: 2.0, nameCulture: 'NORDIC', flagEmoji: '🇸🇪' },
  { code: 'NO', name: 'Norwegen', confederation: 'UEFA', fifaStrength: 78, scoutingCostMultiplier: 2.1, nameCulture: 'NORDIC', flagEmoji: '🇳🇴' },
  { code: 'FI', name: 'Finnland', confederation: 'UEFA', fifaStrength: 70, scoutingCostMultiplier: 2.0, nameCulture: 'NORDIC', flagEmoji: '🇫🇮' },
  { code: 'IS', name: 'Island', confederation: 'UEFA', fifaStrength: 71, scoutingCostMultiplier: 2.2, nameCulture: 'NORDIC', flagEmoji: '🇮🇸' },
  { code: 'PL', name: 'Polen', confederation: 'UEFA', fifaStrength: 78, scoutingCostMultiplier: 1.8, nameCulture: 'SLAVIC', flagEmoji: '🇵🇱' },
  { code: 'CZ', name: 'Tschechien', confederation: 'UEFA', fifaStrength: 76, scoutingCostMultiplier: 1.8, nameCulture: 'SLAVIC', flagEmoji: '🇨🇿' },
  { code: 'SK', name: 'Slowakei', confederation: 'UEFA', fifaStrength: 73, scoutingCostMultiplier: 1.8, nameCulture: 'SLAVIC', flagEmoji: '🇸🇰' },
  { code: 'HR', name: 'Kroatien', confederation: 'UEFA', fifaStrength: 83, scoutingCostMultiplier: 2.1, nameCulture: 'SLAVIC', flagEmoji: '🇭🇷' },
  { code: 'RS', name: 'Serbien', confederation: 'UEFA', fifaStrength: 79, scoutingCostMultiplier: 2.1, nameCulture: 'SLAVIC', flagEmoji: '🇷🇸' },
  { code: 'SI', name: 'Slowenien', confederation: 'UEFA', fifaStrength: 74, scoutingCostMultiplier: 1.9, nameCulture: 'SLAVIC', flagEmoji: '🇸🇮' },
  { code: 'UA', name: 'Ukraine', confederation: 'UEFA', fifaStrength: 77, scoutingCostMultiplier: 2.2, nameCulture: 'SLAVIC', flagEmoji: '🇺🇦' },
  { code: 'TR', name: 'Türkei', confederation: 'UEFA', fifaStrength: 79, scoutingCostMultiplier: 2.1, nameCulture: 'TURKISH', flagEmoji: '🇹🇷' },
  { code: 'GR', name: 'Griechenland', confederation: 'UEFA', fifaStrength: 75, scoutingCostMultiplier: 2.2, nameCulture: 'IT', flagEmoji: '🇬🇷' },
  { code: 'HU', name: 'Ungarn', confederation: 'UEFA', fifaStrength: 76, scoutingCostMultiplier: 1.9, nameCulture: 'SLAVIC', flagEmoji: '🇭🇺' },
  { code: 'RO', name: 'Rumänien', confederation: 'UEFA', fifaStrength: 74, scoutingCostMultiplier: 2.0, nameCulture: 'IT', flagEmoji: '🇷🇴' },
  { code: 'SC', name: 'Schottland', confederation: 'UEFA', fifaStrength: 76, scoutingCostMultiplier: 2.3, nameCulture: 'EN', flagEmoji: '🏴󠁧󠁢󠁳󠁣󠁴󠁿' },
  { code: 'IE', name: 'Irland', confederation: 'UEFA', fifaStrength: 72, scoutingCostMultiplier: 2.2, nameCulture: 'EN', flagEmoji: '🇮🇪' },
  { code: 'WA', name: 'Wales', confederation: 'UEFA', fifaStrength: 75, scoutingCostMultiplier: 2.2, nameCulture: 'EN', flagEmoji: '🏴󠁧󠁢󠁷󠁬󠁳󠁿' },
  { code: 'BG', name: 'Bulgarien', confederation: 'UEFA', fifaStrength: 68, scoutingCostMultiplier: 2.0, nameCulture: 'SLAVIC', flagEmoji: '🇧🇬' },

  // CONMEBOL
  { code: 'BR', name: 'Brasilien', confederation: 'CONMEBOL', fifaStrength: 91, scoutingCostMultiplier: 3.1, nameCulture: 'BR', flagEmoji: '🇧🇷' },
  { code: 'AR', name: 'Argentinien', confederation: 'CONMEBOL', fifaStrength: 93, scoutingCostMultiplier: 3.1, nameCulture: 'LATAM', flagEmoji: '🇦🇷' },
  { code: 'UY', name: 'Uruguay', confederation: 'CONMEBOL', fifaStrength: 84, scoutingCostMultiplier: 2.9, nameCulture: 'LATAM', flagEmoji: '🇺🇾' },
  { code: 'CO', name: 'Kolumbien', confederation: 'CONMEBOL', fifaStrength: 82, scoutingCostMultiplier: 2.9, nameCulture: 'LATAM', flagEmoji: '🇨🇴' },
  { code: 'CL', name: 'Chile', confederation: 'CONMEBOL', fifaStrength: 75, scoutingCostMultiplier: 2.8, nameCulture: 'LATAM', flagEmoji: '🇨🇱' },
  { code: 'EC', name: 'Ecuador', confederation: 'CONMEBOL', fifaStrength: 77, scoutingCostMultiplier: 2.8, nameCulture: 'LATAM', flagEmoji: '🇪🇨' },
  { code: 'PY', name: 'Paraguay', confederation: 'CONMEBOL', fifaStrength: 73, scoutingCostMultiplier: 2.8, nameCulture: 'LATAM', flagEmoji: '🇵🇾' },
  { code: 'PE', name: 'Peru', confederation: 'CONMEBOL', fifaStrength: 72, scoutingCostMultiplier: 2.8, nameCulture: 'LATAM', flagEmoji: '🇵🇪' },

  // CAF
  { code: 'CI', name: 'Elfenbeinküste', confederation: 'CAF', fifaStrength: 80, scoutingCostMultiplier: 2.8, nameCulture: 'WEST_AFRICA', flagEmoji: '🇨🇮' },
  { code: 'SN', name: 'Senegal', confederation: 'CAF', fifaStrength: 81, scoutingCostMultiplier: 2.7, nameCulture: 'WEST_AFRICA', flagEmoji: '🇸🇳' },
  { code: 'NG', name: 'Nigeria', confederation: 'CAF', fifaStrength: 79, scoutingCostMultiplier: 2.7, nameCulture: 'WEST_AFRICA', flagEmoji: '🇳🇬' },
  { code: 'GH', name: 'Ghana', confederation: 'CAF', fifaStrength: 76, scoutingCostMultiplier: 2.7, nameCulture: 'WEST_AFRICA', flagEmoji: '🇬🇭' },
  { code: 'CM', name: 'Kamerun', confederation: 'CAF', fifaStrength: 77, scoutingCostMultiplier: 2.8, nameCulture: 'WEST_AFRICA', flagEmoji: '🇨🇲' },
  { code: 'ML', name: 'Mali', confederation: 'CAF', fifaStrength: 75, scoutingCostMultiplier: 2.7, nameCulture: 'WEST_AFRICA', flagEmoji: '🇲🇱' },
  { code: 'GN', name: 'Guinea', confederation: 'CAF', fifaStrength: 73, scoutingCostMultiplier: 2.7, nameCulture: 'WEST_AFRICA', flagEmoji: '🇬🇳' },
  { code: 'MA', name: 'Marokko', confederation: 'CAF', fifaStrength: 84, scoutingCostMultiplier: 2.6, nameCulture: 'NORTH_AFRICA', flagEmoji: '🇲🇦' },
  { code: 'EG', name: 'Ägypten', confederation: 'CAF', fifaStrength: 78, scoutingCostMultiplier: 2.6, nameCulture: 'NORTH_AFRICA', flagEmoji: '🇪🇬' },
  { code: 'DZ', name: 'Algerien', confederation: 'CAF', fifaStrength: 77, scoutingCostMultiplier: 2.6, nameCulture: 'NORTH_AFRICA', flagEmoji: '🇩🇿' },
  { code: 'TN', name: 'Tunesien', confederation: 'CAF', fifaStrength: 74, scoutingCostMultiplier: 2.5, nameCulture: 'NORTH_AFRICA', flagEmoji: '🇹🇳' },
  { code: 'ZA', name: 'Südafrika', confederation: 'CAF', fifaStrength: 71, scoutingCostMultiplier: 2.9, nameCulture: 'EN', flagEmoji: '🇿🇦' },

  // AFC
  { code: 'JP', name: 'Japan', confederation: 'AFC', fifaStrength: 83, scoutingCostMultiplier: 3.0, nameCulture: 'JAPAN', flagEmoji: '🇯🇵' },
  { code: 'KR', name: 'Südkorea', confederation: 'AFC', fifaStrength: 81, scoutingCostMultiplier: 3.0, nameCulture: 'EAST_ASIA', flagEmoji: '🇰🇷' },
  { code: 'TH', name: 'Thailand', confederation: 'AFC', fifaStrength: 66, scoutingCostMultiplier: 2.9, nameCulture: 'THAI', flagEmoji: '🇹🇭' },
  { code: 'AU', name: 'Australien', confederation: 'AFC', fifaStrength: 77, scoutingCostMultiplier: 3.2, nameCulture: 'EN', flagEmoji: '🇦🇺' },
  { code: 'IR', name: 'Iran', confederation: 'AFC', fifaStrength: 78, scoutingCostMultiplier: 2.9, nameCulture: 'NORTH_AFRICA', flagEmoji: '🇮🇷' },
  { code: 'SA', name: 'Saudi-Arabien', confederation: 'AFC', fifaStrength: 74, scoutingCostMultiplier: 3.0, nameCulture: 'NORTH_AFRICA', flagEmoji: '🇸🇦' },
  { code: 'UZ', name: 'Usbekistan', confederation: 'AFC', fifaStrength: 71, scoutingCostMultiplier: 2.8, nameCulture: 'TURKISH', flagEmoji: '🇺🇿' },
  { code: 'ID', name: 'Indonesien', confederation: 'AFC', fifaStrength: 64, scoutingCostMultiplier: 2.9, nameCulture: 'THAI', flagEmoji: '🇮🇩' },

  // CONCACAF
  { code: 'US', name: 'USA', confederation: 'CONCACAF', fifaStrength: 81, scoutingCostMultiplier: 2.9, nameCulture: 'EN', flagEmoji: '🇺🇸' },
  { code: 'MX', name: 'Mexiko', confederation: 'CONCACAF', fifaStrength: 79, scoutingCostMultiplier: 2.9, nameCulture: 'LATAM', flagEmoji: '🇲🇽' },
  { code: 'CA', name: 'Kanada', confederation: 'CONCACAF', fifaStrength: 76, scoutingCostMultiplier: 2.9, nameCulture: 'EN', flagEmoji: '🇨🇦' },
  { code: 'CR', name: 'Costa Rica', confederation: 'CONCACAF', fifaStrength: 71, scoutingCostMultiplier: 2.8, nameCulture: 'LATAM', flagEmoji: '🇨🇷' },
  { code: 'JM', name: 'Jamaika', confederation: 'CONCACAF', fifaStrength: 70, scoutingCostMultiplier: 2.8, nameCulture: 'EN', flagEmoji: '🇯🇲' },

  // OFC
  { code: 'NZ', name: 'Neuseeland', confederation: 'OFC', fifaStrength: 68, scoutingCostMultiplier: 3.4, nameCulture: 'EN', flagEmoji: '🇳🇿' },
];

export const COUNTRIES_MAP: Record<string, Country> = Object.fromEntries(
  COUNTRIES_LIST.map((c) => [c.code, c])
);
