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

// 1. Bundesliga (18) — leicht verfremdet, wiedererkennbar (Reputation 72–92)
const BL1: RawClubTuple[] = [
  ['FC Bavaria München', 'FCB', 'München', '#dc2626', '#ffffff', 'Isar Arena', 75000, 92],
  ['Westfalia Dortmund', 'WFD', 'Dortmund', '#eab308', '#111827', 'Ruhrpott-Stadion', 81365, 89],
  ['Rheinwerk Leverkusen', 'RWL', 'Leverkusen', '#b91c1c', '#111827', 'BayWerk Arena', 30210, 88],
  ['RB Sachsen Leipzig', 'RBL', 'Leipzig', '#e11d48', '#ffffff', 'Pleißetal Arena', 47069, 85],
  ['Neckar VfB Stuttgart', 'VFB', 'Stuttgart', '#ffffff', '#dc2626', 'Cannstatt Arena', 60058, 82],
  ['Eintracht Main Frankfurt', 'SGE', 'Frankfurt am Main', '#111827', '#dc2626', 'Waldstadion am Main', 58000, 83],
  ['SC Breisgau Freiburg', 'SCF', 'Freiburg', '#dc2626', '#18181b', 'Schwarzwald-Arena', 34700, 79],
  ['Fohlenelf Mönchengladbach', 'BMG', 'Mönchengladbach', '#10b981', '#111827', 'Niederrhein-Park', 54042, 78],
  ['Weser SV Bremen', 'SVW', 'Bremen', '#059669', '#ffffff', 'Osterdeich-Stadion', 42100, 77],
  ['Autostadt VfL Wolfsburg', 'WOB', 'Wolfsburg', '#22c55e', '#ffffff', 'Aller-Arena', 30000, 76],
  ['TSG Kraichgau Hoffenheim', 'TSG', 'Sinsheim', '#2563eb', '#ffffff', 'Kraichgau-Arena', 30150, 76],
  ['FSV Rheinhessen Mainz', 'M05', 'Mainz', '#dc2626', '#f8fafc', 'Bruchweg-Arena', 33305, 75],
  ['FC Schwaben Augsburg', 'FCA', 'Augsburg', '#b91c1c', '#15803d', 'Lechfeld-Arena', 30660, 74],
  ['Eisern Köpenick Berlin', 'EKB', 'Berlin', '#dc2626', '#f8fafc', 'Alte Waldforst-Bühne', 22012, 77],
  ['Ruhrstadt VfL Bochum', 'BOC', 'Bochum', '#1d4ed8', '#ffffff', 'Castroper Stadion', 26000, 73],
  ['Hansa-Kiez FC St. Pauli', 'STP', 'Hamburg', '#78350f', '#f8fafc', 'Millerntor-Kiez', 29546, 73],
  ['Ostalb FCH Heidenheim', 'FCH', 'Heidenheim', '#1e40af', '#dc2626', 'Schlossberg-Arena', 15000, 72],
  ['Förde KSV Kiel', 'KSV', 'Kiel', '#2563eb', '#dc2626', 'Ostsee-Stadion', 15034, 72],
];

// 2. Bundesliga (18) — (Reputation 63–74)
const BL2: RawClubTuple[] = [
  ['Alster SV Hamburg', 'HSV', 'Hamburg', '#1d4ed8', '#ffffff', 'Volksarena am Hafen', 57000, 74],
  ['Domstadt 1. FC Köln', 'KOE', 'Köln', '#dc2626', '#ffffff', 'Rhein-Energie-Park', 50000, 74],
  ['Spree-Blau Hertha Berlin', 'BSC', 'Berlin', '#1e40af', '#ffffff', 'Charlottenburg-Oval', 74475, 73],
  ['Knappen FC Schalke 04', 'S04', 'Gelsenkirchen', '#1d4ed8', '#ffffff', 'Revier-Veltins-Park', 62271, 74],
  ['Rhein-Rot Fortuna Düsseldorf', 'F95', 'Düsseldorf', '#dc2626', '#ffffff', 'Flingerner Arena', 54600, 71],
  ['Leine 96 Hannover', 'H96', 'Hannover', '#15803d', '#111827', 'Maschsee-Arena', 49000, 70],
  ['Franken Club Nürnberg', 'FCN', 'Nürnberg', '#991b1b', '#f8fafc', 'Max-Valzner-Stadion', 50000, 70],
  ['Betzenberg 1. FC Kaiserslautern', 'FCK', 'Kaiserslautern', '#dc2626', '#ffffff', 'Pfalzberg-Stadion', 49780, 69],
  ['Fächerstadt Karlsruher SC', 'KSC', 'Karlsruhe', '#1d4ed8', '#ffffff', 'Wildpark-Arena', 34302, 68],
  ['Teutoburg SC Paderborn', 'SCP', 'Paderborn', '#1d4ed8', '#111827', 'Pader-Arena', 15000, 67],
  ['Elbestadt 1. FC Magdeburg', 'FCM', 'Magdeburg', '#2563eb', '#ffffff', 'Börde-Arena', 30098, 67],
  ['Kleeblatt Greuther Fürth', 'SGF', 'Fürth', '#16a34a', '#ffffff', 'Ronhof-Park', 16626, 66],
  ['Bergstraße SV Darmstadt', 'D98', 'Darmstadt', '#1d4ed8', '#ffffff', 'Böllenfall-Stadion', 17810, 67],
  ['Saar-Elf SV Elversberg', 'SVE', 'Elversberg', '#111827', '#ffffff', 'Kaiserlinde-Park', 10000, 64],
  ['Oker Eintracht Braunschweig', 'EBS', 'Braunschweig', '#eab308', '#1d4ed8', 'Hamburger-Straße-Stadion', 23325, 65],
  ['Donaustadt SSV Jahn Regensburg', 'SSV', 'Regensburg', '#dc2626', '#ffffff', 'Jahn-Park', 15210, 64],
  ['Münsterland SC Preußen', 'PRM', 'Münster', '#111827', '#16a34a', 'Hammer-Straße-Stadion', 14300, 63],
  ['Münsterplatz SSV Ulm', 'ULM', 'Ulm', '#111827', '#f8fafc', 'Donau-Stadion', 19500, 63],
];

