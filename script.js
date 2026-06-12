// edugest-34bd4 - Firebase Configuration (Compat Syntax)
const firebaseConfig = {
  apiKey: "AIzaSyBg17Lb0sYyKz9KbDca-8yMCfV6PN-pH5Y",
  authDomain: "edugest-34bd4.firebaseapp.com",
  projectId: "edugest-34bd4",
  storageBucket: "edugest-34bd4.firebasestorage.app",
  messagingSenderId: "905212250755",
  appId: "1:905212250755:web:84bd015e78bc079a6629b6"
};

// Initialize Firebase using global object (compat)
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

// Global State
let alumnos = [];
let profesores = [];
let gastosAPagar = [];
let movimientos = [];
let nextAlumnoId=1, nextProfesorId=1, nextGastoId=1, nextMovId=1;
let filtroDA='todos', filtroDP='todos', filtroCoh=null, movF='todos', metF='todos', cajaPeriodo='mes', dark = localStorage.getItem('theme') === 'dark';

// --- UTILS ---
function fmt(n){return '$'+Math.round(Number(n||0)).toLocaleString('es-AR')}
function fmtD(d){return d?new Date(d+'T12:00').toLocaleDateString('es-AR'):'—'}
function today(){return new Date().toISOString().slice(0,10)}
function toast(msg,type='ok'){const t=document.getElementById('tw'),el=document.createElement('div');el.className='toast '+type;el.innerHTML=(type==='ok'?'✓ ':'✕ ')+msg;t.appendChild(el);setTimeout(()=>el.remove(),3000);}
function closeOv(id){const el=document.getElementById(id); if(el) el.classList.remove('open');}
function openOv(id){const el=document.getElementById(id); if(el) el.classList.add('open');}
function getPrecioBaseAlumno(){return parseFloat(document.getElementById('precioBaseAlumno').value)||70000;}
function getPrecioBaseProfe(){return parseFloat(document.getElementById('precioBaseProfe').value)||20000;}
function saveTheme(){localStorage.setItem('theme', dark ? 'dark' : 'light');}

// --- BUSINESS LOGIC: TRAMOS ---
function calcularDeudaTotal(base, acomp) {
  const multiplicador = Math.floor((acomp || 0) / 8) + 1;
  return base * multiplicador;
}

// --- NAVIGATION & SIDEBAR ---
function toggleSb(){document.getElementById('sidebar').classList.toggle('open');document.getElementById('sbo').classList.toggle('open');}
function closeSb(){document.getElementById('sidebar').classList.remove('open');document.getElementById('sbo').classList.remove('open');}

function initNav(){
    document.querySelectorAll('.sb-item').forEach(el=>{
        el.addEventListener('click',()=>{
            const id=el.getAttribute('data-nav');
            if(!id) return;
            document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));
            const target = document.getElementById(`sec-${id}`);
            if(target) target.classList.add('active');
            document.querySelectorAll('.sb-item').forEach(i=>i.classList.remove('active'));
            el.classList.add('active');
            document.getElementById('topTitle').innerText=el.innerText.trim();
            closeSb();
            if(id==='dashboard')renderDash();
            if(id==='alumnos')renderAlumnos();
            if(id==='profesores')renderProfesores();
            if(id==='caja')renderCaja();
            if(id==='movimientos')renderMovimientos();
            if(id==='gastos')renderGastos();
        });
    });
}

// --- DATA SYNC (FIRESTORE) ---
async function loadData() {
    const loader = document.getElementById('globalLoader');
    if(loader) loader.style.display = 'flex';
    
    try {
        const alumnosSnap = await db.collection('alumnos').get();
        if (alumnosSnap.empty && localStorage.getItem('alumnos')) {
            await migrateToFirestore();
        }

        const [aSnap, pSnap, gSnap, mSnap] = await Promise.all([
            db.collection('alumnos').get(),
            db.collection('profesores').get(),
            db.collection('gastosAPagar').get(),
            db.collection('movimientos').orderBy('fecha', 'desc').get()
        ]);

        alumnos = aSnap.docs.map(doc => ({ idDoc: doc.id, ...doc.data() }));
        profesores = pSnap.docs.map(doc => ({ idDoc: doc.id, ...doc.data() }));
        gastosAPagar = gSnap.docs.map(doc => ({ idDoc: doc.id, ...doc.data() }));
        movimientos = mSnap.docs.map(doc => ({ idDoc: doc.id, ...doc.data() }));

        if (alumnos.length) nextAlumnoId = Math.max(...alumnos.map(x => x.id || 0)) + 1;
        if (profesores.length) nextProfesorId = Math.max(...profesores.map(x => x.id || 0)) + 1;
        if (gastosAPagar.length) nextGastoId = Math.max(...gastosAPagar.map(x => x.id || 0)) + 1;
        if (movimientos.length) nextMovId = Math.max(...movimientos.map(x => x.id || 0)) + 1;

        renderAll();
    } catch (e) {
        console.error("Firestore Load Error:", e);
        toast("Error al sincronizar datos", "err");
    } finally {
        if(loader) loader.style.display = 'none';
    }
}

async function migrateToFirestore() {
    const localAlumnos = JSON.parse(localStorage.getItem('alumnos') || '[]');
    const localProfesores = JSON.parse(localStorage.getItem('profesores') || '[]');
    const localGastos = JSON.parse(localStorage.getItem('gastosAPagar') || '[]');
    const localMovs = JSON.parse(localStorage.getItem('movimientos') || '[]');
    const batch = db.batch();
    localAlumnos.forEach(x => batch.set(db.collection('alumnos').doc(), x));
    localProfesores.forEach(x => batch.set(db.collection('profesores').doc(), x));
    localGastos.forEach(x => batch.set(db.collection('gastosAPagar').doc(), x));
    localMovs.forEach(x => batch.set(db.collection('movimientos').doc(), x));
    await batch.commit();
    localStorage.clear();
}

