// Equipment library — all values SI (kg, m, m3, kW, km/h, tonnes-force for curves).
// Every value carries its source. "estimate" flags mean the value is NOT published by the OEM
// and was derived (method stated in `note`). Edit freely; the calculator reads this file at load.

export const SOURCES = {
  CAT47: 'Caterpillar Performance Handbook, Edition 47 (2017)',
  CAT745WEB: 'cat.com — 745 Articulated Truck specifications (current model, Tier 4 Final / Stage V)',
  JD460: 'John Deere 460 P-Tier ADT spec sheet MT460PAU (deere.com)',
  KOM830: 'Komatsu 830E-5 brochure AESS924-01 (09/22) and komatsu.com product page',
  KOM930: 'Komatsu 930E-5 brochure AESS921-01 (02/24) and komatsu.com product page',
  KOM980: 'Komatsu 980E-5 brochure AESS932-01 (06/24)',
  CAT797: 'Caterpillar 797F technical specifications AEHQ5884-09 (12/2023)',
  PH4800: 'Komatsu P&H 4800XPC electric rope shovel spec sheet EN-4800XPCSP01 (2020)',
  PH4100: 'Komatsu P&H 4100XPC AC brochure EN-4100XPCAC01-0218-V2 and komatsu.com 4100XPC page; electric rope shovel range brochure EN-EMS01-0318-V2',
  PH4100AC90: 'Komatsu P&H 4100XPC AC-90 spec sheet EN-4100XPCAC9001-0118-V2 and komatsu.com product page',
  VOLVOA60H: 'Volvo A60H articulated hauler product guide, ref. 20062762_A (volvoce.com)',
  VOLVOA40: 'Volvo A40 articulated hauler product guide, ref. 20064352_D (volvoce.com)',
  JD870: 'John Deere 870 P-Tier excavator spec sheet ME870PAJ (deere.com, 22-08)',
  JD470: 'John Deere 470 P-Tier excavator spec sheet ME470PAU (deere.com, 25-01)',
  CAT395: 'Cat 395 specifications AEXQ2935-04 (2024) and 395 Technical Specifications build 07A (2020)',
  HIT470: 'Hitachi ZX470LC-6 brochure (17-08) and ZX490LC-7H spec sheet KS-EN591-NA-US (08/2024)',
  HIT690: 'Hitachi ZX690LC-7H excavator spec sheet KS-EN656NA-US-R (hitachicm.com, 08/2026)',
  LIEB9600: 'Liebherr R 9600 Generation 8 brochure (liebherr.com)',
  LIEB9800: 'Liebherr R 9800 brochures, backhoe and face shovel (liebherr.com)',
  LIEBJOB: 'Liebherr job reports: R 9600 Curragh North (2021); R 9800 Kalimantan and R 9800 New South Wales (2024)',
  CAT385C: 'Cat 385C L Hydraulic Excavator specalog',
  KOM32: 'Komatsu Specifications & Application Handbook, Edition 32 (2019) — excavator conversion factor p.15A-10, backhoe vs same-floor loading p.3A-131',
  MIME333: 'McGill MIME 333 Materials Handling — Ch.3 Loading & Haulage Equipment (Mitri & Sasmito)',
  TANNANT: 'Tannant & Regensburg (2001) Guidelines for Mine Haul Road Design',
  BURT: 'Burt & Caccetta (2007) Match factor for heterogeneous truck and loader fleets, IJMRE 21(4); Corrigendum IJMRE 22(1) 2008',
  CATBENCH: 'Caterpillar (2021) Tips for truck loading from a bench, cat.com; Bennink (2006) Optimize earthmover operations, ForConstructionPros',
  TEREX: 'Tegtmeier, Terex O&K — Reaching maximum potential (bench height, slew angle, spotting), Agg-Net',
  LITVIN: 'Litvin & Litvin (2020) Evaluation of effect of the excavator cycle duration on its productivity, E3S Web Conf. 174, 01010',
  MOLAEI: 'Molaei, Geimer & Kolu (2023) Evaluation of deterministic models for the excavator\'s theoretical productivity estimation, EC3 2023 (reproduces the Komatsu conversion-factor table)',
};