// 3. Liga (20) — KEINE U23 / II Reserve-Teams! (Reputation 56–64)
const LIGA3: RawClubTuple[] = [
  ['Elbflorenz Dynamo Dresden', 'SGD', 'Dresden', '#eab308', '#111827', 'Rudolf-Arena', 32249, 64],
  ['Löwen TSV 1860 München', 'M60', 'München', '#0284c7', '#ffffff', 'Giesinger Grünwald', 15000, 63],
  ['Ostseeküste Hansa Rostock', 'HRO', 'Rostock', '#1d4ed8', '#f8fafc', 'Kogge-Stadion', 29000, 63],
  ['Teutonia Arminia Bielefeld', 'DSC', 'Bielefeld', '#1d4ed8', '#111827', 'Alm-Arena', 27300, 62],
  ['Hafenstraße Rot-Weiß Essen', 'RWE', 'Essen', '#dc2626', '#ffffff', 'Bergeborbeck-Stadion', 20650, 61],
  ['Kurpfalz Waldhof Mannheim', 'WMA', 'Mannheim', '#1d4ed8', '#111827', 'Carl-Benz-Park', 25721, 60],
  ['Ludwigspark 1. FC Saarbrücken', 'FCS', 'Saarbrücken', '#1d4ed8', '#111827', 'Saar-Arena', 16003, 61],
  ['Schanzer FC Ingolstadt', 'FCI', 'Ingolstadt', '#dc2626', '#111827', 'Donau-Ring-Park', 15200, 60],
  ['Lausitz Energie Cottbus', 'FCE', 'Cottbus', '#dc2626', '#f8fafc', 'Stadion der Freundschaft', 22528, 59],
  ['Kaiserstuhl Alemannia Aachen', 'AAC', 'Aachen', '#eab308', '#111827', 'Tivoli-Park', 32960, 60],
  ['Bremer Brücke VfL Osnabrück', 'OSN', 'Osnabrück', '#7c3aed', '#ffffff', 'Brücken-Stadion', 16100, 60],
  ['Wiesbadener SV Wehen', 'SVWW', 'Wiesbaden', '#dc2626', '#111827', 'Taunus-Arena', 15295, 59],
  ['Zollstock Viktoria Köln', 'VIK', 'Köln', '#dc2626', '#111827', 'Höhenberg-Park', 10001, 58],
  ['Schacht FC Erzgebirge Aue', 'AUE', 'Aue', '#7e22ce', '#ffffff', 'Erzgebirgs-Arena', 16485, 59],
  ['Weser-Süd SC Verl', 'VER', 'Verl', '#111827', '#ffffff', 'Poststraße-Arena', 5207, 56],
  ['Hachinger SpVgg Unterhaching', 'UHG', 'Unterhaching', '#dc2626', '#1d4ed8', 'Sportpark Süd', 15053, 57],
  ['Kurort SV Sandhausen', 'SVS', 'Sandhausen', '#111827', '#ffffff', 'Hardtwald-Stadion', 15414, 59],
  ['Altstadt VfB Oldenburg', 'OLB', 'Oldenburg', '#1d4ed8', '#ffffff', 'Marschweg-Stadion', 15200, 56],
  ['Wedau MSV Duisburg', 'MSV', 'Duisburg', '#1d4ed8', '#ffffff', 'Rhein-Ruhr-Arena', 31500, 59],
  ['Steigerwald RW Erfurt', 'RWEF', 'Erfurt', '#dc2626', '#ffffff', 'Thüringen-Stadion', 18611, 56],
];

