import React from 'react';
import {
  LayoutDashboard,
  Calculator,
  Mic,
  GanttChartSquare,
  ReceiptIndianRupee,
  X,
  Wrench,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard, badge: null },
  { id: 'costing', label: 'AI Mold Costing', icon: Calculator, badge: 'Costing' },
  { id: 'voice', label: 'Voice Command', icon: Mic, badge: 'Free STT' },
  { id: 'projects', label: 'Project Planning', icon: GanttChartSquare, badge: 'Gantt' },
  { id: 'accounting', label: 'Accounting & GST', icon: ReceiptIndianRupee, badge: 'HSN 8480' },
];

export default function Sidebar({ activeTab, setActiveTab, open, setOpen, alertCount }) {
  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#0F172A] text-slate-100 transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-700 text-white shadow-lg shadow-sky-900/40">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[15px] font-bold tracking-tight text-white">
                Infotrans <span className="text-sky-400">MoldOS</span>
              </div>
              <div className="text-[11px] text-slate-400">Chandrakant Kushe</div>
            </div>
          </div>
          <button
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            onClick={() => setOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Core flow hint */}
        <div className="mx-4 mt-4 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-[10px] font-mono text-slate-400">
          <div className="uppercase tracking-wider text-sky-400 mb-0.5">Core Flow</div>
          Quote → Project → GST
        </div>

        {/* Navigation */}
        <nav className="mt-4 flex-1 space-y-1 px-3 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  active
                    ? 'bg-sky-600/20 text-sky-300 ring-1 ring-inset ring-sky-500/40'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 ${active ? 'text-sky-400' : 'text-slate-400'}`} />
                  {item.label}
                </span>
                {item.id === 'projects' && alertCount > 0 ? (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    {alertCount} Delay
                  </span>
                ) : (
                  item.badge && (
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                      {item.badge}
                    </span>
                  )
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer Attribution */}
        <div className="border-t border-slate-800 p-4 text-xs text-slate-400">
          <div className="font-semibold text-slate-200">Infotrans Designs &amp; Engg.</div>
          <div className="mt-0.5 text-[11px] text-slate-500">Malad West, Mumbai • BNI Suvarna</div>
          <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-900 px-2.5 py-2 text-[10px] border border-slate-800">
            <span className="text-slate-400">Engineered by</span>
            <span className="font-semibold text-sky-400">Raw to Ready</span>
          </div>
        </div>
      </aside>
    </>
  );
}
