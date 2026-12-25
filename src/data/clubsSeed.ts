import type { RegionalligaGroup } from '../types';

export interface ClubSeed {
  id: string;
  name: string;
  shortName: string;
  city: string;
  countryCode: string;
  leagueId: string;
  tier: number;
  regionalligaGroup?: RegionalligaGroup;
  primaryColor: string;
  secondaryColor: string;
  stadiumName: string;
  stadiumCapacity: number;
  reputation: number;
  badgeUrl?: string;
}

export interface LeagueSeedMeta {
  id: string;
  name: string;
  countryCode: string;
  tier: number;
  regionalligaGroup?: RegionalligaGroup;
  isPlayable: boolean;
  isBackgroundSimulated: boolean;
  euroSlots: { cl: number; el: number; ecl: number };
}

export const LEAGUE_SEEDS: readonly LeagueSeedMeta[] = [
  { id: 'de-bl1', name: '1. Bundesliga', countryCode: 'DE', tier: 1, isPlayable: true, isBackgroundSimulated: false, euroSlots: { cl: 3, el: 3, ecl: 3 } },
  { id: 'de-bl2', name: '2. Bundesliga', countryCode: 'DE', tier: 2, isPlayable: true, isBackgroundSimulated: false, euroSlots: { cl: 0, el: 0, ecl: 0 } },
  { id: 'de-l3', name: '3. Liga', countryCode: 'DE', tier: 3, isPlayable: true, isBackgroundSimulated: false, euroSlots: { cl: 0, el: 0, ecl: 0 } },
  { id: 'de-rl-nord', name: 'Regionalliga Nord', countryCode: 'DE', tier: 4, regionalligaGroup: 'Nord', isPlayable: true, isBackgroundSimulated: false, euroSlots: { cl: 0, el: 0, ecl: 0 } },
  { id: 'de-rl-nordost', name: 'Regionalliga Nordost', countryCode: 'DE', tier: 4, regionalligaGroup: 'Nordost', isPlayable: true, isBackgroundSimulated: false, euroSlots: { cl: 0, el: 0, ecl: 0 } },
  { id: 'de-rl-west', name: 'Regionalliga West', countryCode: 'DE', tier: 4, regionalligaGroup: 'West', isPlayable: true, isBackgroundSimulated: false, euroSlots: { cl: 0, el: 0, ecl: 0 } },
  { id: 'de-rl-suedwest', name: 'Regionalliga Südwest', countryCode: 'DE', tier: 4, regionalligaGroup: 'Südwest', isPlayable: true, isBackgroundSimulated: false, euroSlots: { cl: 0, el: 0, ecl: 0 } },
  { id: 'de-rl-bayern', name: 'Regionalliga Bayern', countryCode: 'DE', tier: 4, regionalligaGroup: 'Bayern', isPlayable: true, isBackgroundSimulated: false, euroSlots: { cl: 0, el: 0, ecl: 0 } },
  // Ausland (Hintergrund-Simulation) — Summen über alle 7 Top-Ligen: CL=16, EL=16, ECL=16 (komplett disjunkt)
  { id: 'en-pl', name: 'Premier League', countryCode: 'EN', tier: 1, isPlayable: false, isBackgroundSimulated: true, euroSlots: { cl: 3, el: 2, ecl: 2 } },
  { id: 'es-pd', name: 'Primera División', countryCode: 'ES', tier: 1, isPlayable: false, isBackgroundSimulated: true, euroSlots: { cl: 3, el: 2, ecl: 2 } },
  { id: 'it-sa', name: 'Serie A', countryCode: 'IT', tier: 1, isPlayable: false, isBackgroundSimulated: true, euroSlots: { cl: 3, el: 2, ecl: 2 } },
  { id: 'fr-l1', name: 'Ligue 1', countryCode: 'FR', tier: 1, isPlayable: false, isBackgroundSimulated: true, euroSlots: { cl: 2, el: 3, ecl: 2 } },
  { id: 'nl-ed', name: 'Eredivisie', countryCode: 'NL', tier: 1, isPlayable: false, isBackgroundSimulated: true, euroSlots: { cl: 1, el: 2, ecl: 3 } },
  { id: 'pt-pl', name: 'Primeira Liga', countryCode: 'PT', tier: 1, isPlayable: false, isBackgroundSimulated: true, euroSlots: { cl: 1, el: 2, ecl: 2 } },
];

type RawClubTuple = [string, string, string, string, string, string, number, number];
// [name, shortName, city, primaryColor, secondaryColor, stadiumName, capacity, reputation]

function mapClubs(
  prefix: string,
  leagueId: string,
  countryCode: string,
  tier: number,
  rows: RawClubTuple[],
  regionalligaGroup?: RegionalligaGroup
): ClubSeed[] {
  return rows.map((r, i) => ({
    id: `${prefix}-${String(i + 1).padStart(2, '0')}`,
    name: r[0],
    shortName: r[1],
    city: r[2],
    countryCode,
    leagueId,
    tier,
    regionalligaGroup,
    primaryColor: r[3],
    secondaryColor: r[4],
    stadiumName: r[5],
    stadiumCapacity: r[6],
    reputation: r[7],
  }));
}