// --- RENDERING ---
function renderAll() {
    renderDash(); renderAlumnos(); renderProfesores(); renderGastos(); renderMovimientos(); renderCaja();
}

function renderDash(){
  const t=calcTotalesMovimientos(false);
  const deudaA=alumnos.reduce((a,x)=>a+x.saldo,0),deudaP=profesores.reduce((a,x)=>a+x.saldo,0),deudaG=gastosAPagar.reduce((a,x)=>a+x.saldo,0);
  const totalAlumnos = alumnos.length;
  const acompAlumnos = alumnos.reduce((a,x)=>a+(x.acompañantes||0),0);
  const totalProfes = profesores.length;
  const acompProfes = profesores.reduce((a,x)=>a+(x.acompañantes||0),0);
  const totalPersonas = totalAlumnos + acompAlumnos + totalProfes + acompProfes;
  const capacidad=1000,porcentaje=Math.min(100,Math.round(totalPersonas/capacidad*100));
  document.getElementById('dash-cards').innerHTML=`
    <div class="card"><div class="card-ey">Total recaudado</div><div class="card-val">${fmt(t.ing)}</div></div>
    <div class="card"><div class="card-ey">Deuda pendiente</div><div class="card-val" style="color:var(--red)">${fmt(deudaA+deudaP+deudaG)}</div><div class="card-sub">Alumnos ${fmt(deudaA)} · Profes ${fmt(deudaP)} · Gastos ${fmt(deudaG)}</div></div>
    <div class="card"><div class="card-ey">Efectivo</div><div class="card-val" style="color:var(--green)">${fmt(t.efectivo)}</div></div>
    <div class="card"><div class="card-ey">Transferencia</div><div class="card-val" style="color:var(--blue)">${fmt(t.transferencia)}</div></div>`;
  const topDeudores=[...alumnos].filter(a=>a.saldo>0).sort((a,b)=>b.saldo-a.saldo).slice(0,5);
  document.getElementById('dash-deudores').innerHTML=topDeudores.map(a=>`<div class="mi"><div class="mbd"><div class="mc">${a.nombre}</div><div class="mm">${fmt(a.saldo)}</div></div></div>`).join('')||'<div class="empty">Sin deudas</div>';
  const ultimos=[...movimientos].filter(m=>m.tipo==='ingreso').sort((a,b)=>new Date(b.fecha)-new Date(a.fecha)).slice(0,5);
  document.getElementById('dash-movs').innerHTML=ultimos.map(m=>`<div class="mi"><div class="mico ing">+</div><div class="mbd"><div class="mc">${m.concepto}</div><div class="mm">${fmtD(m.fecha)}</div></div><span class="ma ing">${fmt(m.monto)}</span></div>`).join('');
  document.getElementById('aforoPanel').innerHTML=`
    <div style="padding:16px">
        <div class="fr2" style="grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 16px;">
            <div><div class="fl" style="font-size:11px">Alumnos</div><div style="font-size:18px;font-weight:700">${totalAlumnos}</div></div>
            <div><div class="fl" style="font-size:11px">Acomp. Alumnos</div><div style="font-size:18px;font-weight:700">${acompAlumnos}</div></div>
            <div><div class="fl" style="font-size:11px">Profesores</div><div style="font-size:18px;font-weight:700">${totalProfes}</div></div>
            <div><div class="fl" style="font-size:11px">Acomp. Profes</div><div style="font-size:18px;font-weight:700">${acompProfes}</div></div>
            <div style="border-left:1px solid var(--border); padding-left:12px"><div class="fl" style="font-size:11px; color:var(--green)">Total Personas</div><div style="font-size:18px;font-weight:700; color:var(--green)">${totalPersonas}</div></div>
        </div>
        <div style="height:12px;background:var(--border);border-radius:20px;margin:12px 0"><div style="width:${porcentaje}%;height:100%;background:${porcentaje>90?'var(--red)':'var(--green)'};border-radius:20px"></div></div>
        <div style="display:flex; justify-content:space-between; font-size:12px; color:var(--ink2)">
            <span>${porcentaje}% ocupado</span>
            <span>Capacidad: ${capacidad}</span>
            <span>${capacidad-totalPersonas} lugares libres</span>
        </div>
    </div>`;
}

function renderAlumnos(){
  const q=document.getElementById('srchA')?.value.toLowerCase()||'';
  let lista=alumnos.filter(a=>{
    const matchesQ = a.nombre.toLowerCase().includes(q);
    const matchesF = (filtroDA==='todos'||(filtroDA==='deuda'&&a.saldo>0)||(filtroDA==='aldia'&&a.saldo===0)||(filtroDA==='plus7'&&a.acompañantes>=8));
    const matchesC = (!filtroCoh||a.cohorte===filtroCoh);
    return matchesQ && matchesF && matchesC;
  });
  document.getElementById('tbA').innerHTML=lista.map(a=>`<tr><td>${a.nombre}</td><td>${a.carrera}</td><td>${a.cohorte}</td><td>${a.email||'—'}</td><td>${a.tel||'—'}</td><td>${a.acompañantes}</td><td>${fmt(a.deudaInicial-a.saldo)}</td><td class="${a.saldo>0?'td-m':'td-b'}">${fmt(a.saldo)}</td><td>${a.saldo===0?'<span class="badge bg-gr">Pagado</span>':'<span class="badge bg-or">Pendiente</span>'}</td><td><div class="tda"><button class="btn btn-s btn-xs" onclick="abrirPago(${a.id},'alumno')">Pago</button><button class="btn btn-g btn-xs" onclick="verHistorial(${a.id},'alumno')">📜</button><button class="btn btn-g btn-xs" onclick="editarAlumno(${a.id})">✏️</button><button class="btn btn-g btn-xs" onclick="eliminarAlumno(${a.id})">🗑️</button></div></td></tr>`).join('');
}

