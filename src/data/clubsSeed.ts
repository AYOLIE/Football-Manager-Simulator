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

// 1. Bundesliga (18) — nah an realen Vorbildern, leicht variiert (Reputation 72–92)
const BL1: RawClubTuple[] = [
  ['FC Bayrn München', 'FCB', 'München', '#dc2626', '#ffffff', 'Allianz-Arena Nord', 75000, 92],
  ['Borussia Dortmnd', 'BVB', 'Dortmund', '#eab308', '#111827', 'Signal-Stadion', 81365, 89],
  ['Bayer Leverkusn', 'B04', 'Leverkusen', '#b91c1c', '#111827', 'Bay-Arena', 30210, 88],
  ['RB Leipzg', 'RBL', 'Leipzig', '#e11d48', '#ffffff', 'Zentral-Arena', 47069, 85],
  ['VfB Stuttgrt', 'VFB', 'Stuttgart', '#ffffff', '#dc2626', 'Neckar-Arena', 60058, 82],
  ['Eintracht Frankfrt', 'SGE', 'Frankfurt am Main', '#111827', '#dc2626', 'Waldstadion', 58000, 83],
  ['SC Freibrg', 'SCF', 'Freiburg', '#dc2626', '#18181b', 'Europa-Stadion', 34700, 79],
  ['Bor. Mönchengladbch', 'BMG', 'Mönchengladbach', '#10b981', '#111827', 'Borussia-Park', 54042, 78],
  ['SV Werder Bremn', 'SVW', 'Bremen', '#059669', '#ffffff', 'Weser-Stadion', 42100, 77],
  ['VfL Wolfsbrg', 'WOB', 'Wolfsburg', '#22c55e', '#ffffff', 'Aller-Arena', 30000, 76],
  ['TSG Hoffenhm', 'TSG', 'Sinsheim', '#2563eb', '#ffffff', 'Kraichgau-Arena', 30150, 76],
  ['1. FSV Mainz 05', 'M05', 'Mainz', '#dc2626', '#f8fafc', 'Bruchweg-Arena', 33305, 75],
  ['FC Augsbrg', 'FCA', 'Augsburg', '#b91c1c', '#15803d', 'WWK-Stadion', 30660, 74],
  ['1. FC Union Berln', 'FCU', 'Berlin', '#dc2626', '#f8fafc', 'Alte Försterei', 22012, 77],
  ['VfL Bochm', 'BOC', 'Bochum', '#1d4ed8', '#ffffff', 'Ruhr-Stadion', 26000, 73],
  ['FC St. Pauli 1910', 'STP', 'Hamburg', '#78350f', '#f8fafc', 'Millerntor-Stadion', 29546, 73],
  ['1. FC Heidenhm', 'FCH', 'Heidenheim', '#1e40af', '#dc2626', 'Schlossberg-Arena', 15000, 72],
  ['Holstein Kieler SV', 'KSV', 'Kiel', '#2563eb', '#dc2626', 'Holstein-Stadion', 15034, 72],
];

// 2. Bundesliga (18) — (Reputation 63–74)
const BL2: RawClubTuple[] = [
  ['Hamburger SV 1887', 'HSV', 'Hamburg', '#1d4ed8', '#ffffff', 'Volkspark-Stadion', 57000, 74],
  ['1. FC Köln 48', 'KOE', 'Köln', '#dc2626', '#ffffff', 'RheinEnergie-Stadion', 50000, 74],
  ['Hertha BSC Berln', 'BSC', 'Berlin', '#1e40af', '#ffffff', 'Olympia-Stadion', 74475, 73],
  ['FC Schalke 04', 'S04', 'Gelsenkirchen', '#1d4ed8', '#ffffff', 'AufSchalke-Arena', 62271, 74],
  ['Fortuna Düsseldrf', 'F95', 'Düsseldorf', '#dc2626', '#ffffff', 'Rhein-Arena', 54600, 71],
  ['Hannover 96', 'H96', 'Hannover', '#15803d', '#111827', 'Maschsee-Arena', 49000, 70],
  ['1. FC Nürnbrg', 'FCN', 'Nürnberg', '#991b1b', '#f8fafc', 'Max-Morlock-Arena', 50000, 70],
  ['1. FC Kaiserslautrn', 'FCK', 'Kaiserslautern', '#dc2626', '#ffffff', 'Betzenberg-Stadion', 49780, 69],
  ['Karlsruher SC', 'KSC', 'Karlsruhe', '#1d4ed8', '#ffffff', 'Wildpark-Arena', 34302, 68],
  ['SC Paderbrn 07', 'SCP', 'Paderborn', '#1d4ed8', '#111827', 'Pader-Arena', 15000, 67],
  ['1. FC Magdebrg', 'FCM', 'Magdeburg', '#2563eb', '#ffffff', 'Elbe-Arena', 30098, 67],
  ['SpVgg Greuther Fürth', 'SGF', 'Fürth', '#16a34a', '#ffffff', 'Ronhof-Stadion', 16626, 66],
  ['SV Darmstdt 98', 'D98', 'Darmstadt', '#1d4ed8', '#ffffff', 'Böllenfalltor', 17810, 67],
  ['SV Elversbrg', 'SVE', 'Elversberg', '#111827', '#ffffff', 'Kaiserlinde-Arena', 10000, 64],
  ['Eintracht Braunschwg', 'EBS', 'Braunschweig', '#eab308', '#1d4ed8', 'Hamburger Straße', 23325, 65],
  ['SSV Jahn Regensbrg', 'SSV', 'Regensburg', '#dc2626', '#ffffff', 'Jahn-Stadion', 15210, 64],
  ['Preußen Münstr', 'PRM', 'Münster', '#111827', '#16a34a', 'Preußen-Stadion', 14300, 63],
  ['SSV Ulm 1846', 'ULM', 'Ulm', '#111827', '#f8fafc', 'Donau-Stadion', 19500, 63],
];