// 1. Bundesliga (18) — eigenständige, regionale/historische Verfremdungen
const BL1: RawClubTuple[] = [
  ['Rot-Weiß Isar München', 'RWI', 'München', '#dc2626', '#ffffff', 'Isarpark-Arena', 75000, 92],
  ['Westfalen 09 Dortmund', 'W09', 'Dortmund', '#eab308', '#111827', 'Strobelallee-Stadion', 81365, 89],
  ['Rheinwerk 04 Leverkusen', 'RW04', 'Leverkusen', '#b91c1c', '#111827', 'Wiesdorfer Arena', 30210, 88],
  ['Pleißestadt RB Leipzig', 'PSL', 'Leipzig', '#e11d48', '#ffffff', 'Pleißetal-Arena', 47069, 85],
  ['Neckarkreis Stuttgart', 'NKS', 'Stuttgart', '#ffffff', '#dc2626', 'Cannstatt-Stadion', 60058, 82],
  ['Mainadler Frankfurt', 'MAF', 'Frankfurt am Main', '#111827', '#dc2626', 'Stadtwald-Arena', 58000, 83],
  ['Breisgau-SC Freiburg', 'BRF', 'Freiburg', '#dc2626', '#18181b', 'Dreisam-Park', 34700, 79],
  ['Niederrhein-Bor. Gladbach', 'NRG', 'Mönchengladbach', '#10b981', '#111827', 'Fohlenpark Nord', 54042, 78],
  ['Weserkick Bremen', 'WKB', 'Bremen', '#059669', '#ffffff', 'Osterdeich-Stadion', 42100, 77],
  ['Autostadt VfL Wolfsburg', 'AWO', 'Wolfsburg', '#22c55e', '#ffffff', 'Allerpark-Stadion', 30000, 76],
  ['Kraichgau 99 Sinsheim', 'K99', 'Sinsheim', '#2563eb', '#ffffff', 'Elsenz-Arena', 30150, 76],
  ['Gutenberg-FSV Mainz', 'GFM', 'Mainz', '#dc2626', '#f8fafc', 'Rheinhessen-Arena', 33305, 75],
  ['Lechstadt FC Augsburg', 'LFA', 'Augsburg', '#b91c1c', '#15803d', 'Wertach-Stadion', 30660, 74],
  ['Spree-Union Köpenick', 'SUK', 'Berlin', '#dc2626', '#f8fafc', 'Wuhle-Stadion', 22012, 77],
  ['Revier-VfL Bochum', 'RVB', 'Bochum', '#1d4ed8', '#ffffff', 'Castroper Stadion', 26000, 73],
  ['Kiezklub 1910 Hamburg', 'KKH', 'Hamburg', '#78350f', '#f8fafc', 'Reeperbahn-Stadion', 29546, 73],
  ['Brenz-FC Heidenheim', 'BFH', 'Heidenheim', '#1e40af', '#dc2626', 'Albhöhe-Stadion', 15000, 72],
  ['Förde-SV Kiel', 'FSK', 'Kiel', '#2563eb', '#dc2626', 'Projensdorfer Park', 15034, 72],
];

// 2. Bundesliga (18)
const BL2: RawClubTuple[] = [
  ['Hanseaten 1887 Hamburg', 'H87', 'Hamburg', '#1d4ed8', '#ffffff', 'Elbufer-Stadion', 57000, 74],
  ['Domstadt 48 Köln', 'D48', 'Köln', '#dc2626', '#ffffff', 'Müngersdorfer Park', 50000, 74],
  ['Spree-SC Charlottenburg', 'SSC', 'Berlin', '#1e40af', '#ffffff', 'Westend-Stadion', 74475, 73],
  ['Knappen 04 Gelsenkirchen', 'K04', 'Gelsenkirchen', '#1d4ed8', '#ffffff', 'Emscher-Arena', 62271, 74],
  ['Rheinstadt 95 Düsseldorf', 'R95', 'Düsseldorf', '#dc2626', '#ffffff', 'Stockum-Arena', 54600, 71],
  ['Leine-SV 96 Hannover', 'L96', 'Hannover', '#15803d', '#111827', 'Maschsee-Stadion', 49000, 70],
  ['Noris-FC Nürnberg', 'NFC', 'Nürnberg', '#991b1b', '#f8fafc', 'Dutzendteich-Arena', 50000, 70],
  ['Pfalz-FC Kaiserslautern', 'PFK', 'Kaiserslautern', '#dc2626', '#ffffff', 'Hügelberg-Stadion', 49780, 69],
  ['Fächerstadt SC Karlsruhe', 'FSC', 'Karlsruhe', '#1d4ed8', '#ffffff', 'Hardtwald-Park Nord', 34302, 68],
  ['Alme-SC 07 Paderborn', 'ASP', 'Paderborn', '#1d4ed8', '#111827', 'Lippe-Arena', 15000, 67],
  ['Börde-FC Magdeburg', 'BFM', 'Magdeburg', '#2563eb', '#ffffff', 'Elbwiesen-Stadion', 30098, 67],
  ['Kleeblatt SpVgg Fürth', 'KSF', 'Fürth', '#16a34a', '#ffffff', 'Laubenweg-Stadion', 16626, 66],
  ['Odenwald-SV 98 Darmstadt', 'OD98', 'Darmstadt', '#1d4ed8', '#ffffff', 'Nieder-Ramstädter Park', 17810, 67],
  ['Saar-SV 07 Elversberg', 'SSV07', 'Elversberg', '#111827', '#ffffff', 'Waldpark Spiesen', 10000, 64],
  ['Oker-Eintracht Braunschweig', 'OEB', 'Braunschweig', '#eab308', '#1d4ed8', 'Löwen-Stadion', 23325, 65],
  ['Donau-SSV Regensburg', 'DSR', 'Regensburg', '#dc2626', '#ffffff', 'Oberpfalz-Arena', 15210, 64],
  ['Domkreis Preußen Münster', 'DPM', 'Münster', '#111827', '#16a34a', 'Hammer-Straße-Park', 14300, 63],
  ['Münster-SSV 1846 Ulm', 'MSU', 'Ulm', '#111827', '#f8fafc', 'Friedrichsau-Stadion', 19500, 63],
];