function renderProfesores(){const q=document.getElementById('srchP')?.value.toLowerCase()||'';let lista=profesores.filter(p=>p.nombre.toLowerCase().includes(q)&&(filtroDP==='todos'||(filtroDP==='deuda'&&p.saldo>0)));document.getElementById('tbP').innerHTML=lista.map(p=>`<tr><td>${p.nombre}</td><td>${p.acompañantes||0}</td><td>${fmt(p.saldo)}</td><td>${fmtD(p.ultimoPago)}</td><td>${p.saldo===0?'<span class="badge bg-gr">Pagado</span>':'<span class="badge bg-or">Pendiente</span>'}</td><td><div class="tda"><button class="btn btn-s btn-xs" onclick="abrirPago(${p.id},'profesor')">Pago</button><button class="btn btn-g btn-xs" onclick="verHistorial(${p.id},'profesor')">📜</button><button class="btn btn-g btn-xs" onclick="editarProfesor(${p.id})">✏️</button><button class="btn btn-g btn-xs" onclick="eliminarProfesor(${p.id})">🗑️</button></div></td></tr>`).join('');}

function renderGastos(){document.getElementById('tbG').innerHTML=gastosAPagar.map(g=>`<tr><td>${g.concepto}</td><td>${fmt(g.total)}</td><td>${fmt(g.adelanto)}</td><td class="${g.saldo>0?'td-m':'td-b'}">${fmt(g.saldo)}</td><td>${fmtD(g.fecha)}</td><td>${g.saldo===0?'<span class="badge bg-gr">Pagado</span>':'<span class="badge bg-or">Pendiente</span>'}</td><td><div class="tda"><button class="btn btn-s btn-xs" onclick="pagarGasto(${g.id})">Pagar</button><button class="btn btn-g btn-xs" onclick="verHistorialGasto(${g.id})">📜</button><button class="btn btn-g btn-xs" onclick="eliminarGasto(${g.id})">🗑️</button></div></td></tr>`).join('');}

function renderMovimientos(){
  let lista=movimientos.filter(m=> 
    (movF==='todos'||m.tipo===movF) && (metF==='todos'||m.metodo===metF) && 
    (!document.getElementById('mDesde').value||m.fecha>=document.getElementById('mDesde').value) && 
    (!document.getElementById('mHasta').value||m.fecha<=document.getElementById('mHasta').value) 
  ).sort((a,b)=>new Date(b.fecha)-new Date(a.fecha));
  document.getElementById('listaMovs').innerHTML=lista.map(m=>`<div class="mi"><div class="mico ${m.tipo==='ingreso'?'ing':'egr'}">${m.tipo==='ingreso'?'+':'-'}</div><div class="mbd"><div class="mc">${m.concepto}</div><div class="mm">${fmtD(m.fecha)} · ${m.metodo.charAt(0).toUpperCase() + m.metodo.slice(1)}</div></div><span class="ma ${m.tipo==='ingreso'?'ing':'egr'}">${fmt(m.monto)}</span></div>`).join('')||'<div class="empty">No hay movimientos</div>';
  const totalIng=lista.filter(m=>m.tipo==='ingreso').reduce((a,m)=>a+m.monto,0);
  const totalEgr=lista.filter(m=>m.tipo==='egreso').reduce((a,m)=>a+m.monto,0);
  document.getElementById('movsFooter').innerHTML=`<div class="mov-sum-card"><div class="mov-sum-lbl">Cantidad</div><div class="mov-sum-val">${lista.length}</div></div><div class="mov-sum-card"><div class="mov-sum-lbl">Ingresos</div><div class="mov-sum-val ing">${fmt(totalIng)}</div></div><div class="mov-sum-card"><div class="mov-sum-lbl">Egresos</div><div class="mov-sum-val egr">${fmt(totalEgr)}</div></div><div class="mov-sum-card"><div class="mov-sum-lbl">Balance</div><div class="mov-sum-val ${totalIng-totalEgr>=0?'ing':'egr'}">${fmt(totalIng-totalEgr)}</div></div>`;
}

