import { BASELINE_HISTORICAL_YEAR, formatMetricValue, getIndicator } from '../../data/indicators';
import {
  computeRegionStats,
  getMetricValue,
  getRegionRanking,
} from '../../engine/analyticsEngine';
import { diagnoseRegion } from '../../engine/diagnosticEngine';
import { DEFAULT_PEER_METRIC_IDS, findStatisticalPeers } from '../../engine/peerMatcher';
import type { RegionRecord } from '../../types/telemetry';

export type RaporThemePreset = 'obsidian' | 'telemetry' | 'paradox';

export interface RaporThemeConfig {
  id: RaporThemePreset;
  label: string;
  tagline: string;
  bgStart: string;
  bgEnd: string;
  gridColor: string;
  accent: string;
  accentSecondary: string;
  accentSoft: string;
  accentBorder: string;
  cardBg: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
}

export const RAPOR_THEMES: Record<RaporThemePreset, RaporThemeConfig> = {
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    tagline: 'Kisi kartografi gelap · Aksen Cyan',
    bgStart: '#060A12',
    bgEnd: '#0B1324',
    gridColor: 'rgba(34, 211, 238, 0.065)',
    accent: '#22D3EE',
    accentSecondary: '#38BDF8',
    accentSoft: 'rgba(34, 211, 238, 0.14)',
    accentBorder: 'rgba(34, 211, 238, 0.45)',
    cardBg: 'rgba(15, 23, 42, 0.78)',
    cardBorder: 'rgba(51, 65, 85, 0.75)',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
  },
  telemetry: {
    id: 'telemetry',
    label: 'Telemetry',
    tagline: 'Deep navy radar · Aksen Emerald',
    bgStart: '#071326',
    bgEnd: '#0B1120',
    gridColor: 'rgba(16, 185, 129, 0.07)',
    accent: '#10B981',
    accentSecondary: '#22D3EE',
    accentSoft: 'rgba(16, 185, 129, 0.15)',
    accentBorder: 'rgba(16, 185, 129, 0.48)',
    cardBg: 'rgba(9, 25, 43, 0.80)',
    cardBorder: 'rgba(30, 64, 92, 0.72)',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#8CA3BA',
  },
  paradox: {
    id: 'paradox',
    label: 'Paradox',
    tagline: 'Obsidian hangat · Amber & Coral',
    bgStart: '#100B06',
    bgEnd: '#1A1109',
    gridColor: 'rgba(245, 158, 11, 0.075)',
    accent: '#F59E0B',
    accentSecondary: '#FB7185',
    accentSoft: 'rgba(245, 158, 11, 0.16)',
    accentBorder: 'rgba(245, 158, 11, 0.50)',
    cardBg: 'rgba(28, 19, 12, 0.82)',
    cardBorder: 'rgba(120, 74, 34, 0.55)',
    textPrimary: '#FFFBEB',
    textSecondary: '#E7DAC6',
    textMuted: '#B8A28A',
  },
};

export interface RaporCardPayload {
  record: RegionRecord;
  year: number;
  totalInLevel: number;
  archetypeLabel: string;
  archetypeShortLabel: string;
  pdrbValue: string;
  pdrbRankText: string;
  pdrbDeltaText: string;
  ipmValue: string;
  ipmPercentileText: string;
  ipmRankText: string;
  internetValue: string;
  povertyValue: string;
  internetDeltaText: string;
  rootCauseSummary: string;
  topOpportunityTitle: string;
  topOpportunityDetail: string;
  twinHeading: string;
  twinName: string;
  twinSublabel: string;
  twinSimilarityPct: number;
}

function firstSentence(text: string): string {
  const parts = text.split(/(?<!\b(?:Kab|Kep|Prov|No|Jt|Rp|Dr))\.\s+/);
  const first = (parts[0] ?? text).trim();
  return first.endsWith('.') ? first : `${first}.`;
}