// 3. Liga (20) — KEINE U23 / II Reserve-Teams!
const LIGA3: RawClubTuple[] = [
  ['Elbtal SG Dresden', 'ESD', 'Dresden', '#eab308', '#111827', 'Großer-Garten-Stadion', 32249, 64],
  ['Giesing-TSV München', 'GTM', 'München', '#0284c7', '#ffffff', 'Isarhöhe-Stadion', 15000, 63],
  ['Warnow-FC Rostock', 'WFR', 'Rostock', '#1d4ed8', '#f8fafc', 'Küstensportpark', 29000, 63],
  ['Teutoburg-SC Bielefeld', 'TSB', 'Bielefeld', '#1d4ed8', '#111827', 'Melanchthon-Stadion', 27300, 62],
  ['Bergeborbeck RW Essen', 'BWE', 'Essen', '#dc2626', '#ffffff', 'Zechen-Stadion', 20650, 61],
  ['Kurpfalz-SV Mannheim', 'KSM', 'Mannheim', '#1d4ed8', '#111827', 'Rhein-Neckar-Park', 25721, 60],
  ['Malstatt-FC Saarbrücken', 'MFS', 'Saarbrücken', '#1d4ed8', '#111827', 'Saarhöhe-Stadion', 16003, 61],
  ['Schanzer FC 04 Ingolstadt', 'SFI', 'Ingolstadt', '#dc2626', '#111827', 'Donauauen-Park', 15200, 60],
  ['Lausitz-FC Cottbus', 'LFC', 'Cottbus', '#dc2626', '#f8fafc', 'Spreeauen-Stadion', 22528, 59],
  ['Kaiserstadt AC Aachen', 'KAA', 'Aachen', '#eab308', '#111827', 'Krefelder-Straße-Arena', 32960, 60],
  ['Hase-VfL Osnabrück', 'HVO', 'Osnabrück', '#7c3aed', '#ffffff', 'Osterberg-Stadion', 16100, 60],
  ['Taunus-SV Wiesbaden', 'TSW', 'Wiesbaden', '#dc2626', '#111827', 'Berliner-Straße-Arena', 15295, 59],
  ['Höhenberg FC Köln', 'HFK', 'Köln', '#dc2626', '#111827', 'Rechtsrhein-Sportpark', 10001, 58],
  ['Wismut-FC Erzgebirge', 'WFE', 'Aue', '#7e22ce', '#ffffff', 'Lößnitztal-Stadion', 16485, 59],
  ['Ölbach SC Verl', 'OSV', 'Verl', '#111827', '#ffffff', 'Sportplatz Sürenheide', 5207, 56],
  ['Hachinger Tal SpVgg', 'HTS', 'Unterhaching', '#dc2626', '#1d4ed8', 'Alpenblick-Sportpark', 15053, 57],
  ['Kraichwald SV Sandhausen', 'KSS', 'Sandhausen', '#111827', '#ffffff', 'Südkurpfalz-Stadion', 15414, 59],
  ['Hunte-VfB Oldenburg', 'HVB', 'Oldenburg', '#1d4ed8', '#ffffff', 'Marschland-Stadion', 15200, 56],
  ['Wedau-MSV Duisburg', 'WMD', 'Duisburg', '#1d4ed8', '#ffffff', 'Rheinruhr-Stadion', 31500, 59],
  ['Thüringen RW Erfurt', 'TRE', 'Erfurt', '#dc2626', '#ffffff', 'Gera-Park-Stadion', 18611, 56],
];

// 5 Regionalligen (je 18 Clubs, KEINE U23 / II Teams! Reputation 41–50, Kapazität <= 20000)
const RL_NORD: RawClubTuple[] = [
  ['Trave-VfB Lübeck', 'TVL', 'Lübeck', '#15803d', '#ffffff', 'Mühlentor-Stadion', 14800, 48],
  ['Emsland SV Meppen', 'ESM', 'Meppen', '#1d4ed8', '#ffffff', 'Hasepark-Arena', 13696, 48],
  ['Garstedt Eintracht', 'GEN', 'Norderstedt', '#dc2626', '#ffffff', 'Ochsenzoll-Park', 5068, 43],
  ['Ottensen 93 Hamburg', 'O93', 'Hamburg', '#111827', '#dc2626', 'Bahrenfeld-Kampfbahn', 8000, 44],
  ['Adlerhorst Phönix Lübeck', 'APL', 'Lübeck', '#2563eb', '#ffffff', 'Travemünde-Park', 8200, 45],
  ['Leinewiesen TSV Havelse', 'LTH', 'Garbsen', '#dc2626', '#ffffff', 'Berggarten-Stadion', 3500, 44],
  ['Hoheluft SC 05', 'HSC', 'Hamburg', '#1e40af', '#f8fafc', 'Eppendorf-Park', 5000, 44],
  ['Dollart Kickers Emden', 'DKE', 'Emden', '#1d4ed8', '#111827', 'Ostfriesland-Stadion', 7200, 44],
  ['Kehdingen SV Assel', 'KSA', 'Drochtersen', '#dc2626', '#ffffff', 'Elbmarschen-Platz', 3000, 42],
  ['Panzenberg SV Bremen', 'PSB', 'Bremen', '#1d4ed8', '#ffffff', 'Walle-Stadion', 5000, 42],
  ['Dithmarschen SV Heide', 'DSH', 'Heide', '#111827', '#ffffff', 'Nordmark-Sportplatz', 4800, 41],
  ['Förde-SC Weiche Flensburg', 'SWF', 'Flensburg', '#2563eb', '#f8fafc', 'Angeln-Park', 2500, 44],
  ['Innerste VfV Hildesheim', 'IVH', 'Hildesheim', '#dc2626', '#ffffff', 'Galgenberg-Stadion', 6200, 42],
  ['Delme SV Atlas', 'DSA', 'Delmenhorst', '#1d4ed8', '#eab308', 'Düsternort-Park', 6000, 41],
  ['Schwarz-Weiß Rehden SC', 'SWR', 'Rehden', '#111827', '#ffffff', 'Diepholz-Sportplatz', 4350, 41],
  ['Ilmenau SK Lüneburg', 'ISL', 'Lüneburg', '#111827', '#f8fafc', 'Heide-Sportfeld', 5000, 41],
  ['Segeberg SV Todesfelde', 'SST', 'Todesfelde', '#1d4ed8', '#eab308', 'Dorfkrug-Sportpark', 2500, 41],
  ['Jadebusen SV Wilhelmshaven', 'JSW', 'Wilhelmshaven', '#7f1d1d', '#eab308', 'Banter-See-Stadion', 7500, 42],
];