function renderCaja(){
  const t=calcTotalesMovimientos(true);
  document.getElementById('cajaCards').innerHTML=`<div class="card card-elevated"><div class="card-icon c-ing">↑</div><div class="card-ey">Ingresos Periodo</div><div class="card-val ing">${fmt(t.ing)}</div><div class="card-sub">Total entradas</div></div><div class="card card-elevated"><div class="card-icon c-egr">↓</div><div class="card-ey">Egresos Periodo</div><div class="card-val egr">${fmt(t.egr)}</div><div class="card-sub">Total salidas</div></div><div class="card card-elevated"><div class="card-icon">💵</div><div class="card-ey">Efectivo</div><div class="card-val">${fmt(t.efectivo)}</div><div class="card-sub">Disponible físico</div></div><div class="card card-elevated"><div class="card-icon">🏦</div><div class="card-ey">Transferencia</div><div class="card-val">${fmt(t.transferencia)}</div><div class="card-sub">Saldo bancario</div></div><div class="card card-elevated"><div class="card-icon">⚖️</div><div class="card-ey">Balance</div><div class="card-val ${t.balance>=0?'ing':'egr'}">${fmt(t.balance)}</div><div class="card-sub">Neto del periodo</div></div>`;
  const meses=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const datos=meses.map((m,i)=>{
    const ing=movimientos.filter(x=>x.tipo==='ingreso'&&new Date(x.fecha).getMonth()===i).reduce((a,x)=>a+x.monto,0);
    const egr=movimientos.filter(x=>x.tipo==='egreso'&&new Date(x.fecha).getMonth()===i).reduce((a,x)=>a+x.monto,0);
    return{ing,egr,max:Math.max(ing,egr)};
  });
  const maxVal=Math.max(...datos.map(d=>d.max),1);
  document.getElementById('chartBars').innerHTML=datos.map(d=>`<div class="bar-col" title="${fmt(d.ing)} / ${fmt(d.egr)}"><div class="bar-pair"><div class="bar ing" style="height:${(d.ing/maxVal*100)}%"></div><div class="bar egr" style="height:${(d.egr/maxVal*100)}%"></div></div><div class="chart-lbl">${meses[datos.indexOf(d)]}</div></div>`).join('');
  const totalI = t.ing || 1;
  const efTot = movimientos.filter(m=>m.tipo==='ingreso'&&(m.metodo==='efectivo' || m.metodo==='mixto')).reduce((a,m)=>a+(m.metodo==='mixto'?(m.splitEf||m.monto/2):m.monto),0);
  const trTot = movimientos.filter(m=>m.tipo==='ingreso'&&(m.metodo==='transferencia' || m.metodo==='mixto')).reduce((a,m)=>a+(m.metodo==='mixto'?(m.splitTr||m.monto/2):m.monto),0);
  document.getElementById('metodoDesglose').innerHTML=`<div class="m-row"><span>Efectivo</span><div class="m-bar-w"><div class="m-bar bg-gr" style="width:${Math.round(efTot/totalI*100)}%"></div></div><b>${fmt(efTot)}</b></div><div class="m-row"><span>Transferencia</span><div class="m-bar-w"><div class="m-bar bg-bl" style="width:${Math.round(trTot/totalI*100)}%"></div></div><b>${fmt(trTot)}</b></div>`;
  const ingA=movimientos.filter(m=>m.tipo==='ingreso'&&m.ref.startsWith('alumno')).reduce((a,m)=>a+m.monto,0),ingP=movimientos.filter(m=>m.tipo==='ingreso'&&m.ref.startsWith('profesor')).reduce((a,m)=>a+m.monto,0),ingO=t.ing-ingA-ingP;
  document.getElementById('origenDesglose').innerHTML=`<div class="m-row"><span>Alumnos</span><div class="m-bar-w"><div class="m-bar bg-pu" style="width:${Math.round(ingA/totalI*100)}%"></div></div><b>${fmt(ingA)}</b></div><div class="m-row"><span>Profesores</span><div class="m-bar-w"><div class="m-bar bg-or" style="width:${Math.round(ingP/totalI*100)}%"></div></div><b>${fmt(ingP)}</b></div><div class="m-row"><span>Otros</span><div class="m-bar-w"><div class="m-bar bg-gy" style="width:${Math.round(ingO/totalI*100)}%"></div></div><b>${fmt(ingO)}</b></div>`;
  const topG=[...movimientos].filter(m=>m.tipo==='egreso').sort((a,b)=>b.monto-a.monto).slice(0,5);
  document.getElementById('topGastos').innerHTML=topG.map(m=>`<div class="mi"><div class="mico egr">💸</div><div class="mbd"><div class="mc">${m.concepto}</div><div class="mm">${fmtD(m.fecha)}</div></div><div class="ma egr">${fmt(m.monto)}</div></div>`).join('')||'<div class="empty">Sin egresos</div>';
  let htmlEv='', tIng=0, tEgr=0;
  meses.forEach((m,i)=>{ const d=datos[i]; if(d.ing===0&&d.egr===0)return; tIng+=d.ing; tEgr+=d.egr; htmlEv+=`<tr><td>${m}</td><td class="ing">${fmt(d.ing)}</td><td class="egr">${fmt(d.egr)}</td><td><b>${fmt(d.ing-d.egr)}</b></td></tr>`; });
  document.getElementById('evolucionCuerpo').innerHTML=htmlEv;
  document.getElementById('evolucionTotales').innerHTML=`<tr style="background:var(--surface2)"><td><b>TOTAL</b></td><td class="ing"><b>${fmt(tIng)}</b></td><td class="egr"><b>${fmt(tEgr)}</b></td><td><b>${fmt(tIng-tEgr)}</b></td></tr>`;
}

function calcTotalesMovimientos(filtroPeriodo=false){
  let movs=movimientos;
  if(filtroPeriodo && cajaPeriodo!=='todo'){
    const hoy=new Date(),inicio=new Date();
    if(cajaPeriodo==='hoy')inicio.setHours(0,0,0,0);
    else if(cajaPeriodo==='semana')inicio.setDate(hoy.getDate()-7);
    else if(cajaPeriodo==='mes')inicio.setMonth(hoy.getMonth()-1);
    movs=movimientos.filter(m=>new Date(m.fecha)>=inicio);
  }
  const ing=movs.filter(m=>m.tipo==='ingreso').reduce((a,m)=>a+m.monto,0);
  const egr=movs.filter(m=>m.tipo==='egreso').reduce((a,m)=>a+m.monto,0);
  const ingEf=movs.filter(m=>m.tipo==='ingreso'&&(m.metodo==='efectivo')).reduce((a,m)=>a+m.monto,0);
  const ingTr=movs.filter(m=>m.tipo==='ingreso'&&(m.metodo==='transferencia')).reduce((a,m)=>a+m.monto,0);
  const ingMx=movs.filter(m=>m.tipo==='ingreso'&&(m.metodo==='mixto'));
  const ingMxEf = ingMx.reduce((a,m)=>a+(m.splitEf||m.monto/2),0);
  const ingMxTr = ingMx.reduce((a,m)=>a+(m.splitTr||m.monto/2),0);
  const egrEf=movs.filter(m=>m.tipo==='egreso'&&(m.metodo==='efectivo')).reduce((a,m)=>a+m.monto,0);
  const egrTr=movs.filter(m=>m.tipo==='egreso'&&(m.metodo==='transferencia')).reduce((a,m)=>a+m.monto,0);
  const egrMx=movs.filter(m=>m.tipo==='egreso'&&(m.metodo==='mixto'));
  const egrMxEf = egrMx.reduce((a,m)=>a+(m.splitEf||m.monto/2),0);
  const egrMxTr = egrMx.reduce((a,m)=>a+(m.splitTr||m.monto/2),0);
  return { ing,egr,balance:ing-egr, efectivo: Math.max(0, Math.round(ingEf + ingMxEf - egrEf - egrMxEf)), transferencia: Math.max(0, Math.round(ingTr + ingMxTr - egrTr - egrMxTr)), ingEf: ingEf + ingMxEf, ingTr: ingTr + ingMxTr, ingMx: ingMx.reduce((a,m)=>a+m.monto,0) };
}

