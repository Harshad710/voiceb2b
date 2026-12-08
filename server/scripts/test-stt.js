require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { transcribe: groqTranscribe } = require('../services/stt');

const PROVIDER = process.env.STT_PROVIDER || 'sarvam'; // 'sarvam' or 'groq'
const MODE = process.env.STT_MODE || 'translit';       // sarvam only
const LANG = process.env.STT_LANG || '';               // optional
const API = process.env.API_URL || 'http://localhost:5000';
const DIR = path.join(__dirname, '../voice-test');

const MIME = {
    m4a: 'audio/mp4', mp4: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav',
    webm: 'audio/webm', ogg: 'audio/ogg', aac: 'audio/aac'
};

// helps Whisper spell Roman Hinglish words and brand names
const GROQ_PROMPT = 'sabun, tel, chawal, chai, chips, namak, atta, dal, Surf Excel, Lifebuoy, Tata Salt, Maggi, Lays, Colgate';

async function transcribe(buf, name, ext) {
    if (PROVIDER === 'groq') {
        return groqTranscribe(buf, MIME[ext]);
    }
    const form = new FormData();
    form.append('file', new Blob([buf], { type: MIME[ext] }), name);
    form.append('model', 'saaras:v3');
    form.append('mode', MODE);
    form.append('language_code', LANG || 'hi-IN');
    const url = 'https://api.sarvam.ai/speech-to-text';
    const headers = { 'api-subscription-key': process.env.SARVAM_API_KEY };
    const res = await fetch(url, { method: 'POST', headers, body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(data)}`);
    return { text: data.text ?? data.transcript ?? '', lowConfidence: false };
}

(async () => {
    console.log(`provider=${PROVIDER} mode=${MODE} language=${LANG || '(auto)'}`);
    const files = fs.readdirSync(DIR).filter(f => /\.(m4a|mp4|mp3|wav|webm|ogg|aac)$/i.test(f)).sort();
    if (!files.length) { console.log('No audio files found in', DIR); return; }
    for (const f of files) {
        const ext = f.split('.').pop().toLowerCase();
        const t0 = Date.now();
        let text;
        let lowConfidence = false;
        try {
            ({ text, lowConfidence } = await transcribe(fs.readFileSync(path.join(DIR, f)), f, ext));
        } catch (e) {
            console.log(`${f} | SPEECH API ERROR:`, e.message);
            continue;
        }
        const ms = Date.now() - t0;

        if (!text) {
            console.log(`${f} | ${ms}ms | (empty) | - | `);
            continue;
        }

        let matchType = '-', top = '';
        try {
            const sr = await fetch(`${API}/api/products/search?q=${encodeURIComponent(text)}`);
            const sj = await sr.json().catch(() => ({}));
            matchType = sj.matchType;
            top = (sj.data || []).slice(0, 3).map(p => p.name).join(', ');
        } catch (e) {
            top = `SEARCH ERROR: ${e.message} (is the backend running at ${API}?)`;
        }
        if (PROVIDER === 'groq') {
            const out = lowConfidence && matchType !== 'exact' ? '-> UNHEARD' : top;
            console.log(`${f} | ${ms}ms | "${text}" low=${lowConfidence} | ${matchType} | ${out}`);
        } else {
            console.log(`${f} | ${ms}ms | "${text}" | ${matchType} | ${top}`);
        }
    }
})();