// 3. Liga (20) — KEINE U23 / II Reserve-Teams! (Reputation 56–64)
const LIGA3: RawClubTuple[] = [
  ['SG Dynamo Dresdn', 'SGD', 'Dresden', '#eab308', '#111827', 'Rudolf-Harbig-Park', 32249, 64],
  ['TSV 1860 Münchn', 'M60', 'München', '#0284c7', '#ffffff', 'Grünwalder Stadion', 15000, 63],
  ['FC Hansa Rostck', 'HRO', 'Rostock', '#1d4ed8', '#f8fafc', 'Ostsee-Stadion', 29000, 63],
  ['Arminia Bielefld', 'DSC', 'Bielefeld', '#1d4ed8', '#111827', 'Schüco-Alm', 27300, 62],
  ['Rot-Weiss Essn', 'RWE', 'Essen', '#dc2626', '#ffffff', 'Hafenstraße', 20650, 61],
  ['SV Waldhof Mannhm', 'WMA', 'Mannheim', '#1d4ed8', '#111827', 'Carl-Benz-Stadion', 25721, 60],
  ['1. FC Saarbrückn', 'FCS', 'Saarbrücken', '#1d4ed8', '#111827', 'Ludwigspark-Stadion', 16003, 61],
  ['FC Ingolstdt 04', 'FCI', 'Ingolstadt', '#dc2626', '#111827', 'Audi-Park', 15200, 60],
  ['FC Energie Cottbs', 'FCE', 'Cottbus', '#dc2626', '#f8fafc', 'Stadion der Freundschaft', 22528, 59],
  ['Alemannia Aachn', 'AAC', 'Aachen', '#eab308', '#111827', 'Tivoli-Stadion', 32960, 60],
  ['VfL Osnabrck', 'OSN', 'Osnabrück', '#7c3aed', '#ffffff', 'Bremer Brücke', 16100, 60],
  ['SV Wehen Wiesbadn', 'SVWW', 'Wiesbaden', '#dc2626', '#111827', 'BRITA-Arena', 15295, 59],
  ['FC Viktoria Köln', 'VIK', 'Köln', '#dc2626', '#111827', 'Sportpark Höhenberg', 10001, 58],
  ['FC Erzgebirge Aue', 'AUE', 'Aue', '#7e22ce', '#ffffff', 'Erzgebirgs-Stadion', 16485, 59],
  ['SC Verl 1924', 'VER', 'Verl', '#111827', '#ffffff', 'Poststraße', 5207, 56],
  ['SpVgg Unterhachng', 'UHG', 'Unterhaching', '#dc2626', '#1d4ed8', 'Sportpark Süd', 15053, 57],
  ['SV Sandhausn', 'SVS', 'Sandhausen', '#111827', '#ffffff', 'Hardtwald-Stadion', 15414, 59],
  ['VfB Oldenbrg', 'OLB', 'Oldenburg', '#1d4ed8', '#ffffff', 'Marschweg-Stadion', 15200, 56],
  ['MSV Duisbrg', 'MSV', 'Duisburg', '#1d4ed8', '#ffffff', 'Schauinsland-Arena', 31500, 59],
  ['FC Rot-Weiß Erfrt', 'RWEF', 'Erfurt', '#dc2626', '#ffffff', 'Steigerwald-Stadion', 18611, 56],
];