// --- ACTIONS ---
async function guardarAlumno(){
  const id=document.getElementById('aId').value, nombre=document.getElementById('aN').value.trim(), cohorte=parseInt(document.getElementById('aCoh').value), carrera=document.getElementById('aCar').value, acomp=parseInt(document.getElementById('aAcomp').value)||0, email=document.getElementById('aEmail').value.trim(), tel=document.getElementById('aTel').value.trim();
  const base = getPrecioBaseAlumno();
  const deudaInicial = calcularDeudaTotal(base, acomp);
  if(!nombre||!carrera||cohorte>2024){toast('Datos inválidos','err');return;}
  try {
      if(id){
        const a=alumnos.find(x=>x.id==id); 
        let nuevoSaldo = a.saldo;
        if(a.acompañantes !== acomp) {
            const diff = deudaInicial - a.deudaInicial;
            nuevoSaldo += diff;
            if(diff !== 0) await db.collection('movimientos').add({id:nextMovId++, tipo:'ingreso', concepto:`Ajuste acompañantes: ${nombre}`, monto:0, fecha:today(), ref:`alumno-${id}`, nota:`Deuda total pasó de ${a.deudaInicial} a ${deudaInicial}`});
        }
        await db.collection('alumnos').doc(a.idDoc).update({nombre,cohorte,carrera,acompañantes:acomp,email,tel,deudaInicial,saldo:nuevoSaldo});
        toast('Actualizado');
      }else{
        const nid=nextAlumnoId++, metodo=document.getElementById('aMetodoInicial').value, montoP=parseFloat(document.getElementById('aMontoInicial').value)||0, ef=parseFloat(document.getElementById('aEfInicial').value)||0, tr=parseFloat(document.getElementById('aTrInicial').value)||0;
        if(metodo==='mixto' && (ef+tr !== montoP)){toast('Suma de efectivo y transferencia no coincide','err');return;}
        await db.collection('alumnos').add({id:nid,nombre,carrera,cohorte,email,tel,acompañantes:acomp,deudaInicial,saldo:deudaInicial-montoP,ultimoPago:montoP>0?today():null});
        if(montoP>0) await db.collection('movimientos').add({id:nextMovId++,tipo:'ingreso',concepto:`Pago inicial ${nombre}`,monto:montoP,metodo,fecha:today(),ref:`alumno-${nid}`, splitEf:metodo==='mixto'?ef:null, splitTr:metodo==='mixto'?tr:null});
        toast('Registrado');
      }
      closeOv('ovAlumno'); loadData();
  } catch (e) { toast("Error al guardar","err"); }
}

function editarAlumno(id){
  const a=alumnos.find(x=>x.id===id);
  document.getElementById('aId').value=a.id;
  document.getElementById('aN').value=a.nombre;
  document.getElementById('aCoh').value=a.cohorte;
  document.getElementById('aCar').value=a.carrera;
  document.getElementById('aAcomp').value=a.acompañantes;
  document.getElementById('aEmail').value=a.email||'';
  document.getElementById('aTel').value=a.tel||'';
  document.getElementById('aDeuInicial').value=a.deudaInicial;
  document.getElementById('alumnoMT').innerText='Editar alumno';
  document.getElementById('pagoInicialSecc').style.display='none';
  openOv('ovAlumno');
}

function eliminarAlumno(id){
  confirmarAccion('¿Eliminar?', async ()=>{
    const a = alumnos.find(x => x.id === id);
    if(a.idDoc) await db.collection('alumnos').doc(a.idDoc).delete();
    const movsToDelete = movimientos.filter(m => m.ref === `alumno-${id}`);
    const batch = db.batch();
    movsToDelete.forEach(m => { if(m.idDoc) batch.delete(db.collection('movimientos').doc(m.idDoc)); });
    await batch.commit();
    toast('Eliminado'); loadData();
  });
}

