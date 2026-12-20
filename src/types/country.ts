export type Confederation = 'UEFA' | 'CONMEBOL' | 'CAF' | 'AFC' | 'CONCACAF' | 'OFC';

export type NameCulture =
  | 'DE'
  | 'EN'
  | 'ES'
  | 'IT'
  | 'FR'
  | 'NL'
  | 'PT'
  | 'BR'
  | 'NORDIC'
  | 'SLAVIC'
  | 'TURKISH'
  | 'WEST_AFRICA'
  | 'NORTH_AFRICA'
  | 'JAPAN'
  | 'THAI'
  | 'EAST_ASIA'
  | 'LATAM';

export interface Country {
  code: string;
  name: string;
  confederation: Confederation;
  fifaStrength: number;
  scoutingCostMultiplier: number;
  nameCulture: NameCulture;
  flagEmoji: string;
}