export function buildRaporPayload(
  record: RegionRecord,
  levelRecords: RegionRecord[],
  year = BASELINE_HISTORICAL_YEAR,
): RaporCardPayload {
  const pdrbInd = getIndicator('pdrb_per_kapita');
  const ipmInd = getIndicator('ipm');
  const inetInd = getIndicator('internet_listrik');
  const povInd = getIndicator('kemiskinan');

  const pdrbStats = computeRegionStats(levelRecords, 'pdrb_per_kapita', year);
  const inetStats = computeRegionStats(levelRecords, 'internet_listrik', year);
  const povStats = computeRegionStats(levelRecords, 'kemiskinan', year);

  const pdrbVal = getMetricValue(record, 'pdrb_per_kapita', year);
  const ipmVal = getMetricValue(record, 'ipm', year);
  const inetVal = getMetricValue(record, 'internet_listrik', year);
  const povVal = getMetricValue(record, 'kemiskinan', year);

  const pdrbRank = getRegionRanking(
    levelRecords,
    record.bpsCode,
    'pdrb_per_kapita',
    year,
    'higher-is-better',
  );
  const ipmRank = getRegionRanking(levelRecords, record.bpsCode, 'ipm', year, 'higher-is-better');

  const diagnostic = diagnoseRegion(record, levelRecords, year);
  const peers = findStatisticalPeers(levelRecords, record.bpsCode, DEFAULT_PEER_METRIC_IDS, year, 12);
  const crossIslandPeer = peers.find((p) => p.record.islandGroup !== record.islandGroup);
  const bestPeer = crossIslandPeer ?? peers[0] ?? null;

  const total = levelRecords.length;
  const pdrbDiffPct =
    Math.abs(pdrbStats.median) > 1e-6
      ? ((pdrbVal - pdrbStats.median) / pdrbStats.median) * 100
      : 0;
  const inetDiffPp = inetVal - inetStats.median;
  const povDiffPp = povVal - povStats.median;

  const topAction = diagnostic.communityActions[0] ?? diagnostic.governmentActions[0];
  const rootCauseRaw =
    diagnostic.primaryBottleneck.paradoxExplanation ??
    diagnostic.primaryBottleneck.rootCauseNarrative;

  const ipmTopPct = ipmRank
    ? Math.max(1, Math.min(99, Math.round(100 - ipmRank.percentile)))
    : 50;

  return {
    record,
    year,
    totalInLevel: total,
    archetypeLabel: diagnostic.primaryBottleneck.label,
    archetypeShortLabel: diagnostic.primaryBottleneck.shortLabel.toUpperCase(),
    pdrbValue: `Rp ${formatMetricValue(pdrbVal, pdrbInd)} Jt`,
    pdrbRankText: pdrbRank ? `#${pdrbRank.nationalRank} / ${total}` : `— / ${total}`,
    pdrbDeltaText: `${pdrbDiffPct >= 0 ? '+' : ''}${pdrbDiffPct.toFixed(0)}% vs median nasional`,
    ipmValue: `${formatMetricValue(ipmVal, ipmInd)}`,
    ipmPercentileText: `Persentil ${Math.round(ipmRank?.percentile ?? 50)} (Top ${ipmTopPct}%)`,
    ipmRankText: ipmRank ? `#${ipmRank.nationalRank} / ${total}` : `— / ${total}`,
    internetValue: `${formatMetricValue(inetVal, inetInd)}%`,
    povertyValue: `${formatMetricValue(povVal, povInd)}%`,
    internetDeltaText: `Internet ${inetDiffPp >= 0 ? '+' : ''}${inetDiffPp.toFixed(1)} pp · Miskin ${povDiffPp >= 0 ? '+' : ''}${povDiffPp.toFixed(1)} pp vs median`,
    rootCauseSummary: firstSentence(rootCauseRaw),
    topOpportunityTitle: topAction ? topAction.title : 'Diversifikasi & Kemitraan Ekonomi Lokal',
    topOpportunityDetail: topAction
      ? firstSentence(topAction.description)
      : 'Perkuat pengolahan komoditas unggulan daerah dan akses pasar regional.',
    twinHeading: crossIslandPeer
      ? 'DAERAH KEMBARANMU DI PULAU LAIN'
      : 'DAERAH KEMBARAN STATISTIK TERDEKAT',
    twinName: bestPeer ? bestPeer.record.name : 'Tidak tersedia',
    twinSublabel: bestPeer
      ? `${bestPeer.record.provinceName} · ${bestPeer.record.islandGroup}`
      : '—',
    twinSimilarityPct: bestPeer ? Math.round(bestPeer.similarityScore) : 0,
  };
}