async function guardarProfesor(){
  const id=document.getElementById('pId').value, nombre=document.getElementById('pN').value.trim(), cuota=parseFloat(document.getElementById('pCuota').value)||getPrecioBaseProfe(), email=document.getElementById('pEmail').value.trim(), tel=document.getElementById('pTel').value.trim(), acomp=parseInt(document.getElementById('pAcomp').value)||0;
  if(!nombre){toast('Nombre requerido','err');return;}
  try {
      if(id){
        const p=profesores.find(x=>x.id==id);
        await db.collection('profesores').doc(p.idDoc).update({nombre,email,tel,saldo:cuota,acompañantes:acomp});
        toast('Actualizado');
      }else{
        const nid=nextProfesorId++, metodo=document.getElementById('pMetodoInicial').value, montoP=parseFloat(document.getElementById('pMontoInicial').value)||0, ef=parseFloat(document.getElementById('pEfInicial').value)||0, tr=parseFloat(document.getElementById('pTrInicial').value)||0;
        if(metodo==='mixto' && (ef+tr !== montoP)){toast('Suma de efectivo y transferencia no coincide','err');return;}
        await db.collection('profesores').add({id:nid,nombre,saldo:cuota-montoP,ultimoPago:montoP>0?today():null,email,tel,acompañantes:acomp});
        if(montoP>0) await db.collection('movimientos').add({id:nextMovId++,tipo:'ingreso',concepto:`Pago inicial Prof. ${nombre}`,monto:montoP,metodo,fecha:today(),ref:`profesor-${nid}`, splitEf:metodo==='mixto'?ef:null, splitTr:metodo==='mixto'?tr:null});
        toast('Agregado');
      }
      closeOv('ovProfe'); loadData();
  } catch (e) { toast("Error","err"); }
}

function editarProfesor(id){const p=profesores.find(x=>x.id===id);document.getElementById('pId').value=p.id;document.getElementById('pN').value=p.nombre;document.getElementById('pCuota').value=p.saldo;document.getElementById('pEmail').value=p.email||'';document.getElementById('pTel').value=p.tel||'';document.getElementById('pAcomp').value=p.acompañantes||0;document.getElementById('profeMT').innerText='Editar profesor';document.getElementById('pagoInicialProfeSecc').style.display='none';openOv('ovProfe');}

function eliminarProfesor(id){
    confirmarAccion('¿Eliminar?', async ()=>{
        const p = profesores.find(x => x.id === id);
        if(p.idDoc) await db.collection('profesores').doc(p.idDoc).delete();
        const movsToDelete = movimientos.filter(m => m.ref === `profesor-${id}`);
        const batch = db.batch();
        movsToDelete.forEach(m => { if(m.idDoc) batch.delete(db.collection('movimientos').doc(m.idDoc)); });
        await batch.commit();
        toast('Eliminado'); loadData();
    });
}

function abrirPago(id,tipo){
    window.pagoId=id; window.pagoTipo=tipo;
    const persona=tipo==='alumno'?alumnos.find(x=>x.id===id):profesores.find(x=>x.id===id);
    document.getElementById('pPers').innerHTML=`<option value="${id}" data-tipo="${tipo}">${persona.nombre}</option>`;
    document.getElementById('pSaldo').innerText=fmt(persona.saldo);
    document.getElementById('pAbonado').innerText=fmt((persona.deudaInicial||20000)-persona.saldo);
    document.getElementById('pMonto').value=persona.saldo;
    document.getElementById('pMetodo').value='efectivo';
    document.getElementById('mixFields').style.display='none';
    document.getElementById('pNota').value='';
    if(tipo==='alumno') {
        document.getElementById('pAcompEditSecc').style.display='block';
        document.getElementById('pAcompEdit').value = persona.acompañantes;
        document.getElementById('pNewDeuda').innerText = fmt(persona.deudaInicial);
    } else {
        document.getElementById('pAcompEditSecc').style.display='none';
    }
    openOv('ovPago');
}

async function confirmarPago(){
  const sel=document.getElementById('pPers'),id=parseInt(sel.value),tipo=sel.options[sel.selectedIndex]?.getAttribute('data-tipo'),monto=parseFloat(document.getElementById('pMonto').value),metodo=document.getElementById('pMetodo').value,nota=document.getElementById('pNota').value,ef=parseFloat(document.getElementById('pMixEf').value)||0,tr=parseFloat(document.getElementById('pMixTr').value)||0;
  if(!id||monto<0){toast('Seleccioná persona y monto','err');return;}
  if(metodo==='mixto'&&(ef+tr!==monto)){toast('Suma no coincide','err');return;}
  const persona=tipo==='alumno'?alumnos.find(x=>x.id===id):profesores.find(x=>x.id===id);
  try {
      let docUpdate = { saldo: persona.saldo, ultimoPago: persona.ultimoPago || null };
      if(tipo==='alumno') {
          const nuevosAcomp = parseInt(document.getElementById('pAcompEdit').value);
          if(nuevosAcomp !== persona.acompañantes) {
              const base = getPrecioBaseAlumno();
              const nuevaDeuda = calcularDeudaTotal(base, nuevosAcomp);
              const diff = nuevaDeuda - persona.deudaInicial;
              persona.deudaInicial = nuevaDeuda;
              persona.acompañantes = nuevosAcomp;
              persona.saldo += diff;
              docUpdate.deudaInicial = nuevaDeuda;
              docUpdate.acompañantes = nuevosAcomp;
              docUpdate.saldo = persona.saldo;
              if(diff !== 0) await db.collection('movimientos').add({id:nextMovId++, tipo:'ingreso', concepto:`Ajuste acompañantes: ${persona.nombre}`, monto:0, fecha:today(), ref:`alumno-${id}`, nota:`Ajuste a ${nuevosAcomp} acomp.`});
          }
      }
      if(monto > 0) {
          if(monto>persona.saldo){toast('Supera saldo','err');return;}
          persona.saldo-=monto;
          persona.ultimoPago=today();
          docUpdate.saldo = persona.saldo;
          docUpdate.ultimoPago = persona.ultimoPago;
          await db.collection('movimientos').add({id:nextMovId++,tipo:'ingreso',concepto:nota||`Pago ${persona.nombre}`,monto,metodo,fecha:today(),ref:`${tipo}-${id}`,splitEf:metodo==='mixto'?ef:null,splitTr:metodo==='mixto'?tr:null});
          toast(`Registrado`);
      } else { toast(`Ajuste guardado`); }
      const coll = tipo === 'alumno' ? 'alumnos' : 'profesores';
      await db.collection(coll).doc(persona.idDoc).update(docUpdate);
      closeOv('ovPago'); loadData();
  } catch (e) { toast("Error","err"); }
}