const RL_NORDOST: RawClubTuple[] = [
  ['Leutzsch BSG Leipzig', 'LBL', 'Leipzig', '#15803d', '#ffffff', 'Auenwald-Park', 10000, 48],
  ['Probstheida FC Leipzig', 'PFL', 'Leipzig', '#eab308', '#1d4ed8', 'Südost-Stadion', 12321, 49],
  ['Saaletal FC Jena', 'SFJ', 'Jena', '#1d4ed8', '#eab308', 'Paradies-Park', 15000, 50],
  ['Sportforum Dynamo Berlin', 'SDB', 'Berlin', '#7f1d1d', '#ffffff', 'Hohenschönhausen-Park', 12400, 48],
  ['Havel-SV 03 Potsdam', 'HSP', 'Potsdam', '#1d4ed8', '#ffffff', 'Nowawes-Stadion', 10787, 46],
  ['Treptow VSG Berlin', 'TVB', 'Berlin', '#1d4ed8', '#111827', 'Adlershof-Sportfeld', 4000, 45],
  ['Himmelblau FC Chemnitz', 'HFC', 'Chemnitz', '#0284c7', '#ffffff', 'Gellert-Stadion', 15000, 49],
  ['Mulde FSV Zwickau', 'MFZ', 'Zwickau', '#dc2626', '#ffffff', 'Eckersbach-Stadion', 10134, 48],
  ['Fläming FSV 63', 'FF63', 'Luckenwalde', '#eab308', '#1d4ed8', 'Nuthe-Sportpark', 3000, 41],
  ['Bodden FC Greifswald', 'BFG', 'Greifswald', '#dc2626', '#111827', 'Rycktal-Stadion', 4990, 46],
  ['Vogtland VFC Plauen', 'VVP', 'Plauen', '#eab308', '#111827', 'Elster-Stadion', 10500, 42],
  ['Steglitz SC 89 Berlin', 'SSB', 'Berlin', '#0ea5e9', '#ffffff', 'Lichterfelde-Park', 4300, 43],
  ['Saale-FC Halle', 'SFH', 'Halle (Saale)', '#dc2626', '#ffffff', 'Böllberger Park', 15057, 50],
  ['Schnauder ZFC Meuselwitz', 'SZM', 'Meuselwitz', '#dc2626', '#ffffff', 'Glaserkuppe-Stadion', 5260, 41],
  ['Muldenkreis FC Eilenburg', 'MFE', 'Eilenburg', '#dc2626', '#1d4ed8', 'Ilburg-Sportpark', 5600, 41],
  ['Westhavelland FSV Rathenow', 'WFRT', 'Rathenow', '#dc2626', '#f8fafc', 'Vogelgesang-Park', 5000, 41],
  ['Schlachtensee SC 03 Berlin', 'SSCB', 'Berlin', '#0284c7', '#ffffff', 'Reuter-Sportfeld', 4500, 41],
  ['Moabit AK 07 Berlin', 'MAK', 'Berlin', '#dc2626', '#111827', 'Lehrter-Stadion', 10000, 42],
];

const RL_WEST: RawClubTuple[] = [
  ['Hafenstadt RW Oberhausen', 'HRO', 'Oberhausen', '#dc2626', '#ffffff', 'Sterkrade-Stadion', 14165, 50],
  ['Bergischer SV Wuppertal', 'BSW', 'Wuppertal', '#dc2626', '#1d4ed8', 'Burgholz-Stadion', 16500, 49],
  ['Südstadt SC Köln', 'SSK', 'Köln', '#dc2626', '#ffffff', 'Vorgebirge-Stadion', 11748, 49],
  ['Wiehengebirge SV Rödinghausen', 'WSR', 'Rödinghausen', '#15803d', '#111827', 'Wiehen-Stadion', 2550, 45],
  ['Tecklenburg SF Lotte', 'TSL', 'Lotte', '#1d4ed8', '#ffffff', 'Osnabrücker-Land-Park', 10059, 46],
  ['Lippe-SV 08 Lippstadt', 'LSL', 'Lippstadt', '#dc2626', '#111827', 'Bruchbaum-Stadion', 3500, 43],
  ['Westmünsterland FC Bocholt', 'WFB', 'Bocholt', '#111827', '#ffffff', 'Hünting-Sportpark', 3276, 46],
  ['Rurstadt FC Düren', 'RFD', 'Düren', '#1d4ed8', '#ffffff', 'Rurkampfbahn', 5000, 44],
  ['Seidenstadt KFC 05', 'SK05', 'Krefeld', '#1d4ed8', '#dc2626', 'Grotenburg-Park', 10000, 47],
  ['Dalke FC 2000 Gütersloh', 'DFG', 'Gütersloh', '#15803d', '#ffffff', 'Heidewald-Park', 8400, 44],
  ['Ems-SC Wiedenbrück', 'ESW', 'Rheda-Wiedenbrück', '#1d4ed8', '#ffffff', 'Burgweg-Stadion', 2650, 42],
  ['Strunde SV 09', 'SS09', 'Bergisch Gladbach', '#111827', '#1d4ed8', 'Bergisch-Arena', 8500, 41],
  ['Oberberg SV Hohkeppel', 'OSH', 'Lindlar', '#111827', '#eab308', 'Sülztal-Waldplatz', 2500, 41],
  ['Hörder SC Dortmund', 'HSD', 'Dortmund', '#dc2626', '#ffffff', 'Südstadt-Sportplatz', 4000, 41],
  ['Siegerland SF Siegen', 'SSS', 'Siegen', '#dc2626', '#ffffff', 'Siegberg-Stadion', 11500, 43],
  ['Niers-SV Straelen', 'NSS', 'Straelen', '#16a34a', '#eab308', 'Römerstraße-Platz', 3500, 41],
  ['Grenzland FC Wegberg', 'GFW', 'Wegberg', '#dc2626', '#111827', 'Schwalmtal-Stadion', 5000, 41],
  ['Werse RW Ahlen', 'WRA', 'Ahlen', '#dc2626', '#ffffff', 'Werse-Park', 12500, 43],
];

