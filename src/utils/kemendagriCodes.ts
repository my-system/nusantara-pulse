/**
 * Deterministic harmonization between 4-digit BPS codes and Kepmendagri 100.1.1-6117/2022
 * Kemendagri administrative codes (2-digit province or XX.XX regency/city),
 * explicitly handling DKI Jakarta (31.01, 31.71–31.75) and the 4 DOB Papua provinces (93–96).
 */

const PROVINCE_BPS_TO_KEMENDAGRI: Record<string, string> = {
  '1100': '11',
  '1200': '12',
  '1300': '13',
  '1400': '14',
  '1500': '15',
  '1600': '16',
  '1700': '17',
  '1800': '18',
  '1900': '19',
  '2100': '21',
  '3100': '31',
  '3200': '32',
  '3300': '33',
  '3400': '34',
  '3500': '35',
  '3600': '36',
  '5100': '51',
  '5200': '52',
  '5300': '53',
  '6100': '61',
  '6200': '62',
  '6300': '63',
  '6400': '64',
  '6500': '65',
  '7100': '71',
  '7200': '72',
  '7300': '73',
  '7400': '74',
  '7500': '75',
  '7600': '76',
  '8100': '81',
  '8200': '82',
  '9100': '91', // Papua
  '9200': '92', // Papua Barat
  '9300': '93', // Papua Selatan (DOB 2022)
  '9400': '94', // Papua Tengah (DOB 2022)
  '9500': '95', // Papua Pegunungan (DOB 2022)
  '9600': '96', // Papua Barat Daya (DOB 2022)
};

export function bpsToKemendagriCode(bpsCode: string): string {
  const clean = String(bpsCode || '').trim();
  if (clean.length !== 4) return clean;
  if (clean.endsWith('00')) {
    return PROVINCE_BPS_TO_KEMENDAGRI[clean] ?? clean.slice(0, 2);
  }
  const prov = clean.slice(0, 2);
  const reg = clean.slice(2, 4);
  return `${prov}.${reg}`;
}