async function guardarGasto(){
    const id=document.getElementById('gId').value,conc=document.getElementById('gConc').value.trim(),tot=parseFloat(document.getElementById('gTotal').value),adel=parseFloat(document.getElementById('gAdel').value)||0,met=document.getElementById('gMet').value,fecha=document.getElementById('gFecha').value;
    if(!conc||!tot){toast('Complete datos','err');return;}
    try {
        if(id){
            const g=gastosAPagar.find(x=>x.id==id);
            await db.collection('gastosAPagar').doc(g.idDoc).update({concepto:conc,total:tot,adelanto:adel,saldo:tot-adel,fecha});
        }else{
            const nid=nextGastoId++;
            await db.collection('gastosAPagar').add({id:nid,concepto:conc,total:tot,adelanto:adel,saldo:tot-adel,fecha,metodo:met});
            if(adel>0) await db.collection('movimientos').add({id:nextMovId++,tipo:'egreso',concepto:`Adelanto: ${conc}`,monto:adel,metodo:met,fecha,ref:`gasto-${nid}`});
        }
        closeOv('ovGasto'); loadData();
    } catch (e) { toast("Error","err"); }
}

async function confirmarPagoGasto(){
    const id=parseInt(document.getElementById('pgGId').value),monto=parseFloat(document.getElementById('pgGMonto').value),metodo=document.getElementById('pgGMetodo').value,ef=parseFloat(document.getElementById('pgMixEf').value)||0,tr=parseFloat(document.getElementById('pgMixTr').value)||0;
    const g=gastosAPagar.find(x=>x.id===id);
    if(monto<=0||monto>g.saldo){toast('Inválido','err');return;}
    if(metodo==='mixto'&&(ef+tr!==monto)){toast('Suma incorrecta','err');return;}
    try {
        g.adelanto+=monto; g.saldo-=monto;
        await db.collection('gastosAPagar').doc(g.idDoc).update({adelanto:g.adelanto, saldo:g.saldo});
        await db.collection('movimientos').add({id:nextMovId++,tipo:'egreso',concepto:`Pago: ${g.concepto}`,monto,metodo,fecha:today(),ref:`gasto-${id}`,splitEf:metodo==='mixto'?ef:null,splitTr:metodo==='mixto'?tr:null});
        toast(`Registrado`); closeOv('ovPagoGasto'); loadData();
    } catch (e) { toast("Error","err"); }
}

function eliminarGasto(id){
    confirmarAccion('¿Eliminar?', async ()=>{
        const g = gastosAPagar.find(x => x.id === id);
        if(g.idDoc) await db.collection('gastosAPagar').doc(g.idDoc).delete();
        const movsToDelete = movimientos.filter(m => m.ref === `gasto-${id}`);
        const batch = db.batch();
        movsToDelete.forEach(m => { if(m.idDoc) batch.delete(db.collection('movimientos').doc(m.idDoc)); });
        await batch.commit();
        toast('Eliminado'); loadData();
    });
}

function verHistorial(id,tipo){const persona=tipo==='alumno'?alumnos.find(x=>x.id===id):profesores.find(x=>x.id===id);const pagos=movimientos.filter(m=>m.ref===`${tipo}-${id}`&&m.tipo==='ingreso').sort((a,b)=>new Date(a.fecha)-new Date(b.fecha));let saldoCorriente=persona.deudaInicial||20000;const html=pagos.length?`<table class="hist-table"><thead><tr><th>Fecha</th><th>Concepto</th><th>Monto</th><th>Saldo</th></tr></thead><tbody>${pagos.map(p=>{saldoCorriente-=p.monto;return `<tr><td>${fmtD(p.fecha)}</td><td>${p.concepto}</td><td>${fmt(p.monto)}</td><td>${fmt(saldoCorriente)}</td></tr>`;}).join('')}</tbody></table>`:'<div class="empty">Sin pagos</div>';document.getElementById('histTitle').innerText=`Historial - ${persona.nombre}`;document.getElementById('histBody').innerHTML=html;openOv('ovHist');}
function verHistorialGasto(id){const g=gastosAPagar.find(x=>x.id===id);const pagos=movimientos.filter(m=>m.ref===`gasto-${id}`&&m.tipo==='egreso');const html=pagos.length?`<table class="hist-table"><thead><tr><th>Fecha</th><th>Concepto</th><th>Monto</th></tr></thead><tbody>${pagos.map(p=>`<tr><td>${fmtD(p.fecha)}</td><td>${p.concepto}</td><td>${fmt(p.monto)}</td></tr>`).join('')}</tbody></table>`:'<div class="empty">Sin pagos</div>';document.getElementById('histTitle').innerText=`Historial - ${g.concepto}`;document.getElementById('histBody').innerHTML=html;openOv('ovHist');}