const RL_SUEDWEST: RawClubTuple[] = [
  ['Bieberer Kickers Offenbach', 'BKO', 'Offenbach am Main', '#dc2626', '#ffffff', 'Mainufer-Stadion', 18500, 50],
  ['Fulda-KSV Hessen', 'FKH', 'Kassel', '#dc2626', '#111827', 'Karlsaue-Stadion', 15200, 48],
  ['Dillkreis TSV Haiger', 'DTH', 'Haiger', '#1d4ed8', '#ffffff', 'Lahn-Dill-Park', 4700, 46],
  ['Blies-FC 08 Homburg', 'BFH08', 'Homburg', '#15803d', '#ffffff', 'Saarpfalz-Stadion', 14200, 48],
  ['Degerloch Kickers Stuttgart', 'DKS', 'Stuttgart', '#1d4ed8', '#ffffff', 'Waldau-Stadion', 11408, 49],
  ['Bornheim FSV Frankfurt', 'BFF', 'Frankfurt am Main', '#1d4ed8', '#111827', 'Ostpark-Stadion', 12542, 47],
  ['Moseltal SV Trier', 'MST', 'Trier', '#1d4ed8', '#111827', 'Römerstadt-Stadion', 10256, 46],
  ['Rhön-SG Fulda', 'RSF', 'Fulda', '#15803d', '#ffffff', 'Johannisaue-Park', 5000, 44],
  ['Neckar-SGV Freiberg', 'NSF', 'Freiberg am Neckar', '#dc2626', '#ffffff', 'Wasen-Sportplatz', 4000, 45],
  ['Astoria-Park Walldorf', 'APW', 'Walldorf', '#1d4ed8', '#111827', 'Kurpfalz-Sportpark', 5000, 44],
  ['Kaiserstuhl SC Bahlingen', 'KSB', 'Bahlingen', '#dc2626', '#ffffff', 'Winzer-Stadion', 4000, 42],
  ['Nibelungen VfR Worms', 'NVW', 'Worms', '#dc2626', '#ffffff', 'Rheinpark Worms', 5624, 43],
  ['Zollernalb TSG Balingen', 'ZTB', 'Balingen', '#111827', '#dc2626', 'Eyach-Stadion', 8000, 42],
  ['Schuhstadt FK Pirmasens', 'SFP', 'Pirmasens', '#1d4ed8', '#ffffff', 'Husterhöhe-Park', 10000, 42],
  ['Schwarzwald FC 08 Villingen', 'SFV', 'Villingen-Schwenningen', '#111827', '#ffffff', 'Brigach-Stadion', 8500, 41],
  ['Achalm SSV 05 Reutlingen', 'ASR', 'Reutlingen', '#dc2626', '#111827', 'Kreuzeiche-Park', 15228, 43],
  ['Hohenstaufen SV Göppingen', 'HSG', 'Göppingen', '#dc2626', '#111827', 'Filstal-Sportpark', 4500, 41],
  ['Mombach TSV Mainz', 'MTM', 'Mainz', '#1d4ed8', '#ffffff', 'Gonsenheim-Park', 3000, 41],
];

const RL_BAYERN: RawClubTuple[] = [
  ['Mainfranken Kickers Würzburg', 'MFW', 'Würzburg', '#dc2626', '#ffffff', 'Dallenberg-Park', 13090, 50],
  ['Oberfranken SpVgg Bayreuth', 'OSB', 'Bayreuth', '#eab308', '#111827', 'Rotmain-Stadion', 12500, 48],
  ['Main-FC 05 Schweinfurt', 'MFS05', 'Schweinfurt', '#15803d', '#ffffff', 'Unterfranken-Stadion', 15060, 48],
  ['Illertal FV Illertissen', 'IFI', 'Illertissen', '#1d4ed8', '#ffffff', 'Schwaben-Sportplatz', 3000, 45],
  ['Spessart Viktoria Aschaffenburg', 'SVA', 'Aschaffenburg', '#1d4ed8', '#ffffff', 'Schönbusch-Park', 6620, 45],
  ['Salzach SV Burghausen', 'SSB0', 'Burghausen', '#111827', '#ffffff', 'Inn-Salzach-Arena', 10000, 46],
  ['Isen-TSV Buchbach', 'ITB', 'Buchbach', '#dc2626', '#ffffff', 'Oberbayern-Sportpark', 2500, 42],
  ['Bogenhausen SG München', 'BSM', 'München', '#dc2626', '#ffffff', 'Dante-Stadion', 7200, 44],
  ['Münchner Land SV Heimstetten', 'MSH', 'Kirchheim bei München', '#1d4ed8', '#ffffff', 'Kirchheim-Park', 2850, 41],
  ['Rezat SpVgg Ansbach', 'RSA', 'Ansbach', '#15803d', '#ffffff', 'Mittelfranken-Park', 5000, 42],
  ['Schwaben-TSV Augsburg', 'STA', 'Augsburg', '#7e22ce', '#f8fafc', 'Rosenau-Stadion', 6500, 43],
  ['Bayerwald DJK Vilzing', 'BDV', 'Cham', '#eab308', '#111827', 'Regental-Sportplatz', 3000, 43],
  ['Gäuboden SpVgg Hankofen', 'GSH', 'Leiblfing', '#1d4ed8', '#ffffff', 'Niederbayern-Platz', 2500, 41],
  ['Allgäu FC Memmingen', 'AFM', 'Memmingen', '#dc2626', '#ffffff', 'Iller-Arena', 5990, 43],
  ['Grabfeld TSV Aubstadt', 'GTA', 'Aubstadt', '#dc2626', '#ffffff', 'Rhön-Sportplatz', 3000, 42],
  ['Altmühltal VfB Eichstätt', 'AVE', 'Eichstätt', '#15803d', '#ffffff', 'Altmühl-Sportplatz', 2090, 41],
  ['Lechmündung TSV Rain', 'LTR', 'Rain am Lech', '#1d4ed8', '#f8fafc', 'Lech-Sportpark', 3400, 41],
  ['Glonntal FC Pipinsried', 'GFP', 'Altomünster', '#eab308', '#1d4ed8', 'Dachauer-Land-Platz', 2500, 41],
];