// 5 Regionalligen (je 18 Clubs, KEINE U23 / II Teams! Reputation 41–50, geglättete Kapazitäten)
const RL_NORD: RawClubTuple[] = [
  ['VfB Lübeck', 'LUE', 'Lübeck', '#15803d', '#ffffff', 'Lohmühlen-Stadion', 14800, 48],
  ['SV Meppen', 'SVM', 'Meppen', '#1d4ed8', '#ffffff', 'Emsland-Arena', 13696, 48],
  ['Eintracht Norderstedt', 'ENO', 'Norderstedt', '#dc2626', '#ffffff', 'Garstedt-Park', 5068, 43],
  ['Altona 93', 'AFC', 'Hamburg', '#111827', '#dc2626', 'Adolf-Jäger-Kampfbahn', 8000, 44],
  ['1. FC Phönix Lübeck', 'PHL', 'Lübeck', '#2563eb', '#ffffff', 'Buniamshof-Park', 8200, 45],
  ['TSV Havelse', 'TSVH', 'Garbsen', '#dc2626', '#ffffff', 'Langenhagen-Stadion', 3500, 44],
  ['FC Teutonia 05', 'OTT', 'Hamburg', '#1e40af', '#f8fafc', 'Hoheluft-Park', 5000, 44],
  ['BSV Kickers Emden', 'EMD', 'Emden', '#1d4ed8', '#111827', 'Embdena-Stadion', 7200, 44],
  ['SV Drochtersen/Assel', 'D/A', 'Drochtersen', '#dc2626', '#ffffff', 'Kehdinger Stadion', 3000, 42],
  ['Bremer SV', 'BSV', 'Bremen', '#1d4ed8', '#ffffff', 'Panzenberg-Stadion', 5000, 42],
  ['Heider SV', 'HSVH', 'Heide', '#111827', '#ffffff', 'Meldorfer Straße', 4800, 41],
  ['SC Weiche Flensburg', 'FLB', 'Flensburg', '#2563eb', '#f8fafc', 'Manfred-Werner-Park', 2500, 44],
  ['VfV Borussia 06 Hildesheim', 'VFV', 'Hildesheim', '#dc2626', '#ffffff', 'Friedrich-Ebert-Stadion', 6200, 42],
  ['SV Atlas Delmenhorst', 'ATL', 'Delmenhorst', '#1d4ed8', '#eab308', 'Düsternort-Stadion', 6000, 41],
  ['BSV SW Rehden', 'REH', 'Rehden', '#111827', '#ffffff', 'Waldsportstätten', 4350, 41],
  ['Lüneburger SK Hansa', 'LSK', 'Lüneburg', '#111827', '#f8fafc', 'Heinrich-Langeloh-Platz', 5000, 41],
  ['SV Todesfelde', 'TOD', 'Todesfelde', '#1d4ed8', '#eab308', 'Joda-Sportpark', 2500, 41],
  ['SV Wilhelmshaven', 'WHV', 'Wilhelmshaven', '#7f1d1d', '#eab308', 'Jade-Stadion', 7500, 42],
];

const RL_NORDOST: RawClubTuple[] = [
  ['BSG Chemie Leipzig', 'BSG', 'Leipzig', '#15803d', '#ffffff', 'Alfred-Kunze-Park', 10000, 48],
  ['1. FC Lok Leipzig', 'LOK', 'Leipzig', '#eab308', '#1d4ed8', 'Bruno-Plache-Stadion', 12321, 49],
  ['FC Carl Zeiss Jena', 'FCC', 'Jena', '#1d4ed8', '#eab308', 'Ernst-Abbe-Park', 15000, 50],
  ['BFC Dynamo Berlin', 'BFC', 'Berlin', '#7f1d1d', '#ffffff', 'Sportforum Hohenschönhausen', 12400, 48],
  ['SV Babelsberg 03', 'SVB', 'Potsdam', '#1d4ed8', '#ffffff', 'Karl-Liebknecht-Stadion', 10787, 46],
  ['VSG Altglienicke', 'VSG', 'Berlin', '#1d4ed8', '#111827', 'Adlershof-Arena', 4000, 45],
  ['Chemnitzer FC', 'CFC', 'Chemnitz', '#0284c7', '#ffffff', 'Gellertstraße-Stadion', 15000, 49],
  ['FSV Zwickau', 'ZWI', 'Zwickau', '#dc2626', '#ffffff', 'Eckersbach-Arena', 10134, 48],
  ['FSV 63 Luckenwalde', 'LUC', 'Luckenwalde', '#eab308', '#1d4ed8', 'Werner-Seelenbinder-Park', 3000, 41],
  ['Greifswalder FC', 'GFC', 'Greifswald', '#dc2626', '#111827', 'Volksstadion Greifswald', 4990, 46],
  ['VFC Plauen', 'PLA', 'Plauen', '#eab308', '#111827', 'Vogtlandstadion', 10500, 42],
  ['FC Viktoria 89 Berlin', 'V89', 'Berlin', '#0ea5e9', '#ffffff', 'Lichterfelde-Stadion', 4300, 43],
  ['Hallescher FC', 'HFC', 'Halle (Saale)', '#dc2626', '#ffffff', 'Saale-Arena', 15057, 50],
  ['ZFC Meuselwitz', 'ZFC', 'Meuselwitz', '#dc2626', '#ffffff', 'Bluechip-Arena', 5260, 41],
  ['FC Eilenburg', 'EIL', 'Eilenburg', '#dc2626', '#1d4ed8', 'Ilburg-Stadion', 5600, 41],
  ['FSV Optik Rathenow', 'RAT', 'Rathenow', '#dc2626', '#f8fafc', 'Vogelgesang-Stadion', 5000, 41],
  ['FC Hertha 03 Zehlendorf', 'H03', 'Berlin', '#0284c7', '#ffffff', 'Ernst-Reuter-Sportfeld', 4500, 41],
  ['Berliner AK 07', 'BAK', 'Berlin', '#dc2626', '#111827', 'Poststadion', 10000, 42],
];