function initHandlers(){
    document.getElementById('ham')?.addEventListener('click',toggleSb);
    document.getElementById('sbo')?.addEventListener('click',closeSb);
    document.getElementById('btnGuardarAlumno')?.addEventListener('click',guardarAlumno);
    document.getElementById('btnGuardarProfe')?.addEventListener('click',guardarProfesor);
    document.getElementById('btnGuardarPago')?.addEventListener('click',confirmarPago);
    document.getElementById('btnGuardarGasto')?.addEventListener('click',guardarGasto);
    document.getElementById('srchA')?.addEventListener('input',renderAlumnos);
    document.getElementById('srchP')?.addEventListener('input',renderProfesores);
    document.getElementById('mDesde')?.addEventListener('change',renderMovimientos);
    document.getElementById('mHasta')?.addEventListener('change',renderMovimientos);
    document.getElementById('aAcomp')?.addEventListener('input', function() {
        const base = getPrecioBaseAlumno();
        document.getElementById('aDeuInicial').value = calcularDeudaTotal(base, parseInt(this.value));
    });
    document.getElementById('pAcompEdit')?.addEventListener('input', function() {
        const base = getPrecioBaseAlumno();
        document.getElementById('pNewDeuda').innerText = fmt(calcularDeudaTotal(base, parseInt(this.value)));
    });
    document.getElementById('aMetodoInicial')?.addEventListener('change',function(){document.getElementById('mixInicial').style.display=this.value==='mixto'?'grid':'none';});
    document.getElementById('pMetodoInicial')?.addEventListener('change',function(){document.getElementById('pMixInicial').style.display=this.value==='mixto'?'grid':'none';});
    document.getElementById('pMetodo')?.addEventListener('change',function(){document.getElementById('mixFields').style.display=this.value==='mixto'?'grid':'none';});
    document.getElementById('pgGMetodo')?.addEventListener('change',function(){document.getElementById('pgMixFields').style.display=this.value==='mixto'?'grid':'none';});
    document.getElementById('segM')?.querySelectorAll('.sb2').forEach(b=>b.addEventListener('click',function(){movF=this.getAttribute('data-mov');document.querySelectorAll('#segM .sb2').forEach(s=>s.classList.remove('on'));this.classList.add('on');renderMovimientos();}));
    document.getElementById('segMet')?.querySelectorAll('.sb2').forEach(b=>b.addEventListener('click',function(){metF=this.getAttribute('data-met');document.querySelectorAll('#segMet .sb2').forEach(s=>s.classList.remove('on'));this.classList.add('on');renderMovimientos();}));
    document.getElementById('periodoSelect')?.querySelectorAll('.sb2').forEach(b=>b.addEventListener('click',function(){cajaPeriodo=this.getAttribute('data-per');document.querySelectorAll('#periodoSelect .sb2').forEach(s=>s.classList.remove('on'));this.classList.add('on');renderCaja();}));
    document.getElementById('segDA')?.querySelectorAll('.sb2').forEach(b=>b.addEventListener('click',function(){filtroDA=this.getAttribute('data-filtro');document.querySelectorAll('#segDA .sb2').forEach(s=>s.classList.remove('on'));this.classList.add('on');renderAlumnos();}));
    document.getElementById('segDP')?.querySelectorAll('.sb2').forEach(b=>b.addEventListener('click',function(){filtroDP=this.getAttribute('data-filtro');document.querySelectorAll('#segDP .sb2').forEach(s=>s.classList.remove('on'));this.classList.add('on');renderProfesores();}));
    document.getElementById('btnNuevoAlumno')?.addEventListener('click',()=>{
        document.getElementById('alumnoMT').innerText='Nuevo Alumno';
        document.getElementById('aId').value=''; document.getElementById('aN').value=''; document.getElementById('aCar').value='';
        document.getElementById('aAcomp').value=0; document.getElementById('aEmail').value=''; document.getElementById('aTel').value='';
        document.getElementById('aDeuInicial').value=getPrecioBaseAlumno(); document.getElementById('aMontoInicial').value=0;
        document.getElementById('mixInicial').style.display='none'; document.getElementById('pagoInicialSecc').style.display='block';
        openOv('ovAlumno');
    });
    document.getElementById('btnNuevoProfe')?.addEventListener('click',()=>{
        document.getElementById('profeMT').innerText='Nuevo Profesor';
        document.getElementById('pId').value=''; document.getElementById('pN').value=''; document.getElementById('pCuota').value=getPrecioBaseProfe();
        document.getElementById('pEmail').value=''; document.getElementById('pTel').value=''; document.getElementById('pAcomp').value=0;
        document.getElementById('pMontoInicial').value=0; document.getElementById('pMixInicial').style.display='none';
        document.getElementById('pagoInicialProfeSecc').style.display='block'; openOv('ovProfe');
    });
    document.getElementById('btnNuevoGasto')?.addEventListener('click',()=>{
        document.getElementById('gastoMT').innerText='Nuevo Gasto';
        document.getElementById('gId').value=''; document.getElementById('gConc').value=''; document.getElementById('gTotal').value='';
        document.getElementById('gAdel').value='0'; document.getElementById('gFecha').value=today(); openOv('ovGasto');
    });
    document.getElementById('btnCohorte')?.addEventListener('click',()=>{
        const anios=[]; for(let i=2024;i>=2010;i--)anios.push(i);
        const btns=anios.map(y=>`<button class="btn ${filtroCoh===y?'btn-p':'btn-s'} btn-sm" onclick="setCohorte(${y})">${y}</button>`).join('');
        document.getElementById('cohBtns').innerHTML=`<button class="btn ${!filtroCoh?'btn-p':'btn-s'} btn-sm" onclick="setCohorte(null)">Todos</button>`+btns;
        openOv('ovCohorte');
    });
}
window.setCohorte=(y)=>{filtroCoh=y;document.getElementById('cohBadge').innerText=y?` · ${y}`:'';closeOv('ovCohorte');renderAlumnos();};

// --- INITIALIZE ---
document.addEventListener('DOMContentLoaded', () => {
    initNav();
    initHandlers();
    auth.onAuthStateChanged(user => {
        if (user) { loadData(); } 
        else { auth.signInAnonymously().catch(e => { toast("Error Auth", "err"); }); }
    });
});