/**
 * Draws multi-line wrapped text onto a 2D Canvas context with clean ellipsis overflow protection.
 * Returns the Y coordinate directly below the last drawn line.
 */
export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4,
): number {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      currentLine = candidate;
    } else {
      if (currentLine) {
        lines.push(currentLine);
      }
      currentLine = word;
      if (lines.length === maxLines) break;
    }
  }
  if (currentLine && lines.length < maxLines) {
    lines.push(currentLine);
  }

  // Add ellipsis on the last line if words remain or the last line itself overflows
  const consumedWordCount = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const hasMoreWords = consumedWordCount < words.length;
  if (lines.length > 0 && (hasMoreWords || ctx.measureText(lines[lines.length - 1]).width > maxWidth)) {
    let last = lines[lines.length - 1];
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }

  let cursorY = y;
  for (const line of lines) {
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export const RAPOR_CANVAS_WIDTH = 1080;
export const RAPOR_CANVAS_HEIGHT = 1920;

/**
 * Pure HTML5 Canvas 2D renderer for 1080×1920 (9:16) Story Card "Rapor Kampung Halaman".
 * Awaits `document.fonts.ready` to guarantee crisp Space Grotesk / Plus Jakarta Sans / JetBrains Mono rendering.
 */
export async function renderRaporCardToCanvas(
  canvas: HTMLCanvasElement,
  payload: RaporCardPayload,
  themePreset: RaporThemePreset = 'obsidian',
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed safely with fallback system fonts
    }
  }

  const W = RAPOR_CANVAS_WIDTH;
  const H = RAPOR_CANVAS_HEIGHT;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const t = RAPOR_THEMES[themePreset];
  const PAD = 72;
  const INNER_W = W - PAD * 2;

  // 0. BACKGROUND GRADIENT + CARTOGRAPHIC TEXTURE
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, t.bgStart);
  bgGrad.addColorStop(1, t.bgEnd);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient radial glow at top-right & bottom-left
  const topGlow = ctx.createRadialGradient(W * 0.85, H * 0.14, 20, W * 0.85, H * 0.14, 620);
  topGlow.addColorStop(0, t.accentSoft);
  topGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);

  const botGlow = ctx.createRadialGradient(W * 0.15, H * 0.86, 20, W * 0.15, H * 0.86, 540);
  botGlow.addColorStop(0, themePreset === 'paradox' ? 'rgba(251,113,133,0.12)' : t.accentSoft);
  botGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = botGlow;
  ctx.fillRect(0, 0, W, H);

  // Cartographic gridlines (or subtle radar rings for telemetry theme)
  ctx.save();
  ctx.strokeStyle = t.gridColor;
  ctx.lineWidth = 1;
  const gridStep = 72;
  for (let gx = 0; gx <= W; gx += gridStep) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy <= H; gy += gridStep) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }
  if (themePreset === 'telemetry') {
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.10)';
    ctx.lineWidth = 1.5;
    for (const r of [240, 420, 620]) {
      ctx.beginPath();
      ctx.arc(W * 0.82, 340, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Outer telemetry hairline frame
  ctx.strokeStyle = t.cardBorder;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 32, 32, W - 64, H - 64, 34);
  ctx.stroke();

  // =========================================================================
  // ZONA 1: TOP BAR (y: 78–164)
  // =========================================================================
  ctx.fillStyle = t.accent;
  ctx.fillRect(PAD, 98, 12, 36);

  ctx.fillStyle = t.textSecondary;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.fillText(`NUSANTARA PULSE 3D // RAPOR DAERAH ${payload.year}`, PAD + 26, 102);

  // Right BPS Code badge
  const bpsBadgeText = `BPS ${payload.record.bpsCode}`;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  const badgeTextW = ctx.measureText(bpsBadgeText).width;
  const badgeW = badgeTextW + 44;
  const badgeH = 48;
  const badgeX = W - PAD - badgeW;
  const badgeY = 90;

  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 12);
  ctx.fillStyle = t.accentSoft;
  ctx.fill();
  ctx.strokeStyle = t.accentBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = t.accent;
  ctx.textBaseline = 'middle';
  ctx.fillText(bpsBadgeText, badgeX + 22, badgeY + badgeH / 2 + 1);

  // Subtle divider
  ctx.strokeStyle = t.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD, 168);
  ctx.lineTo(W - PAD, 168);
  ctx.stroke();

  // =========================================================================
  // ZONA 2: HERO IDENTITAS & STEMPEL ARKETIPE (y: 204–482)
  // =========================================================================
  ctx.textBaseline = 'top';
  const provinceLine =
    payload.record.level === 'regency'
      ? `${payload.record.provinceName.toUpperCase()} · ${payload.record.islandGroup.toUpperCase()}`
      : `TINGKAT PROVINSI · ${payload.record.islandGroup.toUpperCase()}`;

  ctx.fillStyle = t.accent;
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText(provinceLine, PAD, 206);

  // Adaptive hero region title font size for ultra-long regency names
  const nameLen = payload.record.name.length;
  const titleFontSize = nameLen > 32 ? 54 : nameLen > 22 ? 62 : 72;
  const titleLineHeight = Math.round(titleFontSize * 1.14);

  ctx.fillStyle = t.textPrimary;
  ctx.font = `700 ${titleFontSize}px "Space Grotesk", "Plus Jakarta Sans", sans-serif`;
  const afterTitleY = drawWrappedText(
    ctx,
    payload.record.name,
    PAD,
    252,
    INNER_W,
    titleLineHeight,
    2,
  );

  // Archetype glowing stamp pill
  const stampLabel = `ARKETIPE · ${payload.archetypeShortLabel}`;
  ctx.font = '700 23px "JetBrains Mono", monospace';
  const stampTextW = ctx.measureText(stampLabel).width;
  const stampW = Math.min(INNER_W, stampTextW + 56);
  const stampH = 58;
  const stampY = Math.min(416, afterTitleY + 20);

  ctx.save();
  ctx.shadowColor = t.accent;
  ctx.shadowBlur = 18;
  drawRoundedRect(ctx, PAD, stampY, stampW, stampH, 16);
  ctx.fillStyle = t.accentSoft;
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, PAD, stampY, stampW, stampH, 16);
  ctx.strokeStyle = t.accentBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = t.accent;
  ctx.textBaseline = 'middle';
  ctx.fillText(stampLabel, PAD + 28, stampY + stampH / 2 + 1);

  // =========================================================================
  // ZONA 3: 3 KARTU ANGKA KONTRAS (y: 512–980)
  // =========================================================================
  ctx.textBaseline = 'top';
  const kpiTopY = 516;
  const cardGap = 24;
  const halfW = (INNER_W - cardGap) / 2;
  const topCardH = 228;
  const wideCardH = 216;

  // Card 3A: PDRB per Kapita
  drawRoundedRect(ctx, PAD, kpiTopY, halfW, topCardH, 24);
  ctx.fillStyle = t.cardBg;
  ctx.fill();
  ctx.strokeStyle = t.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = t.textMuted;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText('PDRB PER KAPITA', PAD + 32, kpiTopY + 28);

  ctx.fillStyle = t.textPrimary;
  ctx.font = '700 50px "JetBrains Mono", monospace';
  ctx.fillText(payload.pdrbValue, PAD + 32, kpiTopY + 74);

  ctx.fillStyle = t.accent;
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText(`Peringkat ${payload.pdrbRankText}`, PAD + 32, kpiTopY + 146);

  ctx.fillStyle = t.textMuted;
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(payload.pdrbDeltaText, PAD + 32, kpiTopY + 184);

  // Card 3B: IPM
  const cardBX = PAD + halfW + cardGap;
  drawRoundedRect(ctx, cardBX, kpiTopY, halfW, topCardH, 24);
  ctx.fillStyle = t.cardBg;
  ctx.fill();
  ctx.strokeStyle = t.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = t.textMuted;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText('INDEKS PEMBANGUNAN (IPM)', cardBX + 32, kpiTopY + 28);

  ctx.fillStyle = t.textPrimary;
  ctx.font = '700 54px "JetBrains Mono", monospace';
  ctx.fillText(payload.ipmValue, cardBX + 32, kpiTopY + 72);

  ctx.fillStyle = t.accentSecondary;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(payload.ipmPercentileText, cardBX + 32, kpiTopY + 146);

  ctx.fillStyle = t.textMuted;
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Peringkat Nasional ${payload.ipmRankText}`, cardBX + 32, kpiTopY + 184);

  // Card 3C: Full-width Internet & Kemiskinan
  const cardCY = kpiTopY + topCardH + cardGap;
  drawRoundedRect(ctx, PAD, cardCY, INNER_W, wideCardH, 24);
  ctx.fillStyle = t.cardBg;
  ctx.fill();
  ctx.strokeStyle = t.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = t.textMuted;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText('AKSES INTERNET & TINGKAT KEMISKINAN', PAD + 34, cardCY + 26);

  // Centered vertical divider inside wide card
  const midX = PAD + INNER_W * 0.5;
  ctx.strokeStyle = t.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(midX, cardCY + 66);
  ctx.lineTo(midX, cardCY + 148);
  ctx.stroke();

  // Left figure: Internet (label stacked cleanly underneath number)
  ctx.fillStyle = t.textPrimary;
  ctx.font = '700 48px "JetBrains Mono", monospace';
  ctx.fillText(payload.internetValue, PAD + 34, cardCY + 64);
  ctx.fillStyle = t.textSecondary;
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Akses internet rumah tangga', PAD + 34, cardCY + 124);

  // Right figure: Kemiskinan (label stacked cleanly underneath number)
  ctx.fillStyle = themePreset === 'paradox' ? '#FB7185' : t.accent;
  ctx.font = '700 48px "JetBrains Mono", monospace';
  ctx.fillText(payload.povertyValue, midX + 36, cardCY + 64);
  ctx.fillStyle = t.textSecondary;
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Tingkat kemiskinan (P0)', midX + 36, cardCY + 124);

  // Median comparison subtitle
  ctx.fillStyle = t.textMuted;
  ctx.font = '500 18.5px "JetBrains Mono", monospace';
  ctx.fillText(payload.internetDeltaText, PAD + 34, cardCY + 172);

  // =========================================================================
  // ZONA 4: FAKTA & PELUANG UTAMA (y: 1008–1376)
  // =========================================================================
  const z4Y = 1008;
  const z4H = 368;
  drawRoundedRect(ctx, PAD, z4Y, INNER_W, z4H, 24);
  ctx.fillStyle = t.cardBg;
  ctx.fill();
  ctx.strokeStyle = t.accentBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Block 1: Fakta / Root Cause
  ctx.fillStyle = t.accent;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('FAKTA KUNCI & AKAR MASALAH', PAD + 36, z4Y + 30);

  ctx.fillStyle = t.textPrimary;
  ctx.font = '500 25px "Plus Jakarta Sans", sans-serif';
  drawWrappedText(ctx, payload.rootCauseSummary, PAD + 36, z4Y + 68, INNER_W - 72, 36, 3);

  // Divider inside Zone 4
  ctx.strokeStyle = t.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD + 36, z4Y + 198);
  ctx.lineTo(W - PAD - 36, z4Y + 198);
  ctx.stroke();

  // Block 2: Peluang Emas Lokal
  ctx.fillStyle = t.accentSecondary;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('PELUANG EMAS LOKAL TERATAS', PAD + 36, z4Y + 218);

  ctx.fillStyle = t.textPrimary;
  ctx.font = '700 26px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
  drawWrappedText(ctx, payload.topOpportunityTitle, PAD + 36, z4Y + 254, INNER_W - 72, 34, 1);

  ctx.fillStyle = t.textSecondary;
  ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
  drawWrappedText(ctx, payload.topOpportunityDetail, PAD + 36, z4Y + 296, INNER_W - 72, 30, 2);

  // =========================================================================
  // ZONA 5: DAERAH KEMBARAN (y: 1408–1648)
  // =========================================================================
  const z5Y = 1408;
  const z5H = 240;
  drawRoundedRect(ctx, PAD, z5Y, INNER_W, z5H, 24);
  ctx.fillStyle = t.cardBg;
  ctx.fill();
  ctx.strokeStyle = t.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = t.textMuted;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(payload.twinHeading, PAD + 36, z5Y + 32);

  ctx.fillStyle = t.textPrimary;
  ctx.font = '700 42px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
  drawWrappedText(ctx, payload.twinName, PAD + 36, z5Y + 76, INNER_W - 290, 48, 2);

  ctx.fillStyle = t.textSecondary;
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(payload.twinSublabel, PAD + 36, z5Y + 182);

  // Similarity pill on right of Zone 5
  const simBoxW = 228;
  const simBoxH = 118;
  const simBoxX = W - PAD - simBoxW - 32;
  const simBoxY = z5Y + 62;
  drawRoundedRect(ctx, simBoxX, simBoxY, simBoxW, simBoxH, 20);
  ctx.fillStyle = t.accentSoft;
  ctx.fill();
  ctx.strokeStyle = t.accentBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = t.accent;
  ctx.font = '700 46px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${payload.twinSimilarityPct}%`, simBoxX + simBoxW / 2, simBoxY + 20);
  ctx.fillStyle = t.textSecondary;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('MIRIP STATISTIK', simBoxX + simBoxW / 2, simBoxY + 80);
  ctx.textAlign = 'left';

  // =========================================================================
  // ZONA 6: FOOTER WATERMARK (y: 1720–1856)
  // =========================================================================
  ctx.strokeStyle = t.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD, 1724);
  ctx.lineTo(W - PAD, 1724);
  ctx.stroke();

  ctx.fillStyle = t.textMuted;
  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Sumber: Snapshot Resmi BPS & Kemenkeu', PAD, 1756);

  ctx.fillStyle = t.textSecondary;
  ctx.font = '500 19px "JetBrains Mono", monospace';
  ctx.fillText('Cek rapor kampung halamanmu gratis:', PAD, 1796);

  ctx.fillStyle = t.accent;
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('nusantarapulse.vercel.app', W - PAD, 1770);
  ctx.textAlign = 'left';
}