// Curves: rimpull = array of [speed km/h, rimpull tonnes-force (x1000 kgf)] — upper envelope of all gears, sea level.
// retarder = array of [max speed km/h in that gear, continuous retarding force tonnes-force] (step curve).
export const TRUCKS = [
  {
    id: 'cat777e',
    name: 'CAT 777E',
    type: 'Rigid off-highway truck',
    emptyKg: 70753, // chassis 49 088 + body 16 070 + std liner 5 595 (Handbook key "E")
    ratedPayloadKg: 92607, // Target payload with standard liner; payload without liner = 98 202 kg
    payloadNoLinerKg: 98202,
    gmwKg: 163360,
    heapedM3: 60.2, // SAE 2:1
    struckM3: 42.0,
    netPowerKw: 708,
    grossPowerKw: 758,
    topSpeedKmh: 65.0,
    gears: 7,
    driveAxle: 'rear',
    driverWeightFracEmpty: 0.541, // rear axle share, empty
    driverWeightFracLoaded: 0.696, // rear axle share, loaded
    loadingHeightM: 4.39,
    widthM: 6.1, // width (operating) 6.1 m — CAT47 p.10-30 777E specifications; sets the default haul-road width
    tires: '27.00R49 (E4)',
    fuelTankL: 1137,
    engine: 'Cat C32 ACERT (12 cyl, 32.1 L)',
    turnCircleM: 28.4, wheelbaseM: 4.6, lengthM: 10.3, dumpHeightM: 10.05, heightM: 5.17,
    rimpull: [[0, 58], [3, 47], [5, 37], [6.6, 28], [8.5, 23], [9.5, 21], [11.5, 16.5], [13, 14.5], [15.6, 12], [18, 10.5], [21, 9.0], [25, 7.6], [28, 6.8], [32, 6.0], [36, 5.4], [40, 4.9], [46, 4.3], [52, 3.9], [58, 3.4], [62, 2.8], [65, 1.4]],
    retarder: [[10.8, 34.7], [14.5, 23.5], [19.8, 17.8], [26.3, 13.0], [36.0, 9.6], [48.7, 7.1], [65.0, 5.3]],
    altitude: [[0, 1], [3000, 1], [3800, 0.9975], [4600, 0.95]], // fraction of flywheel power (777E3 row)
    defaults: { spotMin: 0.7, dumpMin: 1.1 }, // CAT typical fixed times: exchange 0.6–0.8, maneuver+dump 1.0–1.2 min
    src: {
      specs: 'CAT47 p.10-12 (777E Medium Impact Steel body)',
      rimpull: 'CAT47 p.10-49 Rimpull-Speed-Gradeability (digitised envelope of gears 1A–7; check: 708 kW × 0.85 / v agrees within ~10 %)',
      retarder: 'CAT47 p.10-50 Brake Performance, continuous grade retarding (digitised; ≈ 940 kW continuous)',
      altitude: 'CAT47 p.30-12 Altitude Deration table',
      fixed: 'CAT47 p.10-20 Typical Fixed Times for Hauling Units',
    },
    estimate: {},
  },
  {
    id: 'cat745',
    name: 'CAT 745',
    type: 'Articulated truck (6×6)',
    emptyKg: 33110,
    ratedPayloadKg: 41000,
    gmwKg: 74110,
    heapedM3: 26.0, // SAE 2:1 (tailgate heaped 27.3)
    struckM3: 19.9,
    tailgateHeapedM3: 27.3,
    netPowerKw: 370,
    grossPowerKw: 381,
    engine: 'Cat C18 (6 cyl, 18.1 L)',
    topSpeedKmh: 54.8,
    gears: 9,
    gearSpeedsKmh: [6.1, 8.1, 11.2, 14.1, 18.7, 22.9, 31.5, 37.9, 54.8],
    driveAxle: 'all (6×6)',
    driverWeightFracEmpty: 1.0,
    driverWeightFracLoaded: 1.0,
    loadingHeightM: 3.10, // 745C value; current-model loading height not published on cat.com
    widthM: 3.48, // machine width ≈ 3.48 m (estimate: CAT47 gives the 745C only, 4.17 m over mirrors); sets the default haul-road width
    bodyRaiseS: 12,
    bodyLowerS: 10,
    tires: '29.5R25 radial (×6)',
    fuelTankL: 550,
    turnRadiusM: 8.63, // SAE turning radius (inside 4.41, clearance 9.08 m) — cat.com 745 Turning Circle, 29.5R25
    rimpull: [[0, 44], [1, 40], [2.5, 32], [3.6, 27.5], [5, 20], [7.3, 15], [10, 10.5], [13, 8.5], [16, 7.0], [20, 6.0], [23, 5.0], [28, 4.3], [35, 3.3], [40, 2.7], [50, 2.0], [54.8, 1.3]],
    retarder: [[6.4, 30.0], [8.5, 22.3], [11.9, 16.8], [15.1, 12.7], [19.8, 9.3], [24.0, 8.0], [33.1, 5.9], [39.9, 4.8], [54.8, 3.6]],
    altitude: [[0, 1], [3050, 1], [4600, 0.85]], // no derate below 3050 m (cat.com); above 3050 m is an estimate
    defaults: { spotMin: 0.6, dumpMin: 1.0 },
    matching: 'cat.com lists optimal pass match: 390 excavator = 4 passes, 374 = 5 passes',
    src: {
      specs: 'CAT745WEB (C18, weights, capacities, power, gear speeds, hoist times, SAE turning radius 8 625 mm)',
      rimpull: 'CAT47 p.1-29 745C Rimpull-Speed-Gradeability, Tier 4 Final (same C18 engine, 41 t payload) — digitised',
      retarder: 'CAT47 p.1-30 745C Brake/Retarder Performance — digitised (≈ 550 kW continuous)',
      altitude: 'CAT745WEB: "No engine de-rating required below 3050 m"',
    },
    estimate: { curves: 'Curves taken from the 745C (previous generation, same engine & payload class).', altitudeAbove3050: true },
  },
  {
    id: 'jd460p',
    name: 'John Deere 460 P-Tier',
    type: 'Articulated dump truck (6×6)',
    emptyKg: 31700,
    ratedPayloadKg: 41820,
    gmwKg: 73520,
    heapedM3: 25.2, // ISO 6483 2:1 (27.0 with optional tailgate)
    struckM3: 19.5,
    tailgateHeapedM3: 27.0,
    netPowerKw: 359,
    grossPowerKw: null,
    topSpeedKmh: 55,
    gears: 8,
    gearSpeedsKmh: [6, 8, 11, 16, 23, 32, 45, 55],
    driveAxle: 'all (6×6)',
    driverWeightFracEmpty: 1.0,
    driverWeightFracLoaded: 1.0,
    loadingHeightM: 3.34, // dump body side-rail height
    widthM: 3.44, // width over fenders 3.44 m with standard 29.5R25 tyres (3.41 over tyres, 3.85 over mirrors) — Deere MT460PAU; sets the default haul-road width
    bodyRaiseS: 12,
    bodyLowerS: 7,
    tires: '29.5R25 radial (×6)',
    fuelTankL: 609,
    engine: 'John Deere PowerTech 6135 (6 cyl, 13.5 L)',
    turnRadiusM: 8.90, lengthM: 10.64, dumpHeightM: 7.20, heightM: 3.89, // MT460PAU: outside turning radius (inside 4.63), length B, dump-position height H, height C
    // Not published by Deere — generated: F = 0.83 × 359 kW / v, capped at 0.59 × GMW (stall), top speed 55 km/h.
    // 0.83 drivetrain factor and 0.59 stall ratio were fitted to the digitised CAT 745C curve (same class).
    rimpull: null, // generated at load time, see buildGeneratedCurves()
    retarder: null, // generated: ≈ 550 kW continuous at JD gear speeds (CAT 745C class), capped at 30 t
    altitude: [[0, 1], [3000, 1], [4600, 0.85]],
    defaults: { spotMin: 0.6, dumpMin: 1.0 },
    src: {
      specs: 'JD460 / MT460PAU (payload, capacities, weights, PowerTech 6135 359 kW net @1700 rpm, gear speeds, hoist times, length 10.64 m, turning radius 8.90 m outside, dump-position height 7.20 m)',
      rimpull: 'Generated from published power (Deere does not publish a rimpull chart)',
      retarder: 'Generated (assumed same continuous retarding class as CAT 745C)',
      altitude: 'Not published — assumed no derate below 3000 m',
    },
    estimate: { rimpull: true, retarder: true, altitude: true },
  },
  {
    id: 'volvoa40',
    name: 'Volvo A40',
    type: 'Articulated dump truck (6×6)',
    emptyKg: 31400,
    ratedPayloadKg: 39000,
    gmwKg: 70310,
    heapedM3: 24.0, // 2:1 heaped, standard body
    struckM3: 18.7,
    tailgateHeapedM3: 25.1,
    netPowerKw: 347,
    grossPowerKw: 350,
    topSpeedKmh: 57,
    gears: 9,
    gearSpeedsKmh: [5.8, 8.5, 10.4, 15.0, 21.6, 27.3, 36.1, 47.8, 57.0],
    driveAxle: 'all (6×6, automatic 6×4/6×6)',
    driverWeightFracEmpty: 1.0,
    driverWeightFracLoaded: 1.0,
    loadingHeightM: 3.25,
    widthM: 3.40, // dimension W = 3 401 mm on the Volvo drawing (A40J product guide 20064387_B), taken as overall width; sets the default haul-road width
    bodyRaiseS: 12,
    bodyLowerS: 10,
    tires: '29.5R25',
    fuelTankL: 563,
    engine: 'Volvo D13 (6 cyl, 12.8 L)',
    lengthM: 11.26, // dimension A on the Volvo drawing (A40J product guide 20064387_B), taken as overall length
    rimpull: null, // generated from net power (Volvo publishes no rimpull chart), see buildGeneratedCurves()
    retarder: null,
    retarderKw: 540,
    altitude: [[0, 1], [3000, 1], [4600, 0.85]],
    defaults: { spotMin: 0.6, dumpMin: 1.0 },
    src: { specs: 'VOLVOA40 product guide 20064352_D (current A40): D13J 350 kW gross @1800 rpm, payload 39 000 kg, empty 31 400 kg, loaded 70 310 kg, body 18.7 / 24.0 m³ (25.1 with tailgate), 9 gears 5.8–57 km/h, tipping 12 s / lowering 10 s; fuel tank 563 L and drawing dimensions A 11 261 / W 3 401 mm from the A40J product guide 20064387_B', rimpull: 'Generated from net power (not published by Volvo)', retarder: 'Generated: ≈ 540 kW continuous (CAT 745C class) — Volvo gives no figure', altitude: 'Not published — assumed no derate below 3000 m' },
    estimate: { rimpull: true, retarder: true, altitude: true, netPower: 'Net power not published — 347 kW assumed (gross 350 kW × 0.99, same ratio as the A60H).', loadingHeight: 'Loading height not in the Volvo product guide — ≈ 3.25 m estimated (A40 class); check against the dealer drawing.' },
  },
  {
    id: 'volvoa60h',
    name: 'Volvo A60H',
    type: 'Articulated dump truck (6×6)',
    emptyKg: 43750,
    ratedPayloadKg: 55000,
    gmwKg: 98750,
    heapedM3: 33.6, // 2:1 heaped, standard body
    struckM3: 25.8,
    tailgateHeapedM3: 35.1,
    netPowerKw: 467,
    grossPowerKw: 470,
    topSpeedKmh: 55,
    gears: 6,
    gearSpeedsKmh: [7, 10, 13, 19, 26, 55],
    driveAxle: 'all (6×6, automatic 6×4/6×6)',
    driverWeightFracEmpty: 1.0,
    driverWeightFracLoaded: 1.0,
    loadingHeightM: 3.65,
    widthM: 3.88, // dimension W = 3 884 mm on the Volvo drawing (product guide 20062762_A), taken as overall width; sets the default haul-road width
    bodyRaiseS: 13,
    bodyLowerS: 10,
    tires: '33.25R29',
    fuelTankL: 750,
    engine: 'Volvo D16J (6 cyl, 16.1 L)',
    lengthM: 12.23, // dimension A on the Volvo drawing (product guide 20062762_A), taken as overall length
    rimpull: null, // generated from net power (Volvo publishes no rimpull chart), see buildGeneratedCurves()
    retarder: null,
    retarderKw: 715,
    altitude: [[0, 1], [3000, 1], [4600, 0.85]],
    defaults: { spotMin: 0.6, dumpMin: 1.0 },
    src: { specs: 'VOLVOA60H product guide 20062762_A: D16J 467 kW net @1800 rpm, payload 55 000 kg, empty 43 750 kg, loaded 98 750 kg, body 25.8 / 33.6 m³ (35.1 with tailgate), gears 7–55 km/h, tipping 13 s / lowering 10 s, fuel tank 750 L, drawing dimensions A 12 225 / W 3 884 mm', rimpull: 'Generated from published net power (not published by Volvo)', retarder: 'Generated: ≈ 715 kW continuous (CAT 745C class 550 kW scaled by engine power) — Volvo gives no figure for its engine brake', altitude: 'Not published — assumed no derate below 3000 m' },
    estimate: { rimpull: true, retarder: true, altitude: true, loadingHeight: 'Loading height not in the Volvo product guide — ≈ 3.65 m estimated from body size; check against the dealer drawing.' },
  },
  {
    id: 'kom830e5', brand: 'Komatsu', cls: 'rigid',
    name: 'Komatsu 830E-5',
    type: 'Rigid off-highway truck (electric drive)',
    emptyKg: 184336, // GVW 411 136 kg − nominal payload 226 800 kg (the brochure weight table labels are inconsistent)
    ratedPayloadKg: 226800,
    gmwKg: 411136,
    heapedM3: 158, // SAE 2:1, standard Komatsu body
    struckM3: 119,
    netPowerKw: 1778,
    grossPowerKw: 1865,
    engine: 'Komatsu SDA16V160',
    topSpeedKmh: 64.5,
    gears: 'electric (AC drive)',
    gearSpeedsKmh: [8, 12, 16, 22, 30, 40, 52, 64.5],
    driveAxle: 'rear (AC wheel motors)',
    driverWeightFracEmpty: 0.52,
    driverWeightFracLoaded: 0.67,
    loadingHeightM: 6.26,
    widthM: 7.32, // overall width 7.32 m — Komatsu Handbook Ed.32 p.5A-11 dimension C for the 830E-AC (the 830E-5 brochure prints no labelled width); sets the default haul-road width
    tires: '50/80R57',
    fuelTankL: 4542,
    turnRadiusM: 14.2, lengthM: 14.4, wheelbaseM: 6.35,
    rimpull: [[0.3, 93.3], [5.5, 93.2], [7.6, 71.5], [10.3, 55.9], [14.7, 41], [19.8, 29.7], [23.7, 24.9], [29.4, 19.6], [36.9, 15.8], [47, 12], [54.8, 10.1], [64.5, 8.8]],
    retarder: [[2, 50], [3, 50], [4, 50], [5, 50], [6, 50], [7, 50], [8, 50], [9, 50], [10, 50], [11, 50], [12, 50], [13, 50], [14, 50], [15, 50], [16, 49.8], [17, 48.2], [18, 47.1], [19, 46.2], [20, 45.3], [21, 44.4], [22, 43.6], [23, 42.7], [24, 41.8], [25, 40.9], [26, 39.8], [27, 38.1], [28, 36.4], [29, 34.8], [30, 33.1], [31, 31.4], [32, 29.7], [33, 28.1], [34, 26.9], [35, 25.9], [36, 24.8], [37, 23.7], [38, 22.6], [39, 21.8], [40, 21.1], [41, 20.5], [42, 19.8], [43, 19.3], [44, 18.7], [45, 18.2], [46, 17.6], [47, 17.1], [48, 16.8], [49, 16.5], [50, 16.1], [51, 15.8], [52, 15.5], [53, 15.2], [54, 14.9], [55, 14.6], [56, 14.4], [57, 14.2], [58, 14], [59, 13.8], [60, 13.6], [61, 13.1], [62, 12.7], [63, 12.2], [64, 11.8]], // continuous retarding, sampled every 1 km/h
    retarderKw: 3207,
    altitude: [[0, 1], [3000, 1], [4600, 0.85]],
    defaults: { spotMin: 0.7, dumpMin: 1.1 },
    src: { specs: 'KOM830 — payload 227 t, GVW 411 136 kg, heaped 158 / struck 119 m³, SDA16V160 1 778 kW net / 1 865 kW gross, 64.5 km/h, dynamic retarding 3 207 kW, loading height 6.26 m, 50/80R57', rimpull: 'Komatsu Handbook Ed.32 p.5A-37 830E-AC travel performance (same SDA16V160 engine, 1 865 kW gross) — digitised', retarder: 'Komatsu Handbook Ed.32 p.5A-37 830E-AC brake performance, continuous curve — digitised (the -5 brochure gives 3 207 kW dynamic retarding)', altitude: 'Not published — assumed no derate below 3000 m', fixed: 'Spot / dump: CAT47 p.10-20 typical fixed times (large rigid trucks)' },
    estimate: { curves: 'Rimpull and retarder curves, turning radius, length and wheelbase are from the 830E-AC (previous model, same engine) in the Komatsu Handbook Ed.32 — the 830E-5 brochure prints its graphs as images.', altitude: true, weights: 'Empty weight = GVW − payload; weight split assumed 48/52 empty and 33/67 loaded (the brochure table prints 48 %/67 % empty).' },
  },
  {
    id: 'kom930e5', brand: 'Komatsu', cls: 'rigid',
    name: 'Komatsu 930E-5',
    type: 'Rigid off-highway truck (electric drive)',
    emptyKg: 231331,
    ratedPayloadKg: 290000,
    gmwKg: 521640,
    heapedM3: 202,
    struckM3: 151,
    netPowerKw: 1930,
    grossPowerKw: 2014,
    engine: 'Komatsu SSDA16V160',
    topSpeedKmh: 64.5,
    gears: 'electric (AC drive)',
    gearSpeedsKmh: [8, 12, 16, 22, 30, 40, 52, 64.5],
    driveAxle: 'rear (AC wheel motors)',
    driverWeightFracEmpty: 0.52,
    driverWeightFracLoaded: 0.67,
    loadingHeightM: 6.65,
    widthM: 9.15, // overall width 9.15 m — Komatsu 930E-5 brochure AESS921-01; sets the default haul-road width
    tires: '53/80R63',
    fuelTankL: 4542,
    turnRadiusM: 15.2, lengthM: 15.6, wheelbaseM: 6.35,
    rimpull: [[0.3, 96.3], [6.2, 96.2], [7.7, 78.5], [10.7, 59.6], [12.9, 49.6], [16, 39.6], [21, 29.4], [26.7, 23.4], [31, 20.1], [37.7, 16.3], [46.9, 12.8], [57.5, 10], [64, 8.9]],
    retarder: [[1, 52.2], [2, 52.2], [3, 52.2], [4, 52.2], [5, 52.2], [6, 52.2], [7, 52.2], [8, 52.2], [9, 52.2], [10, 52.2], [11, 52.2], [12, 52.2], [13, 52.2], [14, 52.2], [15, 52.2], [16, 52.2], [17, 52.2], [18, 51.1], [19, 49], [20, 46.9], [21, 44.7], [22, 42.6], [23, 40.9], [24, 39.1], [25, 37.4], [26, 35.9], [27, 34.5], [28, 33.2], [29, 31.9], [30, 30.9], [31, 29.9], [32, 28.9], [33, 27.9], [34, 27.1], [35, 26.4], [36, 25.6], [37, 24.9], [38, 24.1], [39, 23.6], [40, 23], [41, 22.4], [42, 21.9], [43, 21.3], [44, 20.7], [45, 20.2], [46, 19.7], [47, 19.3], [48, 18.8], [49, 18.4], [50, 18], [51, 17.6], [52, 17.1], [53, 16.7], [54, 16.3], [55, 15.9], [56, 15.4], [57, 15], [58, 14.6], [59, 14.1], [60, 13.7], [61, 13.3], [62, 12.9], [63, 12.4], [64, 12]], // continuous retarding, sampled every 1 km/h
    retarderKw: 4026,
    altitude: [[0, 1], [3000, 1], [4600, 0.85]],
    defaults: { spotMin: 0.7, dumpMin: 1.1 },
    src: { specs: 'KOM930 — payload 290 t, GVW 521 640 kg, EVW 231 331 kg, heaped 202 / struck 151 m³, SSDA16V160 1 930 kW net / 2 014 kW gross, 64.5 km/h, 4 026 kW continuous retarding, weight 48/52 empty, 33/67 loaded, loading height 6.65 m, 53/80R63', rimpull: 'Komatsu Handbook Ed.32 p.5A-39 930E-4 travel performance (same SSDA16V160 engine, 2 014 kW gross) — digitised', retarder: 'Komatsu Handbook Ed.32 p.5A-39 930E-4 brake performance — digitised (the -5 brochure gives 4 026 kW continuous)', altitude: 'Not published — assumed no derate below 3000 m', fixed: 'Spot / dump: CAT47 p.10-20 typical fixed times (large rigid trucks)' },
    estimate: { curves: 'Rimpull and retarder curves, turning radius and length are from the 930E-4 (previous model, same engine) in the Komatsu Handbook Ed.32.', altitude: true },
  },
  {
    id: 'kom980e5', brand: 'Komatsu', cls: 'rigid',
    name: 'Komatsu 980E-5',
    type: 'Rigid off-highway truck (electric drive)',
    emptyKg: 265125,
    ratedPayloadKg: 362874,
    gmwKg: 627999,
    heapedM3: 250,
    struckM3: 183,
    netPowerKw: 2495,
    grossPowerKw: 2610,
    engine: 'Komatsu SSDA18V170',
    topSpeedKmh: 64,
    gears: 'electric (AC drive)',
    gearSpeedsKmh: [8, 12, 16, 22, 30, 40, 52, 64],
    driveAxle: 'rear (AC wheel motors)',
    driverWeightFracEmpty: 0.52,
    driverWeightFracLoaded: 0.67,
    loadingHeightM: 7.09,
    widthM: 10.01, // overall width 10.01 m — Komatsu 980E-5 brochure AESS932-01; sets the default haul-road width
    tires: '59/80R63',
    fuelTankL: 5300,
    turnRadiusM: 16.0, lengthM: 15.72, wheelbaseM: 6.65,
    rimpull: [[0.3, 115.9], [7.7, 103], [10.7, 78.2], [12.9, 65.1], [16, 51.9], [21, 38.6], [26.7, 30.7], [31, 26.4], [37.7, 21.4], [46.9, 16.8], [57.5, 13.1], [64, 11.7]],
    retarder: [[1, 58], [2, 58], [3, 58], [4, 58], [5, 58], [6, 58], [7, 58], [8, 58], [9, 58], [10, 58], [11, 58], [12, 58], [13, 58], [14, 58], [15, 58], [16, 58], [17, 58], [18, 56.8], [19, 54.5], [20, 52.1], [21, 49.7], [22, 47.4], [23, 45.5], [24, 43.5], [25, 41.6], [26, 39.9], [27, 38.4], [28, 36.9], [29, 35.5], [30, 34.4], [31, 33.2], [32, 32.1], [33, 31], [34, 30.1], [35, 29.4], [36, 28.5], [37, 27.7], [38, 26.8], [39, 26.2], [40, 25.6], [41, 24.9], [42, 24.3], [43, 23.7], [44, 23], [45, 22.5], [46, 21.9], [47, 21.5], [48, 20.9], [49, 20.5], [50, 20], [51, 19.6], [52, 19], [53, 18.6], [54, 18.1], [55, 17.7], [56, 17.1], [57, 16.7], [58, 16.2], [59, 15.7], [60, 15.2], [61, 14.8], [62, 14.3], [63, 13.8], [64, 13.3]],
    retarderKw: 4476,
    altitude: [[0, 1], [3000, 1], [4600, 0.85]],
    defaults: { spotMin: 0.7, dumpMin: 1.1 },
    src: { specs: 'KOM980 — payload 363 t (362 874 kg), GVW 627 999 kg, EVW 265 125 kg, heaped 250 / struck 183 m³, SSDA18V170 2 495 kW net / 2 610 kW gross, 64 km/h, 4 476 kW retarding, weight 48/52 empty, 33/67 loaded, loading height 7.09 m, 59/80R63', rimpull: 'Scaled from the 930E-4 chart (Komatsu Handbook Ed.32 p.5A-39) by net power 2 495 / 1 902 kW, stall force by GVW', retarder: 'Scaled from the 930E-4 continuous retarding chart by published retarding power 4 476 / 4 026 kW', altitude: 'Not published — assumed no derate below 3000 m', fixed: 'Spot / dump: CAT47 p.10-20 typical fixed times (large rigid trucks)' },
    estimate: { rimpull: true, retarder: true, altitude: true, dims: 'Turning radius, length and wheelbase from the 980E-4 (Komatsu Handbook Ed.32 p.5A-10/5A-12).' },
  },
  {
    id: 'cat797f', brand: 'CAT', cls: 'rigid',
    name: 'CAT 797F',
    type: 'Rigid off-highway truck',
    emptyKg: 274415, // empty operating weight incl. 1/3 liner and 3 % debris — CAT47 p.10-17 / chart key p.10-82
    ratedPayloadKg: 349275, // target payload = target GMW 623 690 − EOW 274 415 (CAT47 lists 335–363 t by body; cat.com nominal 363 t)
    gmwKg: 623690,
    heapedM3: 253, // MSD II body, SAE 2:1, 240–267 m³ by configuration (mid value)
    struckM3: 200, // 188–213 m³
    netPowerKw: 2830,
    grossPowerKw: 2983,
    topSpeedKmh: 67.9,
    gears: 7,
    gearSpeedsKmh: [11.2, 14.7, 19.6, 26.6, 35.6, 48.5, 67.9], // end of each gear on the CAT47 p.10-82 rimpull chart
    driveAxle: 'rear',
    driverWeightFracEmpty: 0.543,
    driverWeightFracLoaded: 0.667,
    loadingHeightM: 7.0,
    engine: 'Cat C175-20 (20 cyl, 106 L)',
    turnCircleM: 42.1, wheelbaseM: 7.2, lengthM: 15.08, dumpHeightM: 15.7, heightM: 7.71,
    widthM: 9.76, // width (operating) 9.76 m — CAT47 797F specifications; sets the default haul-road width
    tires: '59/80R63',
    fuelTankL: 7571,
    rimpull: [[0.5, 156], [3.7, 154.1], [6.3, 114.4], [6.8, 111.4], [7.7, 111.4], [8.1, 110.6], [9, 105.3], [10.6, 82.6], [13.5, 69.9], [14.3, 61.3], [18.2, 51.8], [19.1, 45.4], [23.5, 40.4], [25.7, 33.6], [27.6, 33.2], [32.8, 28.7], [34.4, 25], [39.1, 23.8], [44.2, 21.4], [46.5, 18.5], [60.9, 15.3], [66.5, 10], [67.9, 5.1]],
    retarder: [[7.4, 130.5], [8, 127], [9, 121.1], [10, 115.2], [11, 109.3], [11.6, 105.8], [11.7, 91.1], [12, 90.2], [13, 87.1], [14, 84.1], [15, 81], [15.4, 79.8], [15.5, 68.6], [16, 67.8], [17, 66.1], [18, 64.5], [19, 62.9], [20, 61.2], [20.7, 60.1], [21, 49.9], [22, 48.9], [23, 48], [24, 47], [25, 46.1], [26, 45.1], [27, 44.2], [28, 43.2], [28.1, 37.4], [29, 36.9], [30, 36.3], [31, 35.8], [32, 35.2], [33, 34.7], [34, 34.1], [35, 33.5], [36, 33], [37, 32.4], [37.4, 32.2], [37.7, 27], [38, 26.9], [39, 26.7], [40, 26.4], [41, 26.2], [42, 25.9], [43, 25.6], [44, 25.4], [45, 25.1], [46, 24.9], [47, 24.6], [48, 24.4], [49, 24.1], [50, 23.9], [50.6, 23.7], [51.3, 20.5], [52, 20.4], [53, 20.2], [54, 20.1], [55, 19.9], [56, 19.7], [57, 19.6], [58, 19.4], [59, 19.3], [60, 19.1], [61, 18.9], [62, 18.8], [63, 18.6], [64, 18.5], [65, 18.3], [66, 18.1], [67, 18], [68.1, 17.8]],
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    defaults: { spotMin: 0.7, dumpMin: 1.1 },
    src: { specs: 'CAT47 p.10-17 (797F MSD II: EOW 274 415 kg, target GMW 623 690 kg, 2 830 kW net, 42.1 m clearance turning circle, 7 571 L fuel, 67.9 km/h, 45.7/54.3 empty) and CAT797 tech spec — payload 363 t, target GMW 623 690 kg, MSD II body 240–267 m³ heaped / 188–213 m³ struck, C175-20 2 828 kW net / 2 983 kW gross, 7 gears 11.3–67.6 km/h, weight 47.2/52.8 empty, 33.3/66.7 loaded, loading height 6 998 mm, 59/80R63', rimpull: 'CAT47 p.10-82 797F Rimpull-Speed-Gradeability, 59/80R63 (vector chart, digitised envelope of 1C–7D)', retarder: 'CAT47 p.10-83 797F Brake Performance, continuous grade retarding (force = GW × effective grade, digitised)', altitude: 'Assumed like other C175 engines; check the CAT Handbook altitude table', fixed: 'CAT47 p.10-20 typical fixed times' },
    estimate: { altitude: true },
  },
];

