import React, { useState, useRef } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  FileUp,
  CheckCircle2,
  AlertTriangle,
  Download,
  Printer,
  Plus,
  Trash2,
  MessageCircle,
  Boxes,
  Compass,
  Info,
  ArrowRight,
  GanttChartSquare,
} from 'lucide-react';
import { STEEL_MATERIALS, RESIN_CATALOG, INITIAL_VENDORS } from '../data/mockData';
import {
  calcQuoteSummary,
  calcDfmAndPartCost,
  formatINR,
  exportBomCsv,
} from '../utils/calculations';

const STEPS = [
  { id: 1, title: 'Upload PDF / 3D', subtitle: 'Dual ingestion' },
  { id: 2, title: 'Direction & DFM', subtitle: 'Tick-box gate' },
  { id: 3, title: 'Square BOM & Wt', subtitle: 'L×W×H → kg' },
  { id: 4, title: 'Steel Rates & RFQ', subtitle: 'Vendor WhatsApp' },
  { id: 5, title: 'CNC/EDM & Quote', subtitle: 'Low–Target–High' },
];

export default function CostingView({
  molds,
  selectedMoldId,
  setSelectedMoldId,
  onUpdateMold,
  onAddMold,
  rateTier,
  setRateTier,
  onPushToProject,
}) {
  const [step, setStep] = useState(1);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [customExcelRef, setCustomExcelRef] = useState(295000);
  const [copiedVendorId, setCopiedVendorId] = useState(null);
  const fileRef = useRef(null);

  const mold = molds.find((m) => m.id === selectedMoldId) || molds[0];
  const quote = calcQuoteSummary(mold, rateTier);
  const dfm = calcDfmAndPartCost(mold.partSpecs);

  const chartData = [
    { name: 'Raw Steel', value: Math.round(quote.rawSteelCost), color: '#0284c7' },
    { name: 'Std Parts', value: Math.round(quote.standardPartsCost), color: '#0ea5e9' },
    { name: 'CNC', value: Math.round(quote.cncCost), color: '#0f766e' },
    { name: 'EDM', value: Math.round(quote.edmCost), color: '#14b8a6' },
    { name: 'Wire/Grind', value: Math.round(quote.wireCutCost + quote.grindingCost), color: '#475569' },
    { name: 'Assy/HT', value: Math.round(quote.assemblyCost + quote.heatTreatmentCost), color: '#64748b' },
    { name: 'OH+Margin', value: Math.round(quote.overheadCost + quote.profitCost), color: '#16a34a' },
  ];

  function updateSpec(field, value) {
    onUpdateMold(mold.id, {
      ...mold,
      partSpecs: { ...mold.partSpecs, [field]: value },
    });
  }

  function updateMachining(field, value) {
    onUpdateMold(mold.id, {
      ...mold,
      machining: { ...mold.machining, [field]: value },
    });
  }

  function updateBomRow(rowId, field, value) {
    onUpdateMold(mold.id, {
      ...mold,
      bom: mold.bom.map((r) => (r.id === rowId ? { ...r, [field]: value } : r)),
    });
  }

  function addBomRow() {
    const nextId = Math.max(0, ...mold.bom.map((r) => r.id)) + 1;
    onUpdateMold(mold.id, {
      ...mold,
      bom: [
        ...mold.bom,
        {
          id: nextId,
          slNo: mold.bom.length + 1,
          description: 'New Mold Plate / Insert',
          length: 120,
          width: 100,
          thickness: 30,
          qty: 1,
          material: 'P-20',
          unitCostOverride: null,
          verified: false,
        },
      ],
    });
  }

  function removeBomRow(rowId) {
    onUpdateMold(mold.id, {
      ...mold,
      bom: mold.bom
        .filter((r) => r.id !== rowId)
        .map((r, i) => ({ ...r, slNo: i + 1 })),
    });
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUploadedPreviewUrl(url);
    setUploadedFileName(file.name);

    const newId = `mold-upload-${Date.now()}`;
    const baseName = file.name.replace(/\.[^.]+$/, '').toUpperCase();
    const isStep = /\.(step|stp|iges|igs)$/i.test(file.name);

    const newMold = {
      ...mold,
      id: newId,
      moldNo: baseName.slice(0, 22),
      partName: isStep ? `3D CAD: ${baseName}` : `PDF Drawing: ${baseName}`,
      pdfFile: isStep ? mold.pdfFile : url,
      pdfLabel: file.name,
      notes: isStep
        ? 'V2 3D STEP geometry upload detected. Volume, shrinkage scaling (1.001x), and parting axis require server-side OpenCASCADE parser — pre-seeded with parametric square mold base for live costing.'
        : 'User-uploaded 2D PDF loaded in preview pane. Auto-detected title block ready for manual verification of rotated BOM plate rows.',
    };
    onAddMold(newMold);
    setSelectedMoldId(newId);
    setStep(2);
    e.target.value = '';
  }

  function buildWhatsAppRfq(vendor) {
    const steelRows = mold.bom.filter((r) => r.material !== 'STD');
    const summaryLines = steelRows
      .slice(0, 6)
      .map((r) => `• ${r.description}: ${r.length}×${r.width}×${r.thickness} mm (Qty ${r.qty}) — ${r.material}`)
      .join('\n');
    const msg = `Namaste ${vendor.name},\n\nInfotrans Designs & Engineering requests your best current rate (₹/kg) & lead time for Mold ${mold.moldNo} (${mold.partName}):\n\n${summaryLines}\nTotal approx. steel wt: ${quote.totalSteelWeightKg.toFixed(1)} kg\n\nPlease reply with delivery days. Thanks — Chandrakant Kushe`;
    return `https://wa.me/${vendor.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`;
  }

  const accuracyVsExcel =
    customExcelRef > 0
      ? Math.max(0, 100 - (Math.abs(quote.targetQuote - customExcelRef) / customExcelRef) * 100)
      : 100;

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Mold Costing &amp; Quotation Engine</h1>
          <p className="text-sm text-slate-500">
            Pre6.ai-inspired DFM &amp; part cost + Chandrakant&apos;s exact square mold base BOM, kg weight, steel RFQ &amp; CNC/EDM quote range.
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <select
            value={selectedMoldId}
            onChange={(e) => setSelectedMoldId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm"
          >
            {molds.map((m) => (
              <option key={m.id} value={m.id}>
                {m.moldNo} — {m.partName}
              </option>
            ))}
          </select>
          <button
            onClick={() => exportBomCsv(mold, quote)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV BOM
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Printer className="h-3.5 w-3.5" /> Print Quote
          </button>
        </div>
      </div>

      {/* 5-Step Progress Bar */}
      <div className="no-print grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STEPS.map((s) => {
          const active = step === s.id;
          const done = step > s.id;
          return (
            <button
              key={s.id}
              onClick={() => setStep(s.id)}
              className={`rounded-xl border p-3 text-left transition ${
                active
                  ? 'border-sky-500 bg-sky-50 shadow-sm ring-1 ring-sky-400/40'
                  : done
                  ? 'border-emerald-200 bg-emerald-50/50'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span className={active ? 'text-sky-700' : done ? 'text-emerald-700' : 'text-slate-500'}>
                  Step {s.id}
                </span>
                {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-900">{s.title}</div>
              <div className="text-[10px] text-slate-500">{s.subtitle}</div>
            </button>
          );
        })}
      </div>

      {/* Sticky Live Quote Summary Strip */}
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-[#0F172A] p-4 text-white sm:grid-cols-5">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Steel Weight</div>
          <div className="mt-0.5 text-lg font-bold tabular-nums">{quote.totalSteelWeightKg.toFixed(1)} kg</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Material + Std</div>
          <div className="mt-0.5 text-lg font-bold tabular-nums">
            {formatINR(quote.rawSteelCost + quote.standardPartsCost)}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Low (MSME)</div>
          <div className="mt-0.5 text-lg font-bold tabular-nums text-amber-300">{formatINR(quote.lowQuote)}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-sky-400">Target Quote (Ex-GST)</div>
          <div className="mt-0.5 text-lg font-bold tabular-nums text-sky-300">{formatINR(quote.targetQuote)}</div>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">High (OEM Mirror)</div>
          <div className="mt-0.5 text-lg font-bold tabular-nums text-emerald-300">{formatINR(quote.highQuote)}</div>
        </div>
      </div>

      {/* STEP 1: UPLOAD & PDF VIEWER */}
      {step === 1 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-4">
            <div
              onClick={() => fileRef.current?.click()}
              className="drafting-grid cursor-pointer rounded-2xl border-2 border-dashed border-sky-400/70 bg-white p-8 text-center hover:border-sky-600 hover:bg-sky-50/40 transition"
            >
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.step,.stp,.iges,.igs,.png,.jpg,.jpeg"
                className="hidden"
                onChange={handleFileUpload}
              />
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                <FileUp className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-900">Upload Mold PDF or 3D STEP</h3>
              <p className="mt-1 text-xs text-slate-500">
                Supports 2D CAD PDFs (auto-reads BOM &amp; title block) or .STEP/.STP (V2 3D geometry route)
              </p>
              {uploadedFileName && (
                <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Loaded: {uploadedFileName}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 text-xs">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Info className="h-4 w-4 text-sky-600" />
                Active Drawing Metadata
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-slate-50 p-2">
                  <div className="text-[10px] text-slate-400">Mould No</div>
                  <div className="font-mono font-semibold text-slate-900">{mold.moldNo}</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <div className="text-[10px] text-slate-400">Part Title</div>
                  <div className="font-semibold text-slate-900">{mold.partName}</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 col-span-2">
                  <div className="text-[10px] text-slate-400">Sections Detected</div>
                  <div className="font-mono text-slate-700">{mold.sections.join(' • ')}</div>
                </div>
              </div>
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-amber-900">
                {mold.notes}
              </div>
              <button
                onClick={() => setStep(2)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Proceed to Extraction Direction &amp; DFM <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
              <span className="font-semibold text-slate-700">Live Drawing Preview: {mold.pdfLabel}</span>
              <a
                href={uploadedPreviewUrl || mold.pdfFile}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-sky-600 hover:underline"
              >
                Open Full PDF ↗
              </a>
            </div>
            <iframe
              title={mold.pdfLabel}
              src={uploadedPreviewUrl || mold.pdfFile}
              className="h-[460px] w-full bg-slate-100"
            />
          </div>
        </div>
      )}

      {/* STEP 2: EXTRACTION DIRECTION TICK-BOX & PRE6.AI DFM */}
      {step === 2 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Human-in-the-loop extraction gate */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Compass className="h-5 w-5 text-sky-600" />
                Extraction Direction Gate (Human Tick-Box)
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                Direct Client Ask
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Chandrakant Sir&apos;s rule: <em>&quot;If extraction direction is wrong, the whole quote is useless. Show me a tick-box first.&quot;</em>
            </p>

            {/* Visual schematic of Mold Opening Axis */}
            <div className="drafting-grid relative flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 py-8 px-4">
              <div className="mb-2 rounded-full bg-sky-600 px-3 py-0.5 text-[10px] font-mono font-bold text-white">
                ↑ CORE / CAVITY PULL: {mold.partSpecs.extractionAxis}
              </div>
              <div className="w-56 rounded-t-lg border-2 border-slate-700 bg-sky-100 py-3 text-center text-xs font-semibold text-slate-800">
                CAVITY PLATE (A-Side)
              </div>
              <div className="flex items-center gap-3 my-1">
                {mold.partSpecs.slidersCount > 0 && (
                  <span className="rounded bg-amber-200 px-2 py-0.5 text-[10px] font-mono font-bold text-amber-900">
                    ← Slider
                  </span>
                )}
                <div className="h-10 w-36 rounded border-2 border-dashed border-sky-600 bg-white flex items-center justify-center text-[11px] font-mono font-bold text-sky-800">
                  {mold.partSpecs.lengthMm}×{mold.partSpecs.widthMm}×{mold.partSpecs.heightMm}
                </div>
                {mold.partSpecs.slidersCount > 1 && (
                  <span className="rounded bg-amber-200 px-2 py-0.5 text-[10px] font-mono font-bold text-amber-900">
                    Slider →
                  </span>
                )}
              </div>
              <div className="w-56 rounded-b-lg border-2 border-slate-700 bg-slate-200 py-3 text-center text-xs font-semibold text-slate-800">
                CORE PLATE (B-Side) + Ejectors
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {['Z+ (Standard Top/Bot)', 'X± (Side Pull)', 'Y± (Front/Back)'].map((ax) => {
                  const code = ax.split(' ')[0];
                  return (
                    <button
                      key={code}
                      onClick={() => updateSpec('extractionAxis', code)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                        mold.partSpecs.extractionAxis === code
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {ax}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-xl border-2 border-emerald-200 bg-emerald-50 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={mold.partSpecs.extractionApproved}
                onChange={(e) => updateSpec('extractionApproved', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
              />
              <div className="text-xs">
                <div className="font-bold text-emerald-900">
                  Approve Extraction Direction ({mold.partSpecs.extractionAxis})
                </div>
                <div className="text-emerald-800">
                  Confirms minimum undercuts for parting line before locking mold base BOM &amp; quote.
                </div>
              </div>
            </label>
          </div>

          {/* Pre6.ai DFM & Press Tonnage / Part Cost */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">Pre6.ai-Style DFM &amp; Part Cost Estimator</h2>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div>
                <label className="text-slate-500">Plastic Resin</label>
                <select
                  value={mold.partSpecs.resin}
                  onChange={(e) => updateSpec('resin', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold"
                >
                  {RESIN_CATALOG.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.code} (₹{r.rate}/kg)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-500">Cavities</label>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={mold.partSpecs.cavities}
                  onChange={(e) => updateSpec('cavities', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500">Wall (mm)</label>
                <input
                  type="number"
                  step={0.1}
                  value={mold.partSpecs.wallThicknessMm}
                  onChange={(e) => updateSpec('wallThicknessMm', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500">Draft Angle (°)</label>
                <input
                  type="number"
                  step={0.1}
                  value={mold.partSpecs.draftAngleMin}
                  onChange={(e) => updateSpec('draftAngleMin', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500">Sliders (Side)</label>
                <input
                  type="number"
                  min={0}
                  value={mold.partSpecs.slidersCount}
                  onChange={(e) => updateSpec('slidersCount', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500">Runner Type</label>
                <select
                  value={mold.partSpecs.runnerType}
                  onChange={(e) => updateSpec('runnerType', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  <option>Cold Runner</option>
                  <option>Hot Runner</option>
                </select>
              </div>
            </div>

            {/* Output Metrics */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <div className="text-[10px] text-slate-500 uppercase">Press Tonnage</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-sky-700">{dfm.recommendedTonnage} T</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <div className="text-[10px] text-slate-500 uppercase">Cycle Time</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-slate-900">{dfm.cycleSec} s</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <div className="text-[10px] text-slate-500 uppercase">Shot Weight</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-slate-900">{dfm.shotWeightG.toFixed(0)} g</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                <div className="text-[10px] text-slate-500 uppercase">Part Cost</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
                  ₹{dfm.totalPartCost.toFixed(2)}
                </div>
              </div>
            </div>

            {/* DFM Risk Flags */}
            <div className="space-y-2">
              {dfm.dfmRisks.map((r, i) => (
                <div
                  key={i}
                  className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                    r.level === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : r.level === 'info'
                      ? 'bg-sky-50 border-sky-200 text-sky-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  {r.level === 'warning' ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                  )}
                  <div>
                    <span className="font-semibold">{r.title}:</span> {r.detail}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => setStep(3)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Generate Square Mold Base &amp; BOM Table <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: SQUARE MOLD BASE BOM & WEIGHT CALCULATOR */}
      {step === 3 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Boxes className="h-5 w-5 text-sky-600" />
                Square Mold Base &amp; Bill of Materials (Exact PDF Table Schema)
              </h2>
              <p className="text-xs text-slate-500">
                99.9% square plates standard. Auto-calculates <span className="font-mono">Weight (kg) = L×W×H / 1000 × Density (7.85 g/cm³)</span>. Edit any cell live!
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={addBomRow}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add Plate
              </button>
              <button
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Vendor Rates <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-2.5 py-2.5">SL</th>
                  <th className="px-2 py-2.5">Description</th>
                  <th className="px-1.5 py-2.5 text-right whitespace-nowrap">L</th>
                  <th className="px-1.5 py-2.5 text-right whitespace-nowrap">W</th>
                  <th className="px-1.5 py-2.5 text-right whitespace-nowrap">T</th>
                  <th className="px-1.5 py-2.5 text-right">Qty</th>
                  <th className="px-2 py-2.5 whitespace-nowrap">Matl.</th>
                  <th className="px-2 py-2.5 text-right whitespace-nowrap">Wt (kg)</th>
                  <th className="px-2 py-2.5 text-right whitespace-nowrap">Rate</th>
                  <th className="px-2 py-2.5 text-right whitespace-nowrap">Cost (₹)</th>
                  <th className="px-2 py-2.5 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quote.rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-2.5 py-2 font-mono text-slate-500">{r.slNo}</td>
                    <td className="px-2 py-2 min-w-[165px]">
                      <input
                        value={r.description}
                        onChange={(e) => updateBomRow(r.id, 'description', e.target.value)}
                        title={r.description}
                        className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 font-medium text-slate-900 hover:border-slate-300 focus:border-sky-500 focus:bg-white focus:outline-none truncate"
                      />
                    </td>
                    <td className="px-1 py-2 text-right">
                      {r.material === 'STD' ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <input
                          type="number"
                          value={r.length}
                          onChange={(e) => updateBomRow(r.id, 'length', Number(e.target.value))}
                          className="w-14 rounded border border-slate-200 px-1 py-0.5 text-right font-mono tabular-nums"
                        />
                      )}
                    </td>
                    <td className="px-1 py-2 text-right">
                      {r.material === 'STD' ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <input
                          type="number"
                          value={r.width}
                          onChange={(e) => updateBomRow(r.id, 'width', Number(e.target.value))}
                          className="w-14 rounded border border-slate-200 px-1 py-0.5 text-right font-mono tabular-nums"
                        />
                      )}
                    </td>
                    <td className="px-1 py-2 text-right">
                      {r.material === 'STD' ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <input
                          type="number"
                          value={r.thickness}
                          onChange={(e) => updateBomRow(r.id, 'thickness', Number(e.target.value))}
                          className="w-12 rounded border border-slate-200 px-1 py-0.5 text-right font-mono tabular-nums"
                        />
                      )}
                    </td>
                    <td className="px-1 py-2 text-right">
                      <input
                        type="number"
                        min={1}
                        value={r.qty}
                        onChange={(e) => updateBomRow(r.id, 'qty', Number(e.target.value))}
                        className="w-11 rounded border border-slate-200 px-1 py-0.5 text-right font-mono tabular-nums"
                      />
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <select
                        value={r.material}
                        onChange={(e) => {
                          const mat = e.target.value;
                          updateBomRow(r.id, 'material', mat);
                          if (mat === 'STD' && r.unitCostOverride === null) {
                            updateBomRow(r.id, 'unitCostOverride', 1500);
                          }
                        }}
                        className="min-w-[68px] whitespace-nowrap rounded border border-slate-200 bg-white px-1 py-0.5 font-mono text-[11px] font-semibold"
                      >
                        {STEEL_MATERIALS.map((sm) => (
                          <option key={sm.code} value={sm.code}>
                            {sm.code}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {r.material === 'STD' ? '—' : r.calc.weightKg.toFixed(2)}
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {r.material === 'STD' ? (
                        <input
                          type="number"
                          value={r.unitCostOverride ?? 0}
                          onChange={(e) => updateBomRow(r.id, 'unitCostOverride', Number(e.target.value))}
                          className="w-16 rounded border border-slate-200 px-1 py-0.5 text-right font-mono text-slate-800"
                        />
                      ) : (
                        `₹${r.calc.ratePerKg}/kg`
                      )}
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatINR(r.calc.lineCost)}
                    </td>
                    <td className="px-2 py-2 text-center">
                      <button
                        onClick={() => removeBomRow(r.id)}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-bold text-slate-900">
                <tr>
                  <td colSpan={7} className="px-3 py-3 text-right uppercase text-xs text-slate-500">
                    Total Raw Steel + Bought-Out Standard Parts
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {quote.totalSteelWeightKg.toFixed(2)} kg
                  </td>
                  <td />
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-sky-700">
                    {formatINR(quote.rawSteelCost + quote.standardPartsCost)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* STEP 4: LIVE MARKET STEEL RATES & WHATSAPP VENDOR RFQ */}
      {step === 4 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Market Steel Rate Tier</h2>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
                {['low', 'avg', 'high'].map((t) => (
                  <button
                    key={t}
                    onClick={() => setRateTier(t)}
                    className={`rounded-md px-3 py-1 uppercase transition ${
                      rateTier === t ? 'bg-white text-sky-700 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Chandrakant&apos;s rule: when vendor quotes take time, use Mumbai market Low / Avg / High benchmark steel range immediately.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-3 py-2">Grade</th>
                    <th className="px-3 py-2 text-right">Low</th>
                    <th className="px-3 py-2 text-right">Avg</th>
                    <th className="px-3 py-2 text-right">High</th>
                    <th className="px-3 py-2 text-right">Density</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {STEEL_MATERIALS.filter((s) => s.code !== 'STD').map((s) => (
                    <tr key={s.code}>
                      <td className="px-3 py-2">
                        <div className="font-mono font-bold text-slate-900">{s.code}</div>
                        <div className="text-[10px] text-slate-500">{s.use}</div>
                      </td>
                      <td className={`px-3 py-2 text-right font-mono ${rateTier === 'low' ? 'font-bold text-sky-700' : 'text-slate-500'}`}>₹{s.low}</td>
                      <td className={`px-3 py-2 text-right font-mono ${rateTier === 'avg' ? 'font-bold text-sky-700' : 'text-slate-500'}`}>₹{s.avg}</td>
                      <td className={`px-3 py-2 text-right font-mono ${rateTier === 'high' ? 'font-bold text-sky-700' : 'text-slate-500'}`}>₹{s.high}</td>
                      <td className="px-3 py-2 text-right font-mono text-slate-500">{s.density}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">1-Click WhatsApp Vendor RFQ Loop</h2>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                5 Mumbai Vendors
              </span>
            </div>
            <div className="space-y-2.5">
              {INITIAL_VENDORS.map((v) => (
                <div key={v.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs">
                    <div className="font-bold text-slate-900">{v.name}</div>
                    <div className="text-slate-500">{v.city} • {v.specialty}</div>
                    <div className="mt-0.5 text-[11px] text-slate-600">
                      Reliability: <span className="font-semibold text-emerald-700">{v.reliability}</span> • Avg reply: {v.lastQuoteDays}d
                      {v.activeRateP20 && <span className="ml-2 font-mono text-sky-700">P-20: ₹{v.activeRateP20}/kg</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={buildWhatsAppRfq(v)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Send RFQ
                    </a>
                    {copiedVendorId === v.id && (
                      <span className="text-[10px] text-emerald-700">Sent</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => setStep(5)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Proceed to CNC/EDM Hours &amp; Final Quote <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: CNC / EDM HOURS, COST BREAKDOWN & QUOTE RANGE */}
      {step === 5 && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="xl:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">V1 Beta Machining Hours Input</h2>
              <p className="text-xs text-slate-500">
                V1 asks you for CNC/EDM hours directly; after 50–100 parallel molds, V2 ML predicts them from 3D pocket volume.
              </p>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { label: 'CNC Machining', hrKey: 'cncHours', rateKey: 'cncRate' },
                { label: 'EDM (Spark Erosion)', hrKey: 'edmHours', rateKey: 'edmRate' },
                { label: 'Wire-Cut EDM', hrKey: 'wireCutHours', rateKey: 'wireCutRate' },
                { label: 'Surface Grinding', hrKey: 'grindingHours', rateKey: 'grindingRate' },
                { label: 'Assembly & Fitting', hrKey: 'assemblyHours', rateKey: 'assemblyRate' },
              ].map((row) => (
                <div key={row.hrKey} className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-5 font-medium text-slate-700">{row.label}</label>
                  <div className="col-span-3 flex items-center gap-1">
                    <input
                      type="number"
                      value={mold.machining[row.hrKey]}
                      onChange={(e) => updateMachining(row.hrKey, Number(e.target.value))}
                      className="w-full rounded border border-slate-300 px-2 py-1 text-right font-mono"
                    />
                    <span className="text-[10px] text-slate-400">h</span>
                  </div>
                  <div className="col-span-4 flex items-center gap-1">
                    <span className="text-[10px] text-slate-400">₹</span>
                    <input
                      type="number"
                      value={mold.machining[row.rateKey]}
                      onChange={(e) => updateMachining(row.rateKey, Number(e.target.value))}
                      className="w-full rounded border border-slate-300 px-2 py-1 text-right font-mono"
                    />
                    <span className="text-[10px] text-slate-400">/h</span>
                  </div>
                </div>
              ))}

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200">
                <div>
                  <label className="text-slate-500">Heat Treat (₹)</label>
                  <input
                    type="number"
                    value={mold.machining.heatTreatmentCost}
                    onChange={(e) => updateMachining('heatTreatmentCost', Number(e.target.value))}
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-500">Overhead %</label>
                  <input
                    type="number"
                    value={mold.machining.overheadPct}
                    onChange={(e) => updateMachining('overheadPct', Number(e.target.value))}
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-500">Profit %</label>
                  <input
                    type="number"
                    value={mold.machining.profitPct}
                    onChange={(e) => updateMachining('profitPct', Number(e.target.value))}
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Parallel Excel Check */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs">
              <div className="font-bold text-slate-800">Parallel Calibration vs Your Manual Excel</div>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-slate-500">Your Excel ₹:</span>
                <input
                  type="number"
                  value={customExcelRef}
                  onChange={(e) => setCustomExcelRef(Number(e.target.value))}
                  className="w-32 rounded border border-slate-300 bg-white px-2 py-1 font-mono font-semibold"
                />
                <span
                  className={`ml-auto rounded-full px-2.5 py-0.5 font-bold ${
                    accuracyVsExcel >= 95
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {accuracyVsExcel.toFixed(1)}% match
                </span>
              </div>
            </div>
          </div>

          <div className="xl:col-span-3 space-y-4">
            {/* Breakdown Chart */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Cost Breakdown (₹) — {mold.moldNo}</h3>
              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 5, right: 12, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                    <Tooltip formatter={(v) => formatINR(v)} />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Client Context Quote Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="text-[11px] font-bold uppercase text-amber-800">Low Range (MSME)</div>
                <div className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                  {formatINR(quote.lowQuote)}
                </div>
                <div className="mt-1 text-[11px] text-amber-900">Functional article finish, minimal margin</div>
              </div>
              <div className="rounded-xl border-2 border-sky-500 bg-sky-50 p-4 shadow-sm">
                <div className="text-[11px] font-bold uppercase text-sky-800">Recommended Target</div>
                <div className="mt-1 text-xl font-bold tabular-nums text-sky-900">
                  {formatINR(quote.targetQuote)}
                </div>
                <div className="mt-1 text-[11px] text-sky-800">
                  +18% GST: {formatINR(quote.grandTotalWithGst)}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="text-[11px] font-bold uppercase text-emerald-800">High Range (OEM)</div>
                <div className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                  {formatINR(quote.highQuote)}
                </div>
                <div className="mt-1 text-[11px] text-emerald-900">Mirror polish, tight tolerance, lakh shots</div>
              </div>
            </div>

            <button
              onClick={() => onPushToProject(mold, quote)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] py-3 text-sm font-semibold text-white hover:bg-sky-700 transition"
            >
              <GanttChartSquare className="h-4 w-4" />
              Approve Quote &amp; Generate Buffer Project Gantt ({quote.totalMachiningHours}h + 10% Buffer)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
