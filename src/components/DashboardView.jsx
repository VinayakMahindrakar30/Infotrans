import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Calculator,
  AlertTriangle,
  CheckCircle2,
  Mic,
  FileSpreadsheet,
  ArrowRight,
  Clock,
  IndianRupee,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { formatINR, calcQuoteSummary } from '../utils/calculations';
import { PARALLEL_CALIBRATION, STEEL_MATERIALS } from '../data/mockData';

export default function DashboardView({
  molds,
  projects,
  invoices,
  voiceLogs,
  rateTier,
  setActiveTab,
  setSelectedMoldId,
}) {
  const quoteTotals = molds.map((m) => ({
    mold: m,
    summary: calcQuoteSummary(m, rateTier),
  }));

  const pipelineValue = quoteTotals.reduce((a, b) => a + b.summary.targetQuote, 0);
  const delayedTasks = projects.flatMap((p) =>
    p.tasks
      .filter((t) => t.status === 'delayed')
      .map((t) => ({ ...t, moldNo: p.moldNo, partName: p.partName }))
  );
  const pendingInvoicesTotal = invoices
    .filter((i) => i.status !== 'Paid')
    .reduce((a, i) => a + i.taxableValue * (1 + i.gstRate / 100), 0);
  const latestAccuracy = PARALLEL_CALIBRATION[PARALLEL_CALIBRATION.length - 1].accuracy;
  const p20Steel = STEEL_MATERIALS.find((s) => s.code === 'P-20');

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0B406C] p-6 text-white shadow-sm">
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-sky-500/20 px-3 py-1 text-xs font-medium text-sky-300 ring-1 ring-sky-400/30">
              <ShieldCheck className="h-3.5 w-3.5" />
              V1 Beta Calibration • Target 95%–100% Excel Match
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome back, Chandrakant Sir
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              Infotrans MoldOS replaces slow manual follow-ups with your exact requested flow:{' '}
              <span className="font-semibold text-white">Pre6.ai-style Mold Costing</span> →{' '}
              <span className="font-semibold text-white">Buffer-Adjusted Project Gantt</span> →{' '}
              <span className="font-semibold text-white">GST Ops (Human OTP)</span>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => setActiveTab('costing')}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-400 transition"
            >
              <Calculator className="h-4 w-4" />
              Open Mold Costing
            </button>
            <button
              onClick={() => setActiveTab('voice')}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/20 transition"
            >
              <Mic className="h-4 w-4" />
              Speak Command (Free)
            </button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Quote Pipeline</span>
            <IndianRupee className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {formatINR(pipelineValue)}
          </div>
          <div className="mt-1 text-xs text-slate-500">{molds.length} active mold PDFs loaded</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>AI vs Excel Accuracy</span>
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
            {latestAccuracy.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {PARALLEL_CALIBRATION.length} / 50 parallel runs logged
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Workshop / Vendor Delays</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-amber-700">
            {delayedTasks.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {delayedTasks[0] ? `${delayedTasks[0].owner} (+${delayedTasks[0].actualVendorDays - delayedTasks[0].promisedVendorDays}d)` : 'All vendors on track'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Receivables (Incl. GST)</span>
            <Clock className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {formatINR(pendingInvoicesTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500">P-20 market avg: ₹{p20Steel.avg}/kg</div>
        </div>
      </div>

      {/* Main Grid: Calibration Chart + Active Molds */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Parallel Calibration Chart */}
        <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Parallel Validation Progress (AI Quote vs Manual Excel)
              </h2>
              <p className="text-xs text-slate-500">
                Goal from meeting: calibrate 50–100 molds side-by-side to exceed 95% accuracy before auto-quoting
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              95%+ Target Reached on AM-09
            </span>
          </div>
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={PARALLEL_CALIBRATION} margin={{ top: 10, right: 28, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="mold"
                  interval={0}
                  tick={{ fontSize: 10.5, fill: '#475569' }}
                  tickFormatter={(v) => v.replace(' (Housing)', '').replace(' (Cap 4-Cav)', '').replace(' (Bracket)', '')}
                />
                <YAxis domain={[82, 100]} unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  formatter={(v) => [`${v}%`, 'Match Accuracy']}
                  contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Area
                  type="monotone"
                  dataKey="accuracy"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  fill="url(#accGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Outside Vendor Alerts & Quick Voice Feed */}
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-amber-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Bottleneck Watch
              </h3>
              <button
                onClick={() => setActiveTab('projects')}
                className="text-xs font-semibold text-amber-800 hover:underline"
              >
                View Gantt
              </button>
            </div>
            {delayedTasks.length === 0 ? (
              <p className="mt-2 text-xs text-amber-800">No active vendor delays.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {delayedTasks.map((t) => (
                  <div key={t.id} className="rounded-lg bg-white p-3 border border-amber-200/80 text-xs">
                    <div className="font-semibold text-slate-900">{t.name}</div>
                    <div className="mt-0.5 text-slate-600">
                      {t.owner} • <span className="font-mono text-slate-700">{t.moldNo}</span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="text-amber-700 font-medium">
                        Promised {t.promisedVendorDays}d → Now {t.actualVendorDays}d
                      </span>
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                        +{t.actualVendorDays - t.promisedVendorDays}d slip
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Mic className="h-4 w-4 text-sky-600" />
                Recent Voice Actions
              </h3>
              <button
                onClick={() => setActiveTab('voice')}
                className="text-xs font-semibold text-sky-600 hover:underline"
              >
                Open Mic
              </button>
            </div>
            {voiceLogs.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No voice commands logged yet. Use the Voice Command tab to speak in Hindi, Marathi, English, or Hinglish for ₹0.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {voiceLogs.slice(0, 3).map((v) => (
                  <div key={v.id} className="rounded-lg bg-slate-50 p-2.5 text-xs border border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold uppercase text-sky-700">{v.intent}</span>
                      <span className="text-slate-400">{v.timestamp}</span>
                    </div>
                    <div className="mt-1 text-slate-700 line-clamp-2">{v.rawText}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Uploaded Infotrans Mold PDFs Quick Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-sky-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Loaded Infotrans Mold Drawings &amp; Quote Ranges
            </h2>
          </div>
          <span className="text-xs text-slate-500">Real uploaded PDFs ready for BOM &amp; costing</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Mold No</th>
                <th className="px-5 py-3">Part Title</th>
                <th className="px-5 py-3">Resin / Cav</th>
                <th className="px-5 py-3 text-right">Steel Wt</th>
                <th className="px-5 py-3 text-right">Low (MSME)</th>
                <th className="px-5 py-3 text-right">Target Quote</th>
                <th className="px-5 py-3 text-right">High (OEM)</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {quoteTotals.map(({ mold, summary }) => (
                <tr key={mold.id} className="hover:bg-slate-50/80 transition">
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900">
                    {mold.moldNo}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-900">{mold.partName}</div>
                    <div className="text-xs text-slate-500">{mold.pdfLabel}</div>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    {mold.partSpecs.resin} • {mold.partSpecs.cavities}-Cav
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">
                    {summary.totalSteelWeightKg.toFixed(1)} kg
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-slate-600">
                    {formatINR(summary.lowQuote)}
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums font-bold text-sky-700">
                    {formatINR(summary.targetQuote)}
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-slate-600">
                    {formatINR(summary.highQuote)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => {
                        setSelectedMoldId(mold.id);
                        setActiveTab('costing');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 transition"
                    >
                      Cost &amp; BOM <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
