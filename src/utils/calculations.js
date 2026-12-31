import { STEEL_MATERIALS, RESIN_CATALOG } from '../data/mockData';

export function formatINR(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(num));
}

export function getSteelInfo(code) {
  return STEEL_MATERIALS.find((m) => m.code === code) || STEEL_MATERIALS[0];
}

export function getResinInfo(code) {
  return RESIN_CATALOG.find((r) => r.code === code) || RESIN_CATALOG[0];
}

export function calcBomRow(row, rateTier = 'avg', customSteelRates = {}) {
  const steel = getSteelInfo(row.material);
  const qty = Number(row.qty) || 0;

  if (row.material === 'STD' || row.unitCostOverride !== null) {
    const unitCost = Number(row.unitCostOverride) || 0;
    return {
      volumeCm3: 0,
      weightKg: 0,
      ratePerKg: 0,
      lineCost: unitCost * qty,
    };
  }

  const L = Number(row.length) || 0;
  const W = Number(row.width) || 0;
  const T = Number(row.thickness) || 0;
  const singleVolCm3 = (L * W * T) / 1000;
  const totalVolCm3 = singleVolCm3 * qty;
  const weightKg = (totalVolCm3 * steel.density) / 1000;
  const customKey = `${row.material}_${rateTier}`;
  const ratePerKg =
    customSteelRates[customKey] !== undefined
      ? Number(customSteelRates[customKey])
      : steel[rateTier] || steel.avg;
  const lineCost = weightKg * ratePerKg;

  return {
    volumeCm3: totalVolCm3,
    weightKg,
    ratePerKg,
    lineCost,
  };
}

export function calcQuoteSummary(mold, rateTier = 'avg', customSteelRates = {}) {
  const rows = mold.bom.map((row) => ({
    ...row,
    calc: calcBomRow(row, rateTier, customSteelRates),
  }));

  const rawSteelCost = rows
    .filter((r) => r.material !== 'STD')
    .reduce((acc, r) => acc + r.calc.lineCost, 0);
  const standardPartsCost = rows
    .filter((r) => r.material === 'STD')
    .reduce((acc, r) => acc + r.calc.lineCost, 0);
  const totalSteelWeightKg = rows.reduce((acc, r) => acc + r.calc.weightKg, 0);

  const m = mold.machining;
  const cncCost = (Number(m.cncHours) || 0) * (Number(m.cncRate) || 0);
  const edmCost = (Number(m.edmHours) || 0) * (Number(m.edmRate) || 0);
  const wireCutCost = (Number(m.wireCutHours) || 0) * (Number(m.wireCutRate) || 0);
  const grindingCost = (Number(m.grindingHours) || 0) * (Number(m.grindingRate) || 0);
  const assemblyCost = (Number(m.assemblyHours) || 0) * (Number(m.assemblyRate) || 0);
  const heatTreatmentCost = Number(m.heatTreatmentCost) || 0;
  const totalMachiningHours =
    (Number(m.cncHours) || 0) +
    (Number(m.edmHours) || 0) +
    (Number(m.wireCutHours) || 0) +
    (Number(m.grindingHours) || 0) +
    (Number(m.assemblyHours) || 0);

  const machiningSubtotal = cncCost + edmCost + wireCutCost + grindingCost + assemblyCost + heatTreatmentCost;
  const directCost = rawSteelCost + standardPartsCost + machiningSubtotal;
  const overheadCost = directCost * ((Number(m.overheadPct) || 0) / 100);
  const subtotalWithOverhead = directCost + overheadCost;
  const profitCost = subtotalWithOverhead * ((Number(m.profitPct) || 0) / 100);
  const targetQuote = subtotalWithOverhead + profitCost;

  // Client context range (Chandrakant's MSME Low vs OEM High rule)
  const lowQuote = subtotalWithOverhead * 1.07; // Minimal margin / functional MSME finish
  const highQuote = subtotalWithOverhead * (1 + (Number(m.profitPct) || 18) / 100 + 0.14); // OEM mirror polish & tight tolerance

  return {
    rows,
    rawSteelCost,
    standardPartsCost,
    totalSteelWeightKg,
    cncCost,
    edmCost,
    wireCutCost,
    grindingCost,
    assemblyCost,
    heatTreatmentCost,
    machiningSubtotal,
    totalMachiningHours,
    directCost,
    overheadCost,
    profitCost,
    lowQuote,
    targetQuote,
    highQuote,
    gst18: targetQuote * 0.18,
    grandTotalWithGst: targetQuote * 1.18,
  };
}

