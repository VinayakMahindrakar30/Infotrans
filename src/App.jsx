import React, { useState, useEffect } from 'react';
import { Menu, Mic, CheckCircle2 } from 'lucide-react';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import CostingView from './components/CostingView';
import VoiceView from './components/VoiceView';
import ProjectsView from './components/ProjectsView';
import AccountingView from './components/AccountingView';
import {
  SAMPLE_MOLDS,
  INITIAL_PROJECTS,
  INITIAL_INVOICES,
  INITIAL_PURCHASES,
} from './data/mockData';

function loadState(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [molds, setMolds] = useState(() => loadState('moldos_molds_v1', SAMPLE_MOLDS));
  const [selectedMoldId, setSelectedMoldId] = useState(SAMPLE_MOLDS[0].id);
  const [rateTier, setRateTier] = useState('avg');
  const [projects, setProjects] = useState(() => loadState('moldos_projects_v1', INITIAL_PROJECTS));
  const [invoices, setInvoices] = useState(() => loadState('moldos_invoices_v1', INITIAL_INVOICES));
  const [purchases, setPurchases] = useState(() => loadState('moldos_purchases_v1', INITIAL_PURCHASES));
  const [voiceLogs, setVoiceLogs] = useState(() => loadState('moldos_voice_v1', []));
  const [openGstModalTrigger, setOpenGstModalTrigger] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    localStorage.setItem('moldos_molds_v1', JSON.stringify(molds));
  }, [molds]);
  useEffect(() => {
    localStorage.setItem('moldos_projects_v1', JSON.stringify(projects));
  }, [projects]);
  useEffect(() => {
    localStorage.setItem('moldos_invoices_v1', JSON.stringify(invoices));
  }, [invoices]);
  useEffect(() => {
    localStorage.setItem('moldos_purchases_v1', JSON.stringify(purchases));
  }, [purchases]);
  useEffect(() => {
    localStorage.setItem('moldos_voice_v1', JSON.stringify(voiceLogs));
  }, [voiceLogs]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  function handleUpdateMold(moldId, updated) {
    setMolds((prev) => prev.map((m) => (m.id === moldId ? updated : m)));
  }

  function handleAddMold(newMold) {
    setMolds((prev) => [newMold, ...prev]);
    notify(`Loaded "${newMold.moldNo}" into Costing Engine.`);
  }

  function handlePushToProject(mold, quote) {
    const estDays = Math.max(8, Math.ceil((quote.totalMachiningHours * 1.1) / 14)); // ~14 effective shop hrs/day across parallel benches + 10% buffer
    const promisedDays = estDays + 3;
    const newProj = {
      id: `proj-${Date.now()}`,
      moldNo: mold.moldNo,
      partName: mold.partName,
      clientName: mold.clientName || 'Client TBD',
      promisedDays,
      internalTargetDays: estDays,
      startDate: new Date().toISOString().slice(0, 10),
      stage: 'Scheduled from Quote',
      progress: 12,
      tasks: [
        { id: `t-${Date.now()}-1`, name: 'DFM & Extraction Approval', owner: 'Chandrakant Sir', startDay: 1, duration: 1, parallelGroup: 'A', status: 'done', external: false },
        { id: `t-${Date.now()}-2`, name: `Steel Order (${quote.totalSteelWeightKg.toFixed(0)} kg)`, owner: 'Shreeji Tool Steels', startDay: 2, duration: 2, parallelGroup: 'B', status: 'in_progress', external: true, promisedVendorDays: 2, actualVendorDays: 2 },
        { id: `t-${Date.now()}-3`, name: `CNC Machining (${mold.machining.cncHours}h + 10%)`, owner: 'CNC Machine #1', startDay: 4, duration: Math.max(2, Math.round((mold.machining.cncHours * 1.1) / 16)), parallelGroup: 'C', status: 'pending', external: false },
        { id: `t-${Date.now()}-4`, name: `EDM & Wire-Cut (${mold.machining.edmHours + mold.machining.wireCutHours}h + 10%)`, owner: 'Precision WireCut Hub', startDay: 5, duration: Math.max(1.5, Math.round(((mold.machining.edmHours + mold.machining.wireCutHours) * 1.1) / 16)), parallelGroup: 'C', status: 'pending', external: true, promisedVendorDays: 2, actualVendorDays: 2 },
        { id: `t-${Date.now()}-5`, name: 'Vacuum Heat Treatment', owner: 'Apex Heat Treaters', startDay: Math.max(7, estDays - 4), duration: 2, parallelGroup: 'D', status: 'pending', external: true, promisedVendorDays: 2, actualVendorDays: 2 },
        { id: `t-${Date.now()}-6`, name: 'Assembly, Polish & T0 Trial', owner: 'Assembly Bench', startDay: Math.max(9, estDays - 2), duration: 2, parallelGroup: 'E', status: 'pending', external: false },
      ],
    };
    setProjects((prev) => [newProj, ...prev]);
    setActiveTab('projects');
    notify(`Created Gantt project for ${mold.moldNo} (${estDays}d internal / ${promisedDays}d client promise).`);
  }

  function handleCommitVoiceAction(record) {
    const e = record.entities || {};
    if (record.intent === 'quote') {
      const base = molds[0];
      const newId = `mold-voice-${Date.now()}`;
      const newMold = {
        ...base,
        id: newId,
        moldNo: e.moldNo || `CK-${String(Date.now()).slice(-4)}`,
        partName: e.partName || 'Voice Draft Mold',
        clientName: e.clientName || 'Voice Client Draft',
        partSpecs: {
          ...base.partSpecs,
          resin: e.material === 'ABS' || e.material === 'PC' || e.material === 'PP' ? e.material : base.partSpecs.resin,
          cavities: Number(e.cavityCount) || base.partSpecs.cavities,
        },
        machining: {
          ...base.machining,
          cncHours: Number(e.cncHours) || base.machining.cncHours,
          edmHours: Number(e.edmHours) || base.machining.edmHours,
        },
      };
      setMolds((prev) => [newMold, ...prev]);
      setSelectedMoldId(newId);
      setActiveTab('costing');
      notify(`Draft quote ${newMold.moldNo} created from voice command!`);
    } else if (record.intent === 'purchase') {
      const amt = Number(e.amount) || 11200;
      setPurchases((prev) => [
        {
          id: `PO-${Math.floor(890 + Math.random() * 90)}`,
          date: new Date().toISOString().slice(0, 10),
          vendor: e.vendorName || 'Voice Vendor Entry',
          item: e.partName || 'Standard Mold Components (Voice Entry)',
          moldNo: e.moldNo || 'AM-09-CRM',
          qtyKg: 1,
          rate: amt,
          gstRate: 18,
          stockStatus: 'Allocated',
        },
        ...prev,
      ]);
      setActiveTab('accounting');
      notify(`Purchase entry logged (${e.vendorName || 'Vendor'}).`);
    } else if (record.intent === 'delay') {
      setProjects((prev) =>
        prev.map((p, idx) => {
          if (idx !== 0) return p;
          return {
            ...p,
            tasks: p.tasks.map((t) =>
              e.vendorName && t.owner.toLowerCase().includes(e.vendorName.toLowerCase().split(' ')[0])
                ? { ...t, status: 'delayed', actualVendorDays: Number(e.actualDays) || (t.actualVendorDays || 2) + 2 }
                : t
            ),
          };
        })
      );
      setActiveTab('projects');
      notify(`Vendor delay logged on Gantt tracker.`);
    } else if (record.intent === 'rfq') {
      setActiveTab('costing');
      notify('Opened Costing Engine — go to Step 4 to send WhatsApp Vendor RFQ.');
    } else if (record.intent === 'gst') {
      setActiveTab('accounting');
      setOpenGstModalTrigger(true);
    }
  }

  const alertCount = projects.reduce(
    (acc, p) => acc + p.tasks.filter((t) => t.status === 'delayed').length,
    0
  );
  const currentMold = molds.find((m) => m.id === selectedMoldId) || molds[0];

  return (
    <div className="flex min-h-screen bg-[#F5F7FA] text-slate-900">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        open={sidebarOpen}
        setOpen={setSidebarOpen}
        alertCount={alertCount}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span>Active Mold:</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-900">
                {currentMold?.moldNo}
              </span>
              <span className="hidden md:inline text-slate-400">• {currentMold?.partName}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setActiveTab('voice')}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-600 transition"
            >
              <Mic className="h-3.5 w-3.5 text-sky-300" />
              <span className="hidden sm:inline">Voice Command</span>
              <span className="sm:hidden">Voice</span>
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              molds={molds}
              projects={projects}
              invoices={invoices}
              voiceLogs={voiceLogs}
              rateTier={rateTier}
              setActiveTab={setActiveTab}
              setSelectedMoldId={setSelectedMoldId}
            />
          )}
          {activeTab === 'costing' && (
            <CostingView
              molds={molds}
              selectedMoldId={selectedMoldId}
              setSelectedMoldId={setSelectedMoldId}
              onUpdateMold={handleUpdateMold}
              onAddMold={handleAddMold}
              rateTier={rateTier}
              setRateTier={setRateTier}
              onPushToProject={handlePushToProject}
            />
          )}
          {activeTab === 'voice' && (
            <VoiceView
              voiceLogs={voiceLogs}
              setVoiceLogs={setVoiceLogs}
              onCommitVoiceAction={handleCommitVoiceAction}
            />
          )}
          {activeTab === 'projects' && (
            <ProjectsView projects={projects} setProjects={setProjects} />
          )}
          {activeTab === 'accounting' && (
            <AccountingView
              invoices={invoices}
              setInvoices={setInvoices}
              purchases={purchases}
              setPurchases={setPurchases}
              openGstModalTrigger={openGstModalTrigger}
              setOpenGstModalTrigger={setOpenGstModalTrigger}
            />
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#0F172A] px-4 py-3 text-xs font-semibold text-white shadow-xl ring-1 ring-sky-500/40">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