const RL_WEST: RawClubTuple[] = [
  ['Rot-Weiß Oberhausen', 'RWO', 'Oberhausen', '#dc2626', '#ffffff', 'Niederrhein-Stadion', 14165, 50],
  ['Wuppertaler SV', 'WSV', 'Wuppertal', '#dc2626', '#1d4ed8', 'Zoo-Stadion', 16500, 49],
  ['SC Fortuna Köln', 'FKO', 'Köln', '#dc2626', '#ffffff', 'Südstadion', 11748, 49],
  ['SV Rödinghausen', 'SVR', 'Rödinghausen', '#15803d', '#111827', 'Häcker-Arena', 2550, 45],
  ['Sportfreunde Lotte', 'SFL', 'Lotte', '#1d4ed8', '#ffffff', 'Autobahnkreuz-Arena', 10059, 46],
  ['SV Lippstadt 08', 'SVL', 'Lippstadt', '#dc2626', '#111827', 'Liebelt-Arena', 3500, 43],
  ['1. FC Bocholt', 'BCH', 'Bocholt', '#111827', '#ffffff', 'Hünting-Stadion', 3276, 46],
  ['1. FC Düren', 'FCD', 'Düren', '#1d4ed8', '#ffffff', 'Westkampfbahn', 5000, 44],
  ['KFC Uerdingen 05', 'KFC', 'Krefeld', '#1d4ed8', '#dc2626', 'Grotenburg-Stadion', 10000, 47],
  ['FC Gütersloh 2000', 'FCG', 'Gütersloh', '#15803d', '#ffffff', 'Heidewald-Stadion', 8400, 44],
  ['SC Wiedenbrück', 'SCW', 'Rheda-Wiedenbrück', '#1d4ed8', '#ffffff', 'Jahnstadion', 2650, 42],
  ['SV Bergisch Gladbach 09', 'BGL', 'Bergisch Gladbach', '#111827', '#1d4ed8', 'BELKAW-Arena', 8500, 41],
  ['SV Eintracht Hohkeppel', 'HOH', 'Lindlar', '#111827', '#eab308', 'Achim-Lammers-Wald', 2500, 41],
  ['Türkspor Dortmund', 'TSD', 'Dortmund', '#dc2626', '#ffffff', 'Hagen-Stadion', 4000, 41],
  ['Sportfreunde Siegen', 'SFS', 'Siegen', '#dc2626', '#ffffff', 'Leimbachstadion', 11500, 43],
  ['SV Straelen', 'STR', 'Straelen', '#16a34a', '#eab308', 'Römerstraße', 3500, 41],
  ['FC Wegberg-Beeck', 'WGB', 'Wegberg', '#dc2626', '#111827', 'Waldstadion Beeck', 5000, 41],
  ['Rot Weiss Ahlen', 'RWA', 'Ahlen', '#dc2626', '#ffffff', 'Wersestadion', 12500, 43],
];

const RL_SUEDWEST: RawClubTuple[] = [
  ['Kickers Offenbach', 'OFC', 'Offenbach am Main', '#dc2626', '#ffffff', 'Bieberer-Berg-Arena', 18500, 50],
  ['KSV Hessen Kassel', 'KAS', 'Kassel', '#dc2626', '#111827', 'Auestadion', 15200, 48],
  ['TSV Steinbach Haiger', 'TSV', 'Haiger', '#1d4ed8', '#ffffff', 'Sibre-Sportzentrum', 4700, 46],
  ['FC 08 Homburg', 'HOM', 'Homburg', '#15803d', '#ffffff', 'Waldstadion Homburg', 14200, 48],
  ['Stuttgarter Kickers', 'STKK', 'Stuttgart', '#1d4ed8', '#ffffff', 'Gazi-Waldau-Stadion', 11408, 49],
  ['FSV Frankfurt', 'FSV', 'Frankfurt am Main', '#1d4ed8', '#111827', 'PSD-Arena Bornheim', 12542, 47],
  ['SV Eintracht Trier', 'EVT', 'Trier', '#1d4ed8', '#111827', 'Moselstadion', 10256, 46],
  ['SG Barockstadt Fulda', 'SGB', 'Fulda', '#15803d', '#ffffff', 'Johannisaue-Stadion', 5000, 44],
  ['SGV Freiberg', 'SGV', 'Freiberg am Neckar', '#dc2626', '#ffffff', 'Wasenstadion', 4000, 45],
  ['FC-Astoria Walldorf', 'FCAW', 'Walldorf', '#1d4ed8', '#111827', 'Dietmar-Park', 5000, 44],
  ['Bahlinger SC', 'BAH', 'Bahlingen', '#dc2626', '#ffffff', 'Kaiserstuhlstadion', 4000, 42],
  ['VfR Wormatia Worms', 'WOR', 'Worms', '#dc2626', '#ffffff', 'EWR-Arena', 5624, 43],
  ['TSG Balingen', 'BAL', 'Balingen', '#111827', '#dc2626', 'Bizerba-Arena', 8000, 42],
  ['FK Pirmasens', 'FKP', 'Pirmasens', '#1d4ed8', '#ffffff', 'Husterhöhe-Stadion', 10000, 42],
  ['FC 08 Villingen', 'VIL', 'Villingen-Schwenningen', '#111827', '#ffffff', 'Friedengrund-Stadion', 8500, 41],
  ['SSV Reutlingen 05', 'SSVR', 'Reutlingen', '#dc2626', '#111827', 'Kreuzeiche-Stadion', 15228, 43],
  ['1. Göppinger SV', 'GP', 'Göppingen', '#dc2626', '#111827', 'Hohenstaufen-Arena', 4500, 41],
  ['TSV Schott Mainz', 'SCH', 'Mainz', '#1d4ed8', '#ffffff', 'Otto-Schott-Park', 3000, 41],
];