// 5 Regionalligen (je 18 Clubs, KEINE U23 / II Teams! Reputation 41–50, geglättete Kapazitäten)
const RL_NORD: RawClubTuple[] = [
  ['Lohmühle VfB Lübeck', 'LUE', 'Lübeck', '#15803d', '#ffffff', 'Lohmühlen-Stadion', 14800, 48],
  ['Süd-Elbe SV Meppen', 'SVM', 'Meppen', '#1d4ed8', '#ffffff', 'Emsland-Arena', 13696, 48],
  ['Harz-Nord Eintracht Norderstedt', 'ENO', 'Norderstedt', '#dc2626', '#ffffff', 'Garstedt-Park', 5068, 43],
  ['Altonaer FC 1893', 'AFC', 'Hamburg', '#111827', '#dc2626', 'Adolf-Jäger-Kampfbahn', 8000, 44],
  ['Marzipanstadt Phönix Lübeck', 'PHL', 'Lübeck', '#2563eb', '#ffffff', 'Buniamshof-Park', 8200, 45],
  ['Havelse TSV Garbsen', 'TSVH', 'Garbsen', '#dc2626', '#ffffff', 'Langenhagen-Stadion', 3500, 44],
  ['Teutonia Ottensen 05', 'OTT', 'Hamburg', '#1e40af', '#f8fafc', 'Hoheluft-Park', 5000, 44],
  ['Ostfriesland BSV Kickers Emden', 'EMD', 'Emden', '#1d4ed8', '#111827', 'Embdena-Stadion', 7200, 44],
  ['Wattenmeer SV Drochtersen/Assel', 'D/A', 'Drochtersen', '#dc2626', '#ffffff', 'Kehdinger Stadion', 3000, 42],
  ['Bremer SV Panzenberg', 'BSV', 'Bremen', '#1d4ed8', '#ffffff', 'Panzenberg-Stadion', 5000, 42],
  ['Dithmarschen Heider SV', 'HSVH', 'Heide', '#111827', '#ffffff', 'Meldorfer Straße', 4800, 41],
  ['Schilksee SC Weiche Flensburg', 'FLB', 'Flensburg', '#2563eb', '#f8fafc', 'Manfred-Werner-Park', 2500, 44],
  ['Hildesheim VfV Borussia 06', 'VFV', 'Hildesheim', '#dc2626', '#ffffff', 'Friedrich-Ebert-Stadion', 6200, 42],
  ['Delmenhorst SV Atlas', 'ATL', 'Delmenhorst', '#1d4ed8', '#eab308', 'Düsternort-Stadion', 6000, 41],
  ['Rehden BSV Schwarz-Weiß', 'REH', 'Rehden', '#111827', '#ffffff', 'Waldsportstätten', 4350, 41],
  ['Lüneburger SK Hansa', 'LSK', 'Lüneburg', '#111827', '#f8fafc', 'Heinrich-Langeloh-Platz', 5000, 41],
  ['Bordesholm SV Todesfelde', 'TOD', 'Todesfelde', '#1d4ed8', '#eab308', 'Joda-Sportpark', 2500, 41],
  ['Jadebusen SV Wilhelmshaven', 'WHV', 'Wilhelmshaven', '#7f1d1d', '#eab308', 'Jade-Stadion', 7500, 42],
];

const RL_NORDOST: RawClubTuple[] = [
  ['Pleiße BSG Chemie Leipzig', 'BSG', 'Leipzig', '#15803d', '#ffffff', 'Alfred-Kunze-Park', 10000, 48],
  ['Probstheida 1. FC Lok Leipzig', 'LOK', 'Leipzig', '#eab308', '#1d4ed8', 'Bruno-Plache-Stadion', 12321, 49],
  ['Kernberge FC Carl Zeiss Jena', 'FCC', 'Jena', '#1d4ed8', '#eab308', 'Ernst-Abbe-Park', 15000, 50],
  ['Ost-Berlin BFC Dynamo', 'BFC', 'Berlin', '#7f1d1d', '#ffffff', 'Sportforum Hohenschönhausen', 12400, 48],
  ['Filmstadt SV Babelsberg 03', 'SVB', 'Potsdam', '#1d4ed8', '#ffffff', 'Karl-Liebknecht-Stadion', 10787, 46],
  ['Spree-Ost VSG Altglienicke', 'VSG', 'Berlin', '#1d4ed8', '#111827', 'Adlershof-Arena', 4000, 45],
  ['Chemnitzer FC Himmelblau', 'CFC', 'Chemnitz', '#0284c7', '#ffffff', 'Gellertstraße-Stadion', 15000, 49],
  ['Westsachsen FSV Zwickau', 'ZWI', 'Zwickau', '#dc2626', '#ffffff', 'Eckersbach-Arena', 10134, 48],
  ['Börde FSV 63 Luckenwalde', 'LUC', 'Luckenwalde', '#eab308', '#1d4ed8', 'Werner-Seelenbinder-Park', 3000, 41],
  ['Mecklenburg Greifswalder FC', 'GFC', 'Greifswald', '#dc2626', '#111827', 'Volksstadion Greifswald', 4990, 46],
  ['Vogtland VFC Plauen', 'PLA', 'Plauen', '#eab308', '#111827', 'Vogtlandstadion', 10500, 42],
  ['Zentral-Berlin Viktoria 89', 'V89', 'Berlin', '#0ea5e9', '#ffffff', 'Lichterfelde-Stadion', 4300, 43],
  ['Halloren Hallescher FC', 'HFC', 'Halle (Saale)', '#dc2626', '#ffffff', 'Saale-Arena', 15057, 50],
  ['Zipsendorfer ZFC Meuselwitz', 'ZFC', 'Meuselwitz', '#dc2626', '#ffffff', 'Bluechip-Arena', 5260, 41],
  ['Eilenburger FC Mulde', 'EIL', 'Eilenburg', '#dc2626', '#1d4ed8', 'Ilburg-Stadion', 5600, 41],
  ['Spreewald FSV Optik Rathenow', 'RAT', 'Rathenow', '#dc2626', '#f8fafc', 'Vogelgesang-Stadion', 5000, 41],
  ['Wedding FC Hertha 03 Zehlendorf', 'H03', 'Berlin', '#0284c7', '#ffffff', 'Ernst-Reuter-Sportfeld', 4500, 41],
  ['Kreuzberg Berliner AK 07', 'BAK', 'Berlin', '#dc2626', '#111827', 'Poststadion', 10000, 42],
];