// Foreign Top Leagues (eigenständige regionale Aliase)
const EN_PL: RawClubTuple[] = [
  ['Manchester Skyblues', 'MSKY', 'Manchester', '#38bdf8', '#ffffff', 'Eastlands Park', 53400, 93],
  ['Salford Red Devils', 'SRD', 'Manchester', '#dc2626', '#111827', 'Trafford Wharf Ground', 74310, 88],
  ['North London Gunners', 'NLG', 'London', '#dc2626', '#ffffff', 'Holloway Road Arena', 60704, 91],
  ['Mersey Reds FC', 'MRD', 'Liverpool', '#b91c1c', '#ffffff', 'Stanley Park Ground', 61276, 91],
  ['Fulham Road Blues', 'FRB', 'London', '#1d4ed8', '#ffffff', 'King’s Road Stadium', 40343, 87],
  ['Northgate Lilywhites', 'NLW', 'London', '#f8fafc', '#1e3a8a', 'High Road Arena', 62850, 85],
  ['Tyneside Magpies', 'TYM', 'Newcastle', '#111827', '#ffffff', 'Leazes Terrace Park', 52305, 84],
  ['Midlands Lions FC', 'MLI', 'Birmingham', '#7f1d1d', '#38bdf8', 'Witton Park', 42657, 83],
  ['Sussex Seagulls', 'SSG', 'Brighton', '#2563eb', '#ffffff', 'Downs Stadium', 31800, 81],
  ['East End Hammers', 'EEH', 'London', '#7f1d1d', '#38bdf8', 'Stratford Bowl', 62500, 80],
  ['Thames Cottagers', 'THC', 'London', '#f8fafc', '#111827', 'Putney Bridge Ground', 25700, 77],
  ['West London Bees', 'WLB', 'London', '#dc2626', '#ffffff', 'Kew Junction Park', 17250, 77],
  ['South London Eagles', 'SLE', 'London', '#1d4ed8', '#dc2626', 'Croydon Terrace', 25486, 77],
  ['Black Country Wolves', 'BCW', 'Wolverhampton', '#eab308', '#111827', 'Wolverton Ground', 31750, 76],
  ['Trentside Reds', 'TSR', 'Nottingham', '#dc2626', '#ffffff', 'Trent Bridge Ground', 30404, 78],
  ['Mersey Toffees FC', 'MTO', 'Liverpool', '#1d4ed8', '#ffffff', 'Bramley Quay Park', 52888, 76],
  ['Dorset Cherries', 'DCH', 'Bournemouth', '#b91c1c', '#111827', 'Kings Park Ground', 11307, 76],
  ['East Midlands Foxes', 'EMF', 'Leicester', '#2563eb', '#eab308', 'Soar Valley Arena', 32261, 75],
  ['West Yorkshire Whites', 'WYW', 'Leeds', '#f8fafc', '#eab308', 'Beeston Road Ground', 37608, 76],
  ['Suffolk Blues FC', 'SFB', 'Ipswich', '#1d4ed8', '#ffffff', 'Portman Meadow', 30311, 74],
];

const ES_PD: RawClubTuple[] = [
  ['Chamartín Blancos', 'CHB', 'Madrid', '#f8fafc', '#eab308', 'Castellana Arena', 81044, 94],
  ['Blaugrana Les Corts', 'BLC', 'Barcelona', '#1e40af', '#dc2626', 'Diagonal Stadium', 99354, 93],
  ['Manzanares Rojiblancos', 'MZR', 'Madrid', '#dc2626', '#1e3a8a', 'San Blas Arena', 70460, 88],
  ['Bizkaia Leones', 'BZL', 'Bilbao', '#dc2626', '#f8fafc', 'Ría de Bilbao Ground', 53289, 83],
  ['Donostia Txuri-Urdin', 'DTU', 'San Sebastián', '#2563eb', '#ffffff', 'Amara Park', 39313, 82],
  ['Castellón Amarillos', 'CSA', 'Villarreal', '#eab308', '#1e3a8a', 'Plana Baja Stadium', 23500, 81],
  ['Heliópolis Verdiblancos', 'HVB', 'Sevilla', '#16a34a', '#ffffff', 'Palmera Park', 60721, 80],
  ['Nervión Sevillistas', 'NSV', 'Sevilla', '#f8fafc', '#dc2626', 'Guadalquivir Arena', 43883, 80],
  ['Turia Murciélagos', 'TRM', 'Valencia', '#f8fafc', '#111827', 'Jardín del Turia Ground', 49430, 78],
  ['Costa Brava Albirrojos', 'CBA', 'Girona', '#dc2626', '#f8fafc', 'Ter Park', 14624, 79],
  ['Ría de Vigo Celestes', 'RVC', 'Vigo', '#38bdf8', '#f8fafc', 'Atlántico Arena', 29000, 76],
  ['Navarra Rojillos', 'NVR', 'Pamplona', '#b91c1c', '#1e3a8a', 'Sadar Park', 23576, 76],
  ['Baleares Bermellones', 'BBM', 'Palma', '#dc2626', '#111827', 'Bahía Arena', 23142, 75],
  ['Vallecas Franjirrojos', 'VFR', 'Madrid', '#f8fafc', '#dc2626', 'Puente Park', 14708, 75],
  ['Sur Madrid Azulones', 'SMA', 'Getafe', '#1d4ed8', '#ffffff', 'Cerro Park', 16500, 74],
  ['Álava Babazorros', 'ALB', 'Vitoria', '#1d4ed8', '#ffffff', 'Zadorra Ground', 19840, 74],
  ['Canarias Amarillos', 'CNA', 'Las Palmas', '#eab308', '#1d4ed8', 'Isla Arena', 32400, 74],
  ['Cornellà Pericos', 'CRP', 'Barcelona', '#2563eb', '#ffffff', 'Llobregat Park', 40000, 74],
  ['Ebro Blanquillos', 'EBL', 'Zaragoza', '#f8fafc', '#1d4ed8', 'Aragón Stadium', 33608, 73],
  ['Pisuerga Violetas', 'PVI', 'Valladolid', '#7e22ce', '#ffffff', 'Castilla Park', 27618, 73],
];