const RL_BAYERN: RawClubTuple[] = [
  ['Würzburger Kickers', 'FWK', 'Würzburg', '#dc2626', '#ffffff', 'Dallenberg-Stadion', 13090, 50],
  ['SpVgg Bayreuth', 'BT', 'Bayreuth', '#eab308', '#111827', 'Hans-Walter-Wild-Park', 12500, 48],
  ['1. FC Schweinfurt 05', 'SW', 'Schweinfurt', '#15803d', '#ffffff', 'Sachs-Stadion', 15060, 48],
  ['FV Illertissen', 'FVI', 'Illertissen', '#1d4ed8', '#ffffff', 'Vöhlin-Stadion', 3000, 45],
  ['Viktoria Aschaffenburg', 'ASC', 'Aschaffenburg', '#1d4ed8', '#ffffff', 'Schönbusch-Stadion', 6620, 45],
  ['SV Wacker Burghausen', 'WAB', 'Burghausen', '#111827', '#ffffff', 'Salzach-Arena', 10000, 46],
  ['TSV Buchbach', 'BUB', 'Buchbach', '#dc2626', '#ffffff', 'SMR-Arena', 2500, 42],
  ['Türkgücü München', 'TGM', 'München', '#dc2626', '#ffffff', 'Dante-Sportpark', 7200, 44],
  ['SV Heimstetten', 'SVH', 'Kirchheim bei München', '#1d4ed8', '#ffffff', 'Sportpark Heimstetten', 2850, 41],
  ['SpVgg Ansbach', 'ANS', 'Ansbach', '#15803d', '#ffffff', 'Xaver-Bertsch-Park', 5000, 42],
  ['TSV Schwaben Augsburg', 'SWA', 'Augsburg', '#7e22ce', '#f8fafc', 'Rosenaustadion', 6500, 43],
  ['DJK Vilzing', 'VILZ', 'Cham', '#eab308', '#111827', 'Manfred-Zollner-Park', 3000, 43],
  ['SpVgg Hankofen-Hailing', 'HAN', 'Leiblfing', '#1d4ed8', '#ffffff', 'Maierhofer-Bau-Park', 2500, 41],
  ['FC Memmingen', 'FCMM', 'Memmingen', '#dc2626', '#ffffff', 'Arena Memmingen', 5990, 43],
  ['TSV Aubstadt', 'AUB', 'Aubstadt', '#dc2626', '#ffffff', 'NGN-Arena', 3000, 42],
  ['VfB Eichstätt', 'EIC', 'Eichstätt', '#15803d', '#ffffff', 'Liqui-Moly-Stadion', 2090, 41],
  ['TSV Rain am Lech', 'RAI', 'Rain am Lech', '#1d4ed8', '#f8fafc', 'Georg-Weber-Stadion', 3400, 41],
  ['FC Pipinsried', 'PIP', 'Altomünster', '#eab308', '#1d4ed8', 'NAT-Arena', 2500, 41],
];

// Foreign Top Leagues (Hintergrund-Simulation) — nah an realen Vorbildern
const EN_PL: RawClubTuple[] = [
  ['Manchestr City', 'MCI', 'Manchester', '#38bdf8', '#ffffff', 'Eastlands Arena', 53400, 93],
  ['Manchestr United', 'MUN', 'Manchester', '#dc2626', '#111827', 'Old Trafford Park', 74310, 88],
  ['Arsenal Londn', 'ARS', 'London', '#dc2626', '#ffffff', 'Holloway Stadium', 60704, 91],
  ['Liverpol FC', 'LIV', 'Liverpool', '#b91c1c', '#ffffff', 'Anfield Park', 61276, 91],
  ['Chelsia FC', 'CHE', 'London', '#1d4ed8', '#ffffff', 'Stamford Bridge Park', 40343, 87],
  ['Tottenham Hotspr', 'TOT', 'London', '#f8fafc', '#1e3a8a', 'White Hart Arena', 62850, 85],
  ['Newcastl United', 'NEW', 'Newcastle', '#111827', '#ffffff', 'St. James Park', 52305, 84],
  ['Astn Villa', 'AVL', 'Birmingham', '#7f1d1d', '#38bdf8', 'Villa Park', 42657, 83],
  ['Brightn Hove', 'BHA', 'Brighton', '#2563eb', '#ffffff', 'Sussex Stadium', 31800, 81],
  ['West Ham Utd', 'WHU', 'London', '#7f1d1d', '#38bdf8', 'London Bowl', 62500, 80],
  ['Fulhm FC', 'FUL', 'London', '#f8fafc', '#111827', 'Craven Cottage', 25700, 77],
  ['Brentfrd FC', 'BRE', 'London', '#dc2626', '#ffffff', 'Kew Bridge Park', 17250, 77],
  ['Crystal Palce', 'CRY', 'London', '#1d4ed8', '#dc2626', 'Selhurst Park', 25486, 77],
  ['Wolverhamptn Wanderers', 'WOL', 'Wolverhampton', '#eab308', '#111827', 'Molineux Park', 31750, 76],
  ['Nottinghm Forest', 'NFO', 'Nottingham', '#dc2626', '#ffffff', 'City Ground', 30404, 78],
  ['Evertn FC', 'EVE', 'Liverpool', '#1d4ed8', '#ffffff', 'Bramley Dock Park', 52888, 76],
  ['Bournemth AFC', 'BOU', 'Bournemouth', '#b91c1c', '#111827', 'Dean Court', 11307, 76],
  ['Leicestr City', 'LEI', 'Leicester', '#2563eb', '#eab308', 'Filbert Way Arena', 32261, 75],
  ['Leds United', 'LEE', 'Leeds', '#f8fafc', '#eab308', 'Elland Road', 37608, 76],
  ['Ipswich Twn', 'IPS', 'Ipswich', '#1d4ed8', '#ffffff', 'Portman Ground', 30311, 74],
];