const RL_WEST: RawClubTuple[] = [
  ['Niederrhein Rot-Weiß Oberhausen', 'RWO', 'Oberhausen', '#dc2626', '#ffffff', 'Niederrhein-Stadion', 14165, 50],
  ['Bergisch Wuppertaler SV', 'WSV', 'Wuppertal', '#dc2626', '#1d4ed8', 'Zoo-Stadion', 16500, 49],
  ['Südstadt Fortuna Köln', 'FKO', 'Köln', '#dc2626', '#ffffff', 'Südstadion', 11748, 49],
  ['Rödinghausen SV Wiehen', 'SVR', 'Rödinghausen', '#15803d', '#111827', 'Häcker-Arena', 2550, 45],
  ['Westfalen Sportfreunde Lotte', 'SFL', 'Lotte', '#1d4ed8', '#ffffff', 'Autobahnkreuz-Arena', 10059, 46],
  ['Westfälisch SV Lippstadt 08', 'SVL', 'Lippstadt', '#dc2626', '#111827', 'Liebelt-Arena', 3500, 43],
  ['Bocholt 1. FC am Hünting', 'BCH', 'Bocholt', '#111827', '#ffffff', 'Hünting-Stadion', 3276, 46],
  ['Dürener 1. FC Rurland', 'FCD', 'Düren', '#1d4ed8', '#ffffff', 'Westkampfbahn', 5000, 44],
  ['Grenzland KFC Uerdingen 05', 'KFC', 'Krefeld', '#1d4ed8', '#dc2626', 'Grotenburg-Stadion', 10000, 47],
  ['Westfalen Gütersloh 2000', 'FCG', 'Gütersloh', '#15803d', '#ffffff', 'Heidewald-Stadion', 8400, 44],
  ['Ruhr-Mitte Wiedenbrück SC', 'SCW', 'Rheda-Wiedenbrück', '#1d4ed8', '#ffffff', 'Jahnstadion', 2650, 42],
  ['Rhein-Berg SV Bergisch Gladbach', 'BGL', 'Bergisch Gladbach', '#111827', '#1d4ed8', 'BELKAW-Arena', 8500, 41],
  ['Sieg-Kreis SV Eintracht Hohkeppel', 'HOH', 'Lindlar', '#111827', '#eab308', 'Achim-Lammers-Wald', 2500, 41],
  ['Ostwestfalen FC Türkspor Dortmund', 'TSD', 'Dortmund', '#dc2626', '#ffffff', 'Hagen-Stadion', 4000, 41],
  ['Sauerland Sportfreunde Siegen', 'SFS', 'Siegen', '#dc2626', '#ffffff', 'Leimbachstadion', 11500, 43],
  ['Münsterland SV Straelen', 'STR', 'Straelen', '#16a34a', '#eab308', 'Römerstraße', 3500, 41],
  ['Erftland FC Wegberg-Beeck', 'WGB', 'Wegberg', '#dc2626', '#111827', 'Waldstadion Beeck', 5000, 41],
  ['Hellweg Rot Weiss Ahlen', 'RWA', 'Ahlen', '#dc2626', '#ffffff', 'Wersestadion', 12500, 43],
];

const RL_SUEDWEST: RawClubTuple[] = [
  ['Bieberer Berg Kickers Offenbach', 'OFC', 'Offenbach am Main', '#dc2626', '#ffffff', 'Bieberer-Berg-Arena', 18500, 50],
  ['Nordhessen KSV Hessen Kassel', 'KAS', 'Kassel', '#dc2626', '#111827', 'Auestadion', 15200, 48],
  ['Mittelhessen TSV Steinbach Haiger', 'TSV', 'Haiger', '#1d4ed8', '#ffffff', 'Sibre-Sportzentrum', 4700, 46],
  ['Saarpfalz FC 08 Homburg', 'HOM', 'Homburg', '#15803d', '#ffffff', 'Waldstadion Homburg', 14200, 48],
  ['Degerloch Stuttgarter Kickers', 'STKK', 'Stuttgart', '#1d4ed8', '#ffffff', 'Gazi-Waldau-Stadion', 11408, 49],
  ['Bornheim FSV Frankfurt', 'FSV', 'Frankfurt am Main', '#1d4ed8', '#111827', 'PSD-Arena Bornheim', 12542, 47],
  ['Mosel SV Eintracht Trier', 'EVT', 'Trier', '#1d4ed8', '#111827', 'Moselstadion', 10256, 46],
  ['Barockstadt SG Fulda-Lehnerz', 'SGB', 'Fulda', '#15803d', '#ffffff', 'Johannisaue-Stadion', 5000, 44],
  ['Wetterau SGV Freiberg', 'SGV', 'Freiberg am Neckar', '#dc2626', '#ffffff', 'Wasenstadion', 4000, 45],
  ['Bergstraße FC-Astoria Walldorf', 'FCAW', 'Walldorf', '#1d4ed8', '#111827', 'Dietmar-Park', 5000, 44],
  ['Breisgau Bahlinger SC', 'BAH', 'Bahlingen', '#dc2626', '#ffffff', 'Kaiserstuhlstadion', 4000, 42],
  ['Odenwald VfR Wormatia Worms', 'WOR', 'Worms', '#dc2626', '#ffffff', 'EWR-Arena', 5624, 43],
  ['Zollernalb TSG Balingen', 'BAL', 'Balingen', '#111827', '#dc2626', 'Bizerba-Arena', 8000, 42],
  ['Südpfalz FK Pirmasens', 'FKP', 'Pirmasens', '#1d4ed8', '#ffffff', 'Husterhöhe-Stadion', 10000, 42],
  ['Krautheim FC 08 Villingen', 'VIL', 'Villingen-Schwenningen', '#111827', '#ffffff', 'Friedengrund-Stadion', 8500, 41],
  ['Achalm SSV Reutlingen 05', 'SSVR', 'Reutlingen', '#dc2626', '#111827', 'Kreuzeiche-Stadion', 15228, 43],
  ['Neckar-Odenwald Göppinger SV', 'GP', 'Göppingen', '#dc2626', '#111827', 'Hohenstaufen-Arena', 4500, 41],
  ['Rhein-Nahe Schott Mainz', 'SCH', 'Mainz', '#1d4ed8', '#ffffff', 'Otto-Schott-Park', 3000, 41],
];

