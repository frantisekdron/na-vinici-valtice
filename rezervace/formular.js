const api='https://na-vinici-verejny-formular.frantisekdron.chatgpt.site/api/';
const by=id=>document.getElementById(id);
const form=by('request'),flat=by('flat'),button=form.querySelector('button');
const params=new URLSearchParams(location.search);
const selected=params.get('byt')||params.get('dum');
if(['1','2','3'].includes(selected))flat.value=selected;
let statuses={},pending=false,requestKey='',lastBody='';
function showFlat(){
  const n=+flat.value,closed=['Prodáno','Rezervováno'].includes(statuses[n]);
  for(const back of document.querySelectorAll('.back,#receipt a'))back.href='../?byt='+n+'#byty';
  by('selected').textContent='Byt '+n;by('area').textContent=['95,3','100,6','95,3'][n-1]+' m²';by('garden').textContent=[115,82,169][n-1]+' m²';
  by('status').textContent=statuses[n]||'Ověřit u makléře';button.disabled=pending||closed;
  if(!pending)by('notice').textContent=closed?'U tohoto bytu již proběhla rezervace nebo prodej. Zvolte jiný byt nebo kontaktujte makléře.':'';
}
flat.addEventListener('change',showFlat);showFlat();
async function update(){
 try{const r=await fetch(api+'verejne',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)return;const d=await r.json();statuses=Object.fromEntries(d.units.map(u=>[u.id,u.status]));if(!pending)showFlat();}catch{/* The broker contact stays available even if the feed is offline. */}
}
update();window.addEventListener('online',update);
form.addEventListener('submit',async e=>{
 e.preventDefault();if(pending||!form.reportValidity()||button.disabled)return;
 const payload={byt:+flat.value,name:by('name').value.trim(),email:by('email').value.trim(),phone:by('phone').value.trim(),note:by('note').value.trim(),website:by('website').value};
 const signature=JSON.stringify(payload);if(signature!==lastBody){requestKey=crypto.randomUUID();lastBody=signature;}
 const label='Byt '+payload.byt;
 pending=true;Array.from(form.elements).forEach(el=>el.disabled=true);by('notice').textContent='Odesíláme žádost…';
 try{
  const res=await fetch(api+'zadosti',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,requestKey}),signal:AbortSignal.timeout(20000)});
  const data=await res.json();if(!res.ok||!data.saved||!data.reference)throw Error(data.error||'Odeslání se nepodařilo.');
  form.hidden=true;by('receipt').hidden=false;by('confirmed').textContent=label+' • Makléř se s vámi spojí na uvedeném kontaktu.';by('code').textContent='Číslo žádosti '+data.reference.slice(0,8).toUpperCase();by('receipt').focus();form.reset();
 }catch(err){by('notice').textContent=(err instanceof TypeError||err.name==='TimeoutError'?'Přijetí žádosti se nepodařilo ověřit.':err.message)+' Zkuste odeslat znovu nebo zavolejte makléři.';}
 finally{pending=false;Array.from(form.elements).forEach(el=>el.disabled=false);}
});