const ES_PD: RawClubTuple[] = [
  ['Real Madrd', 'RMA', 'Madrid', '#f8fafc', '#eab308', 'Bernabéu Arena', 81044, 94],
  ['FC Barclona', 'BAR', 'Barcelona', '#1e40af', '#dc2626', 'Camp Nou Arena', 99354, 93],
  ['Atlétco Madrid', 'ATM', 'Madrid', '#dc2626', '#1e3a8a', 'Metropolitano', 70460, 88],
  ['Athletic Bilbo', 'ATH', 'Bilbao', '#dc2626', '#f8fafc', 'San Mamés', 53289, 83],
  ['Real Sociedd', 'RSO', 'San Sebastián', '#2563eb', '#ffffff', 'Anoeta Bowl', 39313, 82],
  ['Villarrel CF', 'VILR', 'Villarreal', '#eab308', '#1e3a8a', 'Cerámica Stadium', 23500, 81],
  ['Real Betiz', 'BET', 'Sevilla', '#16a34a', '#ffffff', 'Heliópolis Park', 60721, 80],
  ['Sevila FC', 'SEV', 'Sevilla', '#f8fafc', '#dc2626', 'Nervión Arena', 43883, 80],
  ['Valenca CF', 'VAL', 'Valencia', '#f8fafc', '#111827', 'Mestalla Ground', 49430, 78],
  ['Girna FC', 'GIR', 'Girona', '#dc2626', '#f8fafc', 'Montilivi Park', 14624, 79],
  ['Celta Vgo', 'CEL', 'Vigo', '#38bdf8', '#f8fafc', 'Balaídos Arena', 29000, 76],
  ['CA Osasna', 'OSA', 'Pamplona', '#b91c1c', '#1e3a8a', 'El Sadar', 23576, 76],
  ['RCD Mallrca', 'MLL', 'Palma', '#dc2626', '#111827', 'Son Moix Arena', 23142, 75],
  ['Rayo Vallecano CF', 'RAY', 'Madrid', '#f8fafc', '#dc2626', 'Vallecas Park', 14708, 75],
  ['Getfe CF', 'GET', 'Getafe', '#1d4ed8', '#ffffff', 'Coliseum Park', 16500, 74],
  ['Deportivo Alavz', 'ALA', 'Vitoria', '#1d4ed8', '#ffffff', 'Mendizorrotza', 19840, 74],
  ['UD Las Palmos', 'LPA', 'Las Palmas', '#eab308', '#1d4ed8', 'Gran Canaria Arena', 32400, 74],
  ['RCD Espanyl', 'ESP', 'Barcelona', '#2563eb', '#ffffff', 'Cornellà Park', 40000, 74],
  ['Real Zaragza', 'ZAR', 'Zaragoza', '#f8fafc', '#1d4ed8', 'La Romareda', 33608, 73],
  ['Real Valladld', 'VLL', 'Valladolid', '#7e22ce', '#ffffff', 'Zorrilla Park', 27618, 73],
];