const RL_BAYERN: RawClubTuple[] = [
  ['Mainfranken Würzburger Kickers', 'FWK', 'Würzburg', '#dc2626', '#ffffff', 'Dallenberg-Stadion', 13090, 50],
  ['Oberfranken SpVgg Bayreuth', 'BT', 'Bayreuth', '#eab308', '#111827', 'Hans-Walter-Wild-Park', 12500, 48],
  ['Unterfranken 1. FC Schweinfurt 05', 'SW', 'Schweinfurt', '#15803d', '#ffffff', 'Sachs-Stadion', 15060, 48],
  ['Allgäu FV Illertissen', 'FVI', 'Illertissen', '#1d4ed8', '#ffffff', 'Vöhlin-Stadion', 3000, 45],
  ['Unterfranken Viktoria Aschaffenburg', 'ASC', 'Aschaffenburg', '#1d4ed8', '#ffffff', 'Schönbusch-Stadion', 6620, 45],
  ['Niederbayern Wacker Burghausen', 'WAB', 'Burghausen', '#111827', '#ffffff', 'Salzach-Arena', 10000, 46],
  ['Isar-Süd TSV Buchbach', 'BUB', 'Buchbach', '#dc2626', '#ffffff', 'SMR-Arena', 2500, 42],
  ['Oberbayern Türkgücü München', 'TGM', 'München', '#dc2626', '#ffffff', 'Dante-Sportpark', 7200, 44],
  ['Chiemgau SV Heimstetten', 'SVH', 'Kirchheim bei München', '#1d4ed8', '#ffffff', 'Sportpark Heimstetten', 2850, 41],
  ['Fichtelgebirge SpVgg Ansbach', 'ANS', 'Ansbach', '#15803d', '#ffffff', 'Xaver-Bertsch-Park', 5000, 42],
  ['Lechfeld TSV Schwaben Augsburg', 'SWA', 'Augsburg', '#7e22ce', '#f8fafc', 'Rosenaustadion', 6500, 43],
  ['Fränkische Schweiz DJK Vilzing', 'VILZ', 'Cham', '#eab308', '#111827', 'Manfred-Zollner-Park', 3000, 43],
  ['Oberpfalz SpVgg Hankofen-Hailing', 'HAN', 'Leiblfing', '#1d4ed8', '#ffffff', 'Maierhofer-Bau-Park', 2500, 41],
  ['Allgäu-Süd FC Memmingen', 'FCMM', 'Memmingen', '#dc2626', '#ffffff', 'Arena Memmingen', 5990, 43],
  ['Isar-Tal TSV Aubstadt', 'AUB', 'Aubstadt', '#dc2626', '#ffffff', 'NGN-Arena', 3000, 42],
  ['Oberfranken VfB Eichstätt', 'EIC', 'Eichstätt', '#15803d', '#ffffff', 'Liqui-Moly-Stadion', 2090, 41],
  ['Donau-Ries TSV Rain am Lech', 'RAI', 'Rain am Lech', '#1d4ed8', '#f8fafc', 'Georg-Weber-Stadion', 3400, 41],
  ['Inn-Salzach FC Pipinsried', 'PIP', 'Altomünster', '#eab308', '#1d4ed8', 'NAT-Arena', 2500, 41],
];

// Foreign Top Leagues (Hintergrund-Simulation)
const EN_PL: RawClubTuple[] = [
  ['Skyblue City Manchester', 'MCI', 'Manchester', '#38bdf8', '#ffffff', 'Eastlands Arena', 53400, 93],
  ['Red Devils Manchester', 'MUN', 'Manchester', '#dc2626', '#111827', 'Stretford Theatre', 74310, 88],
  ['North London Gunners', 'ARS', 'London', '#dc2626', '#ffffff', 'Holloway Stadium', 60704, 91],
  ['Merseyside Reds FC', 'LIV', 'Liverpool', '#b91c1c', '#ffffff', 'Anfield Road Park', 61276, 91],
  ['West London Blues', 'CHE', 'London', '#1d4ed8', '#ffffff', 'Fulham Bridge', 40343, 87],
  ['White Hart Spurs', 'TOT', 'London', '#f8fafc', '#1e3a8a', 'North Road Bowl', 62850, 85],
  ['Tyne Magpies Newcastle', 'NEW', 'Newcastle', '#111827', '#ffffff', 'St. James Park North', 52305, 84],
  ['Midlands Lions Aston', 'AVL', 'Birmingham', '#7f1d1d', '#38bdf8', 'Villa Park Arena', 42657, 83],
  ['East Coast Seagulls', 'BHA', 'Brighton', '#2563eb', '#ffffff', 'Sussex Stadium', 31800, 81],
  ['East London Hammers', 'WHU', 'London', '#7f1d1d', '#38bdf8', 'Stratford Oval', 62500, 80],
  ['Thames Cottagers FC', 'FUL', 'London', '#f8fafc', '#111827', 'Craven Riverside', 25700, 77],
  ['West London Bees', 'BRE', 'London', '#dc2626', '#ffffff', 'Kew Bridge Park', 17250, 77],
  ['South London Eagles', 'CRY', 'London', '#1d4ed8', '#dc2626', 'Selhurst Arena', 25486, 77],
  ['Black Country Wolves', 'WOL', 'Wolverhampton', '#eab308', '#111827', 'Molineux Park', 31750, 76],
  ['Trent Forest FC', 'NFO', 'Nottingham', '#dc2626', '#ffffff', 'City Ground Arena', 30404, 78],
  ['Merseyside Toffees', 'EVE', 'Liverpool', '#1d4ed8', '#ffffff', 'Bramley Dock Park', 52888, 76],
  ['South Coast Cherries', 'BOU', 'Bournemouth', '#b91c1c', '#111827', 'Dean Court Park', 11307, 76],
  ['Foxes City Leicester', 'LEI', 'Leicester', '#2563eb', '#eab308', 'Filbert Way Arena', 32261, 75],
  ['Yorkshire Whites Leeds', 'LEE', 'Leeds', '#f8fafc', '#eab308', 'Elland Road Park', 37608, 76],
  ['Suffolk Tractor Boys', 'IPS', 'Ipswich', '#1d4ed8', '#ffffff', 'Portman Ground', 30311, 74],
];

