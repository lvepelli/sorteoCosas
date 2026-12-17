const $=s=>document.querySelector(s);
async function api(path,body){const r=await fetch('/api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(data.error);return data;}
const message=s=>$('#message').textContent=s;
async function load(){
 const s=await api('admin');$('#login').hidden=true;$('#panel').hidden=false;
 $('#summary').textContent=`${s.items.length} premios · ${s.participants} personas · ${{open:'abierto',closed:'cerrado',drawing:'en curso',finished:'finalizado'}[s.phase]}`;
 $('#inventory textarea').value=s.items.map(i=>i.number+';'+i.label).join('\n');$('#inventory input').checked=s.repeats;
 $('#inventory').querySelectorAll('input,textarea,button').forEach(el=>el.disabled=s.phase!=='open');$('#close').disabled=s.phase!=='open';$('#start').disabled=s.phase!=='closed'||!s.participants||!s.items.length;$('#reset').disabled=s.phase!=='finished';
 $('#people-form').querySelectorAll('textarea,button').forEach(el=>el.disabled=s.phase!=='open');
 $('#impact').textContent=s.repeats?'Repetición activada. Todos los premios tendrán ganador si hay participantes.':`${Math.max(0,s.items.length-s.participants)} premios quedarán sin adjudicar. ${Math.max(0,s.participants-s.items.length)} personas no recibirán premio.`;
 const canRemove=['open','closed'].includes(s.phase);
 $('#people').replaceChildren(...s.people.map(p=>{
   const li=document.createElement('li'),label=document.createElement('span'),remove=document.createElement('button');
   label.textContent=p.name;remove.type='button';remove.className='secondary';remove.textContent='Eliminar';remove.disabled=!canRemove;
   remove.onclick=()=>{if(confirm('¿Eliminar a '+p.name+' del sorteo? Esta acción no se puede deshacer.'))run(async()=>{await api('admin/removePerson',{id:p.id});await load();message(p.name+' se ha eliminado del sorteo.');});};
   li.append(label,remove);return li;
 }));
}
async function run(fn){try{await fn();}catch(e){message(e.message);}}
$('#login').onsubmit=e=>{e.preventDefault();run(async()=>{await api('login',{password:new FormData(e.target).get('password')});e.target.reset();await load();message('Sesión iniciada.');});};
const parseItems=value=>{
 const lines=value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).filter((x,i)=>!(i===0&&/^numero(?:[;:.\s]|$)/i.test(x)));
 return lines.map(line=>{
   const onlyNumber=line.match(/^(\d+)\s*$/),match=line.match(/^(\d+)\s*(?:[;:.\-]\s*|\s+)(.+)$/);
   if(onlyNumber)return {number:Number(onlyNumber[1]),label:'Premio nº '+onlyNumber[1]};
   if(!match)throw Error('Escribe cada premio como “1 Premio” o solo “1”.');
   return {number:Number(match[1]),label:match[2].trim()};
 });
};
const csvCell=value=>'"'+String(value).replaceAll('"','""')+'"';
$('#download-template').onclick=e=>{e.preventDefault();run(async()=>{
 const items=parseItems($('#inventory textarea').value);
 const csv='\uFEFFnumero;descripcion\r\n'+items.map(item=>csvCell(item.number)+';'+csvCell(item.label)).join('\r\n');
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));link.download='premios.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),0);
});};
$('#inventory').onsubmit=e=>{e.preventDefault();run(async()=>{
 const f=new FormData(e.target),items=parseItems(f.get('items'));
 await api('admin/items',{items,repeats:f.has('repeats')});await load();message('Premios y reglas guardados.');
});};
$('#people-form').onsubmit=e=>{e.preventDefault();run(async()=>{const textarea=e.currentTarget.elements.names;const names=textarea.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);await api('admin/addPeople',{names});textarea.value='';await load();message(names.length+' persona(s) añadida(s).');});};
$('#close').onclick=()=>{if(confirm('¿Cerrar las inscripciones? Ya no se podrán añadir personas ni cambiar premios.'))run(async()=>{await api('admin/close',{});await load();message('Inscripciones cerradas.');});};
$('#start').onclick=()=>{if(confirm('¿Iniciar el sorteo definitivo? No se podrá repetir ni modificar el reparto.'))run(async()=>{await api('admin/start',{});await load();message('Sorteo iniciado. Abre la página pública para seguir el directo.');});};
$('#reset').onclick=()=>{if(confirm('Vas a borrar participantes, premios y resultados del sorteo terminado. Esta acción no se puede deshacer.')&&prompt('Escribe BORRAR para confirmar')==='BORRAR')run(async()=>{await api('admin/reset',{});await load();message('Sorteo borrado. Ya puedes crear uno nuevo.');});};
$('#logout').onclick=()=>run(async()=>{await api('logout',{});location.reload();});

const demoItems=['Experiencia sorpresa','Premio especial','Entrada doble','Kit de regalo','Plan para disfrutar'];
const demoPeople=['Lucía Martín','Javier Torres','Elena Navarro','Carlos Ruiz','Marta Gil'];
const demoVisual=()=>'<div class="draw-visual" aria-hidden="true"><div class="draw-glow"></div><div class="draw-drum"><span class="drum-ball ball-one"></span><span class="drum-ball ball-two"></span><span class="drum-ball ball-three"></span><span class="drum-ticket mini-one"></span><span class="drum-ticket mini-two"></span></div></div>';
let demoTimers=[],demoIndex=0,demoOrder=[];
const clearDemo=()=>{demoTimers.forEach(clearTimeout);demoTimers=[];};
const later=(fn,ms)=>demoTimers.push(setTimeout(fn,ms));
const demoStage=$('#demo-stage'),demoResults=$('#demo-results'),demoProgress=$('#demo-progress'),demoStart=$('#demo-start');
function demoReset(){clearDemo();demoIndex=0;demoOrder=[];demoStage.className='demo-stage draw-stage';demoStage.innerHTML=demoVisual();demoResults.replaceChildren();demoProgress.textContent='';demoStart.textContent='Iniciar prueba';demoStart.disabled=false;}
function demoPrepare(){demoStage.className='demo-stage draw-stage demo-drawing';demoStage.innerHTML=demoVisual();demoProgress.textContent='Revelación en 5 segundos';later(demoReveal,5000);}
function demoReveal(){const item=demoItems[demoIndex],winner=demoOrder[demoIndex];demoStage.className='demo-stage draw-stage demo-reveal reveal';demoStage.innerHTML=`${demoVisual()}<div class="winner-ticket"><span>PREMIO ${demoIndex+1}</span><strong>${winner}</strong><small>${item}</small></div>`;const row=document.createElement('div');row.innerHTML=`<span>${demoIndex+1}</span><span>${item}</span><strong>${winner}</strong>`;demoResults.prepend(row);demoIndex+=1;if(demoIndex===demoItems.length){demoProgress.textContent='Prueba terminada. Puedes repetirla cuando quieras.';demoStart.textContent='Repetir prueba';demoStart.disabled=false;return;}later(demoPrepare,5000);}
$('#demo-open').onclick=()=>{$('#demo').hidden=false;demoReset();};
$('#demo-close').onclick=()=>{clearDemo();$('#demo').hidden=true;};
demoStart.onclick=()=>{clearDemo();demoIndex=0;demoOrder=[...demoPeople].sort(()=>Math.random()-.5);demoResults.replaceChildren();demoStart.disabled=true;demoPrepare();};
load().catch(()=>{});
