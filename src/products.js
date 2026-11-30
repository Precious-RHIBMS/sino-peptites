/**
 * Local Product Catalog & Storefront Configuration
 * Runs completely client-side with zero backend dependencies.
 */

export const STORE_CONFIG = {
  brandName: 'sino_pepts',
  tagline: 'HPLC-Verified Research Peptides & Analytical Lab Solutions',
  shippingFee: 12.0,
  freeShippingThreshold: 150.0,
  currency: 'USD',
  contact: {
    email: 'care@sinopepts.com',
    phone: '+1 (503) 555-0194',
    address: '418 NW Flanders St, Suite 300, Portland, OR 97209',
    hours: 'Mon–Fri · 08:00–18:00 PST',
  },
};

const CATEGORY_DEFINITIONS = [
  {
    id: 'other-peptides',
    name: 'Other Peptides',
    description: 'Lyophilized peptides, coenzymes, and lipotropic research vials.',
    image: '/assets/products/tesamorelin.png',
    imageBg: 'light',
  },
  {
    id: 'lab-peptide',
    name: 'Lab Peptide',
    description: 'High-purity (>99%) standardized research peptide formulations.',
    image: '/assets/products/retatrutide.png',
    imageBg: 'dark',
  },
  {
    id: 'peptides',
    name: 'Peptides',
    description: 'Targeted sequence-verified peptides for tissue, growth, and cellular research.',
    image: '/assets/products/kpv_10mg.png',
    imageBg: 'light',
  },
  {
    id: 'bacteriostatic-water',
    name: 'Bacteriostatic Water',
    description: 'Sterile USP-grade reconstitution diluent with 0.9% benzyl alcohol.',
    image: '/assets/products/bacteriostatic_water.png',
    imageBg: 'light',
  },
  {
    id: 'metabolic-support',
    name: 'Metabolic Support',
    description: 'Clinically studied GLP-1 and lipid-metabolism research formulations.',
    image: '/assets/products/orlistat.png',
    imageBg: 'light',
  },
  {
    id: 'recovery-peptides',
    name: 'Recovery Peptides',
    description: 'Bioactive amino complexes, collagen, and cellular recovery formulations.',
    image: '/assets/products/hydrolyzed_whey.png',
    imageBg: 'dark',
  },
  {
    id: 'dermal-fillers',
    name: 'Dermal Fillers',
    description: 'Aesthetic hyaluronic acid gels, mesotherapy ampoules, and neuromodulators.',
    image: '/assets/products/juvederm_ultra.png',
    imageBg: 'light',
  },
  {
    id: 'orals',
    name: 'Orals',
    description: 'Standardized research tablets and oral metabolic compounds.',
    image: '/assets/products/anavar_20mg.png',
    imageBg: 'light',
  },
];

/**
 * Sample Batch Certificates of Analysis for the Certificates section & inspection modal.
 */
export const CERTIFICATES = [
  {
    id: 'COA-2611-A',
    title: 'RP-HPLC Peptide Purity Assay',
    batchCode: 'LOT #SP-2611-04',
    standard: 'ISO/IEC 17025 Accredited Lab',
    result: '99.4% Active Purity · Pass',
    testedDate: 'November 12, 2026',
    summary:
      'Reversed-phase high-performance liquid chromatography confirming >99% primary sequence integrity and absence of truncated synthesis fragments.',
    metrics: [
      { label: 'Main Peak Area (HPLC)', value: '99.42%' },
      { label: 'Trifluoroacetate Counter-Ion', value: '<0.8% w/w' },
      { label: 'Appearance', value: 'White Lyophilized Cake' },
    ],
  },
  {
    id: 'COA-2611-B',
    title: 'LC-MS Molecular Weight & Identity',
    batchCode: 'LOT #SP-2611-09',
    standard: 'ESI-TOF Mass Spectrometry',
    result: 'Exact Mass Confirmed · Pass',
    testedDate: 'November 14, 2026',
    summary:
      'Electrospray ionization time-of-flight mass spectrometry verifying exact monoisotopic molecular weight and amino acid sequence fidelity.',
    metrics: [
      { label: 'Mass Accuracy Delta', value: '<1.2 ppm' },
      { label: 'Heavy Metals (ICP-MS)', value: '<0.005 ppm' },
      { label: 'Moisture (Karl Fischer)', value: '2.1%' },
    ],
  },
  {
    id: 'COA-2611-C',
    title: 'Endotoxin & Sterility Screening',
    batchCode: 'LOT #SP-2610-18',
    standard: 'USP <85> LAL Chromogenic',
    result: '<0.05 EU/mg · Pass',
    testedDate: 'October 29, 2026',
    summary:
      'Kinetic chromogenic Limulus Amebocyte Lysate testing and membrane filtration sterility verification on lyophilized vials and bacteriostatic water.',
    metrics: [
      { label: 'Bacterial Endotoxins', value: '<0.05 EU/mg' },
      { label: 'Total Aerobic Microbial Count', value: '0 CFU/vial' },
      { label: 'Container Closure Integrity', value: 'Vacuum Sealed Pass' },
    ],
  },
  {
    id: 'COA-2611-D',
    title: 'Cold-Chain & Vial Stability Panel',
    batchCode: 'LOT #SP-2611-02',
    standard: 'ICH Q1A Thermal Stability',
    result: '100% Assay Retention · Pass',
    testedDate: 'November 08, 2026',
    summary:
      'Accelerated thermal cycling verification confirming lyophilized peptide stability across domestic and international transit windows.',
    metrics: [
      { label: 'Active Potency Retention', value: '99.1% at 30 Days' },
      { label: 'Reconstitution Clarity', value: 'Clear, Particulate-Free' },
      { label: 'pH After Reconstitution', value: '6.8 – 7.2' },
    ],
  },
];

/**
 * Complete product catalog from the provided reference catalog.
 */
