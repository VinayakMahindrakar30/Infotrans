import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  MicOff,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Trash2,
  Send,
  Upload,
  Copy,
  RefreshCw,
} from 'lucide-react';
import { VOICE_DEMO_PROMPTS } from '../data/mockData';
import { parseVoiceCommand, transcribeWithGroq } from '../utils/voiceParser';
import { formatINR } from '../utils/calculations';

const LANG_OPTIONS = [
  { code: 'hi-IN', label: 'Hinglish / Hindi (hi-IN)' },
  { code: 'mr-IN', label: 'Marathi (mr-IN)' },
  { code: 'en-IN', label: 'Indian English (en-IN)' },
];

export default function VoiceView({ voiceLogs, setVoiceLogs, onCommitVoiceAction }) {
  const [language, setLanguage] = useState('hi-IN');
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [groqKey, setGroqKey] = useState(() => localStorage.getItem('moldos_groq_key') || '');
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [draft, setDraft] = useState(null);
  const [editEntities, setEditEntities] = useState({});
  const [busyUpload, setBusyUpload] = useState(false);
  const [sessionHashes, setSessionHashes] = useState(() => new Set());
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('moldos_groq_key', groqKey);
  }, [groqKey]);

  const speechSupported =
    typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

  function toggleMic() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    if (!speechSupported) {
      setStatusMsg('Web Speech API is available in Chrome/Edge. Use a demo prompt or type below!');
      return;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = language;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onstart = () => {
      setListening(true);
      setStatusMsg(`Listening live in ${language} (₹0 built-in browser STT)...`);
    };
    rec.onerror = (e) => {
      setStatusMsg(`Mic status: ${e.error}. Try Chrome/Edge or use demo voice prompts below.`);
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };
    rec.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript + ' ';
      }
      setTranscript(combined.trim());
    };
    recognitionRef.current = rec;
    rec.start();
  }

  function handleAnalyze(textToParse) {
    const input = (textToParse ?? transcript).trim();
    if (!input) return;
    const parsed = parseVoiceCommand(input, sessionHashes);
    setDraft(parsed);
    setEditEntities({ ...parsed.entities });
    setStatusMsg(
      parsed.isDuplicate
        ? 'Duplicate detected in current session — review before saving.'
        : `Parsed intent: ${parsed.intent.toUpperCase()} (${parsed.confidence}% confidence)`
    );
  }

  async function handleAudioUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!groqKey.trim()) {
      setShowKeyPanel(true);
      setStatusMsg(
        'To transcribe uploaded .ogg/.mp3 WhatsApp voice notes, paste your free Groq API key (no card needed) or use live mic!'
      );
      return;
    }
    setBusyUpload(true);
    setStatusMsg('Transcribing via Groq Whisper Large V3 Turbo (Free Tier)...');
    try {
      const text = await transcribeWithGroq(file, groqKey.trim());
      setTranscript(text);
      handleAnalyze(text);
      setStatusMsg('Audio transcribed successfully via Groq Whisper!');
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusyUpload(false);
      e.target.value = '';
    }
  }

  function handleConfirmDraft() {
    if (!draft) return;
    const finalRecord = { ...draft, entities: editEntities, committedAt: new Date().toLocaleTimeString('en-IN') };
    setVoiceLogs((prev) => [finalRecord, ...prev]);
    setSessionHashes((prev) => {
      const next = new Set(prev);
      next.add(draft.hash);
      return next;
    });
    onCommitVoiceAction(finalRecord);
    setDraft(null);
    setTranscript('');
    setStatusMsg(`Saved "${finalRecord.intent.toUpperCase()}" entry directly into Infotrans MoldOS!`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Voice Command Assistant (Free Stack)</h1>
          <p className="text-sm text-slate-500">
            Speak in Hindi, Marathi, English, or Hinglish → converts into structured English draft with proactive missing-field check &amp; human approval.
          </p>
        </div>
        <button
          onClick={() => setShowKeyPanel((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <KeyRound className="h-4 w-4 text-sky-600" />
          {groqKey ? 'Groq Free Key Connected' : 'Optional: Add Free Groq Key'}
        </button>
      </div>

      {/* Optional Groq Key Drawer */}
      {showKeyPanel && (
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-slate-700">
          <div className="font-semibold text-sky-900">
            Optional: Groq Whisper Large V3 Turbo (Free Tier — No Credit Card)
          </div>
          <p className="mt-1 text-slate-600">
            Live browser mic already works for <span className="font-semibold">₹0 with zero key</span> via Web Speech API.
            Add a free key from <span className="font-mono">console.groq.com</span> only if you want to upload WhatsApp <span className="font-mono">.ogg/.mp3</span> voice notes for higher-accuracy Hinglish transcription. Stored locally in your browser only.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="password"
              value={groqKey}
              onChange={(e) => setGroqKey(e.target.value)}
              placeholder="gsk_..."
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-sky-500 focus:outline-none"
            />
            <button
              onClick={() => setShowKeyPanel(false)}
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Save Locally
            </button>
          </div>
        </div>
      )}

      {/* Main Two-Column Workbench */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Left: Mic & Input */}
        <div className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  ₹0 Web Speech API Ready
                </span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  {LANG_OPTIONS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,.ogg,.mp3,.wav,.m4a,.webm"
                  className="hidden"
                  onChange={handleAudioUpload}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busyUpload}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {busyUpload ? 'Transcribing...' : 'Upload .ogg/.mp3'}
                </button>
              </div>
            </div>

            {/* Big Mic Button */}
            <div className="my-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 py-7">
              <button
                onClick={toggleMic}
                className={`flex h-20 w-20 items-center justify-center rounded-full shadow-lg transition-all ${
                  listening
                    ? 'bg-red-600 text-white ring-8 ring-red-200 animate-pulse'
                    : 'bg-[#0F172A] text-white hover:bg-sky-600 hover:scale-105'
                }`}
              >
                {listening ? <MicOff className="h-8 w-8" /> : <Mic className="h-8 w-8" />}
              </button>
              <div className="mt-3 text-sm font-semibold text-slate-800">
                {listening ? 'Listening... Click to stop' : 'Tap to Speak Command'}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {statusMsg || 'Supports live Hindi, Marathi, English & Hinglish mold orders'}
              </div>
            </div>

            {/* Transcript box */}
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Captured Transcript (editable before parsing)
            </label>
            <textarea
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder='Example: "Naya mold quotation banana hai Alpha Electronics ke liye, AM-09-CRM Shield Encloser, P-20 steel, 145x112x49 mm, 46 CNC hours, 28 EDM hours, target 15 din."'
              className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            <div className="mt-3 flex flex-wrap justify-between gap-2">
              <button
                onClick={() => {
                  setTranscript('');
                  setDraft(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Clear
              </button>
              <button
                onClick={() => handleAnalyze(transcript)}
                disabled={!transcript.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                Extract Structured Intent
              </button>
            </div>
          </div>

          {/* One-click Demo Prompts */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
              Try Instant Hinglish / Marathi / Hindi Test Voice Notes
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {VOICE_DEMO_PROMPTS.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setTranscript(p.text);
                    handleAnalyze(p.text);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-left hover:border-sky-400 hover:bg-sky-50/50 transition"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-slate-900">{p.label}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-sky-700 ring-1 ring-sky-200">
                      {p.lang}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">{p.text}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Structured Draft Review & Session Log */}
        <div className="lg:col-span-2 space-y-4">
          {draft ? (
            <div className="rounded-2xl border-2 border-sky-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold uppercase text-sky-800">
                  Draft: {draft.intent}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {draft.confidence}% confidence
                </span>
              </div>

              {draft.isDuplicate && (
                <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-800 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  Possible duplicate voice entry detected in this session. Verify before saving.
                </div>
              )}

              {draft.followUpQuestion && (
                <div className="mt-3 rounded-lg bg-amber-50 border border-amber-300 p-3 text-xs text-amber-900">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 text-amber-600" />
                    Proactive Missing-Field Follow-Up
                  </div>
                  <p className="mt-1">{draft.followUpQuestion}</p>
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                {[
                  { key: 'clientName', label: 'Client Name' },
                  { key: 'vendorName', label: 'Vendor Name' },
                  { key: 'moldNo', label: 'Mold No' },
                  { key: 'partName', label: 'Part / Item' },
                  { key: 'material', label: 'Material / Steel' },
                  { key: 'dimensions', label: 'Dimensions' },
                  { key: 'cncHours', label: 'CNC Hours' },
                  { key: 'edmHours', label: 'EDM Hours' },
                  { key: 'targetDays', label: 'Target Days' },
                  { key: 'actualDays', label: 'Actual Vendor Days' },
                  { key: 'amount', label: 'Amount (₹)' },
                ]
                  .filter(
                    (f) =>
                      editEntities[f.key] !== null && editEntities[f.key] !== undefined && editEntities[f.key] !== ''
                        ? true
                        : draft.missingFields.some((mf) => mf.toLowerCase().includes(f.label.split(' ')[0].toLowerCase()))
                  )
                  .map((field) => (
                    <div key={field.key} className="grid grid-cols-3 items-center gap-2 text-xs">
                      <label className="font-medium text-slate-600">{field.label}</label>
                      <input
                        value={editEntities[field.key] ?? ''}
                        onChange={(e) =>
                          setEditEntities((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        placeholder="Fill missing..."
                        className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium text-slate-900 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  ))}
              </div>

              <div className="mt-5 flex gap-2">
                <button
                  onClick={handleConfirmDraft}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm &amp; Execute
                </button>
                <button
                  onClick={() => setDraft(null)}
                  className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Discard
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              Speak a command or click any demo prompt on the left to inspect the structured JSON extraction, deduplication guardrails, and human approval card.
            </div>
          )}

          {/* Session History */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">Confirmed Voice Log ({voiceLogs.length})</h3>
              {voiceLogs.length > 0 && (
                <button
                  onClick={() => setVoiceLogs([])}
                  className="text-xs text-slate-400 hover:text-red-600 inline-flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              )}
            </div>
            {voiceLogs.length === 0 ? (
              <div className="text-xs text-slate-400">Accepted voice entries will appear here and sync into Costing, Projects, or GST views.</div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {voiceLogs.map((log) => (
                  <div key={log.id} className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-emerald-700">{log.intent}</span>
                      <span className="text-slate-400">{log.committedAt || log.timestamp}</span>
                    </div>
                    <p className="mt-1 text-slate-700">{log.rawText}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {log.entities.moldNo && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] border border-slate-200">
                          {log.entities.moldNo}
                        </span>
                      )}
                      {log.entities.amount && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] border border-slate-200">
                          {formatINR(log.entities.amount)}
                        </span>
                      )}
                      {log.entities.material && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] border border-slate-200">
                          {log.entities.material}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