const IT_SA: RawClubTuple[] = [
  ['Inter Miln', 'INT', 'Mailand', '#1d4ed8', '#111827', 'Meazza Arena', 75817, 91],
  ['AC Miln', 'ACM', 'Mailand', '#dc2626', '#111827', 'San Siro', 75800, 88],
  ['Juventuz Turin', 'JUV', 'Turin', '#111827', '#f8fafc', 'Allianz-Turin', 41507, 88],
  ['SSC Napol', 'NAP', 'Neapel', '#0ea5e9', '#ffffff', 'Vesuvio Stadium', 54726, 87],
  ['Atalnta Bergamo', 'ATA', 'Bergamo', '#1d4ed8', '#111827', 'Gewiss Arena', 24950, 86],
  ['AS Rom', 'ROM', 'Rom', '#991b1b', '#eab308', 'Olimpico Tevere', 70634, 85],
  ['SS Lazio Rom', 'LAZ', 'Rom', '#38bdf8', '#ffffff', 'Olimpico Nord', 70600, 83],
  ['ACF Fiorentna', 'FIO', 'Florenz', '#7e22ce', '#ffffff', 'Franchi Park', 43147, 82],
  ['Bologna FC', 'BOL', 'Bologna', '#b91c1c', '#1e3a8a', 'Dall’Ara Stadium', 38279, 81],
  ['Torino FC', 'TOR', 'Turin', '#7f1d1d', '#ffffff', 'Grande Torino', 28177, 77],
  ['Genoa CFC', 'GEN', 'Genua', '#b91c1c', '#1e3a8a', 'Ferraris Park', 33205, 75],
  ['Udinese Calco', 'UDI', 'Udine', '#111827', '#f8fafc', 'Bluenergy Park', 25144, 75],
  ['Parma Calcio', 'PAR', 'Parma', '#eab308', '#1d4ed8', 'Tardini Stadium', 22352, 74],
  ['AC Monza', 'MON', 'Monza', '#dc2626', '#f8fafc', 'U-Power Park', 16917, 74],
  ['US Lecce', 'LEC', 'Lecce', '#eab308', '#dc2626', 'Via del Mare', 31533, 73],
  ['Cagliari Calco', 'CAG', 'Cagliari', '#1e3a8a', '#b91c1c', 'Unipol Domus', 16416, 73],
  ['Hellas Verna', 'HVE', 'Verona', '#eab308', '#1e3a8a', 'Bentegodi Arena', 39211, 73],
  ['Como 1907', 'COM', 'Como', '#1d4ed8', '#ffffff', 'Sinigaglia Park', 13602, 74],
  ['Empoli FC', 'EMP', 'Empoli', '#2563eb', '#ffffff', 'Castellani Park', 16284, 72],
  ['Venezia FC', 'VEN', 'Venedig', '#ea580c', '#15803d', 'Penzo Stadium', 11150, 72],
];

const FR_L1: RawClubTuple[] = [
  ['Paris SG', 'PSG', 'Paris', '#1e3a8a', '#dc2626', 'Parc des Princes', 47929, 92],
  ['AS Monco', 'ASM', 'Monaco', '#dc2626', '#f8fafc', 'Louis-II Arena', 18523, 85],
  ['Olymp. Marseile', 'OM', 'Marseille', '#38bdf8', '#f8fafc', 'Vélodrome Sud', 67394, 84],
  ['LOSC Lile', 'LOSC', 'Lille', '#dc2626', '#1e3a8a', 'Mauroy Arena', 50186, 82],
  ['Olymp. Lyon', 'OL', 'Lyon', '#1d4ed8', '#dc2626', 'Groupama Park', 59186, 82],
  ['OGC Nice', 'OGCN', 'Nizza', '#dc2626', '#111827', 'Riviera Arena', 36178, 80],
  ['RC Lens', 'RCL', 'Lens', '#eab308', '#dc2626', 'Bollaert Stadium', 38223, 80],
  ['Stade Renns', 'SRFC', 'Rennes', '#dc2626', '#111827', 'Roazhon Park', 29778, 79],
  ['RC Strasbrg', 'RCSA', 'Straßburg', '#2563eb', '#f8fafc', 'Meinau Stadium', 26109, 77],
  ['Stade Brestos', 'SB29', 'Brest', '#dc2626', '#f8fafc', 'Le Blé Arena', 15220, 78],
  ['Stade de Rems', 'SDR', 'Reims', '#dc2626', '#f8fafc', 'Delaune Park', 21029, 76],
  ['Toulose FC', 'TFC', 'Toulouse', '#7e22ce', '#f8fafc', 'Garonne Stadium', 33150, 76],
  ['Montpellir HSC', 'MHSC', 'Montpellier', '#ea580c', '#1e3a8a', 'Mosson Park', 32900, 74],
  ['FC Nant', 'NAN', 'Nantes', '#eab308', '#15803d', 'Beaujoire Arena', 35322, 75],
  ['AJ Auxere', 'AJX', 'Auxerre', '#2563eb', '#f8fafc', 'Abbé-Deschamps', 18541, 73],
  ['Angers SCO', 'SCO', 'Angers', '#111827', '#f8fafc', 'Kopa Stadium', 18752, 72],
  ['Le Havre AC', 'HAC', 'Le Havre', '#38bdf8', '#1e3a8a', 'Océane Arena', 25178, 72],
  ['AS Saint-Étienne', 'ASSE', 'Saint-Étienne', '#16a34a', '#f8fafc', 'Geoffroy-Guichard', 41965, 74],
];