const ES_PD: RawClubTuple[] = [
  ['Real Blancos Madrid', 'RMA', 'Madrid', '#f8fafc', '#eab308', 'Chamartín Arena', 81044, 94],
  ['FC Blaugrana Catalunya', 'BAR', 'Barcelona', '#1e40af', '#dc2626', 'Les Corts Arena', 99354, 93],
  ['Atlético Rojiblanco', 'ATM', 'Madrid', '#dc2626', '#1e3a8a', 'Metropolitano Park', 70460, 88],
  ['Basque Athletic Bilbao', 'ATH', 'Bilbao', '#dc2626', '#f8fafc', 'San Mamés Arena', 53289, 83],
  ['San Sebastián Erreala', 'RSO', 'San Sebastián', '#2563eb', '#ffffff', 'Anoeta Bowl', 39313, 82],
  ['Submarino Villarreal', 'VILR', 'Villarreal', '#eab308', '#1e3a8a', 'Cerámica Stadium', 23500, 81],
  ['Verdiblancos Sevilla', 'BET', 'Sevilla', '#16a34a', '#ffffff', 'Heliópolis Park', 60721, 80],
  ['Nervión FC Sevilla', 'SEV', 'Sevilla', '#f8fafc', '#dc2626', 'Sánchez Arena', 43883, 80],
  ['Costa Blanca Valencia', 'VAL', 'Valencia', '#f8fafc', '#111827', 'Mestalla Ground', 49430, 78],
  ['Girona Costa Brava', 'GIR', 'Girona', '#dc2626', '#f8fafc', 'Montilivi Park', 14624, 79],
  ['Riazor Celta Vigo', 'CEL', 'Vigo', '#38bdf8', '#f8fafc', 'Balaídos Arena', 29000, 76],
  ['Navarra Rojillos', 'OSA', 'Pamplona', '#b91c1c', '#1e3a8a', 'El Sadar Stadium', 23576, 76],
  ['Palma Island RCD', 'MLL', 'Palma', '#dc2626', '#111827', 'Son Moix Arena', 23142, 75],
  ['Vallecas Rayo Madrid', 'RAY', 'Madrid', '#f8fafc', '#dc2626', 'Vallecas Park', 14708, 75],
  ['South Madrid Getafe', 'GET', 'Getafe', '#1d4ed8', '#ffffff', 'Coliseum Park', 16500, 74],
  ['Basque Alavés Vitoria', 'ALA', 'Vitoria', '#1d4ed8', '#ffffff', 'Mendizorrotza', 19840, 74],
  ['Canary Las Palmas', 'LPA', 'Las Palmas', '#eab308', '#1d4ed8', 'Gran Canaria Arena', 32400, 74],
  ['Cornellà Espanyol', 'ESP', 'Barcelona', '#2563eb', '#ffffff', 'Stage Front Park', 40000, 74],
  ['Aragon Zaragoza CF', 'ZAR', 'Zaragoza', '#f8fafc', '#1d4ed8', 'La Romareda', 33608, 73],
  ['Pucela Valladolid', 'VLL', 'Valladolid', '#7e22ce', '#ffffff', 'Zorrilla Park', 27618, 73],
];