const IT_SA: RawClubTuple[] = [
  ['Nerazzurri Navigli', 'NZN', 'Mailand', '#1d4ed8', '#111827', 'San Siro Nord', 75817, 91],
  ['Rossoneri Brera', 'RSB', 'Mailand', '#dc2626', '#111827', 'San Siro Sud', 75800, 88],
  ['Bianconeri Po Turin', 'BPT', 'Turin', '#111827', '#f8fafc', 'Piemonte Arena', 41507, 88],
  ['Partenopei Golfo', 'PNG', 'Neapel', '#0ea5e9', '#ffffff', 'Vesuvio Park', 54726, 87],
  ['Orobici Dea Bergamo', 'ODB', 'Bergamo', '#1d4ed8', '#111827', 'Alpi Orientali Park', 24950, 86],
  ['Lupa Giallorossa Rom', 'LGR', 'Rom', '#991b1b', '#eab308', 'Tevere Sud Arena', 70634, 85],
  ['Aquile Biancocelesti', 'AQB', 'Rom', '#38bdf8', '#ffffff', 'Tevere Nord Arena', 70600, 83],
  ['Viola Arno Florenz', 'VAF', 'Florenz', '#7e22ce', '#ffffff', 'Toscana Park', 43147, 82],
  ['Felsinei Rossoblu', 'FRB2', 'Bologna', '#b91c1c', '#1e3a8a', 'Emilia Stadium', 38279, 81],
  ['Granata Mole Turin', 'GMT', 'Turin', '#7f1d1d', '#ffffff', 'Superga Ground', 28177, 77],
  ['Grifone Lanterna Genua', 'GLG', 'Genua', '#b91c1c', '#1e3a8a', 'Marassi Park', 33205, 75],
  ['Friuli Bianconeri', 'FUB', 'Udine', '#111827', '#f8fafc', 'Alpe-Adria Stadium', 25144, 75],
  ['Ducali Crociati', 'DCC', 'Parma', '#eab308', '#1d4ed8', 'Emilia Ovest Park', 22352, 74],
  ['Brianza Biancorossi', 'BBR', 'Monza', '#dc2626', '#f8fafc', 'Lambro Park', 16917, 74],
  ['Salento Giallorossi', 'SGR', 'Lecce', '#eab308', '#dc2626', 'Puglia Stadium', 31533, 73],
  ['Sardegna Rossoblu', 'SRB', 'Cagliari', '#1e3a8a', '#b91c1c', 'Golfo Arena', 16416, 73],
  ['Scaligeri Adige Verona', 'SAV', 'Verona', '#eab308', '#1e3a8a', 'Adige Arena', 39211, 73],
  ['Lario Azzurri Como', 'LAC', 'Como', '#1d4ed8', '#ffffff', 'Lago Park', 13602, 74],
  ['Empolese Azzurri', 'EMA', 'Empoli', '#2563eb', '#ffffff', 'Arno Ovest Ground', 16284, 72],
  ['Laguna Arancioneroverdi', 'LAV', 'Venedig', '#ea580c', '#15803d', 'Sant’Elena Park', 11150, 72],
];

const FR_L1: RawClubTuple[] = [
  ['Seine Métropole Paris', 'SMP', 'Paris', '#1e3a8a', '#dc2626', 'Boulogne Arena', 47929, 92],
  ['Principauté Rouges', 'PRR', 'Monaco', '#dc2626', '#f8fafc', 'Fontvieille Park', 18523, 85],
  ['Phocée Bleu Marseille', 'PBM', 'Marseille', '#38bdf8', '#f8fafc', 'Vélodrome Sud', 67394, 84],
  ['Flandres Dogues Lille', 'FDL', 'Lille', '#dc2626', '#1e3a8a', 'Nord Arena', 50186, 82],
  ['Rhône-Saône Lyon', 'RSL', 'Lyon', '#1d4ed8', '#dc2626', 'Confluence Park', 59186, 82],
  ['Côte d’Azur Aiglons', 'CAA', 'Nizza', '#dc2626', '#111827', 'Riviera Arena', 36178, 80],
  ['Artois Sang-et-Or', 'ASO', 'Lens', '#eab308', '#dc2626', 'Pas-de-Calais Park', 38223, 80],
  ['Bretagne Rouge-Noir', 'BRN', 'Rennes', '#dc2626', '#111827', 'Vilaine Park', 29778, 79],
  ['Alsace Bleu Straßburg', 'ABS', 'Straßburg', '#2563eb', '#f8fafc', 'Ill-Rhein Arena', 26109, 77],
  ['Finistère Pirates Brest', 'FPB', 'Brest', '#dc2626', '#f8fafc', 'Armorique Arena', 15220, 78],
  ['Champagne Rouges', 'CPR', 'Reims', '#dc2626', '#f8fafc', 'Marne Park', 21029, 76],
  ['Garonne Violets', 'GVF', 'Toulouse', '#7e22ce', '#f8fafc', 'Occitanie Stadium', 33150, 76],
  ['Hérault Paillade', 'HRP', 'Montpellier', '#ea580c', '#1e3a8a', 'Languedoc Park', 32900, 74],
  ['Loire Canaris Nantes', 'LCN', 'Nantes', '#eab308', '#15803d', 'Erdre Arena', 35322, 75],
  ['Bourgogne Bleus', 'BGB', 'Auxerre', '#2563eb', '#f8fafc', 'Yonne Stadium', 18541, 73],
  ['Anjou Noirs-Blancs', 'ANB', 'Angers', '#111827', '#f8fafc', 'Maine Park', 18752, 72],
  ['Normandie Ciel Le Havre', 'NCH', 'Le Havre', '#38bdf8', '#1e3a8a', 'Manche Arena', 25178, 72],
  ['Forez Verts', 'FRV', 'Saint-Étienne', '#16a34a', '#f8fafc', 'Loire-Sud Stadium', 41965, 74],
];