// Eredivisie (18 Teams — gerade Anzahl, KEIN II/U23!)
const NL_ED: RawClubTuple[] = [
  ['PSV Eindhovn', 'PSV', 'Eindhoven', '#dc2626', '#f8fafc', 'Philips Park', 35000, 84],
  ['Ajax Amsterdm', 'AJA', 'Amsterdam', '#dc2626', '#f8fafc', 'Cruyff Arena', 55865, 84],
  ['Feyenoord Rotterdm', 'FEY', 'Rotterdam', '#dc2626', '#111827', 'De Kuip', 51117, 83],
  ['AZ Alkmr', 'AZ', 'Alkmaar', '#dc2626', '#f8fafc', 'AFAS Park', 19478, 79],
  ['FC Twnte', 'TWE', 'Enschede', '#dc2626', '#f8fafc', 'Grolsch Arena', 30205, 79],
  ['FC Utrcht', 'UTR', 'Utrecht', '#dc2626', '#f8fafc', 'Galgenwaard Park', 23750, 76],
  ['SC Heerenven', 'HEE', 'Heerenveen', '#1d4ed8', '#f8fafc', 'Lenstra Park', 27224, 73],
  ['Go Ahead Eagls', 'GAE', 'Deventer', '#eab308', '#dc2626', 'Adelaarshorst', 10000, 73],
  ['NEC Nijmegn', 'NEC', 'Nijmegen', '#dc2626', '#15803d', 'Goffert Park', 12500, 73],
  ['Sparta Rotterdm', 'SPA', 'Rotterdam', '#dc2626', '#f8fafc', 'Het Kasteel', 11026, 72],
  ['FC Groningn', 'GRO', 'Groningen', '#15803d', '#f8fafc', 'Euroborg Arena', 22550, 72],
  ['Fortuna Sittard', 'FOR', 'Sittard', '#eab308', '#15803d', 'Offermans Park', 12500, 71],
  ['NAC Breda', 'NAC', 'Breda', '#eab308', '#111827', 'Rat Verlegh Park', 19000, 71],
  ['PEC Zwole', 'PEC', 'Zwolle', '#1d4ed8', '#f8fafc', 'MAC³ Park', 14000, 71],
  ['Willem Tilbrg', 'TIL', 'Tilburg', '#1d4ed8', '#dc2626', 'Koning-Stadion', 14700, 71],
  ['Heracles Almelo', 'HER', 'Almelo', '#111827', '#f8fafc', 'Erve Asito Park', 12080, 70],
  ['RKC Waalwjk', 'RKC', 'Waalwijk', '#eab308', '#1d4ed8', 'Mandemakers Park', 7500, 69],
  ['Almere City FC', 'ALM', 'Almere', '#dc2626', '#111827', 'Yanmar Park', 4501, 69],
];

const PT_PL: RawClubTuple[] = [
  ['Sporting Lissabn', 'SPL', 'Lissabon', '#15803d', '#f8fafc', 'Alvalade Arena', 50095, 85],
  ['SL Benfca', 'SLB', 'Lissabon', '#dc2626', '#f8fafc', 'Estádio da Luz', 64642, 85],
  ['FC Prto', 'FCP', 'Porto', '#1d4ed8', '#f8fafc', 'Estádio do Dragão', 50033, 84],
  ['SC Brga', 'SCB', 'Braga', '#dc2626', '#f8fafc', 'Pedreira Arena', 30286, 81],
  ['Vitória Guimares', 'VSC', 'Guimarães', '#f8fafc', '#111827', 'Henriques Arena', 30029, 77],
  ['Casa Pia AC', 'CPA', 'Lissabon', '#111827', '#f8fafc', 'Rio Maior Park', 7000, 71],
  ['FC Famalicão', 'FAM', 'Famalicão', '#1d4ed8', '#f8fafc', 'Municipal Park', 5186, 73],
  ['Estoril Praia', 'EST', 'Estoril', '#eab308', '#1d4ed8', 'Mota Stadium', 8000, 71],
  ['Rio Ave FC', 'RAV', 'Vila do Conde', '#15803d', '#f8fafc', 'Arcos Park', 5300, 72],
  ['Gil Vicente FC', 'GVC', 'Barcelos', '#dc2626', '#1d4ed8', 'Barcelos Arena', 12046, 71],
  ['FC Arouca', 'ARO', 'Arouca', '#eab308', '#1d4ed8', 'Arouca Ground', 5350, 72],
  ['CD Santa Clara', 'SCL', 'Ponta Delgada', '#dc2626', '#f8fafc', 'São Miguel Park', 12500, 71],
  ['Moreirense FC', 'MOR', 'Moreira de Cónegos', '#15803d', '#f8fafc', 'Joaquim Almeida Park', 6150, 72],
  ['Boavista FC', 'BOA', 'Porto', '#111827', '#f8fafc', 'Bessa Arena', 28263, 72],
  ['CD Nacional', 'CDN', 'Funchal', '#111827', '#f8fafc', 'Choupana Stadium', 5200, 70],
  ['SC Farense', 'FAR', 'Faro', '#111827', '#f8fafc', 'São Luís Park', 7050, 70],
  ['Estrela Amadora', 'CFA', 'Amadora', '#dc2626', '#15803d', 'Gomes Stadium', 9288, 69],
  ['AVS Futebol', 'AVS', 'Vila das Aves', '#dc2626', '#f8fafc', 'CD Aves Park', 8560, 69],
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
