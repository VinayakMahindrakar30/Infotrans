import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageCircle,
  GanttChartSquare,
  CalendarDays,
} from 'lucide-react';
import { INITIAL_VENDORS } from '../data/mockData';

const STATUS_STYLES = {
  done: 'bg-emerald-500 text-white',
  in_progress: 'bg-sky-500 text-white',
  delayed: 'bg-red-500 text-white',
  pending: 'bg-slate-300 text-slate-800',
};

export default function ProjectsView({ projects, setProjects }) {
  const [selectedId, setSelectedId] = useState(projects[0]?.id || '');
  const project = projects.find((p) => p.id === selectedId) || projects[0];

  if (!project) return null;

  const totalAxisDays = Math.max(project.promisedDays, ...project.tasks.map((t) => t.startDay + t.duration));

  function cycleTaskStatus(taskId) {
    const order = ['pending', 'in_progress', 'done', 'delayed'];
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== project.id) return p;
        const tasks = p.tasks.map((t) => {
          if (t.id !== taskId) return t;
          const next = order[(order.indexOf(t.status) + 1) % order.length];
          return { ...t, status: next };
        });
        const doneCount = tasks.filter((t) => t.status === 'done').length;
        return { ...p, tasks, progress: Math.round((doneCount / tasks.length) * 100) };
      })
    );
  }

  function getVendorWhatsApp(task) {
    const vendor = INITIAL_VENDORS.find((v) => v.name.toLowerCase().includes(task.owner.toLowerCase().split(' ')[0]));
    const phone = vendor ? vendor.phone.replace(/[^0-9]/g, '') : '919820011223';
    const msg = `Namaste ${task.owner}, following up on Mold ${project.moldNo} — "${task.name}". Promised lead time was ${task.promisedVendorDays || task.duration} days. Please share exact dispatch status. — Infotrans Designs`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  const bufferDays = project.promisedDays - project.internalTargetDays;
  const delayedCount = project.tasks.filter((t) => t.status === 'delayed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Project Planning &amp; Bottleneck Gantt</h1>
          <p className="text-sm text-slate-500">
            Reuses approved quote hours + 10% buffer so you hit internal target dates before the client deadline.
          </p>
        </div>
        <select
          value={project.id}
          onChange={(e) => setSelectedId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.moldNo} — {p.partName}
            </option>
          ))}
        </select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" /> Client Promise
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{project.promisedDays} Days</div>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
          <div className="text-xs text-sky-700 font-medium">Internal Target (Buffer Applied)</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-sky-900">{project.internalTargetDays} Days</div>
          <div className="text-[11px] text-sky-700">{bufferDays} safety days reserved</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="text-xs text-emerald-700 font-medium">Overall Completion</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-900">{project.progress}%</div>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-emerald-200">
            <div className="h-1.5 rounded-full bg-emerald-600" style={{ width: `${project.progress}%` }} />
          </div>
        </div>
        <div className={`rounded-xl border p-4 ${delayedCount > 0 ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white'}`}>
          <div className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
            <AlertTriangle className={`h-3.5 w-3.5 ${delayedCount > 0 ? 'text-red-600' : 'text-slate-400'}`} />
            Outside Vendor Delays
          </div>
          <div className={`mt-1 text-2xl font-bold tabular-nums ${delayedCount > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {delayedCount}
          </div>
          <div className="text-[11px] text-slate-500">Click any bar to cycle status</div>
        </div>
      </div>

      {/* Visual Parallel Gantt Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between mb-4 min-w-[700px]">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <GanttChartSquare className="h-5 w-5 text-sky-600" />
            Parallel Execution Schedule — {project.moldNo}
          </h2>
          <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-emerald-500" /> Done</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-sky-500" /> Active</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-red-500" /> Delayed</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-slate-300" /> Pending</span>
          </div>
        </div>

        <div className="min-w-[740px]">
          {/* Day Axis */}
          <div className="grid grid-cols-12 border-b border-slate-200 pb-2 text-[11px] font-semibold text-slate-500">
            <div className="col-span-4">Task &amp; Owner (Parallel Group)</div>
            <div className="col-span-8 flex justify-between px-1 font-mono">
              {Array.from(
                new Set(
                  Array.from({ length: Math.ceil(totalAxisDays / 2) + 1 }).map((_, idx) =>
                    Math.min(totalAxisDays, idx * 2 + 1)
                  )
                )
              ).map((day) => (
                <span key={day}>D{day}</span>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {project.tasks.map((task) => {
              const leftPct = ((task.startDay - 1) / totalAxisDays) * 100;
              const widthPct = (task.duration / totalAxisDays) * 100;
              const targetPct = (project.internalTargetDays / totalAxisDays) * 100;

              return (
                <div key={task.id} className="grid grid-cols-12 items-center py-3 hover:bg-slate-50/70">
                  <div className="col-span-4 pr-4">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-600">
                        {task.parallelGroup}
                      </span>
                      <span className="text-xs font-semibold text-slate-900">{task.name}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                      <span>{task.owner}</span>
                      {task.external && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.2 text-[9px] font-bold text-amber-800">
                          OUTSIDE
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="col-span-8 relative h-8 rounded bg-slate-100/80">
                    {/* Internal target vertical dashed line */}
                    <div
                      className="absolute top-0 bottom-0 z-10 border-l-2 border-dashed border-sky-600/70"
                      style={{ left: `${targetPct}%` }}
                      title={`Internal Target: Day ${project.internalTargetDays}`}
                    />
                    {/* Task bar */}
                    <button
                      onClick={() => cycleTaskStatus(task.id)}
                      style={{ left: `${leftPct}%`, width: `${Math.max(widthPct, 6)}%` }}
                      className={`absolute top-1 bottom-1 z-20 flex items-center justify-center rounded-md px-2 text-[10px] font-bold shadow-sm transition hover:brightness-110 ${STATUS_STYLES[task.status]}`}
                      title="Click to cycle task status"
                    >
                      {task.duration}d
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 text-right text-[11px] text-sky-700 font-medium">
            Dashed blue line = Internal Target (Day {project.internalTargetDays}) • Client Promise = Day {project.promisedDays}
          </div>
        </div>
      </div>

      {/* Outside Vendor Tracker */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-bold text-slate-900">Outside-Process Vendor Delay Tracker</h3>
          <p className="text-xs text-slate-500">
            Heat treatment, wire-cut, and raw steel suppliers outside direct control — chase early via WhatsApp.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Process</th>
                <th className="px-5 py-3">Vendor</th>
                <th className="px-5 py-3 text-right">Promised</th>
                <th className="px-5 py-3 text-right">Actual / Est</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Follow-Up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {project.tasks
                .filter((t) => t.external)
                .map((t) => (
                  <tr key={t.id}>
                    <td className="px-5 py-3 font-medium text-slate-900">{t.name}</td>
                    <td className="px-5 py-3 text-slate-600">{t.owner}</td>
                    <td className="px-5 py-3 text-right font-mono">{t.promisedVendorDays || t.duration}d</td>
                    <td className="px-5 py-3 text-right font-mono font-semibold">{t.actualVendorDays || t.duration}d</td>
                    <td className="px-5 py-3">
                      {t.status === 'delayed' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">
                          <AlertTriangle className="h-3 w-3" /> Delayed
                        </span>
                      ) : t.status === 'done' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Received
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                          <Clock className="h-3 w-3" /> Pending
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <a
                        href={getVendorWhatsApp(t)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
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