const IT_SA: RawClubTuple[] = [
  ['Nerazzurri Mailand', 'INT', 'Mailand', '#1d4ed8', '#111827', 'Meazza Nord Arena', 75817, 91],
  ['Rossoneri Mailand', 'ACM', 'Mailand', '#dc2626', '#111827', 'San Siro West', 75800, 88],
  ['Bianconeri Turin', 'JUV', 'Turin', '#111827', '#f8fafc', 'Piemonte Arena', 41507, 88],
  ['Partenopei Neapel', 'NAP', 'Neapel', '#0ea5e9', '#ffffff', 'Vesuvio Stadium', 54726, 87],
  ['Dea Bergamo Atalanta', 'ATA', 'Bergamo', '#1d4ed8', '#111827', 'Gewiss Bowl', 24950, 86],
  ['Giallorossi Rom', 'ROM', 'Rom', '#991b1b', '#eab308', 'Olimpico Tevere', 70634, 85],
  ['Biancocelesti Lazio Rom', 'LAZ', 'Rom', '#38bdf8', '#ffffff', 'Olimpico Nord', 70600, 83],
  ['Viola Florenz AC', 'FIO', 'Florenz', '#7e22ce', '#ffffff', 'Arno Franchi Park', 43147, 82],
  ['Rossoblu Bologna', 'BOL', 'Bologna', '#b91c1c', '#1e3a8a', 'Dall’Ara Stadium', 38279, 81],
  ['Granata Turin FC', 'TOR', 'Turin', '#7f1d1d', '#ffffff', 'Grande Torino', 28177, 77],
  ['Liguria Grifone Genua', 'GEN', 'Genua', '#b91c1c', '#1e3a8a', 'Ferraris Park', 33205, 75],
  ['Friuli Bianconeri Udine', 'UDI', 'Udine', '#111827', '#f8fafc', 'Bluenergy Park', 25144, 75],
  ['Emilia Parma Calcio', 'PAR', 'Parma', '#eab308', '#1d4ed8', 'Tardini Stadium', 22352, 74],
  ['Brianzoli AC Monza', 'MON', 'Monza', '#dc2626', '#f8fafc', 'U-Power Park', 16917, 74],
  ['Salento Giallorossi Lecce', 'LEC', 'Lecce', '#eab308', '#dc2626', 'Via del Mare', 31533, 73],
  ['Sardegna Cagliari', 'CAG', 'Cagliari', '#1e3a8a', '#b91c1c', 'Unipol Domus', 16416, 73],
  ['Veneto Hellas Verona', 'HVE', 'Verona', '#eab308', '#1e3a8a', 'Bentegodi Arena', 39211, 73],
  ['Lago Como 1907', 'COM', 'Como', '#1d4ed8', '#ffffff', 'Sinigaglia Park', 13602, 74],
  ['Toscana Empoli FC', 'EMP', 'Empoli', '#2563eb', '#ffffff', 'Castellani Park', 16284, 72],
  ['Laguna Venedig FC', 'VEN', 'Venedig', '#ea580c', '#15803d', 'Penzo Stadium', 11150, 72],
];

const FR_L1: RawClubTuple[] = [
  ['Saint-Germain Paris', 'PSG', 'Paris', '#1e3a8a', '#dc2626', 'Parc de la Seine', 47929, 92],
  ['Principauté AS Monaco', 'ASM', 'Monaco', '#dc2626', '#f8fafc', 'Louis-II Arena', 18523, 85],
  ['Olympique Phocéen Marseille', 'OM', 'Marseille', '#38bdf8', '#f8fafc', 'Vélodrome Sud', 67394, 84],
  ['Dogues Lille OSC', 'LOSC', 'Lille', '#dc2626', '#1e3a8a', 'Mauroy Arena', 50186, 82],
  ['Gones Olympique Lyon', 'OL', 'Lyon', '#1d4ed8', '#dc2626', 'Rhône Groupama Park', 59186, 82],
  ['Aiglons OGC Nice', 'OGCN', 'Nizza', '#dc2626', '#111827', 'Riviera Arena', 36178, 80],
  ['Nord Sang et Or Lens', 'RCL', 'Lens', '#eab308', '#dc2626', 'Bollaert Stadium', 38223, 80],
  ['Bretagne Stade Rennais', 'SRFC', 'Rennes', '#dc2626', '#111827', 'Roazhon Park', 29778, 79],
  ['Alsace RC Strasbourg', 'RCSA', 'Straßburg', '#2563eb', '#f8fafc', 'Meinau Stadium', 26109, 77],
  ['Finistère Stade Brestois', 'SB29', 'Brest', '#dc2626', '#f8fafc', 'Le Blé Arena', 15220, 78],
  ['Champagne Stade de Reims', 'SDR', 'Reims', '#dc2626', '#f8fafc', 'Delaune Park', 21029, 76],
  ['Occitanie Toulouse FC', 'TFC', 'Toulouse', '#7e22ce', '#f8fafc', 'Garonne Stadium', 33150, 76],
  ['Hérault Montpellier HSC', 'MHSC', 'Montpellier', '#ea580c', '#1e3a8a', 'Mosson Park', 32900, 74],
  ['Loire FC Nantes', 'NAN', 'Nantes', '#eab308', '#15803d', 'Beaujoire Arena', 35322, 75],
  ['Bourgogne AJ Auxerre', 'AJX', 'Auxerre', '#2563eb', '#f8fafc', 'Abbé-Deschamps', 18541, 73],
  ['Anjou SCO Angers', 'SCO', 'Angers', '#111827', '#f8fafc', 'Kopa Stadium', 18752, 72],
  ['Normandie Le Havre AC', 'HAC', 'Le Havre', '#38bdf8', '#1e3a8a', 'Océane Arena', 25178, 72],
  ['Verts Saint-Étienne', 'ASSE', 'Saint-Étienne', '#16a34a', '#f8fafc', 'Geoffroy-Guichard', 41965, 74],
];