export const PRODUCTS = [
  {
    id: 'prod-tesamorelin-10mg',
    sku: 'SP-PEP-101',
    name: 'Tesamorelin 10mg',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/tesamorelin.png',
    imageBg: 'light',
    purityNote: '99% Purity · Research Use Only',
    shortDescription:
      'Stabilized 44-amino-acid GHRH analog lyophilized peptide supplied in sealed 10mg glass vials.',
    description:
      'Tesamorelin 10mg is synthesized via solid-phase peptide synthesis and purified by preparative HPLC to >=99% purity. Supplied as a sterile lyophilized powder in crimp-sealed borosilicate vials for laboratory research.',
    specs: [
      { label: 'Purity (HPLC)', value: '>= 99.0%' },
      { label: 'Vial Content', value: '10 mg Lyophilized Powder' },
      { label: 'Storage', value: '-20°C Long-Term / 2–8°C Short-Term' },
    ],
    variants: [
      { id: 'tesa-1x10', label: '1 × 10mg Vial', price: 60.0, stock: 28 },
      { id: 'tesa-3x10', label: '3 × 10mg Vials', price: 168.0, stock: 14 },
      { id: 'tesa-6x10', label: '6 × 10mg Kit', price: 320.0, stock: 7 },
    ],
  },
  {
    id: 'prod-nad-plus',
    sku: 'SP-NAD-102',
    name: 'NAD+',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/nad_plus.png',
    imageBg: 'light',
    purityNote: '500mg · 80 Sprays / 10ml',
    shortDescription:
      'Nicotinamide Adenine Dinucleotide 500mg metered nasal spray formulation (10ml / 80 sprays).',
    description:
      'Standardized 500mg NAD+ coenzyme solution housed in a metered 10ml nasal atomizer delivering 80 calibrated sprays per bottle. Batch-verified for coenzyme stability and purity.',
    specs: [
      { label: 'Concentration', value: '500 mg per 10 ml Bottle' },
      { label: 'Metered Output', value: '80 Calibrated Sprays' },
      { label: 'Purity Assay', value: '99.2% HPLC Verified' },
    ],
    variants: [
      { id: 'nad-1x500', label: '1 Bottle (500mg / 10ml)', price: 50.0, stock: 34 },
      { id: 'nad-2x500', label: '2 Bottles (1000mg Total)', price: 92.0, stock: 19 },
      { id: 'nad-3x500', label: '3 Bottles (1500mg Total)', price: 130.0, stock: 11 },
    ],
  },
  {
    id: 'prod-lipo-b-10ml',
    sku: 'SP-LIP-103',
    name: 'LIPO-B 10ml',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/lipo_b.png',
    imageBg: 'light',
    purityNote: '99% Purity · Research Use Only',
    shortDescription:
      'Lipotropic MIC & B-complex sterile 10ml multi-dose research solution.',
    description:
      'LIPO-B 10ml combines methionine, inositol, choline, and cyanocobalamin in a sterile, nitrogen-flushed 10ml septum vial engineered for metabolic pathway assays.',
    specs: [
      { label: 'Volume', value: '10 ml Sterile Vial' },
      { label: 'Purity', value: '99% Analytical Grade' },
      { label: 'Filtration', value: '0.22 Micron Sterile Filtered' },
    ],
    variants: [
      { id: 'lipob-1x10', label: '1 × 10ml Vial', price: 70.0, stock: 22 },
      { id: 'lipob-2x10', label: '2 × 10ml Vials', price: 120.0, stock: 12 },
    ],
  },
  {
    id: 'prod-selank',
    sku: 'SP-SLK-104',
    name: 'Selank',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/selank.png',
    imageBg: 'light',
    purityNote: '10mg · Professional Peptide Series',
    shortDescription:
      'Synthetic tuftsin-analog heptapeptide (10mg) verified for neurochemical research.',
    description:
      'Selank 10mg is a stabilized synthetic heptapeptide supplied in protective pharmaceutical-grade carton packaging with tamper-evident lot labeling and full COA documentation.',
    specs: [
      { label: 'Amount', value: '10 mg per Vial' },
      { label: 'Sequence Purity', value: '>= 98.8% RP-HPLC' },
      { label: 'Packaging', value: 'Tamper-Sealed Boxed Vial' },
    ],
    variants: [
      { id: 'selank-1x10', label: '1 × 10mg Vial', price: 50.0, stock: 26 },
      { id: 'selank-2x10', label: '2 × 10mg Vials', price: 80.0, stock: 15 },
    ],
  },
  {
    id: 'prod-retatrutide',
    sku: 'SP-RET-201',
    name: 'RETATRUTIDE',
    categoryId: 'lab-peptide',
    categoryName: 'Lab Peptide',
    image: '/assets/products/retatrutide.png',
    imageBg: 'dark',
    purityNote: 'Purity Exceeds 99% · Research Only',
    shortDescription:
      'Triple-agonist GLP-1/GIP/Glucagon receptor research peptide exceeding 99% purity.',
    description:
      'RETATRUTIDE is a multi-receptor agonist peptide manufactured to stringent analytical specifications (>99% purity by HPLC/MS). Available from single 5mg vials up to multi-vial laboratory kits.',
    specs: [
      { label: 'Purity', value: '> 99.0% (HPLC & Mass Spec)' },
      { label: 'Form', value: 'Lyophilized White Powder' },
      { label: 'Usage', value: 'For Research Purposes Only' },
    ],
    variants: [
      { id: 'ret-5mg', label: '5mg Single Vial', price: 60.0, stock: 30 },
      { id: 'ret-10mg', label: '10mg Single Vial', price: 115.0, stock: 18 },
      { id: 'ret-kit', label: '5 × 10mg Research Kit', price: 325.0, stock: 6 },
    ],
  },
  {
    id: 'prod-semaglutide',
    sku: 'SP-SEM-202',
    name: 'SEMAGLUTIDE',
    categoryId: 'lab-peptide',
    categoryName: 'Lab Peptide',
    image: '/assets/products/semaglutide.png',
    imageBg: 'dark',
    purityNote: 'Purity Exceeds 99% · Research Only',
    shortDescription:
      'GLP-1 receptor agonist research peptide (5mg) verified to exceed 99% purity.',
    description:
      'SEMAGLUTIDE is supplied in vacuum-sealed sterile vials with verified sequence identity and >=99% purity by reversed-phase HPLC and ESI-TOF mass spectrometry.',
    specs: [
      { label: 'Purity', value: '> 99.0% Verified' },
      { label: 'Vial Strength', value: '5 mg Lyophilized' },
      { label: 'Endotoxin', value: '< 0.05 EU/mg' },
    ],
    variants: [
      { id: 'sem-5mg', label: '5mg Single Vial', price: 40.0, stock: 35 },
      { id: 'sem-10mg', label: '2 × 5mg Vials (10mg)', price: 72.0, stock: 21 },
      { id: 'sem-15mg', label: '3 × 5mg Vials (15mg)', price: 100.0, stock: 12 },
    ],
  },
  {
    id: 'prod-b12',
    sku: 'SP-B12-203',
    name: 'B12',
    categoryId: 'lab-peptide',
    categoryName: 'Lab Peptide',
    image: '/assets/products/b12.png',
    imageBg: 'light',
    purityNote: '10mg · Purity Exceeds 99%',
    shortDescription:
      'High-purity Cobalamin 10mg research vial verified for >99% analytical purity.',
    description:
      'Laboratory-grade B12 (10mg) formulated for cellular coenzyme and hematologic pathway research. Packaged in light-shielded crimp vials with batch COA included.',
    specs: [
      { label: 'Purity', value: '> 99.0% Analytical Grade' },
      { label: 'Quantity', value: '10 mg per Vial' },
      { label: 'Documentation', value: 'COA Included' },
    ],
    variants: [
      { id: 'b12-10mg', label: '1 × 10mg Vial', price: 50.0, stock: 29 },
      { id: 'b12-20mg', label: '2 × 10mg Vials', price: 95.0, stock: 16 },
    ],
  },
  {
    id: 'prod-bacteriostatic-water',
    sku: 'SP-BSW-301',
    name: 'Bacteriostatic Water',
    categoryId: 'bacteriostatic-water',
    categoryName: 'Bacteriostatic Water',
    image: '/assets/products/bacteriostatic_water.png',
    imageBg: 'light',
    purityNote: '10ml Sterile · 0.9% Benzyl Alcohol',
    shortDescription:
      'Sterile, non-pyrogenic laboratory diluent containing 0.9% (9 mg/ml) benzyl alcohol.',
    description:
      'Designed exclusively for laboratory reconstitution and preparation of lyophilized peptides. Triple-filtered and sealed in sterile 10ml borosilicate vials.',
    specs: [
      { label: 'Preservative', value: '0.9% Benzyl Alcohol' },
      { label: 'Volume', value: '10 ml / 30 ml Options' },
      { label: 'Sterility', value: 'USP <71> Compliant' },
    ],
    variants: [
      { id: 'bsw-10ml', label: '10ml Single Vial', price: 10.0, stock: 64 },
      { id: 'bsw-30ml', label: '30ml / 3 × 10ml Pack', price: 20.0, stock: 42 },
    ],
  },
  {
    id: 'prod-orlistat-120mg',
    sku: 'SP-ORL-401',
    name: 'Orlistat 120mg Capsules – Clinically Proven Fat Reduction Support',
    categoryId: 'metabolic-support',
    categoryName: 'Metabolic Support',
    image: '/assets/products/orlistat.png',
    images: ['/assets/products/orlistat.png', '/assets/products/orlistat_alt.png'],
    imageBg: 'light',
    purityNote: '120mg Hard Capsules · 84 Count',
    shortDescription:
      '84-capsule clinical pack standardized at 120mg Orlistat for lipid-absorption research.',
    description:
      'Supplied in sealed 84-capsule blister cartons containing 120mg hard oral capsules. Batch-verified for active content uniformity and stability.',
    specs: [
      { label: 'Dosage Form', value: '120 mg Hard Capsules' },
      { label: 'Pack Size', value: '84 Capsules per Box' },
      { label: 'Assay', value: '99.5% Content Uniformity' },
    ],
    variants: [
      { id: 'orl-1box', label: '1 Box (84 Capsules)', price: 86.0, originalPrice: 110.0, stock: 24 },
      { id: 'orl-2box', label: '2 Boxes (168 Capsules)', price: 164.0, originalPrice: 220.0, stock: 10 },
    ],
  },
  {
    id: 'prod-semax',
    sku: 'SP-SMX-105',
    name: 'SEMAX',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/semax.png',
    imageBg: 'light',
    purityNote: '>98% HPLC · Research Use Only',
    shortDescription:
      'ACTH (4–10) heptapeptide analog nasal formulation (>98% HPLC purity).',
    description:
      'SEMAX is a synthetic regulatory peptide (CAS 80714-61-0, MW 813.92 g/mol) prepared in an amber glass dropper-spray bottle for neurobiological research.',
    specs: [
      { label: 'CAS Number', value: '80714-61-0' },
      { label: 'Molecular Weight', value: '813.92 g/mol' },
      { label: 'Purity (HPLC)', value: '> 98.0%' },
    ],
    variants: [
      { id: 'semax-1', label: '1 × 10ml Bottle', price: 45.0, stock: 25 },
      { id: 'semax-2', label: '2 × 10ml Twin Pack', price: 85.0, stock: 13 },
    ],
  },
  {
    id: 'prod-lipo-c',
    sku: 'SP-LPC-106',
    name: 'LIPO-C',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/lipo_c.png',
    imageBg: 'light',
    purityNote: 'GHK-CU | BPC 157 | TB 500 · HPLC Tested',
    shortDescription:
      'Tri-peptide research complex combining GHK-Cu, BPC-157, and TB-500 in a 10ml sterile vial.',
    description:
      'LIPO-C 10ml pairs three extensively studied tissue-repair peptides—GHK-Cu, BPC-157, and TB-500—in a single HPLC-tested research solution.',
    specs: [
      { label: 'Peptide Blend', value: 'GHK-Cu + BPC-157 + TB-500' },
      { label: 'Volume', value: '10 ml Sterile Vial' },
      { label: 'Verification', value: 'HPLC Tested' },
    ],
    variants: [
      { id: 'lipoc-1', label: '1 × 10ml Vial', price: 65.0, stock: 21 },
      { id: 'lipoc-2', label: '2 × 10ml Vials', price: 120.0, stock: 11 },
    ],
  },
  {
    id: 'prod-glutaone-1200mg',
    sku: 'SP-GLU-107',
    name: 'Glutaone Inj. 1200mg',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/glutaone.png',
    imageBg: 'light',
    purityNote: 'Glutathione (Reduced) · 1200mg',
    shortDescription:
      'Reduced Glutathione 1200mg lyophilized vials packaged in multi-vial laboratory boxes.',
    description:
      'Glutaone 1200mg provides pharmaceutical-purity reduced tripeptide glutathione (L-gamma-glutamyl-L-cysteinyl-glycine) for cellular redox and antioxidant assays.',
    specs: [
      { label: 'Active', value: 'Glutathione (Reduced) 1200 mg' },
      { label: 'Form', value: 'Lyophilized Sterile Vials' },
      { label: 'Purity', value: '>= 99.0% Assay' },
    ],
    variants: [
      { id: 'glu-5v', label: '5 Vials (1200mg each)', price: 75.0, stock: 18 },
      { id: 'glu-10v', label: '10 Vials Full Box', price: 140.0, stock: 9 },
    ],
  },
  {
    id: 'prod-mots-c',
    sku: 'SP-MTC-108',
    name: 'MOTS-C',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/mots_c.png',
    imageBg: 'light',
    purityNote: '10mg Concentration · MW 2174.6 g/mol',
    shortDescription:
      'Mitochondrial-derived 16-amino-acid peptide (10mg) for cellular energetics research.',
    description:
      'MOTS-C 10mg (C101H152N28O22S2, MW ~2174.6 g/mol) is synthesized to >99% HPLC purity and packaged in protective tamper-evident cartons with full molecular documentation.',
    specs: [
      { label: 'Concentration', value: '10 mg per Vial' },
      { label: 'Molecular Weight', value: '~2174.6 g/mol' },
      { label: 'Formula', value: 'C101H152N28O22S2' },
    ],
    variants: [
      { id: 'motsc-1', label: '1 × 10mg Vial', price: 55.0, stock: 23 },
      { id: 'motsc-2', label: '2 × 10mg Vials', price: 105.0, stock: 12 },
    ],
  },
  {
    id: 'prod-ipamorelin-10mg',
    sku: 'SP-IPA-109',
    name: 'Ipamorelin 10mg',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/ipamorelin_10mg.png',
    imageBg: 'light',
    purityNote: '99% Purity · 10mg Research Vial',
    shortDescription:
      'Selective pentapeptide GH secretagogue (10mg) purified to >=99% for receptor binding assays.',
    description:
      'Ipamorelin 10mg is a pentapeptide growth-hormone secretagogue verified via RP-HPLC and mass spectrometry for endocrine signaling and receptor selectivity research.',
    specs: [
      { label: 'Purity (HPLC)', value: '>= 99.0%' },
      { label: 'Vial Content', value: '10 mg Lyophilized Powder' },
      { label: 'Usage', value: 'For Research Purposes Only' },
    ],
    variants: [
      { id: 'ipa-1x10', label: '1 × 10mg Vial', price: 70.0, originalPrice: 85.0, stock: 24 },
      { id: 'ipa-3x10', label: '3 × 10mg Vials', price: 195.0, originalPrice: 240.0, stock: 10 },
    ],
  },
  {
    id: 'prod-glow-peptide',
    sku: 'SP-GLW-110',
    name: 'GLOW 10mg/70mg/10mg',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/glow_peptide.png',
    imageBg: 'light',
    purityNote: 'BPC-157 10mg · GHK-Cu 70mg · TB-500 10mg',
    shortDescription:
      'Multi-peptide dermal and tissue research blend combining GHK-Cu (70mg), BPC-157 (10mg), and TB-500 (10mg).',
    description:
      'GLOW is a high-concentration tri-peptide lyophilized matrix standardized at 10mg/70mg/10mg per vial for extracellular matrix remodeling and cellular repair research.',
    specs: [
      { label: 'Blend Ratio', value: '10mg / 70mg / 10mg' },
      { label: 'Purity (HPLC)', value: '>= 99.0%' },
      { label: 'Storage', value: '-20°C Lyophilized' },
    ],
    variants: [
      { id: 'glow-1v', label: '1 × 90mg Blend Vial', price: 150.0, originalPrice: 190.0, stock: 16 },
      { id: 'glow-2v', label: '2 × 90mg Blend Vials', price: 285.0, originalPrice: 360.0, stock: 8 },
    ],
  },
  {
    id: 'prod-klow-blend',
    sku: 'SP-KLW-111',
    name: 'KLOW 10mg/10mg/10mg/50mg',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/klow_blend.png',
    imageBg: 'dark',
    purityNote: 'KPV + BPC-157 + TB-500 + GHK-Cu · 80mg Total',
    shortDescription:
      'Quad-peptide research formulation pairing KPV, BPC-157, TB-500, and GHK-Cu in one vial.',
    description:
      'KLOW combines four synergistic peptides (10mg KPV, 10mg BPC-157, 10mg TB-500, 50mg GHK-Cu) synthesized to >99% analytical purity for inflammatory and tissue-signaling studies.',
    specs: [
      { label: 'Blend Content', value: '10 / 10 / 10 / 50 mg' },
      { label: 'Total Peptide Mass', value: '80 mg Lyophilized' },
      { label: 'Purity (HPLC)', value: '>= 99.0%' },
    ],
    variants: [
      { id: 'klow-1v', label: '1 × 80mg Quad Vial', price: 190.0, originalPrice: 230.0, stock: 14 },
      { id: 'klow-2v', label: '2 × 80mg Quad Vials', price: 360.0, originalPrice: 440.0, stock: 6 },
    ],
  },
  {
    id: 'prod-ghk-cu-100mg',
    sku: 'SP-GHK-112',
    name: 'GHK-Cu 100mg',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/ghk_cu_100mg.png',
    imageBg: 'light',
    purityNote: 'HPLC-UV-MS Verified · Purity >= 99%',
    shortDescription:
      'Copper tripeptide-1 (100mg) high-capacity research vial verified for >=99% analytical purity.',
    description:
      'GHK-Cu 100mg supplies concentrated glycyl-L-histidyl-L-lysine copper complex for collagen synthesis, angiogenesis, and cellular gene-expression assays.',
    specs: [
      { label: 'Vial Content', value: '100 mg Copper Peptide' },
      { label: 'Purity (HPLC-UV-MS)', value: '>= 99.0%' },
      { label: 'Form', value: 'Blue Lyophilized Powder' },
    ],
    variants: [
      { id: 'ghk100-1', label: '1 × 100mg Vial', price: 50.0, originalPrice: 55.0, stock: 27 },
      { id: 'ghk100-3', label: '3 × 100mg Vials', price: 140.0, originalPrice: 165.0, stock: 12 },
    ],
  },
  {
    id: 'prod-pt141-10mg',
    sku: 'SP-PT1-113',
    name: 'PT-141 10mg',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/pt141_10mg.png',
    imageBg: 'light',
    purityNote: '99% Purity · Research Use Only',
    shortDescription:
      'Bremelanotide cyclic heptapeptide melanocortin receptor agonist supplied in 10mg vials.',
    description:
      'PT-141 10mg is a synthetic melanocortin agonist peptide batch-verified to 99% purity by HPLC for central melanocortin receptor signaling studies.',
    specs: [
      { label: 'Vial Content', value: '10 mg Lyophilized' },
      { label: 'Purity (HPLC)', value: '99.0%' },
      { label: 'Usage', value: 'Research Use Only' },
    ],
    variants: [
      { id: 'pt141-1', label: '1 × 10mg Vial', price: 70.0, stock: 22 },
      { id: 'pt141-2', label: '2 × 10mg Vials', price: 132.0, stock: 11 },
    ],
  },
  {
    id: 'prod-sermorelin-10mg',
    sku: 'SP-SER-114',
    name: 'Sermorelin 10mg',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/sermorelin.png',
    imageBg: 'light',
    purityNote: '99% Purity · GHRH (1–29) Analog',
    shortDescription:
      '29-amino-acid growth hormone releasing factor fragment (10mg) verified to >=99% purity.',
    description:
      'Sermorelin 10mg represents the biologically active N-terminal (1–29) fragment of human GHRH, formulated as sterile lyophilized powder for pituitary research.',
    specs: [
      { label: 'Sequence Length', value: '29 Amino Acids' },
      { label: 'Purity (HPLC)', value: '>= 99.0%' },
      { label: 'Vial Content', value: '10 mg' },
    ],
    variants: [
      { id: 'serm-1x10', label: '1 × 10mg Vial', price: 70.0, stock: 20 },
      { id: 'serm-3x10', label: '3 × 10mg Kit', price: 180.0, stock: 9 },
    ],
  },
  {
    id: 'prod-aod9604-5mg',
    sku: 'SP-AOD-115',
    name: 'AOD-9604 5mg',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/aod9604_5mg.png',
    images: ['/assets/products/aod9604_5mg.png', '/assets/products/aod9604_10mg.png'],
    imageBg: 'light',
    purityNote: '99% Purity · hGH Fragment 176–191',
    shortDescription:
      'Modified C-terminal lipolytic hGH fragment (5mg) standardized for metabolic research.',
    description:
      'AOD-9604 5mg is synthesized to isolate the lipolytic domain (residues 176–191) of somatotropin without proliferative IGF-1 activity.',
    specs: [
      { label: 'Vial Content', value: '5 mg Lyophilized' },
      { label: 'Purity', value: '99.0% RP-HPLC' },
      { label: 'Storage', value: '-20°C Dry' },
    ],
    variants: [
      { id: 'aod5-1', label: '1 × 5mg Vial', price: 65.0, stock: 25 },
      { id: 'aod5-2', label: '2 × 5mg Vials', price: 120.0, stock: 12 },
    ],
  },
  {
    id: 'prod-aod9604-10mg',
    sku: 'SP-AOD-116',
    name: 'AOD-9604 10mg',
    categoryId: 'other-peptides',
    categoryName: 'Other Peptides',
    image: '/assets/products/aod9604_10mg.png',
    images: ['/assets/products/aod9604_10mg.png', '/assets/products/aod9604_5mg.png'],
    imageBg: 'light',
    purityNote: '10mg Research Vial · >=99% Purity',
    shortDescription:
      'Double-strength 10mg AOD-9604 lipolytic peptide fragment for extended metabolic protocols.',
    description:
      'AOD-9604 10mg provides double vial mass of the synthetic hGH 176–191 peptide fragment in vacuum-sealed borosilicate vials with COA verification.',
    specs: [
      { label: 'Vial Content', value: '10 mg Lyophilized' },
      { label: 'Purity', value: '>= 99.0%' },
      { label: 'Usage', value: 'For Research Purposes Only' },
    ],
    variants: [
      { id: 'aod10-1', label: '1 × 10mg Vial', price: 85.0, stock: 19 },
      { id: 'aod10-2', label: '2 × 10mg Vials', price: 140.0, stock: 9 },
    ],
  },
  {
    id: 'prod-ghk-cu-50mg',
    sku: 'SP-GHK-204',
    name: 'GHK-Cu 50mg',
    categoryId: 'lab-peptide',
    categoryName: 'Lab Peptide',
    image: '/assets/products/ghk_cu_50mg.png',
    imageBg: 'light',
    purityNote: 'Purity Exceeds 99% · 50mg Vital',
    shortDescription:
      'Standardized 50mg GHK-Cu copper tripeptide research vial verified above 99% purity.',
    description:
      'GHK-Cu 50mg is formulated in our standardized Vital laboratory series for repeatable extracellular matrix, tissue remodeling, and antioxidant pathway assays.',
    specs: [
      { label: 'Purity', value: '> 99.0% HPLC Verified' },
      { label: 'Vial Content', value: '50 mg Lyophilized' },
      { label: 'Series', value: 'Lab Peptide Vital' },
    ],
    variants: [
      { id: 'ghk50-1', label: '1 × 50mg Vial', price: 35.0, stock: 34 },
      { id: 'ghk50-4', label: '4 × 50mg Kit', price: 120.0, stock: 14 },
    ],
  },
  {
    id: 'prod-tb500-2mg',
    sku: 'SP-TB5-205',
    name: 'TB500 2mg',
    categoryId: 'lab-peptide',
    categoryName: 'Lab Peptide',
    image: '/assets/products/tb500.png',
    imageBg: 'light',
    purityNote: '2mg Vital · Purity Exceeds 99%',
    shortDescription:
      'Synthetic Thymosin Beta-4 active fragment (2mg) exceeding 99% analytical purity.',
    description:
      'TB500 2mg is a purified actin-sequestering synthetic peptide standardized for cell migration, angiogenic, and cytoskeletal research protocols.',
    specs: [
      { label: 'Vial Strength', value: '2 mg per Vial' },
      { label: 'Purity', value: '> 99.0% Verified' },
      { label: 'Form', value: 'Lyophilized Powder' },
    ],
    variants: [
      { id: 'tb500-1', label: '1 × 2mg Vial', price: 40.0, stock: 31 },
      { id: 'tb500-4', label: '4 × 2mg Research Pack', price: 120.0, stock: 12 },
    ],
  },
  {
    id: 'prod-l-carnitine-600mg',
    sku: 'SP-LCA-206',
    name: 'L-Carnitine 600mg',
    categoryId: 'lab-peptide',
    categoryName: 'Lab Peptide',
    image: '/assets/products/l_carnitine.png',
    imageBg: 'dark',
    purityNote: '600mg Vital · Purity Exceeds 99%',
    shortDescription:
      'High-purity L-Carnitine 600mg formulation supporting mitochondrial fatty-acid transport assays.',
    description:
      'L-Carnitine 600mg is prepared to >99% analytical purity in tamper-evident sealed laboratory vials for mitochondrial beta-oxidation and metabolic studies.',
    specs: [
      { label: 'Concentration', value: '600 mg per Vial' },
      { label: 'Purity', value: '> 99.0% Verified' },
      { label: 'Usage', value: 'For Research Purposes Only' },
    ],
    variants: [
      { id: 'lcar-1', label: '1 × 600mg Vial', price: 60.0, stock: 26 },
      { id: 'lcar-2', label: '2 × 600mg Vials', price: 115.0, stock: 13 },
    ],
  },
  {
    id: 'prod-bpc157-10mg',
    sku: 'SP-BPC-501',
    name: 'BPC-157 10mg',
    categoryId: 'peptides',
    categoryName: 'Peptides',
    image: '/assets/products/bpc157_10mg.png',
    imageBg: 'light',
    purityNote: '99% Purity · Pentadecapeptide 10mg',
    shortDescription:
      'Body Protection Compound-157 pentadecapeptide (10mg) verified to 99% HPLC purity.',
    description:
      'BPC-157 10mg is a synthetic 15-amino-acid gastric peptide sequence supplied in vacuum-sealed lyophilized vials for tendon, vascular, and mucosal repair assays.',
    specs: [
      { label: 'Sequence', value: '15 Amino Acids (Pentadecapeptide)' },
      { label: 'Vial Content', value: '10 mg' },
      { label: 'Purity', value: '99.0% Research Grade' },
    ],
    variants: [
      { id: 'bpc-1x10', label: '1 × 10mg Vial', price: 70.0, originalPrice: 85.0, stock: 29 },
      { id: 'bpc-3x10', label: '3 × 10mg Kit', price: 195.0, originalPrice: 240.0, stock: 11 },
    ],
  },
  {
    id: 'prod-kpv-10mg',
    sku: 'SP-KPV-502',
    name: 'KPV 10mg',
    categoryId: 'peptides',
    categoryName: 'Peptides',
    image: '/assets/products/kpv_10mg.png',
    imageBg: 'light',
    purityNote: 'Purity >= 99% · Tripeptide 10mg',
    shortDescription:
      'Alpha-MSH C-terminal tripeptide (Lys-Pro-Val, 10mg) for inflammatory pathway assays.',
    description:
      'KPV 10mg is a naturally derived alpha-melanocyte-stimulating hormone tripeptide synthesized to >=99% purity for NF-kB and cytokine regulation studies.',
    specs: [
      { label: 'Sequence', value: 'Lys-Pro-Val (Tripeptide)' },
      { label: 'Vial Content', value: '10 mg' },
      { label: 'Verification', value: 'HPLC-UV-MS & COA' },
    ],
    variants: [
      { id: 'kpv-1x10', label: '1 × 10mg Vial', price: 70.0, stock: 24 },
      { id: 'kpv-2x10', label: '2 × 10mg Vials', price: 132.0, stock: 12 },
    ],
  },
  {
    id: 'prod-igf1-lr3',
    sku: 'SP-IGF-503',
    name: 'IGF-1 LR3',
    categoryId: 'peptides',
    categoryName: 'Peptides',
    image: '/assets/products/igf1_lr3.png',
    imageBg: 'light',
    purityNote: '1mg Long R3 Recombinant · Research Use',
    shortDescription:
      '83-amino-acid Long Arg3 Insulin-like Growth Factor-1 (1mg) for cellular proliferation studies.',
    description:
      'IGF-1 LR3 is an engineered 83-amino-acid analog of human IGF-1 with reduced binding-protein affinity, offering extended half-life in cell culture and anabolic assays.',
    specs: [
      { label: 'Vial Content', value: '1 mg per Vial' },
      { label: 'Purity', value: '>= 99.0% Analytical Grade' },
      { label: 'Storage', value: '-20°C Lyophilized' },
    ],
    variants: [
      { id: 'igf-1mg', label: '1 × 1mg Vial', price: 50.0, stock: 20 },
      { id: 'igf-4mg', label: '4 × 1mg Research Kit', price: 180.0, stock: 8 },
    ],
  },
  {
    id: 'prod-cjc1295-dac',
    sku: 'SP-CJC-504',
    name: 'CJC1295 WITH DAC (2MG)',
    categoryId: 'peptides',
    categoryName: 'Peptides',
    image: '/assets/products/cjc1295_dac.png',
    imageBg: 'light',
    purityNote: '2mg Drug Affinity Complex · >=99% Purity',
    shortDescription:
      'Tetrasubstituted GHRH (1–29) conjugated with Drug Affinity Complex (2mg) for sustained assays.',
    description:
      'CJC-1295 with DAC incorporates a reactive Drug Affinity Complex linker enabling covalent albumin binding for prolonged half-life in endocrine research protocols.',
    specs: [
      { label: 'Vial Content', value: '2 mg with DAC' },
      { label: 'Purity (HPLC)', value: '>= 99.0%' },
      { label: 'Form', value: 'Lyophilized Sterile Powder' },
    ],
    variants: [
      { id: 'cjc-1x2', label: '1 × 2mg Vial', price: 70.0, stock: 22 },
      { id: 'cjc-3x2', label: '3 × 2mg Research Kit', price: 180.0, stock: 9 },
    ],
  },
  {
    id: 'prod-b12-shots',
    sku: 'SP-B12-505',
    name: 'Get B12 Shots Online',
    categoryId: 'peptides',
    categoryName: 'Peptides',
    image: '/assets/products/b12_shots.png',
    imageBg: 'light',
    purityNote: 'Sterile Vitamin B12 Kit · Multi-Dose Pack',
    shortDescription:
      'Complete Vitamin B12 multi-dose sterile research preparation kit for metabolic assays.',
    description:
      'Vitamin B12 Shots kit provides sterile cyanocobalamin solution engineered for consistent cellular methylation, erythrocyte, and energy-metabolism research.',
    specs: [
      { label: 'Active', value: 'Vitamin B12 Sterile Solution' },
      { label: 'Form', value: 'Multi-Dose Bottle + Pack' },
      { label: 'Grade', value: 'Analytical Research Grade' },
    ],
    variants: [
      { id: 'b12shot-1', label: '1 × Standard Kit', price: 135.0, originalPrice: 150.0, stock: 18 },
      { id: 'b12shot-2', label: '2 × Extended Kit', price: 255.0, originalPrice: 300.0, stock: 7 },
    ],
  },
  {
    id: 'prod-saxenda',
    sku: 'SP-SAX-402',
    name: 'Saxenda (Liraglutide)',
    categoryId: 'metabolic-support',
    categoryName: 'Metabolic Support',
    image: '/assets/products/saxenda.png',
    imageBg: 'light',
    purityNote: '6 mg/ml Pre-Filled Pens · Cold-Chain Ready',
    shortDescription:
      'Pre-filled Liraglutide 6 mg/ml multi-pen carton standardized for GLP-1 metabolic protocols.',
    description:
      'Saxenda (Liraglutide) is supplied in sealed manufacturer cartons containing pre-filled 3ml calibration pens (6 mg/ml) shipped with insulated cold-chain protection.',
    specs: [
      { label: 'Concentration', value: '6 mg/ml Solution' },
      { label: 'Format', value: 'Pre-Filled 3 ml Pens' },
      { label: 'Storage', value: '2°C – 8°C Refrigerated' },
    ],
    variants: [
      { id: 'sax-1box', label: '1 Carton (3 Pens)', price: 165.0, stock: 15 },
      { id: 'sax-2box', label: '2 Cartons (6 Pens)', price: 315.0, stock: 6 },
    ],
  },
  {
    id: 'prod-trulicity',
    sku: 'SP-TRU-403',
    name: 'Trulicity (Dulaglutide 1.5mg)',
    categoryId: 'metabolic-support',
    categoryName: 'Metabolic Support',
    image: '/assets/products/trulicity.png',
    imageBg: 'light',
    purityNote: '1.5mg Single-Dose Pens · Weekly GLP-1',
    shortDescription:
      'Dulaglutide 1.5mg pre-filled pens (4 × 0.5ml) for weekly GLP-1 receptor agonist studies.',
    description:
      'Trulicity (Dulaglutide 1.5mg) comes in a 4-pen cold-chain carton delivering stabilized Fc-fusion GLP-1 receptor agonist solution for metabolic research.',
    specs: [
      { label: 'Strength', value: '1.5 mg / 0.5 ml per Pen' },
      { label: 'Pack Size', value: '4 Pre-Filled Pens' },
      { label: 'Storage', value: '2°C – 8°C Refrigerated' },
    ],
    variants: [
      { id: 'tru-1box', label: '1 Box (4 Pens)', price: 120.0, stock: 17 },
      { id: 'tru-2box', label: '2 Boxes (8 Pens)', price: 228.0, stock: 8 },
    ],
  },
  {
    id: 'prod-rybelsus',
    sku: 'SP-RYB-404',
    name: 'Rybelsus (Semaglutide)',
    categoryId: 'metabolic-support',
    categoryName: 'Metabolic Support',
    image: '/assets/products/rybelsus.png',
    imageBg: 'light',
    purityNote: '14mg Oral Semaglutide Tablets',
    shortDescription:
      'Oral SNAC-enhanced Semaglutide 14mg blister tablets for non-injectable GLP-1 research.',
    description:
      'Rybelsus combines Semaglutide with SNAC permeation enhancer in blister-sealed oral tablets designed for oral peptide bioavailability and glycemic signaling research.',
    specs: [
      { label: 'Strength', value: '14 mg Oral Tablets' },
      { label: 'Formulation', value: 'SNAC Absorption Complex' },
      { label: 'Packaging', value: 'Factory Blister Carton' },
    ],
    variants: [
      { id: 'ryb-10', label: '10 Tablets Strip', price: 65.0, stock: 26 },
      { id: 'ryb-30', label: '30 Tablets Full Box', price: 150.0, stock: 11 },
    ],
  },
  {
    id: 'prod-glp1-boost',
    sku: 'SP-GP1-405',
    name: 'GLP-1 BOOST',
    categoryId: 'metabolic-support',
    categoryName: 'Metabolic Support',
    image: '/assets/products/glp1_boost.png',
    imageBg: 'light',
    purityNote: '60 Capsules · Satiety & Metabolic Matrix',
    shortDescription:
      '60-capsule ColonBroom GLP-1 Booster blend formulated to support endogenous GLP-1 signaling.',
    description:
      'GLP-1 BOOST provides a 1-month (60 capsules) botanical and prebiotic fiber complex studied for appetite control, glucose balance, and metabolic support.',
    specs: [
      { label: 'Count', value: '60 Capsules' },
      { label: 'Supply', value: '30-Day Standard Protocol' },
      { label: 'Focus', value: 'Satiety & Glucose Balance' },
    ],
    variants: [
      { id: 'glp1b-1', label: '1 Bottle (60 Capsules)', price: 90.0, stock: 23 },
      { id: 'glp1b-2', label: '2 Bottles (120 Capsules)', price: 170.0, stock: 10 },
    ],
  },
  {
    id: 'prod-adipex-75',
    sku: 'SP-ADP-406',
    name: 'Buy Adipex-75 Online',
    categoryId: 'metabolic-support',
    categoryName: 'Metabolic Support',
    image: '/assets/products/adipex_75.png',
    imageBg: 'light',
    purityNote: '75mg Capsules · Factory Blister Pack',
    shortDescription:
      'Adipex-75 blister-packed metabolic capsules standardized for appetite-pathway research.',
    description:
      'Supplied in sealed manufacturer blister boxes containing 75mg hard capsules for adrenergic appetite-suppression and energy-expenditure laboratory studies.',
    specs: [
      { label: 'Strength', value: '75 mg per Capsule' },
      { label: 'Format', value: 'Sealed Blister Carton' },
      { label: 'Assay', value: 'Content Uniformity Verified' },
    ],
    variants: [
      { id: 'adp75-1', label: '1 Box (10 Capsules)', price: 90.0, originalPrice: 100.0, stock: 20 },
      { id: 'adp75-2', label: '2 Boxes (20 Capsules)', price: 172.0, originalPrice: 200.0, stock: 9 },
    ],
  },
  {
    id: 'prod-phentermine-375',
    sku: 'SP-PHN-407',
    name: 'Phentermine 37.5mg (100 Tablets) Online',
    categoryId: 'metabolic-support',
    categoryName: 'Metabolic Support',
    image: '/assets/products/phentermine.png',
    imageBg: 'light',
    purityNote: '37.5mg · 100-Tablet Sealed Bottle',
    shortDescription:
      '100-count sealed laboratory bottle of Phentermine Hydrochloride 37.5mg oral tablets.',
    description:
      'Adipex-P (Phentermine Hydrochloride 37.5mg) 100-tablet sealed bottle designed for sympathomimetic metabolic and satiety signaling research.',
    specs: [
      { label: 'Strength', value: '37.5 mg Oral Tablets' },
      { label: 'Count', value: '100 Tablets per Bottle' },
      { label: 'Packaging', value: 'Tamper-Sealed Bottle' },
    ],
    variants: [
      { id: 'phn-100', label: '1 Bottle (100 Tablets)', price: 111.0, originalPrice: 131.0, stock: 19 },
      { id: 'phn-200', label: '2 Bottles (200 Tablets)', price: 210.0, originalPrice: 262.0, stock: 8 },
    ],
  },
  {
    id: 'prod-duromine-40mg',
    sku: 'SP-DUR-408',
    name: 'Powerful Duromine Capsules 40mg for Rapid Appetite Control',
    categoryId: 'metabolic-support',
    categoryName: 'Metabolic Support',
    image: '/assets/products/duromine.png',
    imageBg: 'light',
    purityNote: 'Modified-Release Blister Pack · 30 Capsules',
    shortDescription:
      'Modified-release Duromine blister capsules for sustained metabolic and appetite research.',
    description:
      'Duromine modified-release resin-bound capsules packaged in 30-count factory blister strips for extended-release pharmacokinetic and metabolic studies.',
    specs: [
      { label: 'Release Profile', value: 'Modified-Release Resin Complex' },
      { label: 'Pack Size', value: '30 Capsules' },
      { label: 'Packaging', value: 'Sealed Blister Strips' },
    ],
    variants: [
      { id: 'dur-30', label: '1 Box (30 Capsules)', price: 110.0, originalPrice: 130.0, stock: 16 },
      { id: 'dur-60', label: '2 Boxes (60 Capsules)', price: 208.0, originalPrice: 260.0, stock: 7 },
    ],
  },
  {
    id: 'prod-tenuate-retard',
    sku: 'SP-TEN-409',
    name: 'Tenuate Retard / Tenuate Dospan 75mg (60 Tablets) Online',
    categoryId: 'metabolic-support',
    categoryName: 'Metabolic Support',
    image: '/assets/products/tenuate_retard.png',
    imageBg: 'light',
    purityNote: '75mg Sustained Release · 60 Tablets',
    shortDescription:
      '60-tablet sealed Artegodan Tenuate Retard 75mg sustained-release formulation.',
    description:
      'Tenuate Retard / Dospan 75mg (60 tablets) features sustained-release matrix tablets designed for prolonged norepinephrine-mediated metabolic pathway research.',
    specs: [
      { label: 'Strength', value: '75 mg Sustained Release' },
      { label: 'Count', value: '60 Tablets per Box' },
      { label: 'Manufacturer Spec', value: 'Sealed European Carton' },
    ],
    variants: [
      { id: 'ten-60', label: '1 Box (60 Tablets)', price: 150.0, originalPrice: 200.0, stock: 13 },
      { id: 'ten-120', label: '2 Boxes (120 Tablets)', price: 285.0, originalPrice: 400.0, stock: 5 },
    ],
  },
  {
    id: 'prod-lemonbottle',
    sku: 'SP-LMB-410',
    name: 'LemonBottle Ampoule Solution 10ml',
    categoryId: 'metabolic-support',
    categoryName: 'Metabolic Support',
    image: '/assets/products/lemonbottle.png',
    imageBg: 'light',
    purityNote: 'Riboflavin + Bromelain + Lecithin · 10ml Ampoule',
    shortDescription:
      'Concentrated LemonBottle 10ml lipolysis research ampoule combining riboflavin, bromelain, and lecithin.',
    description:
      'LemonBottle Ampoule Solution is a high-purity topical/aesthetic lipolytic research blend formulated to investigate adipocyte lipid breakdown in vitro.',
    specs: [
      { label: 'Volume', value: '10 ml Single Ampoule / 5-Pack' },
      { label: 'Key Actives', value: 'Riboflavin, Lecithin, Bromelain' },
      { label: 'Form', value: 'Sterile Amber Ampoule' },
    ],
    variants: [
      { id: 'lmb-1x10', label: '1 × 10ml Vial', price: 60.0, originalPrice: 70.0, stock: 28 },
      { id: 'lmb-5x10', label: 'Full Box (5 × 10ml)', price: 265.0, originalPrice: 350.0, stock: 9 },
    ],
  },
  {
    id: 'prod-pro-formance-peptides',
    sku: 'SP-REC-601',
    name: 'Pro-formance Peptides™',
    categoryId: 'recovery-peptides',
    categoryName: 'Recovery Peptides',
    image: '/assets/products/pro_formance_peptides.png',
    imageBg: 'dark',
    purityNote: '120 Vegetarian Capsules · Bioactive Peptides',
    shortDescription:
      'Plant-based bioactive recovery peptide capsules (120 count) supporting endurance and muscle protein synthesis.',
    description:
      'Pro-formance Peptides™ delivers standardized plant-derived bioactive signaling peptides in 120 vegetarian capsules to support strength, endurance, and recovery protocols.',
    specs: [
      { label: 'Count', value: '120 Vegetarian Capsules' },
      { label: 'Source', value: 'Bioactive Plant Peptides' },
      { label: 'Certification', value: 'NSF Sport Lot Tested' },
    ],
    variants: [
      { id: 'pfp-120', label: '1 Bottle (120 Capsules)', price: 57.0, stock: 25 },
      { id: 'pfp-240', label: '2 Bottles (240 Capsules)', price: 108.0, stock: 11 },
    ],
  },
  {
    id: 'prod-probiotic-50',
    sku: 'SP-REC-602',
    name: 'Probiotic 50',
    categoryId: 'recovery-peptides',
    categoryName: 'Recovery Peptides',
    image: '/assets/products/probiotic_50.png',
    imageBg: 'dark',
    purityNote: '50 Billion CFUs · 10 Researched Strains',
    shortDescription:
      'High-potency 50 Billion CFU multi-strain probiotic (30 capsules) for gut-barrier and immune recovery.',
    description:
      'Probiotic 50 provides 50 billion live colony-forming units across 10 clinically documented strains to support microbiome balance, nutrient absorption, and systemic recovery.',
    specs: [
      { label: 'Potency', value: '50 Billion CFU per Capsule' },
      { label: 'Strains', value: '10 Researched Strains' },
      { label: 'Count', value: '30 Vegetarian Capsules' },
    ],
    variants: [
      { id: 'prob-30', label: '1 Bottle (30 Capsules)', price: 56.0, stock: 27 },
      { id: 'prob-60', label: '2 Bottles (60 Capsules)', price: 105.0, stock: 12 },
    ],
  },
  {
    id: 'prod-hydrolyzed-whey',
    sku: 'SP-REC-603',
    name: 'Hydrolyzed Iso-Whey Protein',
    categoryId: 'recovery-peptides',
    categoryName: 'Recovery Peptides',
    image: '/assets/products/hydrolyzed_whey.png',
    imageBg: 'dark',
    purityNote: 'Enzymatically Hydrolyzed Peptide Matrix',
    shortDescription:
      'Rapid-absorption hydrolyzed whey isolate rich in di- and tri-peptide fractions for post-load recovery.',
    description:
      'Hydrolyzed Iso-Whey Protein undergoes controlled enzymatic hydrolysis to yield fast-assimilating di- and tri-peptides ideal for nitrogen-retention and recovery research.',
    specs: [
      { label: 'Protein Form', value: 'Hydrolyzed Whey Isolate' },
      { label: 'Fraction Profile', value: 'Di- & Tri-Peptide Enriched' },
      { label: 'Quality', value: 'Batch Purity Tested' },
    ],
    variants: [
      { id: 'whey-1', label: '1 Tub Standard', price: 54.0, stock: 22 },
      { id: 'whey-2', label: '2 Tubs Twin Pack', price: 102.0, stock: 10 },
    ],
  },
  {
    id: 'prod-sleep-complex',
    sku: 'SP-REC-604',
    name: 'SLEEP COMPLEX',
    categoryId: 'recovery-peptides',
    categoryName: 'Recovery Peptides',
    image: '/assets/products/sleep_complex.png',
    imageBg: 'dark',
    purityNote: '60 Vegetarian Capsules · Nocturnal Recovery',
    shortDescription:
      'Synergistic nocturnal nervous-system recovery complex (60 capsules) for deep-phase rest research.',
    description:
      'SLEEP COMPLEX combines calming amino acids and neuro-botanical cofactors designed to support circadian downregulation, slow-wave sleep architecture, and overnight recovery.',
    specs: [
      { label: 'Count', value: '60 Vegetarian Capsules' },
      { label: 'Focus', value: 'Circadian & CNS Recovery' },
      { label: 'Form', value: 'Amber Glass Bottle' },
    ],
    variants: [
      { id: 'slp-60', label: '1 Bottle (60 Capsules)', price: 53.0, stock: 26 },
      { id: 'slp-120', label: '2 Bottles (120 Capsules)', price: 100.0, stock: 11 },
    ],
  },
  {
    id: 'prod-l-glutamine',
    sku: 'SP-REC-605',
    name: 'L-GLUTAMINE',
    categoryId: 'recovery-peptides',
    categoryName: 'Recovery Peptides',
    image: '/assets/products/l_glutamine.png',
    imageBg: 'light',
    purityNote: '100% Pure L-Glutamine · 40 Servings (200g)',
    shortDescription:
      'Micronized 100% pure L-Glutamine amino powder (200g / 40 servings) for gut and tissue recovery.',
    description:
      'Pharmaceutical-purity fermented L-Glutamine supplied in a 200g unflavored laboratory tub providing 40 calibrated 5g servings for immune and nitrogen-balance assays.',
    specs: [
      { label: 'Net Weight', value: '200 g (40 Servings)' },
      { label: 'Purity', value: '100% Free-Form L-Glutamine' },
      { label: 'Solubility', value: 'Instant Micronized' },
    ],
    variants: [
      { id: 'lglu-200', label: '1 Tub (200g / 40 Servings)', price: 70.0, stock: 24 },
      { id: 'lglu-400', label: '2 Tubs (400g Total)', price: 132.0, stock: 10 },
    ],
  },
  {
    id: 'prod-amino-complex',
    sku: 'SP-REC-606',
    name: 'Amino Complex',
    categoryId: 'recovery-peptides',
    categoryName: 'Recovery Peptides',
    image: '/assets/products/amino_complex.png',
    imageBg: 'light',
    purityNote: 'Full-Spectrum EAA + BCAA Recovery Powder',
    shortDescription:
      'Standardized essential amino acid and leucine-enriched recovery matrix for cellular protein signaling.',
    description:
      'Amino Complex delivers free-form essential amino acids formulated for rapid mTOR pathway activation and muscle tissue recovery under metabolic stress.',
    specs: [
      { label: 'Profile', value: 'Full-Spectrum Free-Form EAAs' },
      { label: 'Testing', value: 'NSF Certified for Sport' },
      { label: 'Net Weight', value: '360 g' },
    ],
    variants: [
      { id: 'amino-1', label: '1 Tub (360g)', price: 60.0, stock: 21 },
      { id: 'amino-2', label: '2 Tubs Recovery Bundle', price: 110.0, stock: 10 },
    ],
  },
  {
    id: 'prod-collagen-complex',
    sku: 'SP-REC-607',
    name: 'COLLAGEN COMPLEX™',
    categoryId: 'recovery-peptides',
    categoryName: 'Recovery Peptides',
    image: '/assets/products/collagen_complex.png',
    imageBg: 'light',
    purityNote: 'Hydrolyzed Type I, II & III Collagen Peptides',
    shortDescription:
      'Bioavailable multi-type hydrolyzed collagen peptide matrix supporting tendon, joint, and dermal integrity.',
    description:
      'COLLAGEN COMPLEX™ combines targeted bioactive collagen peptides engineered for connective-tissue tensile resilience, cartilage matrix synthesis, and dermal elasticity.',
    specs: [
      { label: 'Peptide Types', value: 'Hydrolyzed Type I, II & III' },
      { label: 'Purity', value: 'NSF Tested · Clean Label' },
      { label: 'Solubility', value: 'Cold & Warm Soluble' },
    ],
    variants: [
      { id: 'col-1', label: '1 Tub Standard', price: 67.0, stock: 20 },
      { id: 'col-2', label: '2 Tubs Joint & Dermal Pack', price: 126.0, stock: 9 },
    ],
  },
  {
    id: 'prod-curcumin-complex',
    sku: 'SP-REC-608',
    name: 'Curcumin Complex',
    categoryId: 'recovery-peptides',
    categoryName: 'Recovery Peptides',
    image: '/assets/products/curcumin_complex.png',
    imageBg: 'light',
    purityNote: '60 Softgels · High-Bioavailability Curcuminoids',
    shortDescription:
      '60-softgel bioavailable curcuminoid complex designed for inflammatory modulation and joint recovery.',
    description:
      'Curcumin Complex utilizes phospholipid-bound curcuminoids in 60 softgel capsules to maximize systemic absorption for oxidative-stress and cytokine recovery assays.',
    specs: [
      { label: 'Count', value: '60 Softgels' },
      { label: 'Form', value: 'Bioavailable Lipid-Matrix' },
      { label: 'Focus', value: 'Inflammatory & Joint Recovery' },
    ],
    variants: [
      { id: 'cur-60', label: '1 Bottle (60 Softgels)', price: 62.0, stock: 22 },
      { id: 'cur-120', label: '2 Bottles (120 Softgels)', price: 118.0, stock: 10 },
    ],
  },
  {
    id: 'prod-stylage-m',
    sku: 'SP-FIL-701',
    name: 'Stylage M (2x1ml)',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/stylage_m.png',
    imageBg: 'light',
    purityNote: '2 × 1ml Sterile HA Syringes · Vivacy',
    shortDescription:
      'Cross-linked hyaluronic acid gel (2x1ml) with mannitol antioxidant for mid-to-deep dermal restoration.',
    description:
      'Stylage M (2x1ml) by Vivacy features IPN-Like cross-linked hyaluronic acid stabilized with mannitol, supplied in sealed sterile boxes with two pre-filled syringes.',
    specs: [
      { label: 'Pack Content', value: '2 × 1 ml Pre-Filled Syringes' },
      { label: 'Composition', value: '20 mg/g Cross-Linked HA + Mannitol' },
      { label: 'Sterility', value: 'CE Sterile Medical Gel' },
    ],
    variants: [
      { id: 'sty-1', label: '1 Box (2 × 1ml)', price: 130.0, stock: 16 },
      { id: 'sty-2', label: '2 Boxes (4 × 1ml)', price: 245.0, stock: 7 },
    ],
  },
  {
    id: 'prod-restylane-lyft',
    sku: 'SP-FIL-702',
    name: 'Restylane Lyft Lidocaine 1ml (Perlane)',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/restylane_lyft.png',
    imageBg: 'light',
    purityNote: '1ml Pre-Filled Syringe + 0.3% Lidocaine',
    shortDescription:
      'High G-prime NASHA hyaluronic acid dermal matrix (1ml) with lidocaine for structural lift.',
    description:
      'Restylane Lyft Lidocaine 1ml (formerly Perlane) provides firm, cohesive hyaluronic acid gel structure engineered for deep-dermal and subcutaneous volume studies.',
    specs: [
      { label: 'Syringe Volume', value: '1.0 ml Pre-Filled' },
      { label: 'Anesthetic', value: '0.3% Lidocaine HCl' },
      { label: 'Technology', value: 'NASHA Cross-Linked HA' },
    ],
    variants: [
      { id: 'rlyft-1', label: '1 Box (1 × 1ml Syringe)', price: 55.0, stock: 24 },
      { id: 'rlyft-3', label: '3 Boxes (3 × 1ml Syringes)', price: 155.0, stock: 10 },
    ],
  },
  {
    id: 'prod-juvederm-volbella',
    sku: 'SP-FIL-703',
    name: 'Juvederm Volbella XC',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/juvederm_volbella.png',
    imageBg: 'light',
    purityNote: 'Vycross HA Gel with Lidocaine · Sterile',
    shortDescription:
      'Low-viscosity Vycross hyaluronic acid formulation with lidocaine for fine perioral tissue studies.',
    description:
      'Juvederm Volbella XC combines low- and high-molecular-weight hyaluronic acid via Vycross cross-linking for smooth integration and minimal water uptake.',
    specs: [
      { label: 'Technology', value: 'Vycross Cross-Linked HA' },
      { label: 'Anesthetic', value: '0.3% Lidocaine XC' },
      { label: 'Packaging', value: 'Factory Sealed Carton' },
    ],
    variants: [
      { id: 'jvb-1', label: '1 Box Standard', price: 75.0, stock: 21 },
      { id: 'jvb-2', label: '2 Boxes Clinic Pack', price: 142.0, stock: 9 },
    ],
  },
  {
    id: 'prod-juvederm-ultra',
    sku: 'SP-FIL-704',
    name: 'Juvederm Ultra XC',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/juvederm_ultra.png',
    imageBg: 'light',
    purityNote: 'Hylacross Smooth HA Gel with Lidocaine',
    shortDescription:
      'Smooth-consistency Hylacross hyaluronic acid dermal gel with 0.3% lidocaine in sterile carton.',
    description:
      'Juvederm Ultra XC utilizes Hylacross homogeneous gel technology for supple soft-tissue augmentation and consistent extrusion force.',
    specs: [
      { label: 'Technology', value: 'Hylacross 24 mg/ml HA' },
      { label: 'Anesthetic', value: '0.3% Lidocaine' },
      { label: 'Sterility', value: 'Sealed Sterile Box' },
    ],
    variants: [
      { id: 'juxc-1', label: '1 Box Standard', price: 90.0, stock: 19 },
      { id: 'juxc-2', label: '2 Boxes Clinic Pack', price: 170.0, stock: 8 },
    ],
  },
  {
    id: 'prod-azzalure',
    sku: 'SP-FIL-705',
    name: 'Azzalure 1 Vial',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/azzalure.png',
    imageBg: 'light',
    purityNote: '125 Speywood Units · Botulinum Type A',
    shortDescription:
      'Purified Clostridium botulinum type A neurotoxin complex (125 Speywood units) single sterile vial.',
    description:
      'Azzalure 1 Vial delivers standardized 125 Speywood units of lyophilized botulinum toxin type A–haemagglutinin complex for neuromuscular research applications.',
    specs: [
      { label: 'Potency', value: '125 Speywood Units' },
      { label: 'Form', value: 'Lyophilized Powder Vial' },
      { label: 'Storage', value: '2°C – 8°C Refrigerated' },
    ],
    variants: [
      { id: 'azz-1v', label: '1 Vial (125 Units)', price: 90.0, stock: 18 },
      { id: 'azz-2v', label: '2 Vials (250 Units)', price: 170.0, stock: 8 },
    ],
  },
  {
    id: 'prod-nabota-100u',
    sku: 'SP-FIL-706',
    name: 'Nabota 100 Units',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/nabota_100u.png',
    imageBg: 'light',
    purityNote: 'Daewoong 900 kDa Purified Complex · 100U',
    shortDescription:
      'High-purity 900 kDa botulinum toxin type A (100 units) vacuum-dried sterile vial by Daewoong.',
    description:
      'Nabota 100 Units utilizes patented HI-PURE technology to isolate >=98% intact 900 kDa neurotoxin complex with consistent unit-to-unit potency.',
    specs: [
      { label: 'Potency', value: '100 Units per Vial' },
      { label: 'Purity', value: '>= 98% (900 kDa Complex)' },
      { label: 'Storage', value: '2°C – 8°C Cold-Chain' },
    ],
    variants: [
      { id: 'nab-100', label: '1 Vial (100 Units)', price: 110.0, stock: 17 },
      { id: 'nab-200', label: '2 Vials (200 Units)', price: 208.0, stock: 7 },
    ],
  },
  {
    id: 'prod-jalupro-hmw',
    sku: 'SP-FIL-707',
    name: 'Jalupro HMW (1x1.5ml + 1x1ml)',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/jalupro_hmw.png',
    imageBg: 'light',
    purityNote: 'High-MW HA 1.5ml + Amino Acid Matrix 1ml',
    shortDescription:
      'Dual-component biorevitalization kit pairing high-molecular-weight HA syringe (1.5ml) with amino vial (1ml).',
    description:
      'Jalupro HMW combines a 1.5ml sterile syringe of high-molecular-weight sodium hyaluronate with a 1ml lyophilized amino-acid fibroblast activation solution.',
    specs: [
      { label: 'Kit Format', value: '1 × 1.5 ml Syringe + 1 × 1 ml Vial' },
      { label: 'Actives', value: 'HMW Hyaluronic Acid + Amino Cluster' },
      { label: 'Sterility', value: 'Factory Sealed Box' },
    ],
    variants: [
      { id: 'jal-1', label: '1 Kit (1×1.5ml + 1×1ml)', price: 85.0, stock: 20 },
      { id: 'jal-2', label: '2 Kits Clinic Set', price: 160.0, stock: 8 },
    ],
  },
  {
    id: 'prod-aquashine-softfiller',
    sku: 'SP-FIL-708',
    name: 'Aquashine Softfiller (2x2ml)',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/aquashine_softfiller.png',
    imageBg: 'dark',
    purityNote: '2 × 2ml Bio-Peptide HA Revitalizing Kit',
    shortDescription:
      'Revofil Aquashine Softfiller (2x2ml) combining non-cross-linked HA with biomimetic peptides and vitamins.',
    description:
      'Aquashine Softfiller pairs non-cross-linked hyaluronic acid (15 mg/ml) with bioactive peptides, coenzymes, and amino acids in twin 2ml sterile syringes.',
    specs: [
      { label: 'Pack Content', value: '2 × 2 ml Pre-Filled Syringes' },
      { label: 'Complex', value: 'Biomimetic Peptides + 15 mg/ml HA' },
      { label: 'Brand', value: 'Revofil Caregen' },
    ],
    variants: [
      { id: 'aq-1', label: '1 Box (2 × 2ml)', price: 85.0, stock: 19 },
      { id: 'aq-2', label: '2 Boxes (4 × 2ml)', price: 160.0, stock: 8 },
    ],
  },
  {
    id: 'prod-renuva-filler',
    sku: 'SP-FIL-709',
    name: 'Renuva Filler',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/renuva_filler.png',
    imageBg: 'light',
    purityNote: 'Allograft Adipose Matrix · Regenerative Scaffold',
    shortDescription:
      'Off-the-shelf decellularized allograft adipose extracellular matrix designed to support volume remodeling.',
    description:
      'Renuva Filler provides preserved collagens, growth factors, and extracellular matrix proteins in a sterile scaffold designed for adipose-tissue regeneration research.',
    specs: [
      { label: 'Matrix Type', value: 'Allograft Adipose Extracellular Matrix' },
      { label: 'Packaging', value: 'Sterile Sealed Carton' },
      { label: 'Handling', value: 'Room-Temp Shelf Stable' },
    ],
    variants: [
      { id: 'ren-1', label: '1 × 1.5cc Kit', price: 65.0, stock: 18 },
      { id: 'ren-2', label: '2 × 1.5cc Kit', price: 122.0, stock: 8 },
    ],
  },
  {
    id: 'prod-prx-t33',
    sku: 'SP-FIL-710',
    name: 'PRX-T33',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/prx_t33.png',
    imageBg: 'light',
    purityNote: 'TCA 33% + Kojic Acid + H2O2 · WiQo',
    shortDescription:
      'Patented WiQo PRX-T33 biorevitalizing dermal solution (33% TCA modulated with hydrogen peroxide).',
    description:
      'PRX-T33 pairs 33% trichloroacetic acid with low-dose hydrogen peroxide and kojic acid in an amber septum vial for non-ablative dermal stimulation assays.',
    specs: [
      { label: 'Volume', value: '4 ml Vial / 5-Vial Box' },
      { label: 'Formula', value: '33% TCA + H2O2 + 5% Kojic Acid' },
      { label: 'Storage', value: '2°C – 8°C Refrigerated' },
    ],
    variants: [
      { id: 'prx-1v', label: '1 × 4ml Vial', price: 85.0, stock: 22 },
      { id: 'prx-5v', label: 'Full Box (5 × 4ml)', price: 390.0, stock: 6 },
    ],
  },
  {
    id: 'prod-epipen',
    sku: 'SP-FIL-711',
    name: 'EpiPen 2-Pak',
    categoryId: 'dermal-fillers',
    categoryName: 'Dermal Fillers',
    image: '/assets/products/epipen.png',
    imageBg: 'light',
    purityNote: '0.3 mg Epinephrine Auto-Injectors · Twin Pack',
    shortDescription:
      'Mylan EpiPen 2-Pak containing two 0.3mg epinephrine auto-injectors plus training device.',
    description:
      'EpiPen 2-Pak supplies calibrated 0.3mg epinephrine emergency auto-injectors in sealed manufacturer cartons for clinical emergency readiness.',
    specs: [
      { label: 'Active Dose', value: '0.3 mg Epinephrine per Pen' },
      { label: 'Pack Content', value: '2 Auto-Injectors + Trainer' },
      { label: 'Condition', value: 'Factory Sealed · Long Expiry' },
    ],
    variants: [
      { id: 'epi-2pak', label: '1 × 2-Pak Carton', price: 112.0, originalPrice: 130.0, stock: 16 },
      { id: 'epi-4pak', label: '2 × 2-Pak Cartons', price: 214.0, originalPrice: 260.0, stock: 7 },
    ],
  },
  {
    id: 'prod-viagra-50mg',
    sku: 'SP-ORL-801',
    name: 'VIAGRA (50MG) (50 TABLETS)',
    categoryId: 'orals',
    categoryName: 'Orals',
    image: '/assets/products/sildenafil.png',
    imageBg: 'light',
    purityNote: '50mg Sildenafil · 50-Tablet Research Pack',
    shortDescription:
      'Standardized 50mg Sildenafil citrate oral tablets (50 count) for PDE5 vascular research.',
    description:
      'VIAGRA 50mg supplies sealed blister packs of film-coated sildenafil citrate tablets verified for active content uniformity in cGMP and vascular-relaxation studies.',
    specs: [
      { label: 'Active', value: 'Sildenafil Citrate 50 mg' },
      { label: 'Count', value: '50 Tablets Pack' },
      { label: 'Form', value: 'Film-Coated Blister Tablets' },
    ],
    variants: [
      { id: 'vig-50', label: '50 Tablets Pack', price: 80.0, stock: 26 },
      { id: 'vig-100', label: '100 Tablets Twin Pack', price: 150.0, stock: 11 },
    ],
  },
  {
    id: 'prod-t3-25mcg',
    sku: 'SP-ORL-802',
    name: 'T3 (25MCG) (50 TABLETS)',
    categoryId: 'orals',
    categoryName: 'Orals',
    image: '/assets/products/t3_liothyronine.png',
    imageBg: 'light',
    purityNote: '25 mcg Liothyronine · 50 Tablets',
    shortDescription:
      '50-tablet sealed bottle of Liothyronine Sodium (T3) standardized at 25 mcg per tablet.',
    description:
      'T3 (25 mcg) provides precisely dosed triiodothyronine tablets for basal metabolic rate, mitochondrial thermogenesis, and thyroid-receptor pathway assays.',
    specs: [
      { label: 'Active', value: 'Liothyronine Sodium (T3) 25 mcg' },
      { label: 'Count', value: '50 Tablets per Bottle' },
      { label: 'Packaging', value: 'Tamper-Sealed Bottle' },
    ],
    variants: [
      { id: 't3-50', label: '1 Bottle (50 Tablets)', price: 80.0, stock: 23 },
      { id: 't3-100', label: '2 Bottles (100 Tablets)', price: 150.0, stock: 10 },
    ],
  },
  {
    id: 'prod-nolvadex-25mg',
    sku: 'SP-ORL-803',
    name: 'NOLVADEX (25MG) (50 TABLETS)',
    categoryId: 'orals',
    categoryName: 'Orals',
    image: '/assets/products/nolvadex.png',
    imageBg: 'light',
    purityNote: '25mg Tamoxifen Citrate · 50 Tablets',
    shortDescription:
      'Tamoxifen Citrate (25mg, 50 tablets) selective estrogen receptor modulator for endocrine research.',
    description:
      'NOLVADEX (25mg) is supplied in a sealed pouch containing 50 precision-dosed oral tablets verified for estrogen-receptor antagonism and endocrine axis studies.',
    specs: [
      { label: 'Active', value: 'Tamoxifen Citrate 25 mg' },
      { label: 'Count', value: '50 Tablets' },
      { label: 'Purity Assay', value: '99% Content Verified' },
    ],
    variants: [
      { id: 'nol-50', label: '1 Pack (50 Tablets)', price: 80.0, stock: 22 },
      { id: 'nol-100', label: '2 Packs (100 Tablets)', price: 150.0, stock: 9 },
    ],
  },
  {
    id: 'prod-clomid-50mg',
    sku: 'SP-ORL-804',
    name: 'CLOMID (50MG) (50 TABLETS)',
    categoryId: 'orals',
    categoryName: 'Orals',
    image: '/assets/products/clomid.png',
    imageBg: 'light',
    purityNote: '50mg Clomiphene Citrate · 50 Tablets',
    shortDescription:
      'Blister-packed Clomiphene Citrate 50mg oral tablets (50 count) for HPTA gonadotropin research.',
    description:
      'CLOMID (50mg) supplies standardized Clomiphene Citrate tablets in factory blister strips engineered for hypothalamic-pituitary-gonadal axis studies.',
    specs: [
      { label: 'Active', value: 'Clomiphene Citrate 50 mg' },
      { label: 'Count', value: '50 Tablets Pack' },
      { label: 'Form', value: 'Blister-Sealed Oral Tablets' },
    ],
    variants: [
      { id: 'clo-50', label: '1 Box (50 Tablets)', price: 80.0, stock: 21 },
      { id: 'clo-100', label: '2 Boxes (100 Tablets)', price: 150.0, stock: 9 },
    ],
  },
  {
    id: 'prod-clenbuterol-100mcg',
    sku: 'SP-ORL-805',
    name: 'CLENBUTEROL (100MCG) (50 TABLETS)',
    categoryId: 'orals',
    categoryName: 'Orals',
    image: '/assets/products/clenbuterol.png',
    imageBg: 'light',
    purityNote: 'Beta-2 Adrenergic Agonist · Oral Tablets',
    shortDescription:
      'High-potency Clenbuterol Hydrochloride oral tablets standardized for beta-2 thermogenic assays.',
    description:
      'CLENBUTEROL oral tablets are supplied in tamper-evident sealed bottles for beta-2 adrenergic receptor activation, bronchodilation, and lipolysis research.',
    specs: [
      { label: 'Active', value: 'Clenbuterol Hydrochloride' },
      { label: 'Count', value: '50 Tablets Pack' },
      { label: 'Form', value: 'Sealed Bottle' },
    ],
    variants: [
      { id: 'clen-50', label: '1 Pack (50 Tablets)', price: 80.0, stock: 24 },
      { id: 'clen-100', label: '2 Packs (100 Tablets)', price: 150.0, stock: 10 },
    ],
  },
  {
    id: 'prod-zio-shredz-20mg',
    sku: 'SP-ORL-806',
    name: 'ZIO SHREDZ (20MG) (50 TABLETS)',
    categoryId: 'orals',
    categoryName: 'Orals',
    image: '/assets/products/zio_shredz.png',
    imageBg: 'dark',
    purityNote: '20mg Metabolic Compound · 50 Tablets',
    shortDescription:
      'High-potency 20mg ZIO SHREDZ metabolic and lean-partitioning tablets (50 count bottle).',
    description:
      'ZIO SHREDZ (20mg) comes in an amber laboratory bottle containing 50 precision-pressed tablets formulated for metabolic-rate and body-composition research.',
    specs: [
      { label: 'Strength', value: '20 mg per Tablet' },
      { label: 'Count', value: '50 Tablets' },
      { label: 'Packaging', value: 'Amber Sealed Bottle' },
    ],
    variants: [
      { id: 'zio-50', label: '1 Bottle (50 Tablets)', price: 115.0, stock: 17 },
      { id: 'zio-100', label: '2 Bottles (100 Tablets)', price: 215.0, stock: 7 },
    ],
  },
  {
    id: 'prod-halo-10mg',
    sku: 'SP-ORL-807',
    name: 'HALO (10MG) (50 TABLETS)',
    categoryId: 'orals',
    categoryName: 'Orals',
    image: '/assets/products/halo_10mg.png',
    imageBg: 'light',
    purityNote: '10mg Oral Tablets USP · 50 Count',
    shortDescription:
      'Standardized 10mg Halo USP oral tablets (50 count) in sealed fusion laboratory bottle.',
    description:
      'HALO (10mg) provides 50 precision-pressed oral tablets verified for active uniformity and assay stability in androgen-receptor signaling studies.',
    specs: [
      { label: 'Strength', value: '10 mg per Tablet' },
      { label: 'Count', value: '50 Tablets' },
      { label: 'Grade', value: 'USP Analytical Assay' },
    ],
    variants: [
      { id: 'halo-50', label: '1 Bottle (50 Tablets)', price: 110.0, stock: 15 },
      { id: 'halo-100', label: '2 Bottles (100 Tablets)', price: 208.0, stock: 6 },
    ],
  },
  {
    id: 'prod-anavar-20mg',
    sku: 'SP-ORL-808',
    name: 'ANAVAR (20MG) (50 TABLETS)',
    categoryId: 'orals',
    categoryName: 'Orals',
    image: '/assets/products/anavar_20mg.png',
    imageBg: 'light',
    purityNote: '20mg Oxandrolone · 50 Tablets Sealed Pouch',
    shortDescription:
      'Oxandrolone 20mg oral research tablets (50 count) sealed in protective holographic foil pouch.',
    description:
      'ANAVAR (20mg) supplies 50 tablets of standardized Oxandrolone in a tamper-evident foil pouch for nitrogen-retention and anabolic-receptor research.',
    specs: [
      { label: 'Active', value: 'Oxandrolone 20 mg' },
      { label: 'Count', value: '50 Tablets per Pouch' },
      { label: 'Packaging', value: 'Tamper-Sealed Foil Pouch' },
    ],
    variants: [
      { id: 'ana-50', label: '1 Pouch (50 Tablets)', price: 110.0, stock: 20 },
      { id: 'ana-100', label: '2 Pouches (100 Tablets)', price: 208.0, stock: 8 },
    ],
  },
];