export function buildRaporCaption(payload: RaporCardPayload): string {
  return [
    `Rapor Daerah ${payload.year}: ${payload.record.name} (${payload.record.provinceName})`,
    `Arketipe: ${payload.archetypeLabel}`,
    `• PDRB/Kapita: ${payload.pdrbValue} (${payload.pdrbRankText} nasional)`,
    `• IPM: ${payload.ipmValue} (${payload.ipmPercentileText})`,
    `• Akses Internet: ${payload.internetValue} | Kemiskinan: ${payload.povertyValue}`,
    `• Daerah Kembaran: ${payload.twinName} (${payload.twinSimilarityPct}% mirip secara statistik)`,
    '',
    'Cek rapor kampung halamanmu di nusantarapulse.vercel.app/play?tab=rapor',
  ].join('\n');
}

export function slugifyRegionName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function downloadCanvasAsPng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  return new Promise((resolve) => {
    const triggerUrl = (url: string, revoke: boolean) => {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (revoke) {
        window.setTimeout(() => URL.revokeObjectURL(url), 1200);
      }
      resolve();
    };

    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            triggerUrl(URL.createObjectURL(blob), true);
          } else {
            triggerUrl(canvas.toDataURL('image/png'), false);
          }
        },
        'image/png',
        1,
      );
    } else {
      triggerUrl(canvas.toDataURL('image/png'), false);
    }
  });
}