export function calcDfmAndPartCost(partSpecs) {
  const resin = getResinInfo(partSpecs.resin);
  const cavities = Math.max(1, Number(partSpecs.cavities) || 1);
  const projectedTotalCm2 = (Number(partSpecs.projectedAreaCm2) || 100) * cavities;
  // Clamping force (tons) = Projected area (cm2) * Pressure (kg/cm2) / 1000 * 1.2 safety
  const rawTonnage = (projectedTotalCm2 * resin.pressureKgCm2 * 1.15) / 1000;
  const standardPresses = [40, 60, 80, 110, 150, 180, 220, 280, 350, 450, 650];
  const recommendedTonnage = standardPresses.find((t) => t >= rawTonnage) || Math.ceil(rawTonnage / 50) * 50;

  const partWeightG = (Number(partSpecs.partVolumeCm3) || 25) * resin.density;
  const runnerPct = partSpecs.runnerType === 'Hot Runner' ? 0.03 : 0.14;
  const shotWeightG = partWeightG * cavities * (1 + runnerPct);

  const wall = Math.max(1, Number(partSpecs.wallThicknessMm) || 2.5);
  const coolingSec = Math.round(wall * wall * 2.15 + 4);
  const injectionSec = Math.round(2.5 + shotWeightG / 45);
  const cycleSec = coolingSec + injectionSec + 5; // 5s open/eject/close
  const partsPerHour = Math.round((3600 / cycleSec) * cavities * 0.9); // 90% OEE

  const resinCostPerPart = ((shotWeightG / cavities) / 1000) * resin.rate * 1.03; // 3% scrap
  const pressHourlyRate = recommendedTonnage * 3.8 + 220; // INR/hr realistic Indian molding shop rate
  const conversionPerPart = pressHourlyRate / Math.max(1, partsPerHour);
  const totalPartCost = resinCostPerPart + conversionPerPart;

  const dfmRisks = [];
  if (Number(partSpecs.draftAngleMin) < 1.5) {
    dfmRisks.push({ level: 'warning', title: 'Low Draft Angle (< 1.5°)', detail: 'Risk of ejection drag/scratches on textured faces.' });
  }
  if (Number(partSpecs.wallThicknessMm) > 3.5) {
    dfmRisks.push({ level: 'warning', title: 'Thick Wall (> 3.5 mm)', detail: 'Possible sink marks and longer cooling cycle time.' });
  }
  if (partSpecs.hasUndercuts && (Number(partSpecs.slidersCount) > 0 || Number(partSpecs.liftersCount) > 0)) {
    dfmRisks.push({
      level: 'info',
      title: `Side Actions Required (${partSpecs.slidersCount} Sliders, ${partSpecs.liftersCount} Lifters)`,
      detail: 'Adds moving pieces, wear plates, CNC/EDM hours, and vacuum hardening.',
    });
  }
  if (dfmRisks.length === 0) {
    dfmRisks.push({ level: 'ok', title: 'Clean Two-Plate Pull', detail: 'Good draft and uniform wall thickness — low tooling risk.' });
  }

  return {
    resin,
    rawTonnage: Math.round(rawTonnage),
    recommendedTonnage,
    partWeightG,
    shotWeightG,
    coolingSec,
    cycleSec,
    partsPerHour,
    resinCostPerPart,
    conversionPerPart,
    totalPartCost,
    dfmRisks,
  };
}

export function exportBomCsv(mold, quote) {
  const headers = ['SL No', 'Description', 'Length (mm)', 'Width (mm)', 'Thickness (mm)', 'Qty', 'Material', 'Volume (cm3)', 'Weight (kg)', 'Rate (INR/kg)', 'Line Cost (INR)'];
  const lines = [
    [`Infotrans MoldOS Quotation`, mold.moldNo, mold.partName, `Client: ${mold.clientName}`].join(','),
    '',
    headers.join(','),
    ...quote.rows.map((r) =>
      [
        r.slNo,
        `"${r.description.replace(/"/g, '""')}"`,
        r.length || '-',
        r.width || '-',
        r.thickness || '-',
        r.qty,
        r.material,
        r.calc.volumeCm3.toFixed(1),
        r.calc.weightKg.toFixed(2),
        r.calc.ratePerKg || 'STD',
        Math.round(r.calc.lineCost),
      ].join(',')
    ),
    '',
    `Raw Steel Total,,,,,,,,,,${Math.round(quote.rawSteelCost)}`,
    `Standard Parts Total,,,,,,,,,,${Math.round(quote.standardPartsCost)}`,
    `Machining & Heat Treatment,,,,,,,,,,${Math.round(quote.machiningSubtotal)}`,
    `Target Quote (Ex-GST),,,,,,,,,,${Math.round(quote.targetQuote)}`,
    `GST @ 18% (HSN 8480),,,,,,,,,,${Math.round(quote.gst18)}`,
    `Grand Total (Incl GST),,,,,,,,,,${Math.round(quote.grandTotalWithGst)}`,
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${mold.moldNo}_BOM_Quote.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