// Eredivisie (18 Teams — gerade Anzahl, KEIN II/U23!)
const NL_ED: RawClubTuple[] = [
  ['Brabant Rood-Wit', 'BRW', 'Eindhoven', '#dc2626', '#f8fafc', 'Dommel Arena', 35000, 84],
  ['Amstel Godenzonen', 'AGZ', 'Amsterdam', '#dc2626', '#f8fafc', 'Arenapark Amstel', 55865, 84],
  ['Maas-Zuid Rotterdam', 'MZR2', 'Rotterdam', '#dc2626', '#111827', 'Zuidpark Stadion', 51117, 83],
  ['Noord-Holland Rood', 'NHR', 'Alkmaar', '#dc2626', '#f8fafc', 'Alkmaar Park', 19478, 79],
  ['Twentse Tukkers', 'TTK', 'Enschede', '#dc2626', '#f8fafc', 'Oost-Nederland Arena', 30205, 79],
  ['Domstad FC Utrecht', 'DFU', 'Utrecht', '#dc2626', '#f8fafc', 'Kromme-Rijn Park', 23750, 76],
  ['Friesland Pompeblêd', 'FPM', 'Heerenveen', '#1d4ed8', '#f8fafc', 'Abe-Park', 27224, 73],
  ['IJssel Adelaars', 'IJA', 'Deventer', '#eab308', '#dc2626', 'Deventer Park', 10000, 73],
  ['Waal Nijmegen SC', 'WNS', 'Nijmegen', '#dc2626', '#15803d', 'Goffertlaan Park', 12500, 73],
  ['West-Kasteel Rotterdam', 'WKR', 'Rotterdam', '#dc2626', '#f8fafc', 'Spangen Park', 11026, 72],
  ['Noord-Groen Groningen', 'NGG', 'Groningen', '#15803d', '#f8fafc', 'Hoge-Noord Arena', 22550, 72],
  ['Limburg Geel-Groen', 'LGG', 'Sittard', '#eab308', '#15803d', 'Maasland Park', 12500, 71],
  ['Parel van het Zuiden', 'PVZ', 'Breda', '#eab308', '#111827', 'Brabant-West Park', 19000, 71],
  ['Blauwvingers Zwolle', 'BWZ', 'Zwolle', '#1d4ed8', '#f8fafc', 'IJsseldelta Park', 14000, 71],
  ['Kruikenstad Tilburg', 'KST', 'Tilburg', '#1d4ed8', '#dc2626', 'Mid-Brabant Stadion', 14700, 71],
  ['Twente-Noord Almelo', 'TNA', 'Almelo', '#111827', '#f8fafc', 'Aalderink Park', 12080, 70],
  ['Langstraat Waalwijk', 'LWW', 'Waalwijk', '#eab308', '#1d4ed8', 'Brabant-Noord Park', 7500, 69],
  ['Flevoland Polder FC', 'FPF', 'Almere', '#dc2626', '#111827', 'IJmeer Park', 4501, 69],
];

// Primeira Liga (18 Teams)
const PT_PL: RawClubTuple[] = [
  ['Alvalade Leões Lissabon', 'ALL', 'Lissabon', '#15803d', '#f8fafc', 'Campo Grande Arena', 50095, 85],
  ['Luz Águias Lissabon', 'LAL', 'Lissabon', '#dc2626', '#f8fafc', 'Tejo Norte Arena', 64642, 85],
  ['Invicta Dragões Porto', 'IDP', 'Porto', '#1d4ed8', '#f8fafc', 'Douro Arena', 50033, 84],
  ['Minho Guerreiros Braga', 'MGB', 'Braga', '#dc2626', '#f8fafc', 'Pedreira Park', 30286, 81],
  ['Berço Conquistadores', 'BCQ', 'Guimarães', '#f8fafc', '#111827', 'Minho-Sul Arena', 30029, 77],
  ['Pina Manique AC', 'PMA', 'Lissabon', '#111827', '#f8fafc', 'Rio Maior Park', 7000, 71],
  ['Vila Nova Famalicenses', 'VNF', 'Famalicão', '#1d4ed8', '#f8fafc', 'Ave Municipal Park', 5186, 73],
  ['Linha Amarelos Estoril', 'LAE', 'Estoril', '#eab308', '#1d4ed8', 'Cascais Stadium', 8000, 71],
  ['Costa Verde Vilacondense', 'CVV', 'Vila do Conde', '#15803d', '#f8fafc', 'Arcos da Costa Park', 5300, 72],
  ['Galo Barcelos FC', 'GBF', 'Barcelos', '#dc2626', '#1d4ed8', 'Cávado Arena', 12046, 71],
  ['Serra Freita FC', 'SFF', 'Arouca', '#eab308', '#1d4ed8', 'Arouca Ground', 5350, 72],
  ['Açores Vermelhos', 'ACV', 'Ponta Delgada', '#dc2626', '#f8fafc', 'São Miguel Park', 12500, 71],
  ['Atlético Moreiren Cónegos', 'AMC', 'Moreira de Cónegos', '#15803d', '#f8fafc', 'Vizela-Sul Park', 6150, 72],
  ['Panteras do Bessa', 'PDB', 'Porto', '#111827', '#f8fafc', 'Bessa Park', 28263, 72],
  ['Madeira Alvinegros', 'MAL', 'Funchal', '#111827', '#f8fafc', 'Choupana Stadium', 5200, 70],
  ['Algarve Leões Faro', 'ALF', 'Faro', '#111827', '#f8fafc', 'São Luís Park', 7050, 70],
  ['Tricolores Amadora', 'TCA', 'Amadora', '#dc2626', '#15803d', 'Tejo-Oeste Stadium', 9288, 69],
  ['Vila das Aves SC', 'VAS', 'Vila das Aves', '#dc2626', '#f8fafc', 'Santo Tirso Park', 8560, 69],
];

export const ALL_CLUB_SEEDS: ClubSeed[] = [
  ...mapClubs('bl1', 'de-bl1', 'DE', 1, BL1),
  ...mapClubs('bl2', 'de-bl2', 'DE', 2, BL2),
  ...mapClubs('l3', 'de-l3', 'DE', 3, LIGA3),
  ...mapClubs('rln', 'de-rl-nord', 'DE', 4, RL_NORD, 'Nord'),
  ...mapClubs('rlno', 'de-rl-nordost', 'DE', 4, RL_NORDOST, 'Nordost'),
  ...mapClubs('rlw', 'de-rl-west', 'DE', 4, RL_WEST, 'West'),
  ...mapClubs('rls', 'de-rl-suedwest', 'DE', 4, RL_SUEDWEST, 'Südwest'),
  ...mapClubs('rlb', 'de-rl-bayern', 'DE', 4, RL_BAYERN, 'Bayern'),
  ...mapClubs('en', 'en-pl', 'EN', 1, EN_PL),
  ...mapClubs('es', 'es-pd', 'ES', 1, ES_PD),
  ...mapClubs('it', 'it-sa', 'IT', 1, IT_SA),
  ...mapClubs('fr', 'fr-l1', 'FR', 1, FR_L1),
  ...mapClubs('nl', 'nl-ed', 'NL', 1, NL_ED),
  ...mapClubs('pt', 'pt-pl', 'PT', 1, PT_PL),
];
