const api = 'https://na-vinici-verejny-formular.frantisekdron.chatgpt.site/api/';
const by = id => document.getElementById(id);
const form = by('request');
const flat = by('flat');
const button = form.querySelector('button');
const notice = by('notice');
const params = new URLSearchParams(location.search);
const selected = params.get('byt') || params.get('dum');
if (['1', '2', '3'].includes(selected)) flat.value = selected;

let statuses = {};
let pending = false;
let confirmedFlat = null;
let requestKey = '';
let lastBody = '';
let submissionMessage = '';
let updateSequence = 0;

function showFlat() {
  const n = confirmedFlat ?? Number(flat.value);
  const closed = ['Prodáno', 'Rezervováno'].includes(statuses[n]);
  for (const back of document.querySelectorAll('.back, #receipt a')) back.href = '../?byt=' + n + '#byty';
  by('selected').textContent = 'Byt ' + n;
  by('area').textContent = ['95,3', '100,6', '95,3'][n - 1] + ' m²';
  by('garden').textContent = [115, 82, 169][n - 1] + ' m²';
  by('status').textContent = statuses[n] || 'Ověřit u makléře';
  button.disabled = pending || confirmedFlat !== null || closed;
  notice.textContent = submissionMessage || (closed ? 'U tohoto bytu již proběhla rezervace nebo prodej. Zvolte jiný byt nebo kontaktujte makléře.' : '');
}

flat.addEventListener('change', () => {
  submissionMessage = '';
  showFlat();
});
showFlat();

async function update() {
  const sequence = ++updateSequence;
  try {
    const res = await fetch(api + 'verejne', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!res.ok) return;
    const data = await res.json();
    if (sequence !== updateSequence) return;
    statuses = Object.fromEntries(data.units.map(unit => [unit.id, unit.status]));
    showFlat();
  } catch { /* The existing contact details remain available offline. */ }
}
update();
window.addEventListener('online', update);

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (pending || confirmedFlat !== null || button.disabled || !form.reportValidity()) return;
  const payload = {
    byt: Number(flat.value), name: by('name').value.trim(), email: by('email').value.trim(),
    phone: by('phone').value.trim(), note: by('note').value.trim(), website: by('website').value
  };
  const signature = JSON.stringify(payload);
  if (signature !== lastBody) {
    requestKey = crypto.randomUUID();
    lastBody = signature;
  }
  pending = true;
  submissionMessage = 'Odesíláme žádost…';
  for (const el of form.elements) el.disabled = true;
  showFlat();
  try {
    const res = await fetch(api + 'zadosti', {
      method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, requestKey }), signal: AbortSignal.timeout(20000)
    });
    const data = await res.json();
    if (!res.ok || !data.saved || !data.reference) throw Error(data.error || 'Odeslání se nepodařilo.');
    confirmedFlat = payload.byt;
    by('confirmed').textContent = 'Byt ' + confirmedFlat + ' • Makléř se s vámi spojí na uvedeném kontaktu.';
    by('code').textContent = 'Číslo žádosti ' + data.reference.slice(0, 8).toUpperCase();
    form.hidden = true;
    form.reset();
    flat.value = String(confirmedFlat);
    lastBody = '';
    requestKey = '';
    submissionMessage = '';
    by('receipt').hidden = false;
    by('receipt').focus();
  } catch (err) {
    const failure = err instanceof TypeError || err.name === 'TimeoutError' ? 'Přijetí žádosti se nepodařilo ověřit.' : err.message;
    submissionMessage = failure + ' Zkuste odeslat znovu nebo zavolejte makléři.';
  } finally {
    pending = false;
    for (const el of form.elements) el.disabled = false;
    showFlat();
  }
});
