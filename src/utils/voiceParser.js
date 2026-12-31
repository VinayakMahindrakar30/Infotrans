export function parseVoiceCommand(rawText, existingSessionHashes = new Set()) {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();

  // Deduplication hash (session-normalized)
  const normalizedHash = lower.replace(/[^a-z0-9]/g, '').slice(0, 64);
  const isDuplicate = normalizedHash.length > 8 && existingSessionHashes.has(normalizedHash);

  // Detect intent
  let intent = 'quote';
  if (/gst|gstr|otp|filing|return|tax/.test(lower)) intent = 'gst';
  else if (/delay|late|bottleneck|heat treat|taking\s+\d+\s*day/.test(lower)) intent = 'delay';
  else if (/rfq|whatsapp|rate\s+puch|steel\s+rate|vendor\s+ko|market\s+rate/.test(lower)) intent = 'rfq';
  else if (/purchase|kharid|buy|bill|invoice\s+add|po\s+entry/.test(lower)) intent = 'purchase';
  else if (/quote|quotation|costing|estimate|mold|mould|sathi|banana/.test(lower)) intent = 'quote';

  // Extract mold number
  const moldMatch = text.match(/([A-Z]{2,4}-\d{2,3}-[A-Z0-9-]+)/i);
  const moldNo = moldMatch ? moldMatch[1].toUpperCase() : null;

  // Extract client / vendor
  let clientName = null;
  if (/alpha electronics/i.test(text)) clientName = 'Alpha Electronics Pvt Ltd';
  else if (/surya medical/i.test(text)) clientName = 'Surya Medical Plastics';
  else {
    const forMatch = text.match(/(?:for|ke liye)\s+([A-Z][a-zA-Z\s&]+?)(?:\s*,|\s+AM-|\s+mold|\s+steel|\s+P-20|$)/i);
    if (forMatch) clientName = forMatch[1].trim();
  }

  let vendorName = null;
  if (/shreeji/i.test(text)) vendorName = 'Shreeji Tool Steels';
  else if (/mahalaxmi/i.test(text)) vendorName = 'Mahalaxmi Mold Base';
  else if (/apex/i.test(text)) vendorName = 'Apex Heat Treaters';
  else if (/kaveri/i.test(text)) vendorName = 'Kaveri Standard Components';
  else if (/precision/i.test(text)) vendorName = 'Precision WireCut Hub';

  // Extract part name
  let partName = null;
  if (/shield\s*enclos(?:er|ure)/i.test(text)) partName = 'SHIELD-ENCLOSER';
  else if (/top\s*cover/i.test(text)) partName = 'TOP COVER';
  else if (/main\s*base|base\s*assembly/i.test(text)) partName = 'ENCLOSER MAIN BASE';
  else if (/guide\s*pillar|m10|m8|bolt/i.test(text)) partName = 'Guide Pillars & M10 Bolts';

  // Extract material
  let material = null;
  if (/p-?20/i.test(text)) material = 'P-20';
  else if (/h-?13/i.test(text)) material = 'H-13';
  else if (/en-?24/i.test(text)) material = 'EN-24';
  else if (/en-?8/i.test(text)) material = 'EN-8';
  else if (/ohns/i.test(text)) material = 'OHNS';
  else if (/abs/i.test(text)) material = 'ABS';
  else if (/\bpc\b|polycarbonate/i.test(text)) material = 'PC';
  else if (/\bpp\b/i.test(text)) material = 'PP';

  // Extract dimensions
  const dimMatch = text.match(/(\d{2,3})\s*[x×*]\s*(\d{2,3})\s*[x×*]\s*(\d{1,3})/i);
  const dimensions = dimMatch ? `${dimMatch[1]}×${dimMatch[2]}×${dimMatch[3]} mm` : null;

  // Hours, cavities, days, amount
  const cncMatch = text.match(/(\d+)\s*cnc/i);
  const edmMatch = text.match(/(\d+)\s*edm/i);
  const cavMatch = text.match(/(\d+)\s*cav/i);
  const daysMatch = text.match(/(?:target|promised|taking|din)\s*(\d+)|(\d+)\s*(?:days|day|din)/i);
  const promisedMatch = text.match(/promised\s*(\d+)/i);
  const takingMatch = text.match(/taking\s*(\d+)/i);
  const amtMatch = text.match(/(?:rs\.?|inr|₹|rupees?)?\s*(\d{4,7})\s*(?:rupees|rs|inr|₹)?/i);

  const entities = {
    clientName,
    vendorName,
    moldNo,
    partName,
    material,
    dimensions,
    cavityCount: cavMatch ? Number(cavMatch[1]) : null,
    cncHours: cncMatch ? Number(cncMatch[1]) : null,
    edmHours: edmMatch ? Number(edmMatch[1]) : null,
    targetDays: daysMatch ? Number(daysMatch[1] || daysMatch[2]) : null,
    promisedDays: promisedMatch ? Number(promisedMatch[1]) : null,
    actualDays: takingMatch ? Number(takingMatch[1]) : null,
    amount: amtMatch ? Number(amtMatch[1]) : null,
  };

  // Detect missing required fields for proactive AI follow-up
  const missingFields = [];
  if (intent === 'quote') {
    if (!entities.clientName) missingFields.push('Client Name');
    if (!entities.dimensions) missingFields.push('Part Envelope (L×W×H mm)');
    if (!entities.targetDays) missingFields.push('Target Delivery Days');
    if (!entities.cncHours) missingFields.push('Est. CNC Hours (V1 Beta)');
  } else if (intent === 'purchase') {
    if (!entities.vendorName) missingFields.push('Vendor Name');
    if (!entities.amount) missingFields.push('Bill Amount (₹)');
  } else if (intent === 'delay') {
    if (!entities.vendorName) missingFields.push('Vendor Name');
    if (!entities.actualDays) missingFields.push('Revised Vendor Days');
  } else if (intent === 'rfq') {
    if (!entities.material) missingFields.push('Steel Grade (e.g. P-20 / EN-24)');
  }

  let followUpQuestion = null;
  if (missingFields.length > 0) {
    followUpQuestion = `Sir, I understood the intent (${intent.toUpperCase()}), but please confirm: ${missingFields.join(', ')}.`;
  }

  return {
    id: `vc-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    rawText: text,
    hash: normalizedHash,
    isDuplicate,
    intent,
    entities,
    missingFields,
    followUpQuestion,
    confidence: Math.max(68, 96 - missingFields.length * 8),
  };
}

export async function transcribeWithGroq(audioBlob, apiKey) {
  const formData = new FormData();
  formData.append('file', audioBlob, 'voice_note.webm');
  formData.append('model', 'whisper-large-v3-turbo');
  formData.append('response_format', 'json');
  formData.append('prompt', 'Infotrans MoldOS, Chandrakant Kushe, AM-09-CRM, Shield Encloser, Top Cover, P-20, H-13, EN-24, EN-8, CNC, EDM, GSTR-3B, Hinglish, Marathi.');

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq API error (${res.status}): ${errText.slice(0, 140)}`);
  }

  const data = await res.json();
  return data.text || '';
}