export const CATEGORIES = CATEGORY_DEFINITIONS.map((cat) => ({
  ...cat,
  count: PRODUCTS.filter((product) => product.categoryId === cat.id).length,
}));

/**
 * Verified client & research facility testimonials.
 */
export const TESTIMONIALS = [
  {
    id: 'test-1',
    name: 'Dr. Hannah Lindqvist',
    role: 'Principal Assay Chemist',
    organization: 'Cascade BioAnalytics',
    productPurchased: 'RETATRUTIDE · 5 × 10mg Kit',
    rating: 5,
    quote:
      'Previously we lost two weeks per order re-running external LC-MS checks when suppliers shipped unverified lots. Switching to sino_pepts cut our intake verification time to under 24 hours because every vial arrived with matching HPLC chromatograms.',
    verifiedDate: 'October 2026',
  },
  {
    id: 'test-2',
    name: 'Marcus Okafor',
    role: 'Procurement Lead',
    organization: 'Northstar Longevity Lab',
    productPurchased: 'Tesamorelin 10mg & Bacteriostatic Water',
    rating: 5,
    quote:
      'Temperature-buffered packaging and direct bank transfer settlement solved our recurring cold-chain delays. Across four quarterly restocks, every lyophilized cake reconstituted crystal clear with zero lot variance.',
    verifiedDate: 'November 2026',
  },
  {
    id: 'test-3',
    name: 'Elena Rostova, PhD',
    role: 'Cellular Energetics Researcher',
    organization: 'Pacific Rim Metabolic Institute',
    productPurchased: 'NAD+ 500mg & MOTS-C 10mg',
    rating: 5,
    quote:
      'Our NAD+ and MOTS-C cellular assays showed noticeable run-to-run drift with prior vendors. Since standardizing on sino_pepts batches with documented Karl Fischer moisture and purity assays, our baseline assay reproducibility improved immediately.',
    verifiedDate: 'October 2026',
  },
  {
    id: 'test-4',
    name: 'David Takahashi',
    role: 'Operations Director',
    organization: 'Beacon Peptide Research',
    productPurchased: 'SEMAGLUTIDE & LIPO-C 10ml',
    rating: 5,
    quote:
      'Having printed batch Certificates of Analysis packed directly inside the parcel alongside instant carrier tracking eliminated missing paperwork during our ISO audit.',
    verifiedDate: 'November 2026',
  },
];