export const LOADERS = [
  {
    id: 'cat390fl',
    name: 'CAT 390F L',
    type: 'Hydraulic excavator (backhoe)',
    netPowerKw: 391,
    operatingWeightKg: [86033, 92022],
    engine: 'Cat C18 ACERT',
    swingRpm: null,
    buckets: [ // heaped SAE capacity, max loading height with teeth (range dimension "A")
      { id: 'gd39', label: 'GD 3.9 m³ (Reach boom, R4.4 stick)', m3: 3.9, loadHeightM: 10.53, digDepthM: 10.70, stickM: 4.4 },
      { id: 'sd46', label: 'SD 4.6 m³ (GP boom, 3.4 m stick)', m3: 4.6, loadHeightM: 9.10, digDepthM: 8.68, stickM: 3.4 },
      { id: 'gd46', label: 'GD 4.6 m³ (GP boom, 4.4 m stick)', m3: 4.6, loadHeightM: 9.28, digDepthM: 9.65, stickM: 4.4 },
      { id: 'hc53', label: 'HC 5.3 m³ (High capacity)', m3: 5.3, loadHeightM: 9.10, digDepthM: 8.68, stickM: 3.4 },
      { id: 'sdv60', label: 'SDV 6.0 m³ (Mass boom, 2.92 m stick)', m3: 6.0, loadHeightM: 7.99, digDepthM: 7.16, stickM: 2.92 },
      { id: 'hc65', label: 'HC 6.5 m³ (High capacity, light material)', m3: 6.5, loadHeightM: 7.99, digDepthM: 7.16, stickM: 2.92 },
      { id: 'gd22', label: 'GD 2.2 m³, 1100 mm (HB2) (GP 8.4 m boom, R4.4 stick)', m3: 2.2, loadHeightM: 9.28, digDepthM: 9.65, stickM: 4.4 },
      { id: 'gd29', label: 'GD 2.9 m³, 1350 mm (HB2) (GP 8.4 m boom, R4.4 stick)', m3: 2.9, loadHeightM: 9.28, digDepthM: 9.65, stickM: 4.4 },
      { id: 'gd37', label: 'GD 3.7 m³, 1650 mm (HB2) (GP 8.4 m boom, R4.4 stick)', m3: 3.7, loadHeightM: 9.28, digDepthM: 9.65, stickM: 4.4 },
      { id: 'gd43', label: 'GD 4.3 m³, 1900 mm (HB2) (GP 8.4 m boom, R4.4 stick)', m3: 4.3, loadHeightM: 9.28, digDepthM: 9.65, stickM: 4.4 },
      { id: 'hd41', label: 'HD 4.1 m³, 1750 mm (JC) (GP boom, G3.4 stick)', m3: 4.1, loadHeightM: 9.1, digDepthM: 8.68, stickM: 3.4 },
      { id: 'sd54', label: 'SD 5.4 m³, 2300 mm (JC) (Mass boom, M2.92 stick)', m3: 5.4, loadHeightM: 7.99, digDepthM: 7.16, stickM: 2.92 },
      { id: 'sd57', label: 'SD 5.7 m³, 2400 mm (JC) (Mass boom, M2.92 stick)', m3: 5.7, loadHeightM: 7.99, digDepthM: 7.16, stickM: 2.92 },
      { id: 'xd50', label: 'XD 5.0 m³, 2200 mm (JC) (Mass boom, M2.92 stick)', m3: 5.0, loadHeightM: 7.99, digDepthM: 7.16, stickM: 2.92 },
      { id: 'xd54', label: 'XD 5.4 m³, 2300 mm (JC) (Mass boom, M2.92 stick)', m3: 5.4, loadHeightM: 7.99, digDepthM: 7.16, stickM: 2.92 },
      { id: 'xd57', label: 'XD 5.7 m³, 2400 mm (JC) (Mass boom, M2.92 stick)', m3: 5.7, loadHeightM: 7.99, digDepthM: 7.16, stickM: 2.92 },
    ],
    defaultBucket: 'sd46',
    // Total cycle time (s) by CAT job condition A (excellent) … E (severe), 60–90° swing, average operator.
    cycleS: { A: 24, B: 28, C: 32, D: 38, E: 45 },
    altitude: [[0, 1], [3800, 1], [4600, 0.97]],
    fuelLoadFactor: 0.55,
    src: {
      specs: 'CAT47 p.7-40 (engine power, operating weight); p.7-116 range dimensions (A loading height, C max digging depth, stick length); p.7-178 bucket list',
      cycle: 'CAT47 p.7-246/7-248 Cycle Time Estimating Chart (385C class: fastest ≈ 0.42 min, typical 0.58–0.75 min); cross-checked with Komatsu PC800–PC1250 standard cycles (KOM32 p.15A-10)',
      altitude: 'CAT47 p.30-10 Altitude Deration (390F L1/L2/L3 rows)',
    },
    estimate: { cycle: 'Per-condition cycle times interpolated from the handbook chart bands.', digDepth: 'HC 5.3 / HC 6.5 digging depth taken from the GP 3.4 m / Mass 2.92 m stick rows.', buckets: 'GD 2.2–4.3, HD 4.1, SD 5.4/5.7 and XD 5.0–5.7 m³ are from the 390F L specalog AEHQ7250-03 bucket table (read from its text layer); the specalog compatibility chart was not readable, so each bucket is shown on a typical stick (HB2 → GP/R4.4, HD JC → G3.4, SD/XD JC → Mass M2.92) — check with the dealer.' },
  },
  {
    id: 'cat395',
    name: 'CAT 395',
    type: 'Hydraulic excavator (backhoe)',
    netPowerKw: 404,
    operatingWeightKg: [91800, 94000],
    engine: 'Cat C18 (18.1 L), FT4 / Stage V',
    swingRpm: 6.26,
    fuelTankL: 1220,
    buckets: [ // loading height = max loading height, digging depth per boom/stick from Cat's working-range tables
      { id: 'sd52r44', label: 'SD 5.2 m³ (GP 8.4 m boom, R4.4 stick) — Cat standard', m3: 5.2, loadHeightM: 9.25, digDepthM: 9.67, stickM: 4.4 },
      { id: 'sd52g37', label: 'SD 5.2 m³ (GP 8.4 m boom, GP3.7 stick)', m3: 5.2, loadHeightM: 8.96, digDepthM: 8.97, stickM: 3.7 },
      { id: 'sd39g37', label: 'SD 3.9 m³, 1750 mm HB2 (GP boom, GP3.7 stick)', m3: 3.9, loadHeightM: 8.96, digDepthM: 8.97, stickM: 3.7 },
      { id: 'sd46g37', label: 'SD 4.6 m³, 2000 mm HB2 (GP boom, GP3.7 stick)', m3: 4.6, loadHeightM: 8.96, digDepthM: 8.97, stickM: 3.7 },
      { id: 'xd39g37', label: 'XD 3.88 m³, 1750 mm HB2 (GP boom, GP3.7 stick)', m3: 3.88, loadHeightM: 8.96, digDepthM: 8.97, stickM: 3.7 },
      { id: 'sd46m34', label: 'SD 4.6 m³, 2000 mm JC (Mass 7.25 m boom, M3.4 stick)', m3: 4.6, loadHeightM: 8.19, digDepthM: 7.66, stickM: 3.4 },
      { id: 'sd526m292', label: 'SD 5.26 m³, 2300 mm JC (Mass boom, M2.92 stick)', m3: 5.26, loadHeightM: 7.96, digDepthM: 7.19, stickM: 2.92 },
      { id: 'sdv65m34', label: 'SDV 6.5 m³ (Mass 7.25 m boom, M3.4 stick)', m3: 6.5, loadHeightM: 8.19, digDepthM: 7.66, stickM: 3.4 },
      { id: 'sdv65m292', label: 'SDV 6.5 m³ (Mass 7.25 m boom, M2.92 stick)', m3: 6.5, loadHeightM: 7.96, digDepthM: 7.19, stickM: 2.92 },
    ],
    defaultBucket: 'sd52r44',
    cycleS: { A: 24, B: 28, C: 32, D: 38, E: 45 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    src: {
      specs: 'Cat 395 spec AEXQ2935-04 (© 2024, N Am, dealer copy petersoncat.com): C18, 404 kW (542 hp) net ISO 9249 @1700 rpm, 94 000 kg (GP boom, R4.4HB2 stick, SD 5.2 m³, 900 mm shoes), swing 6.26 rpm, fuel 1 220 L; GP 8.4/R4.4: depth 9.67 m, loading 9.25 m, bucket force 383 kN ISO. Cat 395 Technical Specifications build 07A (2020, manuals.plus copy): 91 800 kg (GP3.7 stick, 650 mm shoes); GP8.4/GP3.7 8.97 / 8.96 m (SD 5.2), M7.25/M3.4 7.66 / 8.19 m, M7.25/M2.92 7.19 / 7.96 m (SDV 6.5); bucket table SD HB2 3.9 / 4.6, XD HB2 3.88, SD JC 4.6 / 5.26 m³',
      cycle: '90 t class — same bands as the 390F L (CAT47 p.7-246/7-248)',
      altitude: 'Not published — assumed no derate below 3000 m',
    },
    estimate: { buckets: 'Bucket table compatibility marks (max density per stick) were not readable; HB2 buckets are shown on the GP3.7 stick and JC buckets on the Mass sticks — check with the dealer.', altitude: true },
  },
  {
    id: 'cat385cl',
    name: 'CAT 385C L',
    type: 'Hydraulic excavator (backhoe)',
    netPowerKw: 382,
    operatingWeightKg: [84980, 84980],
    engine: 'Cat C18 ACERT',
    swingRpm: 6.5,
    buckets: [ // 385C L specalog bucket table (SAE heaped); loading height / digging depth from its working-range table for the front shown
      { id: 'hb21', label: 'GP 2.1 m³, 1070 mm (GP 8.4 m boom, R4.4 stick)', m3: 2.1, loadHeightM: 9.32, digDepthM: 9.6, stickM: 4.4 },
      { id: 'hb29', label: 'GP 2.9 m³, 1374 mm (GP 8.4 m boom, R4.4 stick)', m3: 2.9, loadHeightM: 9.32, digDepthM: 9.6, stickM: 4.4 },
      { id: 'hb38', label: 'GP 3.8 m³, 1678 mm (GP 8.4 m boom, R4.4 stick)', m3: 3.8, loadHeightM: 9.32, digDepthM: 9.6, stickM: 4.4 },
      { id: 'hb46', label: 'GP 4.6 m³, 1982 mm (GP 8.4 m boom, R4.4 stick)', m3: 4.6, loadHeightM: 9.32, digDepthM: 9.6, stickM: 4.4 },
      { id: 'hdr20', label: 'HDR 2.0 m³, 1070 mm (GP 8.4 m boom, R4.4 stick)', m3: 2.0, loadHeightM: 9.32, digDepthM: 9.6, stickM: 4.4 },
      { id: 'hdr27', label: 'HDR 2.7 m³, 1374 mm (GP 8.4 m boom, R4.4 stick)', m3: 2.7, loadHeightM: 9.32, digDepthM: 9.6, stickM: 4.4 },
      { id: 'hdr35', label: 'HDR 3.5 m³, 1678 mm (GP 8.4 m boom, R4.4 stick)', m3: 3.5, loadHeightM: 9.32, digDepthM: 9.6, stickM: 4.4 },
      { id: 'hdr43', label: 'HDR 4.3 m³, 1982 mm (GP 8.4 m boom, R4.4 stick)', m3: 4.3, loadHeightM: 9.32, digDepthM: 9.6, stickM: 4.4 },
      { id: 'rr29', label: 'GP 2.9 m³, 1374 mm (10.0 m reach boom, R4.4 stick)', m3: 2.9, loadHeightM: 10.58, digDepthM: 10.65, stickM: 4.4 },
      { id: 'jb45', label: 'HDR 4.5 m³, 2260 mm (JB) (GP 8.4 m boom, G3.4 stick)', m3: 4.5, loadHeightM: 9.3, digDepthM: 8.48, stickM: 3.4 },
      { id: 'jb47', label: 'HDR V-edge 4.7 m³, 2260 mm (JB) (GP 8.4 m boom, G3.4 stick)', m3: 4.7, loadHeightM: 9.3, digDepthM: 8.48, stickM: 3.4 },
      { id: 'jb54', label: 'GP 5.4 m³, 2260 mm (JB) (7.25 m mass boom, M2.92 stick)', m3: 5.4, loadHeightM: 8.18, digDepthM: 7.02, stickM: 2.92 },
      { id: 'jb58', label: 'GP 5.8 m³, 2390 mm (JB) (7.25 m mass boom, M2.92 stick)', m3: 5.8, loadHeightM: 8.18, digDepthM: 7.02, stickM: 2.92 },
    ],
    defaultBucket: 'hb46',
    cycleS: { A: 24, B: 28, C: 32, D: 38, E: 45 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    src: {
      specs: 'CAT385C L specalog (dealer copy, kellytractor.com 385cl.pdf): 84 980 kg (GP boom, R4.4 stick, 1678 mm bucket, 900 mm shoes); bucket table HB GP 2.1–4.6, HDR 2.0–4.3, JB GP 5.4/5.8, HDR 4.5, HDR V-edge 4.7 m³; working ranges R10.0/R4.4 depth 10.65 / loading 10.58 m, GP8.4/R4.4 9.60 / 9.32, GP8.4/G3.4 8.48 / 9.30, M7.25/M2.92 7.02 / 8.18 m; swing 6.5 rpm; CAT47 p.7-196 digging forces',
      cycle: 'CAT47 p.7-248 Cycle Time Estimating Chart, 385C column',
      altitude: 'Not in CAT47 deration table — assumed same C18 behaviour (no derate below 3000 m)',
    },
    estimate: { buckets: 'Each bucket is shown on one typical front; the specalog compatibility chart (max material density per stick) was only partly readable — check heavy material on long sticks.', altitude: true, cycle: true },
  },
  {
    id: 'jd470p',
    name: 'John Deere 470 P-Tier',
    type: 'Hydraulic excavator (backhoe)',
    netPowerKw: 274,
    operatingWeightKg: [51218, 51218],
    engine: 'John Deere PowerTech PSS 6135 (13.5 L), FT4',
    swingRpm: 9.5,
    fuelTankL: 675,
    buckets: [ // SAE heaped, TK-Series teeth; one 7.0 m boom with 3.4 m or 3.9 m arm (Deere: every bucket fits both arms); loading height = max dumping height
      { id: 'hd1067a34', label: 'HD 1.47 m³, 1067 mm (7.0 m boom, 3.4 m arm)', m3: 1.47, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1220a34', label: 'HD 1.74 m³, 1220 mm (7.0 m boom, 3.4 m arm)', m3: 1.74, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1372a34', label: 'HD 2.01 m³, 1372 mm (7.0 m boom, 3.4 m arm)', m3: 2.01, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1524a34', label: 'HD 2.28 m³, 1524 mm (7.0 m boom, 3.4 m arm)', m3: 2.28, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1676a34', label: 'HD 2.55 m³, 1676 mm (7.0 m boom, 3.4 m arm)', m3: 2.55, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1829a34', label: 'HD 2.82 m³, 1829 mm (7.0 m boom, 3.4 m arm)', m3: 2.82, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'sd1537a34', label: 'Severe duty 2.28 m³, 1537 mm (7.0 m boom, 3.4 m arm)', m3: 2.28, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1067a39', label: 'HD 1.47 m³, 1067 mm (7.0 m boom, 3.9 m arm)', m3: 1.47, loadHeightM: 7.77, digDepthM: 8.27, stickM: 3.9 },
      { id: 'hd1220a39', label: 'HD 1.74 m³, 1220 mm (7.0 m boom, 3.9 m arm)', m3: 1.74, loadHeightM: 7.77, digDepthM: 8.27, stickM: 3.9 },
      { id: 'hd1372a39', label: 'HD 2.01 m³, 1372 mm (7.0 m boom, 3.9 m arm)', m3: 2.01, loadHeightM: 7.77, digDepthM: 8.27, stickM: 3.9 },
      { id: 'hd1524a39', label: 'HD 2.28 m³, 1524 mm (7.0 m boom, 3.9 m arm)', m3: 2.28, loadHeightM: 7.77, digDepthM: 8.27, stickM: 3.9 },
      { id: 'hd1676a39', label: 'HD 2.55 m³, 1676 mm (7.0 m boom, 3.9 m arm)', m3: 2.55, loadHeightM: 7.77, digDepthM: 8.27, stickM: 3.9 },
      { id: 'hd1829a39', label: 'HD 2.82 m³, 1829 mm (7.0 m boom, 3.9 m arm)', m3: 2.82, loadHeightM: 7.77, digDepthM: 8.27, stickM: 3.9 },
      { id: 'sd1537a39', label: 'Severe duty 2.28 m³, 1537 mm (7.0 m boom, 3.9 m arm)', m3: 2.28, loadHeightM: 7.77, digDepthM: 8.27, stickM: 3.9 },
    ],
    defaultBucket: 'hd1676a34',
    cycleS: { A: 20, B: 23, C: 27, D: 32, E: 38 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    src: {
      specs: 'JD470 P-Tier spec sheet ME470PAU (25-01): 274 kW (367 hp) net @2000 rpm ISO 9249, 51 218 kg (3.9 m arm, 2.34 m³ bucket, 8 400 kg counterweight, 900 mm shoes), swing 9.5 rpm, fuel 675 L; bucket table (HD 1067–1829 mm = 1.47–2.82 m³, SD 1537 mm 2.28 m³); 7.0 m boom with 3.4 / 3.9 m arm: max digging depth 7.77 / 8.27 m, max dumping height 7.65 / 7.77 m, max reach 12.06 / 12.49 m; bucket digging force 269 kN SAE (300.5 ISO), arm 218.8 / 199.2 kN SAE',
      cycle: '50 t class (274 kW, 51 t): CAT47 p.7-246/7-248 cycle chart — mid-size excavators cycle faster than the 85–90 t class; bands set about 15 % below the 390F L values',
      altitude: 'Not published — assumed no derate below 3000 m (same as JD 870 P-Tier)',
    },
    estimate: { cycle: true, altitude: true, buckets: 'Deere\'s bucket selection chart (which bucket on which arm for each material density) is a graphic not read here — larger buckets on the 3.9 m arm may be limited to light material; check with the dealer.' },
  },
  {
    id: 'hitzx470lc6',
    name: 'Hitachi ZX470LC-6',
    brand: 'Hitachi',
    type: 'Hydraulic excavator (backhoe)',
    netPowerKw: 270,
    operatingWeightKg: [50260, 50260],
    engine: 'Isuzu 6UZ1 (9.8 L), FT4',
    swingRpm: 9.5,
    fuelTankL: 675,
    buckets: [ // Hitachi bucket table (SAE heaped); the arm each bucket is shown on is our pairing (the selection chart is a graphic); loading height = max dumping height
      { id: 'gp1372', label: 'General purpose 1.76 m³, 1372 mm (7.0 m boom, 3.4 m arm)', m3: 1.76, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1067', label: 'HD 1.41 m³, 1067 mm (7.0 m boom, 3.4 m arm)', m3: 1.41, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1219', label: 'HD 1.64 m³, 1219 mm (7.0 m boom, 3.4 m arm)', m3: 1.64, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1372', label: 'HD 1.87 m³, 1372 mm (7.0 m boom, 3.4 m arm)', m3: 1.87, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1524', label: 'HD 2.09 m³, 1524 mm (7.0 m boom, 3.4 m arm)', m3: 2.09, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1676', label: 'HD 2.30 m³, 1676 mm (7.0 m boom, 3.4 m arm)', m3: 2.3, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hd1829', label: 'HD 2.52 m³, 1829 mm (7.0 m boom, 3.4 m arm)', m3: 2.52, loadHeightM: 7.65, digDepthM: 7.77, stickM: 3.4 },
      { id: 'hc1219', label: 'HD high capacity 2.06 m³, 1219 mm (standard boom, 2.9 m arm)', m3: 2.06, loadHeightM: 7.03, digDepthM: 7.28, stickM: 2.9 },
      { id: 'hc1372', label: 'HD high capacity 2.34 m³, 1372 mm (standard boom, 2.9 m arm)', m3: 2.34, loadHeightM: 7.03, digDepthM: 7.28, stickM: 2.9 },
      { id: 'hc1524', label: 'HD high capacity 2.62 m³, 1524 mm (standard boom, 2.9 m arm)', m3: 2.62, loadHeightM: 7.03, digDepthM: 7.28, stickM: 2.9 },
      { id: 'hc1676', label: 'HD high capacity 2.91 m³, 1676 mm (standard boom, 2.9 m arm)', m3: 2.91, loadHeightM: 7.03, digDepthM: 7.28, stickM: 2.9 },
      { id: 'hc1829', label: 'HD high capacity 3.20 m³, 1829 mm (standard boom, 2.9 m arm)', m3: 3.2, loadHeightM: 7.03, digDepthM: 7.28, stickM: 2.9 },
      { id: 'tl1829', label: 'Truck loading 3.20 m³, 1829 mm (6.3 m ME boom, 2.9 m ME arm)', m3: 3.2, loadHeightM: 7.33, digDepthM: 6.23, stickM: 2.9 },
    ],
    defaultBucket: 'hd1676',
    cycleS: { A: 20, B: 23, C: 27, D: 32, E: 38 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    src: {
      specs: 'Hitachi ZX470LC-6 brochure (17-08): Isuzu 6UZ1 9.84 L, 270 kW (362 hp) net ISO 9249 @2000 rpm, 50 260 kg (3.9 m arm, 2.34 m³ bucket, 900 mm shoes), swing 9.5 rpm, fuel 675 L; bucket table GP 1.76, HD 1.41–2.52, HD high capacity 2.06–3.20, truck loading 3.20 m³; operating dimensions 2.9 m arm (std boom) depth 7.28 / dump 7.03 m, 2.9 m arm + 6.3 m ME boom 6.23 / 7.33, 3.4 m 7.77 / 7.65, 3.9 m 8.27 / 7.77, 4.9 m 9.11 / 8.67 m',
      cycle: '50 t class — same bands as the JD 470 P-Tier (CAT47 p.7-246/7-248 chart, estimate)',
      altitude: 'Not published — assumed no derate below 3000 m',
    },
    estimate: { buckets: 'Hitachi does not print which arm each bucket goes on (selection chart is a graphic): HD buckets shown on the 3.4 m arm, high-capacity on the 2.9 m arm, truck-loading on the ME front — check with the dealer.', cycle: true, altitude: true },
  },
  {
    id: 'hitzx490',
    name: 'Hitachi ZX490LC-7H',
    brand: 'Hitachi',
    type: 'Hydraulic excavator (backhoe)',
    netPowerKw: 289,
    operatingWeightKg: [50100, 50200],
    engine: 'Isuzu 6WG1 (15.7 L), FT4',
    swingRpm: 9.6,
    fuelTankL: 675,
    buckets: [ // only one bucket is published (rock 2.1 m³, ISO heaped); loading height = max dumping height
      { id: 'rk21a34', label: 'Rock 2.1 m³ (7.0 m H boom, 3.4 m H arm)', m3: 2.1, loadHeightM: 7.72, digDepthM: 7.70, stickM: 3.4 },
      { id: 'rk21a39', label: 'Rock 2.1 m³ (7.0 m H boom, 3.9 m semi-long arm)', m3: 2.1, loadHeightM: 7.77, digDepthM: 8.27, stickM: 3.9 },
    ],
    defaultBucket: 'rk21a34',
    cycleS: { A: 20, B: 23, C: 27, D: 32, E: 38 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    src: {
      specs: 'Hitachi ZX490LC-7H spec sheet KS-EN591-NA-US (08/2024): Isuzu 6WG1 15.7 L, 289 kW (388 hp) net ISO 9249 @1800 rpm, 50 100 / 50 200 kg (variable gauge, 3.4 / 3.9 m arm, 2.1 m³ rock bucket, 900 mm shoes), swing 9.6 rpm, fuel 675 L; 7.0 m H boom + 3.4 m H arm: depth 7.70 m, dump 7.72 m; + 3.9 m semi-long arm: 8.27 / 7.77 m; bucket digging force 286 kN ISO',
      cycle: '50 t class — same bands as the JD 470 P-Tier (estimate)',
      altitude: 'Not published — assumed no derate below 3000 m',
    },
    estimate: { cycle: true, altitude: true },
  },
  {
    id: 'hitzx690',
    name: 'Hitachi ZX690LC-7H',
    brand: 'Hitachi',
    type: 'Hydraulic excavator (backhoe)',
    netPowerKw: 344,
    operatingWeightKg: [69000, 69500],
    engine: 'Isuzu 6WG1 (15.7 L), FT4',
    swingRpm: 9.0,
    fuelTankL: 900,
    buckets: [ // Hitachi bucket selection, capacity ISO 7451 heaped; each bucket is listed for one arm; loading height = max dumping height
      { id: 'b1219sl', label: '2.35 m³, 1219 mm (7.8 m H boom, 4.2 m semi-long arm)', m3: 2.35, loadHeightM: 8.3, digDepthM: 9.18, stickM: 4.2 },
      { id: 'b1372sl', label: '2.58 m³, 1372 mm (7.8 m H boom, 4.2 m semi-long arm)', m3: 2.58, loadHeightM: 8.3, digDepthM: 9.18, stickM: 4.2 },
      { id: 'b1524sl', label: '2.87 m³, 1524 mm (7.8 m H boom, 4.2 m semi-long arm)', m3: 2.87, loadHeightM: 8.3, digDepthM: 9.18, stickM: 4.2 },
      { id: 'b1676sl', label: '3.15 m³, 1676 mm (7.8 m H boom, 4.2 m semi-long arm)', m3: 3.15, loadHeightM: 8.3, digDepthM: 9.18, stickM: 4.2 },
      { id: 'b1829sl', label: '3.40 m³, 1829 mm (7.8 m H boom, 4.2 m semi-long arm)', m3: 3.4, loadHeightM: 8.3, digDepthM: 9.18, stickM: 4.2 },
      { id: 'b1981sl', label: '3.72 m³, 1981 mm (7.8 m H boom, 4.2 m semi-long arm)', m3: 3.72, loadHeightM: 8.3, digDepthM: 9.18, stickM: 4.2 },
      { id: 'b2134sl', label: '3.72 m³, 2134 mm (7.8 m H boom, 4.2 m semi-long arm)', m3: 3.72, loadHeightM: 8.3, digDepthM: 9.18, stickM: 4.2 },
      { id: 'b1219h', label: '2.85 m³, 1219 mm (7.8 m H boom, 3.6 m H arm)', m3: 2.85, loadHeightM: 8.02, digDepthM: 8.56, stickM: 3.6 },
      { id: 'b1372h', label: '3.15 m³, 1372 mm (7.8 m H boom, 3.6 m H arm)', m3: 3.15, loadHeightM: 8.02, digDepthM: 8.56, stickM: 3.6 },
      { id: 'b1524h', label: '3.56 m³, 1524 mm (7.8 m H boom, 3.6 m H arm)', m3: 3.56, loadHeightM: 8.02, digDepthM: 8.56, stickM: 3.6 },
      { id: 'b1676h', label: '4.08 m³, 1676 mm (7.8 m H boom, 3.6 m H arm)', m3: 4.08, loadHeightM: 8.02, digDepthM: 8.56, stickM: 3.6 },
      { id: 'b1829h', label: '4.23 m³, 1829 mm (7.8 m H boom, 3.6 m H arm)', m3: 4.23, loadHeightM: 8.02, digDepthM: 8.56, stickM: 3.6 },
      { id: 'b1981h', label: '4.42 m³, 1981 mm (7.8 m H boom, 3.6 m H arm)', m3: 4.42, loadHeightM: 8.02, digDepthM: 8.56, stickM: 3.6 },
      { id: 'b2134h', label: '4.42 m³, 2134 mm (7.8 m H boom, 3.6 m H arm)', m3: 4.42, loadHeightM: 8.02, digDepthM: 8.56, stickM: 3.6 },
      { id: 'b1219be', label: '3.60 m³, 1219 mm (6.8 m BE boom, 2.9 m BE arm)', m3: 3.6, loadHeightM: 7.33, digDepthM: 7.12, stickM: 2.9 },
      { id: 'b1372be', label: '3.98 m³, 1372 mm (6.8 m BE boom, 2.9 m BE arm)', m3: 3.98, loadHeightM: 7.33, digDepthM: 7.12, stickM: 2.9 },
      { id: 'b1524be', label: '4.49 m³, 1524 mm (6.8 m BE boom, 2.9 m BE arm)', m3: 4.49, loadHeightM: 7.33, digDepthM: 7.12, stickM: 2.9 },
      { id: 'b1676be', label: '5.21 m³, 1676 mm (6.8 m BE boom, 2.9 m BE arm)', m3: 5.21, loadHeightM: 7.33, digDepthM: 7.12, stickM: 2.9 },
      { id: 'b1829be', label: '5.64 m³, 1829 mm (6.8 m BE boom, 2.9 m BE arm)', m3: 5.64, loadHeightM: 7.33, digDepthM: 7.12, stickM: 2.9 },
      { id: 'b1981be', label: '5.77 m³, 1981 mm (6.8 m BE boom, 2.9 m BE arm)', m3: 5.77, loadHeightM: 7.33, digDepthM: 7.12, stickM: 2.9 },
      { id: 'b2134be', label: '5.92 m³, 2134 mm (6.8 m BE boom, 2.9 m BE arm)', m3: 5.92, loadHeightM: 7.33, digDepthM: 7.12, stickM: 2.9 },
    ],
    defaultBucket: 'b1524h',
    cycleS: { A: 22, B: 26, C: 30, D: 35, E: 42 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    src: {
      specs: 'Hitachi ZX690LC-7H spec sheet KS-EN656NA-US-R (08/2026): Isuzu 6WG1 15.7 L, 344 kW (461 hp) net ISO 9249 @1800 rpm, 69 000–69 500 kg (900 mm shoes), swing 9.0 rpm, fuel 900 L; bucket selection 1219–2134 mm on the 4.2 m semi-long / 3.6 m H / 2.9 m BE arms; working ranges BE 6.8/2.9: depth 7.12 m, dump 7.33 m; H 7.8/3.6: 8.56 / 8.02 m; H 7.8/4.2: 9.18 / 8.30 m; bucket digging force ISO 369 (BE) / 324 kN (H). Product page (hitachicm.com/us) states 347 kW (465 hp); AU brochure ZX690LCH-7 KS-EN463AU agrees on ranges.',
      cycle: '70 t class (344 kW, 69 t): CAT47 p.7-246/7-248 cycle chart bands between the 50 t and 85–90 t classes',
      altitude: 'Not published — assumed no derate below 3000 m',
    },
    estimate: { cycle: true, altitude: true },
  },
  {
    id: 'jd870p',
    name: 'John Deere 870 P-Tier',
    type: 'Hydraulic excavator (backhoe)',
    netPowerKw: 382,
    operatingWeightKg: [85600, 85600],
    engine: 'Isuzu 6WG1 (15.7 L), FT4',
    swingRpm: 7.8,
    buckets: [ // max dumping height = loading height; digging depth and arm length per boom/arm from the Deere spec sheet
      { id: 'b44', label: '3.49 m³ (8.4 m boom, 4.4 m arm) — Deere standard', m3: 3.49, loadHeightM: 9.74, digDepthM: 9.57, stickM: 4.4 },
      { id: 'b37', label: '4.0 m³ (8.4 m boom, 3.7 m arm)', m3: 4.0, loadHeightM: 9.08, digDepthM: 8.87, stickM: 3.7 },
      { id: 'me295', label: '4.6 m³ (7.1 m ME boom, 2.95 m ME arm)', m3: 4.6, loadHeightM: 8.13, digDepthM: 7.14, stickM: 2.95 },
      { id: 'r44', label: '2.7 m³ (10.0 m reach boom, 4.4 m arm)', m3: 2.7, loadHeightM: 10.81, digDepthM: 11.16, stickM: 4.4 },
    ],
    defaultBucket: 'b37',
    cycleS: { A: 24, B: 28, C: 32, D: 38, E: 45 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    src: {
      specs: 'JD870 spec sheet ME870PAJ (22-08): 382 kW net @1800 rpm, 85 600 kg, swing 7.8 rpm; max digging depth / max dumping height for 8.4/3.7, 8.4/4.4, 7.1 ME/2.95 ME and 10.0/4.4 boom/arm',
      cycle: 'Same class as CAT 390F L (382 vs 391 kW, 85.6 vs 86 t) — CAT47 p.7-246/7-248 cycle bands used',
      altitude: 'Not published — assumed no derate below 3000 m',
    },
    estimate: { buckets: 'Deere lists only the 3.49 m³ bucket (4.4 m arm); the 4.0, 4.6 (ME) and 2.7 m³ (reach) sizes are typical for this class — check with the dealer.', cycle: true, altitude: true },
  },
  {
    id: 'ph4800xpc', brand: 'P&H', cls: 'shovel',
    name: 'P&H 4800XPC',
    type: 'Electric rope shovel',
    electric: true,
    netPowerKw: null,
    operatingWeightKg: null,
    engine: 'Electric (AC drives), 3 750 kVA minimum supply transformer',
    swingRpm: null,
    buckets: [ // nominal dipper capacity, SAE struck; loadHeightM = maximum dumping height with the door open
      { id: 'd657', label: 'Dipper 65.7 m³ (86 yd³, SAE struck)', m3: 65.7, loadHeightM: 10.8, maxT: 122.5 },
      { id: 'd703', label: 'Dipper 70.3 m³ (92 yd³, SAE struck)', m3: 70.3, loadHeightM: 10.8, maxT: 122.5 },
    ],
    defaultBucket: 'd657',
    cycleS: { A: 28, B: 31, C: 34, D: 38, E: 43 },
    altitude: [[0, 1], [5000, 1]],
    fuelLoadFactor: 0,
    matching: 'Komatsu: optimum truck size 360 t (400 st).',
    src: { specs: 'PH4800 — nominal dipper 65.7–70.3 m³ SAE struck (86–92 yd³), nominal payload 122.5 t, rated suspended load 223.6 t, max dumping height (door open) 10.8 m, max dump reach 19.4 m, cutting height 18.9 m, productivity 9 712–12 950 t/h', cycle: 'SME Handbook 2011 §10.3 (Humphrey & Wagner): rope-shovel cycle 30–35 s typical; Komatsu publishes no cycle time; the published 9 712–12 950 t/h with a 122.5 t payload implies 34–45 s including delays', altitude: 'Electric drive — no engine altitude derate' },
    estimate: { cycle: 'Komatsu publishes no cycle time: A–E bracket the SME 10.3 typical 30–35 s rope-shovel cycle.' },
  },
  {
    id: 'ph4100xpc', brand: 'P&H', cls: 'shovel',
    name: 'P&H 4100XPC',
    type: 'Electric rope shovel',
    electric: true,
    netPowerKw: 4568, // continuous hoist 2 388 + swing 1 635 + crowd 545 kW
    operatingWeightKg: [1532235, 1536771],
    engine: 'Electric (AC drives): hoist 2 × 1 194, swing 3 × 545, crowd 545, propel 2 × 545 kW continuous',
    swingRpm: null,
    buckets: [
      { id: 'd528', label: 'Dipper 52.8 m³ (69 yd³, SAE struck)', m3: 52.8, loadHeightM: 9.5, maxT: 99.8 },
      { id: 'd612', label: 'Dipper 61.2 m³ (82 yd³, SAE struck)', m3: 61.2, loadHeightM: 9.5, maxT: 108.9 },
    ],
    defaultBucket: 'd612',
    cycleS: { A: 27, B: 30, C: 33, D: 37, E: 42 },
    altitude: [[0, 1], [5000, 1]],
    fuelLoadFactor: 0,
    matching: 'Komatsu: optimum truck size 218–363 t; 4 passes for a 360 t truck.',
    src: { specs: 'PH4100 — nominal dipper 52.8–61.2 m³ SAE struck (69–82 yd³), nominal payload 99.8–108.9 t, dumping height (door open, bail dipper) 9.5 m, working weight 1 532 235–1 536 771 kg, motors (continuous) hoist 2 388 kW, swing 1 635 kW, crowd 545 kW, propel 1 090 kW. Komatsu now builds the 4100XPC with AC drives.', cycle: 'SME Handbook 2011 §10.3 (Humphrey & Wagner): rope-shovel cycle 30–35 s typical; Komatsu publishes no cycle time', altitude: 'Electric drive — no engine altitude derate' },
    estimate: { cycle: 'Komatsu publishes no cycle time: A–E bracket the SME 10.3 typical 30–35 s rope-shovel cycle.' },
  },
  {
    id: 'ph4100ac90', brand: 'P&H', cls: 'shovel',
    name: 'P&H 4100XPC AC-90',
    type: 'Electric rope shovel',
    electric: true,
    netPowerKw: null,
    operatingWeightKg: null,
    engine: 'Electric (AC drives), 3 750 kVA minimum supply transformer',
    swingRpm: null,
    buckets: [
      { id: 'd42', label: 'Dipper 42 m³ (54 yd³, SAE struck)', m3: 42, loadHeightM: 10.2, maxT: 73 },
      { id: 'd49', label: 'Dipper 49 m³ (64 yd³, SAE struck)', m3: 49, loadHeightM: 10.2, maxT: 82 },
    ],
    defaultBucket: 'd49',
    cycleS: { A: 27, B: 30, C: 33, D: 37, E: 42 },
    altitude: [[0, 1], [5000, 1]],
    fuelLoadFactor: 0,
    matching: 'Komatsu: optimum truck size 218–360 t; 5 passes for a 360 t truck.',
    src: { specs: 'PH4100AC90 — nominal dipper 42–49 m³ SAE struck (54–64 yd³), nominal payload 73–82 t, rated suspended load 173 t, dumping height (door open) 10.2 m', cycle: 'SME Handbook 2011 §10.3 (Humphrey & Wagner): rope-shovel cycle 30–35 s typical; Komatsu publishes no cycle time', altitude: 'Electric drive — no engine altitude derate' },
    estimate: { cycle: 'Komatsu publishes no cycle time: A–E bracket the SME 10.3 typical 30–35 s rope-shovel cycle.' },
  },
  {
    id: 'liebr9800', brand: 'Liebherr', cls: 'backhoe', hydraulic: true,
    name: 'Liebherr R 9800',
    type: 'Hydraulic excavator (backhoe)',
    netPowerKw: 2984, // rated engine power as printed by Liebherr
    operatingWeightKg: [800000, 800000],
    engine: '2 × Cummins QSK60, 2 984 kW (2 × MTU 12V4000, 2 850 kW, or electric 3 400 kW optional)',
    swingRpm: null,
    fuelTankL: 19690,
    buckets: [ // Liebherr bucket table; maxT = capacity × the highest material density Liebherr allows for that bucket
      { id: 'hd475', label: 'HD 47.5 m³ (≤ 1.8 t/m³) — Liebherr standard', m3: 47.5, loadHeightM: 10.9, maxT: 85.5, digDepthM: 9.0, stickM: 5.0 },
      { id: 'hd45', label: 'HD 45.0 m³ (≤ 1.9 t/m³)', m3: 45.0, loadHeightM: 10.9, maxT: 85.5, digDepthM: 9.0, stickM: 5.0 },
      { id: 'hd52', label: 'HD 52.0 m³ (≤ 1.6 t/m³)', m3: 52.0, loadHeightM: 10.9, maxT: 83.2, digDepthM: 9.0, stickM: 5.0 },
      { id: 'xhd47', label: 'XHD 47.0 m³, rock (≤ 1.75 t/m³)', m3: 47.0, loadHeightM: 10.9, maxT: 82.2, digDepthM: 9.0, stickM: 5.0 },
    ],
    defaultBucket: 'hd475',
    cycleS: { A: 25, B: 28, C: 31, D: 36, E: 42 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    matching: 'Liebherr: designed to load 240, 290 and 360 t class trucks; job reports show about 4 passes for a 320 to 360 t truck.',
    src: {
      specs: 'LIEB9800 — 800 000 kg; backhoe, 11.75 m boom, 5.0 m stick: max digging depth 9.0 m, max dumping height 10.9 m, reach 20.1 m; fuel tank 19 690 L (LIEBJOB); bucket table with maximum material density per bucket',
      cycle: 'LIEBJOB — Liebherr job reports for the R 9800: as low as 28 s per pass (Kalimantan, 45 m³ backhoe) and under 30 s (48 m³ bucket); no average is published',
      altitude: 'Not published — assumed no derate below 3000 m',
    },
    estimate: { cycle: 'Liebherr prints only best cycle times for the R 9800 (28 to 30 s), no average: A–E bracket them, one second slower than the R 9600.', altitude: true, payload: 'Payload per pass = bucket capacity × the maximum material density printed for the bucket.' },
  },
  {
    id: 'liebr9600', brand: 'Liebherr', cls: 'backhoe', hydraulic: true,
    name: 'Liebherr R 9600',
    type: 'Hydraulic excavator (backhoe)',
    netPowerKw: 2500, // rated engine power as printed by Liebherr
    operatingWeightKg: [633000, 633000],
    engine: '2 × Liebherr D9812 or Cummins, 2 500 kW',
    swingRpm: 3.7,
    fuelTankL: 14067,
    buckets: [ // Liebherr bucket table; maxT = capacity × the highest material density Liebherr allows for that bucket
      { id: 'hd375', label: 'HD 37.5 m³ (≤ 1.8 t/m³) — Liebherr standard', m3: 37.5, loadHeightM: 10.6, maxT: 67.5, digDepthM: 8.1, stickM: 5.0 },
      { id: 'gp39', label: 'GP 39.0 m³ (≤ 1.8 t/m³)', m3: 39.0, loadHeightM: 10.6, maxT: 70.2, digDepthM: 8.1, stickM: 5.0 },
      { id: 'hd40', label: 'HD 40.0 m³ (≤ 1.65 t/m³)', m3: 40.0, loadHeightM: 10.6, maxT: 66.0, digDepthM: 8.1, stickM: 5.0 },
      { id: 'xhd333', label: 'XHD 33.3 m³, rock (≤ 2.05 t/m³)', m3: 33.3, loadHeightM: 10.6, maxT: 68.3, digDepthM: 8.1, stickM: 5.0 },
    ],
    defaultBucket: 'hd375',
    cycleS: { A: 24, B: 27, C: 30, D: 35, E: 41 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    matching: 'Liebherr: 4 passes for a 240 t truck, 5 for a 300 t truck, 5 to 6 for a 330 t truck.',
    src: {
      specs: 'LIEB9600 — 633 000 kg; backhoe, 10.9 m boom, 5.0 m stick: max digging depth 8.1 m, max dumping height 10.6 m, reach 19.2 m; swing 0–3.7 rpm; fuel tank 14 067 L; bucket table with maximum material density per bucket',
      cycle: 'LIEBJOB — Liebherr job report, Curragh North (April 2021, 78 loads, 40 m³ bucket, sticky clay-rich overburden): average cycle 29.9 s for the R 9600',
      altitude: 'Not published — assumed no derate below 3000 m',
    },
    estimate: { cycle: 'A–E bracket the 29.9 s average that Liebherr measured at one mine (a maker report in clay-rich overburden, 40 m³ bucket).', altitude: true, payload: 'Payload per pass = bucket capacity × the maximum material density printed for the bucket.' },
  },
  {
    id: 'liebr9800fs', brand: 'Liebherr', cls: 'shovel', hydraulic: true,
    name: 'Liebherr R 9800 face shovel',
    type: 'Hydraulic face shovel',
    netPowerKw: 2984, // rated engine power as printed by Liebherr
    operatingWeightKg: [810000, 810000],
    engine: '2 × Cummins QSK60, 2 984 kW (2 × MTU 12V4000, 2 850 kW, or electric 3 400 kW optional)',
    swingRpm: null,
    fuelTankL: 19690,
    buckets: [ // Liebherr bucket table; maxT = capacity × the highest material density Liebherr allows for that bucket
      { id: 'hd42', label: 'HD 42.0 m³ (≤ 1.8 t/m³) — Liebherr standard', m3: 42.0, loadHeightM: 12.4, maxT: 75.6 },
      { id: 'hd40', label: 'HD 40.0 m³ (≤ 1.9 t/m³)', m3: 40.0, loadHeightM: 12.4, maxT: 76.0 },
      { id: 'hd44', label: 'HD 44.0 m³ (≤ 1.7 t/m³)', m3: 44.0, loadHeightM: 12.4, maxT: 74.8 },
      { id: 'xhd38', label: 'XHD 38.0 m³, rock (≤ 2.0 t/m³)', m3: 38.0, loadHeightM: 12.4, maxT: 76.0 },
    ],
    defaultBucket: 'hd42',
    cycleS: { A: 25, B: 28, C: 31, D: 36, E: 42 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    matching: 'Liebherr: designed to load 240, 290 and 360 t class trucks.',
    src: {
      specs: 'LIEB9800 — 810 000 kg; face shovel, 8.55 m boom, 5.45 m stick: max dumping height 12.4 m, max crowd length 5.4 m, reach at ground 16.0 m; fuel tank 19 690 L (LIEBJOB); bucket table with maximum material density per bucket',
      cycle: 'LIEBJOB — Liebherr job reports for the R 9800: as low as 28 s per pass (Kalimantan, 45 m³ backhoe) and under 30 s (48 m³ bucket); no average is published',
      altitude: 'Not published — assumed no derate below 3000 m',
    },
    estimate: { cycle: 'Liebherr prints only best cycle times for the R 9800 (28 to 30 s), no average: A–E bracket them, one second slower than the R 9600. The same values are used for the face shovel.', altitude: true, payload: 'Payload per pass = bucket capacity × the maximum material density printed for the bucket.' },
  },
  {
    id: 'liebr9600fs', brand: 'Liebherr', cls: 'shovel', hydraulic: true,
    name: 'Liebherr R 9600 face shovel',
    type: 'Hydraulic face shovel',
    netPowerKw: 2500, // rated engine power as printed by Liebherr
    operatingWeightKg: [645000, 645000],
    engine: '2 × Liebherr D9812 or Cummins, 2 500 kW',
    swingRpm: 3.7,
    fuelTankL: 14067,
    buckets: [ // Liebherr bucket table; maxT = capacity × the highest material density Liebherr allows for that bucket
      { id: 'hd37', label: 'HD 37.0 m³ (≤ 1.8 t/m³) — Liebherr standard', m3: 37.0, loadHeightM: 12.4, maxT: 66.6 },
      { id: 'gp385', label: 'GP 38.5 m³ (≤ 1.8 t/m³)', m3: 38.5, loadHeightM: 12.4, maxT: 69.3 },
      { id: 'hd39', label: 'HD 39.0 m³ (≤ 1.65 t/m³)', m3: 39.0, loadHeightM: 12.4, maxT: 64.3 },
      { id: 'xhd34', label: 'XHD 34.0 m³, rock (≤ 2.0 t/m³)', m3: 34.0, loadHeightM: 12.4, maxT: 68.0 },
    ],
    defaultBucket: 'hd37',
    cycleS: { A: 24, B: 27, C: 30, D: 35, E: 41 },
    altitude: [[0, 1], [3000, 1], [4600, 0.9]],
    fuelLoadFactor: 0.55,
    matching: 'Liebherr: 4 passes for a 240 t truck, 5 for a 300 t truck, 5 to 6 for a 330 t truck.',
    src: {
      specs: 'LIEB9600 — 645 000 kg; face shovel, 7.9 m boom, 5.1 m stick: max dumping height 12.4 m, max crowd length 4.8 m, reach at ground 15.9 m; swing 0–3.7 rpm; fuel tank 14 067 L; bucket table with maximum material density per bucket',
      cycle: 'LIEBJOB — Liebherr job report, Curragh North (April 2021, 78 loads, 40 m³ bucket, sticky clay-rich overburden): average cycle 29.9 s for the R 9600',
      altitude: 'Not published — assumed no derate below 3000 m',
    },
    estimate: { cycle: 'A–E bracket the 29.9 s average that Liebherr measured at one mine (a maker report in clay-rich overburden, 40 m³ bucket). The same values are used for the face shovel.', altitude: true, payload: 'Payload per pass = bucket capacity × the maximum material density printed for the bucket.' },
  },
];

// Materials — entered as density at the dig face + swell from dig face to truck.
// loose (in-truck) density = dig-face density / (1 + swell). For blasted rock the muck pile has already swollen,
// so dig-face density = loose density and swell = 0; bank (pre-blast) density is entered separately for BCM.
export const MATERIALS = [
  { id: 'blasted', name: 'Blasted Rock', digTm3: 2.30, swellPct: 0, bankTm3: 2.99, fill: 0.85, blasted: true, moisturePct: '', frostOn: false, src: 'Muck-pile density 2.3 t/m³ per user (already swollen by blasting, so no further swell into the truck). Solid rock before blast 2.99 t/m³ = 2.3 × 1.30 (30 % blast swell) — replace with site value. Fill factor: average blasted rock 75–90 % (CAT47 p.30-2 / MIME 333 Table 3.3).' },
  { id: 'overburden', name: 'Overburden', digTm3: 2.28, swellPct: 33, fill: 0.90, moisturePct: '', frostOn: false, src: 'CAT47 p.30-6 "Decomposed rock 50 % rock / 50 % earth": bank 2 280, loose 1 720 kg/m³ (swell 33 %).' },
  { id: 'soil', name: 'Soil', digTm3: 2.02, swellPct: 26, fill: 1.00, moisturePct: '', frostOn: false, src: 'CAT47 p.30-6 "Earth — wet excavated": bank 2 020, loose 1 600 kg/m³ (swell 26 %). Fill: moist loam 100–110 %.' },
  { id: 'till', name: 'Till (glacial)', digTm3: 2.10, swellPct: 30, fill: 0.90, moisturePct: 9.4, frostOn: true, moistureSrc: 'Moisture 9.4 % = mean of 6 site till samples, as-received water content 4.9–14.9 % (site lab data supplied by the user, 2026-11-30).', src: 'Glacial till in-situ 2.1 t/m³, swell 30 % (site planning value set by the user 2026-11-27 — estimate — not in CAT table; nearest "Clay & gravel"). Fill: "Soil, boulders, roots" 80–100 %. Verify with site tests.' },
  { id: 'rehandle', name: 'Rehandle (blasted rock)', digTm3: 2.30, swellPct: 0, bankTm3: 2.99, fill: 0.90, blasted: true, rehandle: true, moisturePct: '', frostOn: false, src: 'Blasted rock that has already been dumped once (stockpile / temporary dump) and is moved again: loose density 2.3 t/m³ per user, no further swell. Fill factor 0.9 (loosened, no digging out of the muck pile; Komatsu 15A-9 "well blasted rock" 0.90–0.95 for shovels) — estimate.' },
  { id: 'coal', name: 'Coal', digTm3: 1.30, swellPct: 35, fill: 0.90, moisturePct: '', frostOn: false, src: 'In-situ (bank) density 1.3 t/m³ per user (2026-11-30), close to SME Handbook Table 10.4-1 bituminous coal 1.25 t/m³; swell factor 1.35 and fillability 0.90 from the same table (Atkinson 1992).' },
];
export const looseOf = m => (+m.digTm3) / (1 + (+m.swellPct || 0) / 100);

// Road surfaces — rolling resistance (% of GMW, radial tyres) and rubber-tyre traction coefficient.
export const ROADS = [
  { id: 'hard', name: 'Very hard, smooth — stabilised, watered, maintained', rr: 1.7, traction: 0.65 },
  { id: 'firm', name: 'Firm, smooth dirt road, flexes slightly, regularly maintained', rr: 2.5, traction: 0.55 },
  { id: 'rut25', name: 'Dirt road, rutted, little maintenance, 25 mm tyre penetration', rr: 4.0, traction: 0.50 },
  { id: 'rut50', name: 'Dirt road, rutted, 50 mm tyre penetration', rr: 5.0, traction: 0.45 },
  { id: 'soft100', name: 'Rutted, soft, no maintenance, 100 mm penetration', rr: 8.0, traction: 0.40 },
  { id: 'loose', name: 'Loose sand or gravel', rr: 10.0, traction: 0.36 },
  { id: 'soft200', name: 'Rutted, soft, 200 mm penetration', rr: 14.0, traction: 0.40 },
  { id: 'mud', name: 'Very soft, muddy, rutted, 300 mm penetration', rr: 20.0, traction: 0.30 },
];
export const ROAD_SRC = 'Rolling resistance: CAT47 p.30-2 Typical Rolling Resistance Factors (radial tyres). Traction: CAT47 p.30-3 / MIME 333 Table 3.5.';

// Road surface condition modifies the base road: penalty = max(rr + rrAdd, rrMin) − rr; traction = min(μ × tractionMult, tractionMax).
// Grading then removes part of that penalty (see GRADING).
// effLoss = production lost because the road surface is hard to read (road edges, windrows and berms under snow, ruts in mud):
// more spacing and care at the loader, dump and corners. Planning estimates, removed by grading like the RR penalty.
export const SURFACES = [
  { id: 'dry', name: 'Dry', rrAdd: 0, rrMin: 0, tractionMult: 1, tractionMax: 1, note: '' },
  { id: 'wet', name: 'Wet', rrAdd: 1.5, rrMin: 0, tractionMult: 0.82, tractionMax: 1, note: 'Clay loam dry 0.55 → wet 0.45 (CAT47); wet muddy surface on firm base ≈ 4 % RR (Tannant 2001). +1.5 % RR is an estimate.' },
  { id: 'muddy', name: 'Muddy', rrAdd: 4.0, rrMin: 0, tractionMult: 0.7, tractionMax: 0.4, effLoss: 0.03, note: 'Mud on the running surface: RR +4 %, traction ≈ 0.35–0.45 (estimate from CAT47 rutted/soft rows and Tannant 2001).' },
  { id: 'packedsnow', name: 'Packed snow', rrAdd: 0, rrMin: 2.5, tractionMult: 1, tractionMax: 0.25, capKmh: 40, effLoss: 0.02, note: 'Packed snow RR 2.5 %; traction 0.20 (CAT) – 0.55 (Tannant). Speed cap 40 km/h (planning estimate — typical winter site rule).' },
  { id: 'loosesnow', name: 'Loose snow', rrAdd: 0, rrMin: 4.5, tractionMult: 1, tractionMax: 0.18, capKmh: 30, effLoss: 0.04, note: 'Loose snow RR 4.5 % (Caterpillar 1988, in Tannant 2001); traction 0.10–0.25. Speed cap 30 km/h (planning estimate).' },
  { id: 'ice', name: 'Ice', rrAdd: 0, rrMin: 0, tractionMult: 1, tractionMax: 0.12, capKmh: 25, effLoss: 0.03, note: 'Ice traction 0.12 (CAT47); wet ice 0.05–0.10 (Tannant). Speed cap 25 km/h (planning estimate).' },
  { id: 'thaw', name: 'Spring thaw / break-up', rrAdd: 3.0, rrMin: 0, tractionMult: 0.85, tractionMax: 0.45, effLoss: 0.02, note: 'Spring break-up is a leading cause of road failure in Canadian mines (Tannant 2001). +3 % RR is an estimate.' },
];

// Grader maintenance programs. Graders do all of the road work, snow included (no plow trucks); on hills and corners a scraper
// spreads crushed rock for traction. Planning estimates cross-checked with Tannant & Regensburg (2001), CAT Handbook Ed.47 and
// Thompson (SME Handbook 2011, §10.6):
// keep = share of the wet / mud / break-up penalty (RR, traction, surface efficiency) that remains;
// rrExtra = RR added by ruts and spillage building up between bladings (CAT: regularly maintained 2.5 % vs little maintenance 4 %);
// snowClear = share of the snow penalty removed (RR, traction, surface efficiency and the snow speed cap; ice gets half of it); intervalH = hours between two bladings of the whole haul road that the program needs ('shift' = once per shift).
// With a grader fleet entered, a fleet that cannot keep up runs the best lower program fully plus part of the step up (effGrading).
export const GRADING = [
  { id: 'none', name: 'No grader', keep: 1.0, rrExtra: 1.0, snowClear: 0, intervalH: 0, note: 'Ruts, spillage and windrows build up (+1 % RR). Snow stays on the road and is packed by the trucks.' },
  { id: 'shift', name: 'Graded once per shift', keep: 0.7, rrExtra: 0.3, snowClear: 0.3, intervalH: 'shift', note: 'Spillage builds up between passes (Tannant 2001). Snow that falls during the shift is packed before the next pass: about 30 % of the snow / mud penalty removed on average.' },
  { id: 'twice', name: 'Graded twice per shift', keep: 0.55, rrExtra: 0.15, snowClear: 0.45, intervalH: 'half', note: 'About 45 % of the snow / mud penalty removed on average.' },
  { id: 'dedicated', name: 'Dedicated grader on the haul road', keep: 0.4, rrExtra: 0, snowClear: 0.6, intervalH: 4, note: 'Continuous clean-up of snow, mud and spillage, whole road about every 4 h.' },
  { id: 'plow', name: 'Graders clear snow as it falls', keep: 0.4, rrExtra: 0, snowClear: 0.85, intervalH: 3, note: 'Graders blade the snow off during snowfall (whole road every 3 h) before trucks pack it. Most of the snow penalty and speed cap removed; ice only partly (blading does not remove ice).' },
  { id: 'plow2', name: 'Full winter program (graders every 2 h)', keep: 0.3, rrExtra: 0, snowClear: 0.95, intervalH: 2, note: 'Road kept close to bare through snowfall (whole road every 2 h): only a small residual snow penalty.' },
];
// Motor graders for haul-road maintenance — CAT Performance Handbook Ed.47 p.11-17/11-18 (Global versions 14M3, 16M3, 18M3, 24M)
// and p.11-19 travel speeds. Blade = standard moldboard length (the model number is the blade length in feet).
export const GRADERS = [
  { id: 'cat14m', name: 'CAT 14M', brand: 'CAT', cls: 'grader', type: 'Motor grader', model: '14M3', bladeM: 4.267, bladeHm: 0.585, netKw: 178, vhpKw: '178–213', weightKg: 25968, engine: 'C13 ACERT', tyres: '20.5R25', widthM: 3.05, lengthM: 9.677, wheelbaseM: 6.616, turnM: 7.9, topKmh: 50.5, gearsF: [4.4, 5.9, 8.6, 11.8, 18.4, 24.9, 34.3, 49.9], fuelL: 416, note: '14 ft (4.27 m) moldboard' },
  { id: 'cat16m', name: 'CAT 16M', brand: 'CAT', cls: 'grader', type: 'Motor grader', model: '16M3', bladeM: 4.877, bladeHm: 0.787, netKw: 216, vhpKw: '216–259', weightKg: 32411, engine: 'C13 ACERT', tyres: '23.5R25', widthM: 3.411, lengthM: 10.593, wheelbaseM: 7.365, turnM: 9.3, topKmh: 51.7, gearsF: [4.5, 6.1, 8.9, 12.3, 19.0, 25.8, 35.5, 51.7], fuelL: 496, note: '16 ft (4.88 m) moldboard' },
  { id: 'cat18m', name: 'CAT 18M', brand: 'CAT', cls: 'grader', type: 'Motor grader', model: '18M3', bladeM: 5.511, bladeHm: 0.787, netKw: 227, vhpKw: '227–266', weightKg: 32794, engine: 'C13 ACERT', tyres: '23.5R25', widthM: 3.411, lengthM: 10.593, wheelbaseM: 7.365, turnM: 9.3, topKmh: 51.7, gearsF: [4.5, 6.1, 8.9, 12.3, 19.0, 25.8, 35.5, 51.7], fuelL: 496, note: '18 ft (5.51 m) moldboard' },
  { id: 'cat24m', name: 'CAT 24M', brand: 'CAT', cls: 'grader', type: 'Motor grader', model: '24M', bladeM: 7.315, bladeHm: 1.025, netKw: 397, vhpKw: '397', weightKg: 62726, engine: 'C18 ACERT', tyres: '29.5R29', widthM: 4.28, lengthM: 14.194, wheelbaseM: 10.278, turnM: 12.4, topKmh: 43.4, gearsF: [3.7, 5.7, 9.7, 15.1, 28.0, 43.4], fuelL: 1326, note: '24 ft (7.32 m) moldboard; weight includes ripper' },
];
export const GRADER_SRC = 'CAT Performance Handbook Ed.47 p.11-17/11-18 Motor Graders — Specifications, Global versions (14M3, 16M3, 18M3, 24M), and p.11-19 Travel speeds at maximum rpm with standard tyres. Width = overall width at top of front tyres; weight = operating weight, standard configuration.';
// Blading assumptions (planning values): Thompson (SME Handbook 2011, Fig. 10.6-17) — routine blading at 8 km/h, typical
// 0.75 km of road maintained per grader operating hour; CAT Handbook grader production: effective blade = blade × cos(blade
// angle) − 0.6 m overlap. Road width: Thompson Table 10.6-1, two lanes = 3.5 × width of the widest truck.
export const GRADER_ASSUME = { speedKmh: 8, eff: 0.8, angleDeg: 30, overlapM: 0.6, availability: 0.85, laneFactor: 3.5, tkmPerGrader: 45000 };
// Grader effect after a grader shortage: the fleet fully runs a lower program (base) and c (0–1) of the step up to the chosen one.
// Crushed rock spread by a scraper (separate from the graders, so it works whatever the grader count): on packed snow and ice it
// removes a further share of the traction penalty and raises the speed cap. Tannant (2001): fine, uniform crushed gravel gives
// winter traction. Planning estimates.
export const CRUSHED_ROCK = { tractionClear: 0.3, capMult: 1.1, surfaces: ['packedsnow', 'ice'] };
export function effGrading(g, coverage = 1, base = GRADING[0]) {
  const c = Math.max(0, Math.min(1, coverage ?? 1)), n = base || GRADING[0];
  if (!g || c >= 1) return g;
  const mix = k => n[k] + c * ((g[k] ?? n[k]) - n[k]);
  return { ...g, keep: mix('keep'), rrExtra: mix('rrExtra'), snowClear: mix('snowClear'), coverage: c };
}

// Weather = sky & visibility. Speed cap applies to the whole haul; efficiency multiplies production once.
export const SKY = [
  { id: 'clear', name: 'Clear', capKmh: 0, eff: 1.0, surface: 'dry', note: '' },
  { id: 'overcast', name: 'Overcast', capKmh: 0, eff: 1.0, surface: null, note: '' },
  { id: 'rain', name: 'Rain', capKmh: 45, eff: 0.97, surface: 'wet', note: 'Reduced visibility and wiper use; usually wets the road.' },
  { id: 'snowing', name: 'Snowing', capKmh: 35, eff: 0.92, surface: 'loosesnow', note: 'Falling snow cuts visibility; usually loose snow on the road.' },
  { id: 'fog', name: 'Fog', capKmh: 25, eff: 0.85, surface: null, note: 'Visibility below ~100 m: trucks slow right down and spacing increases.' },
];
export const VIS_SRC = 'Weather, dust and darkness factors are planning estimates (no OEM data). Edit them under Detailed → Operations → Advanced assumptions if your site has time-study data.';

// Monthly mean air temperature (°C) at the Fording River operation (EC Climate Normals 1981–2010, Fording River Cominco, 1,585 m).
// Used as the default temperature for the work date.
export const MONTHLY_TEMP_C = [-9.9, -8.2, -3.5, 1.1, 5.5, 9.7, 12.6, 12.1, 7.5, 1.8, -6.2, -11.3];

// Monthly climate at the Fording River operation (Environment Canada station FORDING RIVER COMINCO, climate ID 1152899,
// 50°08'55" N 114°51'18" W, 1,585 m). Each value is [P10, P50, P90] over the years of daily records 1970–2007
// (33–38 complete years per month): tmean = mean daily temperature °C; pr02 / pr5 = days with precipitation ≥ 0.2 / 5 mm;
// sn02 = days with snowfall ≥ 0.2 cm; sn5 = snow days that belong to a snowstorm of ≥ 5 cm in total (consecutive snow days added
// up, so a 3-day storm of 3 cm/day counts as 3 heavy days — user 2026-11-27: single-day ≥ 5 cm under-counts storms on site);
// txle0 = days with max temperature ≤ 0 °C; sog1 = days with ≥ 1 cm snow on the ground;
// fog = dense-fog days at the mine (fog only, snow excluded) — site values from the user 2026-12-02: Sep–Nov from site shift
// reports, other months estimated by the user; P50 = that value, P10/P90 = ×0.5 / ×1.5 (estimate). Replaced the Cranbrook A
// airport default (≥ 3 h < 1 km, 1985–2012: ~0 days, far too low for a mountain mine).
// Computed from the EC daily data by Claude (2026-11-27); normals (1981–2010) are in CLIMATE.normals for reference.
export const CLIMATE = {
  id: 'fording', name: 'Fording River (EC Fording River Cominco, 1,585 m)', elevM: 1585, lat: 50.149, lon: -114.855,
  src: 'Environment and Climate Change Canada — station FORDING RIVER COMINCO (climate ID 1152899): daily data 1970–2007 (P10/P50/P90 per month) and Canadian Climate Normals 1981–2010.',
  months: [
    { tmean: [-14.7, -10.6, -6.7], pr02: [8, 11.5, 18], pr5: [1, 3, 7], sn02: [8, 11, 18], sn5: [3, 8, 12.3], txle0: [19.4, 25.5, 30], sog1: [21.7, 31, 31], fog: [2, 4, 6] },
    { tmean: [-12.2, -7.5, -4.6], pr02: [5.2, 9, 13], pr5: [1, 3, 5], sn02: [5, 9, 13], sn5: [2.4, 6, 13], txle0: [13, 19, 24], sog1: [22.4, 28, 28.8], fog: [1, 3, 5] },
    { tmean: [-6.8, -3.9, -1.4], pr02: [6.4, 11, 16.2], pr5: [1, 4, 6], sn02: [6, 9, 15], sn5: [2, 5, 11], txle0: [4.4, 13, 22.6], sog1: [8.3, 24.2, 31], fog: [1, 2, 3] },
    { tmean: [-1.2, 1.2, 2.7], pr02: [6, 10, 12.8], pr5: [1, 3, 5], sn02: [4, 6, 9], sn5: [0.2, 5, 6.8], txle0: [0, 4, 7.8], sog1: [2.8, 6.3, 11.5], fog: [0, 1, 2] },
    { tmean: [3.6, 6, 7.2], pr02: [4.7, 12, 15.3], pr5: [1.7, 4, 7.3], sn02: [0.7, 3, 6.3], sn5: [0, 1, 3.3], txle0: [0, 0, 1.3], sog1: [0.8, 2, 6.2], fog: [0, 0, 0] },
    { tmean: [8.4, 9.8, 11.8], pr02: [9, 14, 19.2], pr5: [2.4, 5, 8], sn02: [0, 0, 2.2], sn5: [0, 0, 1], txle0: [0, 0, 0], sog1: [0, 0, 0], fog: [0, 0, 0] },
    { tmean: [10.7, 13.2, 15.6], pr02: [5.4, 10, 17.2], pr5: [1, 3, 7.6], sn02: [0, 0, 0], sn5: [0, 0, 0], txle0: [0, 0, 0], sog1: [0, 0, 0], fog: [0, 0, 0] },
    { tmean: [10.2, 12.1, 14.5], pr02: [3, 9, 16.6], pr5: [1, 3, 6], sn02: [0, 0, 0], sn5: [0, 0, 0], txle0: [0, 0, 0], sog1: [0, 0, 0], fog: [0, 0, 0] },
    { tmean: [4.9, 7.6, 9.7], pr02: [5, 9, 15], pr5: [1, 3, 6], sn02: [0, 1, 4], sn5: [0, 0, 2.4], txle0: [0, 0, 1.6], sog1: [0, 0, 2.1], fog: [1, 3, 5] },
    { tmean: [0, 2.1, 3.5], pr02: [5.4, 9, 13.2], pr5: [1, 2, 5.6], sn02: [2, 4, 8], sn5: [0, 2, 5.5], txle0: [0, 2, 7.6], sog1: [1, 4.1, 10.2], fog: [1, 3, 5] },
    { tmean: [-9, -5.5, -3], pr02: [5.3, 11, 16], pr5: [1, 3, 7.6], sn02: [4.4, 10, 16], sn5: [1.4, 6, 14], txle0: [10, 20, 25.6], sog1: [11.8, 24.8, 30], fog: [3, 6, 9] },
    { tmean: [-15.6, -10.7, -7.5], pr02: [8, 11, 16.6], pr5: [1, 3, 10.6], sn02: [7, 11, 15.6], sn5: [2.2, 9, 14.6], txle0: [22.8, 28, 31], sog1: [27, 31, 31], fog: [2, 5, 8] },
  ],
  // 1981–2010 normals: daily mean °C, rain mm, snow cm, precip mm
  normals: { tmean: [-9.9, -8.2, -3.5, 1.1, 5.5, 9.7, 12.6, 12.1, 7.5, 1.8, -6.2, -11.3], rainMm: [3.7, 3.1, 7.1, 14.4, 40.0, 82.1, 58.0, 46.5, 40.6, 22.6, 17.1, 4.6],
    snowCm: [41.7, 30.8, 37.6, 29.4, 19.1, 3.7, 0.1, 0.6, 7.9, 17.9, 43.8, 44.7], precipMm: [45.5, 33.9, 44.8, 43.8, 59.1, 85.7, 58.1, 47.1, 48.5, 40.5, 60.9, 49.2] },
};


// Digging face setup (where the excavator stands relative to the truck).
// Cycle-time factor from the Komatsu Performance Handbook "Conversion factor for excavator" (KOM p.15A-10):
// rows = digging depth / specified max digging depth, columns = dumping condition.
// The CAT job-condition cycle times used as the base correspond to the Komatsu 1.0 cell (CAT C: depth to 50 %, swing to 60°,
// large dump target), so the Komatsu factor is applied as a ratio to that cell.
export const KOM_CYCLE_FACTOR = {
  rows: [{ id: 'lt40', name: 'Below 40 %', max: 0.40 }, { id: '40to75', name: '40–75 %', max: 0.75 }, { id: 'gt75', name: 'Over 75 %', max: Infinity }],
  cols: [{ id: 'easy', name: 'Easy (dump onto spoil pile)' }, { id: 'normal', name: 'Normal (large dump target)' }, { id: 'rather', name: 'Rather difficult (small dump target)' }, { id: 'difficult', name: 'Difficult (small target, maximum dumping reach)' }],
  f: { lt40: [0.7, 0.9, 1.1, 1.4], '40to75': [0.8, 1.0, 1.3, 1.6], gt75: [0.9, 1.1, 1.5, 1.8] },
  src: 'Komatsu Performance Handbook (MIME 333 copy) p.15A-10 "Conversion factor for excavator"; also reproduced in Molaei, Geimer & Kolu (2023), EC3 Heraklion, Table 4.',
};
// How trucks are positioned at the excavator. Single side: the excavator waits while each truck backs in (spot),
// so spot is loader busy time (MIME 333 Ch.3 "shovel loading time" = spot + load). Double side: the next truck spots on
// the other side while the current one is loaded, so the loader is busy only for the load (Burt & Caccetta 2007/2008).
export const LOADING_SIDES = [
  { id: 'single', name: 'Single side (excavator waits while each truck spots)', short: 'single-side', note: 'Trucks are loaded on one side only: the excavator waits while each truck turns and backs in, so the spot time counts as excavator time in the match factor and excavator capacity (MIME 333 "shovel loading time" = spot + load).' },
  { id: 'double', name: 'Double side (next truck spots while one is loaded)', short: 'double-side', note: 'Trucks are loaded on both sides: the next truck spots while the current one is loaded, but about half of the exchange time is still lost (swinging to the other side, the first pass, clean-up). SME Handbook 2011: truck-exchange factor 0.8 single side vs 0.9 double side; two-sided loading gains 5–10 % in practice. Needs a face at least ~80 m wide.' },
];

// Swing angle → loading-tool production (P&H Mining Equipment 2006, in SME Mining Engineering Handbook 2011, Table 10.3-2).
// Cycle multiplier = production at the job condition's reference swing ÷ production at the actual swing.
export const SWING_PROD = [[45, 1.26], [50, 1.16], [60, 1.07], [70, 1.00], [100, 0.88], [130, 0.77], [180, 0.70]];
export const JOB_SWING_REF = { A: 45, B: 60, C: 90, D: 120, E: 150 };

// Brand and class for filters and pickers (filled in for models that do not set them)
export const TRUCK_CLASSES = [{ id: 'rigid', name: 'Rigid body trucks' }, { id: 'adt', name: 'Articulated trucks (ADT)' }];
// rope shovel = dipper with struck volume and a door; a hydraulic face shovel shares the class but has a heaped bucket
export const isRope = m => !!m && m.cls === 'shovel' && !m.hydraulic;
export const LOADER_CLASSES = [{ id: 'backhoe', name: 'Hydraulic excavators (backhoe)' }, { id: 'shovel', name: 'Shovels (rope / face shovel)' }];
const brandFromName = n => (/^CAT\b/i.test(n) ? 'CAT' : /deere/i.test(n) ? 'John Deere' : /volvo/i.test(n) ? 'Volvo' : /komatsu/i.test(n) ? 'Komatsu' : /^P&H/.test(n) ? 'P&H' : /hitachi/i.test(n) ? 'Hitachi' : /liebherr/i.test(n) ? 'Liebherr' : 'Other');
TRUCKS.forEach(t => { t.brand = t.brand || brandFromName(t.name); t.cls = t.cls || (/articulated/i.test(t.type) ? 'adt' : 'rigid'); });
LOADERS.forEach(l => { l.brand = l.brand || brandFromName(l.name); l.cls = l.cls || (/shovel/i.test(l.type) ? 'shovel' : 'backhoe'); });
// Picker / list order (user 2026-12-02): by brand A–Z, then biggest first (operating weight / GMW).
const bySize = size => (a, b) => a.brand.localeCompare(b.brand) || size(b) - size(a);
// Excavators: operating weight to the nearest tonne, ties by net power (ZX490 above ZX470); shovels: largest dipper.
LOADERS.sort(bySize(l => l.cls === 'shovel' ? Math.max(...l.buckets.map(b => b.m3))
  : Math.round((l.operatingWeightKg ? l.operatingWeightKg[0] : 0) / 1000) * 1000 + (l.netPowerKw || 0)));
TRUCKS.sort(bySize(t => t.gmwKg || t.netPowerKw || 0));
export const SETUPS = [
  { id: 'bench', name: 'On a bench above the truck (top loading)', short: 'On bench', swingDeg: 60, dumpCol: 'normal',
    note: 'Excavator digs the face below its tracks (digging depth ≈ bench height) and dumps down into a truck on the lower level: low lift, good view of the body, short swing. Bench ≈ truck rail height and not higher than the stick length (CAT; Terex O&K). Komatsu 3A-131: for backhoes the bench should not exceed the dump-body height for efficient loading.' },
  { id: 'floor', name: 'On the floor, same level as the truck', short: 'On floor', swingDeg: 110, dumpCol: 'rather',
    note: 'Excavator digs material above its tracks and must lift every bucket over the side of a truck standing at the same level. Komatsu 3A-131: "requires a larger swing angle, cycle time is longer. Also, fuel consumption increases due to higher lift." Litvin & Litvin (2020): same-level loading is less productive than loading a truck below the excavator.' },
  { id: 'face', name: 'Shovel on the pit floor, digging the face in front', short: 'Face shovel', swingDeg: 90, forCls: 'shovel',
    note: 'A rope or face shovel stands on the pit floor and digs the face above its tracks; trucks spot beside it at the same level and the dipper dumps from above (dump height with the door open). Its published cycle already covers this way of working, so no setup factor is applied.' },
];
export const setupsFor = model => SETUPS.filter(s => (s.forCls || 'backhoe') === ((model && model.cls) || 'backhoe'));

// Machine condition presets (age / reliability). All values are planning estimates — edit per site data.
export const CONDITIONS = [
  { id: 'new', name: 'New', availability: 0.92, powerFactor: 1.00, cycleMult: 1.00 },
  { id: 'good', name: 'Good', availability: 0.88, powerFactor: 0.97, cycleMult: 1.03 },
  { id: 'average', name: 'Average', availability: 0.83, powerFactor: 0.94, cycleMult: 1.07 },
  { id: 'worn', name: 'Worn', availability: 0.75, powerFactor: 0.90, cycleMult: 1.12 },
];

export const JOB_CONDITIONS = [
  { id: 'A', name: 'A — Excellent: easy digging, swing < 30°, no obstructions' },
  { id: 'B', name: 'B — Above average: packed earth / dry clay, swing to 60°' },
  { id: 'C', name: 'C — Average: hard packed soil, ≤ 50 % rock, swing to 90°' },
  { id: 'D', name: 'D — Below average: shot rock / tough soil ≤ 75 % rock, swing to 120°' },
  { id: 'E', name: 'E — Severe: sandstone, caliche, hard frost, swing > 120°' },
];

// Generate curves that OEMs do not publish (JD 460 P-Tier), using the method fitted on CAT 745C.
export function buildGeneratedCurves() {
  for (const t of TRUCKS) {
    if (!t.rimpull) {
      const eta = 0.83;
      const fmax = 0.59 * t.gmwKg / 1000; // tonnes-force at stall
      const speeds = [0, 2, 4, 6, 8, 11, 16, 23, 32, 45, t.topSpeedKmh];
      t.rimpull = speeds.map(v => {
        if (v === 0) return [0, +fmax.toFixed(1)];
        const fkN = eta * t.netPowerKw / (v / 3.6);
        return [v, +Math.min(fmax, fkN / 9.81).toFixed(2)];
      });
    }
    if (!t.retarder) {
      const pret = t.retarderKw || 550; // kW continuous
      const cap = t.retarderCapT === 'stall' ? 0.59 * t.gmwKg / 1000 : (t.retarderCapT || 30);
      t.retarder = t.gearSpeedsKmh.map(v => [v, +Math.min(cap, pret / (v / 3.6) / 9.81).toFixed(2)]);
    }
  }
}
buildGeneratedCurves();