// Eredivisie (18 Teams — gerade Anzahl, KEIN II/U23!)
const NL_ED: RawClubTuple[] = [
  ['Lichtstad PSV Eindhoven', 'PSV', 'Eindhoven', '#dc2626', '#f8fafc', 'Philips Park', 35000, 84],
  ['Amstel Ajax Amsterdam', 'AJA', 'Amsterdam', '#dc2626', '#f8fafc', 'Johan Arena', 55865, 84],
  ['Maas Feyenoord Rotterdam', 'FEY', 'Rotterdam', '#dc2626', '#111827', 'De Kuip South', 51117, 83],
  ['Noord-Holland AZ Alkmaar', 'AZ', 'Alkmaar', '#dc2626', '#f8fafc', 'AFAS Park', 19478, 79],
  ['Twente Enschede FC', 'TWE', 'Enschede', '#dc2626', '#f8fafc', 'Grolsch Arena', 30205, 79],
  ['Domstad FC Utrecht', 'UTR', 'Utrecht', '#dc2626', '#f8fafc', 'Galgenwaard Park', 23750, 76],
  ['Friesland Heerenveen', 'HEE', 'Heerenveen', '#1d4ed8', '#f8fafc', 'Lenstra Park', 27224, 73],
  ['Overijssel Go Ahead Eagles', 'GAE', 'Deventer', '#eab308', '#dc2626', 'Adelaarshorst', 10000, 73],
  ['Gelderland NEC Nijmegen', 'NEC', 'Nijmegen', '#dc2626', '#15803d', 'Goffert Park', 12500, 73],
  ['Rotterdam Sparta Castle', 'SPA', 'Rotterdam', '#dc2626', '#f8fafc', 'Het Kasteel', 11026, 72],
  ['Noord-Groningen FC', 'GRO', 'Groningen', '#15803d', '#f8fafc', 'Euroborg Arena', 22550, 72],
  ['Limburg Fortuna Sittard', 'FOR', 'Sittard', '#eab308', '#15803d', 'Offermans Park', 12500, 71],
  ['Brabant NAC Breda', 'NAC', 'Breda', '#eab308', '#111827', 'Rat Verlegh Park', 19000, 71],
  ['IJssel PEC Zwolle', 'PEC', 'Zwolle', '#1d4ed8', '#f8fafc', 'MAC³ Park', 14000, 71],
  ['Brabant Tricolores Tilburg', 'TIL', 'Tilburg', '#1d4ed8', '#dc2626', 'Koning-Stadion', 14700, 71],
  ['Almelo Heracles FC', 'HER', 'Almelo', '#111827', '#f8fafc', 'Erve Asito Park', 12080, 70],
  ['Waalwijk RKC Brabant', 'RKC', 'Waalwijk', '#eab308', '#1d4ed8', 'Mandemakers Park', 7500, 69],
  ['Flevoland Almere City', 'ALM', 'Almere', '#dc2626', '#111827', 'Yanmar Park', 4501, 69],
];

const PT_PL: RawClubTuple[] = [
  ['Alvalade Sporting Lissabon', 'SPL', 'Lissabon', '#15803d', '#f8fafc', 'Alvalade Arena', 50095, 85],
  ['Luz Águias Benfica', 'SLB', 'Lissabon', '#dc2626', '#f8fafc', 'Estádio da Luz West', 64642, 85],
  ['Dragão FC Porto', 'FCP', 'Porto', '#1d4ed8', '#f8fafc', 'Estádio do Dragão North', 50033, 84],
  ['Minho SC Braga', 'SCB', 'Braga', '#dc2626', '#f8fafc', 'Pedreira Arena', 30286, 81],
  ['Guimarães Vitória SC', 'VSC', 'Guimarães', '#f8fafc', '#111827', 'Henriques Arena', 30029, 77],
  ['Ribatejo Casa Pia AC', 'CPA', 'Lissabon', '#111827', '#f8fafc', 'Rio Maior Park', 7000, 71],
  ['Minho FC Famalicão', 'FAM', 'Famalicão', '#1d4ed8', '#f8fafc', 'Municipal Park', 5186, 73],
  ['Alentejo Estoril Praia', 'EST', 'Estoril', '#eab308', '#1d4ed8', 'Mota Stadium', 8000, 71],
  ['Douro Rio Ave FC', 'RAV', 'Vila do Conde', '#15803d', '#f8fafc', 'Arcos Park', 5300, 72],
  ['Minho Gil Vicente', 'GVC', 'Barcelos', '#dc2626', '#1d4ed8', 'Barcelos Arena', 12046, 71],
  ['Aveiro FC Arouca', 'ARO', 'Arouca', '#eab308', '#1d4ed8', 'Arouca Ground', 5350, 72],
  ['Azoren CD Santa Clara', 'SCL', 'Ponta Delgada', '#dc2626', '#f8fafc', 'São Miguel Park', 12500, 71],
  ['Moreira de Cónegos FC', 'MOR', 'Moreira de Cónegos', '#15803d', '#f8fafc', 'Joaquim Almeida Park', 6150, 72],
  ['Porto Boavista FC', 'BOA', 'Porto', '#111827', '#f8fafc', 'Bessa Arena', 28263, 72],
  ['Madeira CD Nacional', 'CDN', 'Funchal', '#111827', '#f8fafc', 'Choupana Stadium', 5200, 70],
  ['Algarve SC Farense', 'FAR', 'Faro', '#111827', '#f8fafc', 'São Luís Park', 7050, 70],
  ['Amadora Estrela CF', 'CFA', 'Amadora', '#dc2626', '#15803d', 'Gomes Stadium', 9288, 69],
  ['Vila das Aves AVS', 'AVS', 'Vila das Aves', '#dc2626', '#f8fafc', 'CD Aves Park', 8560, 69],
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
