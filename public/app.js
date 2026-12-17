/**
 * FRONTEND - BioImage Gestión (JavaScript puro)
 * ----------------------------------------------
 * Este archivo controla toda la interfaz de usuario:
 * - Navegación entre secciones (SPA de una sola página)
 * - Comunicación con la API REST del backend
 * - Renderizado dinámico de equipos, mantenimientos, historial y reportes
 * - Registro del Service Worker para la PWA
 */

const API = '/api';
let session = null;
const nativeFetch = window.fetch.bind(window);
window.fetch = (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  if (!url.includes('/api/')) return nativeFetch(input, init);
  const headers = new Headers(init.headers || {});
  if (session?.token) headers.set('Authorization', `Bearer ${session.token}`);
  return nativeFetch(input, { ...init, headers }).then(response => {
    if (response.status === 401 && session) logout();
    return response;
  });
};

// Estado global de la aplicación
let equipos = [];
let mantenimientos = [];
let historial = [];
let deleteCallback = null;

// Títulos de cada sección para la cabecera
const sectionTitles = {
  dashboard: { title: 'Dashboard', subtitle: 'Resumen general del equipamiento' },
  inventario: { title: 'Inventario de Equipos', subtitle: 'Gestión del equipamiento médico de imagenología' },
  mantenimientos: { title: 'Mantenimientos', subtitle: 'Programación y seguimiento de mantenimientos' },
  historial: { title: 'Historial Técnico', subtitle: 'Registro de intervenciones por equipo' },
  reportes: { title: 'Reportes', subtitle: 'Estadísticas y resumen del inventario' },
  criticidad: { title: 'Criticidad y riesgo', subtitle: 'Evaluación metodológica del equipamiento' },
  reportar: { title: 'Reportar falla', subtitle: 'Aviso de una falla observada en el equipo' },
  usuarios: { title: 'Usuarios', subtitle: 'Administración de cuentas y permisos' }
};

// =============================================
// INICIALIZACIÓN
// =============================================

document.addEventListener('DOMContentLoaded', () => {
  bootstrapAuth();
});

async function bootstrapAuth() {
  const token = sessionStorage.getItem('bioimage_token');
  if (token) {
    const response = await nativeFetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (response.ok) {
      const me = await response.json();
      session = { token, user: me.user, permisos: me.permisos || [] };
      startApp();
      return;
    }
    sessionStorage.removeItem('bioimage_token');
  }
  showLogin();
}

function showLogin() {
  document.body.classList.add('auth-locked');
  const screen = document.createElement('div');
  screen.id = 'loginScreen';
  screen.innerHTML = `<div class="login-card"><div class="login-brand"><span class="login-mark">⌁</span><div><h1>BioImage</h1><p>Gestión biomédica</p></div></div><p class="login-caption">Acceso institucional al sistema de equipamiento médico</p><form id="loginForm"><label>Usuario<input id="loginUser" autocomplete="username" required></label><label>Contraseña<div class="password-field"><input id="loginPassword" type="password" autocomplete="current-password" required><button type="button" id="togglePassword">Mostrar</button></div></label><button class="btn btn-primary login-submit" type="submit">Iniciar sesión</button><p id="loginError" class="login-error"></p></form></div>`;
  document.body.appendChild(screen);
  document.getElementById('togglePassword').onclick = () => { const input = document.getElementById('loginPassword'); input.type = input.type === 'password' ? 'text' : 'password'; document.getElementById('togglePassword').textContent = input.type === 'password' ? 'Mostrar' : 'Ocultar'; };
  document.getElementById('loginForm').onsubmit = async event => { event.preventDefault(); const error = document.getElementById('loginError'); error.textContent = ''; const response = await nativeFetch(`${API}/auth/login`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ username:document.getElementById('loginUser').value, password:document.getElementById('loginPassword').value }) }); const data = await response.json(); if (!response.ok) { error.textContent = data.error || 'No se pudo iniciar sesión'; return; } session = data; sessionStorage.setItem('bioimage_token', data.token); screen.remove(); startApp(); };
}

function startApp() {
  document.body.classList.remove('auth-locked');
  initNavigation();
  initModals();
  initForms();
  initFilters();
  initAdvancedModules();
  addSessionControls();
  registerServiceWorker();
  initPWAInstall();
  loadAllData();
}

function can(permission) { return session?.permisos?.includes(permission) || session?.user?.rol === 'gestion'; }
function addSessionControls() {
  const header = document.querySelector('.top-header');
  if (!header || document.getElementById('sessionControls')) return;
  const controls = document.createElement('div'); controls.id = 'sessionControls'; controls.innerHTML = `<span class="user-chip">${session.user.nombre} · ${session.user.rol}</span><button class="btn btn-secondary btn-logout" id="btnLogout">Cerrar sesión</button>`; header.appendChild(controls); document.getElementById('btnLogout').onclick = logout;
  document.querySelectorAll('[data-permission]').forEach(el => { if (!can(el.dataset.permission)) el.remove(); });
  if (!can('inventario.ver') && can('falla.reportar')) navigateTo('reportar');
}
async function logout() { if (!session) return; try { await nativeFetch(`${API}/auth/logout`, { method:'POST', headers:{Authorization:`Bearer ${session.token}`} }); } catch {} session = null; sessionStorage.removeItem('bioimage_token'); location.reload(); }

function initAdvancedModules() {
  const geForm = document.getElementById('formGE');
  if (geForm) { geForm.addEventListener('submit', saveGE); loadGECriteria(); }
  const indicatorForm = document.getElementById('formIndicadores');
  if (indicatorForm) {
    const hoy = new Date().toISOString().slice(0, 10);
    document.getElementById('indDesde').value = hoy;
    document.getElementById('indHasta').value = hoy;
    indicatorForm.addEventListener('submit', saveIndicadores);
    indicatorForm.addEventListener('input', () => { previewIndicadores(false); });
    document.getElementById('btnCalcularIndicadores').onclick = () => previewIndicadores(true);
    document.getElementById('btnLimpiarIndicadores').onclick = clearIndicadores;
    document.getElementById('indEquipo')?.addEventListener('change', renderIndicadoresHistorial);
  }
  const avisoForm = document.getElementById('formAviso');
  if (avisoForm) {
    avisoForm.addEventListener('submit', saveAviso);
    const fecha = document.getElementById('avisoFecha');
    if (fecha) fecha.value = new Date().toISOString().slice(0, 16);
    document.getElementById('avisoEquipo')?.addEventListener('change', fillAvisoEquipo);
  }
  const usersButton = document.getElementById('btnNuevoUsuario'); if (usersButton) usersButton.onclick = createUser;
}
function fillAvisoEquipo() { const option=document.getElementById('avisoEquipo')?.selectedOptions?.[0]; if (!option) return; const code=document.getElementById('avisoCodigo'); const area=document.getElementById('avisoArea'); if (code) code.value=option.dataset.code||''; if (area && !area.value) area.value=option.dataset.area||''; }
function clearIndicadores() { ['indHoras','indFallas','indHorasRep','indReps','indPrevP','indPrevC'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; }); const preview=document.getElementById('indicadoresPreview'); if(preview) preview.innerHTML=''; const msg=document.getElementById('indMensaje'); if(msg) msg.textContent=''; }

async function loadGECriteria() {
  const response = await fetch(`${API}/criticidad/criterios`); if (!response.ok) return; const data = await response.json();
  [['geFuncion',data.funcion],['geRiesgo',data.riesgo],['geMantenimiento',data.mantenimiento]].forEach(([id,items]) => { const select=document.getElementById(id); if (select) select.innerHTML='<option value="">Seleccionar criterio...</option>'+items.map(x=>`<option value="${x[1]}" data-label="${x[0]}">${x[0]} (${x[1]})</option>`).join(''); });
}
function paintScore(box, items) { box.style.display = 'grid'; box.innerHTML = items.map(item => `<div class="${item.total ? 'ge-total' : ''}"><strong>${item.value}</strong><span>${item.label}</span></div>`).join(''); }
async function saveGE(event) { event.preventDefault(); const values=['geFuncion','geRiesgo','geMantenimiento'].map(id=>document.getElementById(id)); if (values.some(v => !v.value)) return; const payload={equipo_id:document.getElementById('geEquipo').value,funcion_puntos:values[0].value,riesgo_puntos:values[1].value,mantenimiento_puntos:values[2].value,funcion_criterio:values[0].selectedOptions[0].dataset.label,riesgo_criterio:values[1].selectedOptions[0].dataset.label,mantenimiento_criterio:values[2].selectedOptions[0].dataset.label,justificacion:document.getElementById('geJustificacion').value}; const r=await fetch(`${API}/criticidad/evaluaciones`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const data=await r.json();const box=document.getElementById('geResultado'); if (!r.ok) { box.style.display='block'; box.className='notice notice-error'; box.textContent=data.error||'No se pudo guardar'; return; } const equipo=equipos.find(e=>String(e.id)===String(payload.equipo_id)); if (equipo) { equipo.ge_funcion_puntos=Number(payload.funcion_puntos); equipo.ge_riesgo_puntos=Number(payload.riesgo_puntos); equipo.ge_mantenimiento_puntos=Number(payload.mantenimiento_puntos); equipo.ge_total=data.total_ge; } paintScore(box,[{value:payload.funcion_puntos,label:'Función'},{value:payload.riesgo_puntos,label:'Riesgo'},{value:payload.mantenimiento_puntos,label:'Mantenimiento'},{value:data.total_ge,label:`GE = ${payload.funcion_puntos} + ${payload.riesgo_puntos} + ${payload.mantenimiento_puntos}`,total:true}]); renderEquipos(); renderEvaluacionesGE(); }
async function renderEvaluacionesGE() { const box=document.getElementById('geLista'); if (!box || !can('inventario.ver')) return; const r=await fetch(`${API}/criticidad/evaluaciones`); if (!r.ok) return; const rows=await r.json(); box.innerHTML=rows.length?`<h4>Evaluaciones guardadas</h4>`+rows.map(g=>`<div class="aviso-item"><strong>${g.nombre_equipo}</strong> · GE ${g.total_ge}<br><small>Función ${g.funcion_puntos} + Riesgo ${g.riesgo_puntos} + Mantenimiento ${g.mantenimiento_puntos}</small></div>`).join(''):''; }
function previewIndicadores() { const box=document.getElementById('indicadoresPreview'); if (!box) return; const op=+document.getElementById('indHoras').value, fallas=+document.getElementById('indFallas').value, hrep=+document.getElementById('indHorasRep').value, reps=+document.getElementById('indReps').value, down=+document.getElementById('indHorasDown').value, pp=+document.getElementById('indPrevP').value, pc=+document.getElementById('indPrevC').value; const mtbf=op>0&&fallas>0?`${(op/fallas).toFixed(2)} h`:'Datos insuficientes'; const mttr=reps>0?`${(hrep/reps).toFixed(2)} h`:'Datos insuficientes'; const disp=op+down>0?`${(op/(op+down)*100).toFixed(2)}%`:'Datos insuficientes'; const cum=pp>0?`${(pc/pp*100).toFixed(2)}%`:'Datos insuficientes'; paintScore(box,[{value:mtbf,label:'MTBF = operación / fallas'},{value:mttr,label:'MTTR = reparación / reparaciones'},{value:disp,label:'Disponibilidad = operación / (operación + fuera de servicio)'},{value:cum,label:'Cumplimiento = cumplidos / programados'}]); }
async function saveIndicadores(event) { event.preventDefault(); const payload={equipo_id:document.getElementById('indEquipo').value,desde:document.getElementById('indDesde').value,hasta:document.getElementById('indHasta').value,horas_operacion:document.getElementById('indHoras').value,fallas:document.getElementById('indFallas').value,horas_reparacion:document.getElementById('indHorasRep').value,reparaciones:document.getElementById('indReps').value,preventivos_programados:document.getElementById('indPrevP').value,preventivos_realizados:document.getElementById('indPrevC').value}; const r=await fetch(`${API}/indicadores/registro`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}); const data=await r.json(); if (!r.ok) { showToast(data.error||'No se pudo guardar','error'); return; } document.getElementById('reportEquipo').value=payload.equipo_id; document.getElementById('reportDesde').value=data.desde; document.getElementById('reportHasta').value=data.hasta; previewIndicadores(); await Promise.all([renderReportes(),renderIndicadoresHistorial()]); showToast('Indicadores calculados y guardados','success'); document.getElementById('reportesContainer')?.scrollIntoView({behavior:'smooth',block:'start'}); }
async function renderIndicadoresHistorial() { const box=document.getElementById('indHistorial'); if (!box || !can('reportes.ver')) return; const equipo=document.getElementById('indEquipo')?.value; const r=await fetch(`${API}/indicadores/historial${equipo?`?equipo_id=${encodeURIComponent(equipo)}`:''}`); if (!r.ok) return; const rows=await r.json(); box.innerHTML=rows.length?`<h4>Historial de cálculos guardados</h4><div class="aviso-list">${rows.map(x=>`<div class="aviso-item"><strong>${x.nombre_equipo}</strong> · ${x.desde} a ${x.hasta}<br>MTBF ${Number(x.mtbf).toFixed(2)} h · MTTR ${Number(x.mttr).toFixed(2)} h · Disponibilidad ${Number(x.disponibilidad).toFixed(2)}% · Cumplimiento ${Number(x.cumplimiento).toFixed(2)}%</div>`).join('')}</div>`:'<p>Aún no hay cálculos guardados.</p>'; }
async function renderAvisos() { const select=document.getElementById('avisoEquipo'); const list=document.getElementById('avisoLista'); if (!select || !can('falla.reportar')) return; const [equiposAviso, avisos]=await Promise.all([fetch(`${API}/reportes-falla/equipos`).then(r=>r.ok?r.json():[]), fetch(`${API}/reportes-falla`).then(r=>r.ok?r.json():[])]); const current=select.value; select.innerHTML='<option value="">Seleccionar equipo...</option>'+equiposAviso.map(e=>`<option value="${e.id}" data-code="${e.codigo_inventario||''}" data-area="${e.ubicacion||''}">${e.nombre_equipo}${e.ubicacion?` · ${e.ubicacion}`:''}</option>`).join(''); if (current) select.value=current; list.innerHTML=avisos.length?`<h4>Mis reportes</h4>`+avisos.map(a=>`<div class="aviso-item"><strong>${a.codigo} · ${a.nombre_equipo}</strong> · ${a.estado}<br><small>${a.urgencia} · ${a.area} · ${a.fecha_hora}</small><br>${a.descripcion}</div>`).join(''):'<p>Todavía no hay reportes.</p>'; const gestion=document.getElementById('avisoGestion'); if (gestion && can('reportes.gestionar')) gestion.innerHTML=avisos.length?`<h4>Reportes para revisión</h4>`+avisos.map(a=>`<div class="aviso-item"><strong>${a.codigo} · ${a.nombre_equipo}</strong><br>${a.descripcion}<br><select data-reporte-id="${a.id}" class="reporte-estado"><option ${a.estado==='Pendiente'?'selected':''}>Pendiente</option><option ${a.estado==='En revisión'?'selected':''}>En revisión</option><option ${a.estado==='En mantenimiento'?'selected':''}>En mantenimiento</option><option ${a.estado==='Resuelto'?'selected':''}>Resuelto</option></select> <button class="btn btn-secondary btn-confirmar-reporte" data-id="${a.id}">Confirmar falla</button></div>`).join(''):''; gestion?.querySelectorAll('.reporte-estado').forEach(el=>el.onchange=async()=>{await fetch(`${API}/reportes-falla/${el.dataset.reporteId}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({estado:el.value})});await renderAvisos();}); gestion?.querySelectorAll('.btn-confirmar-reporte').forEach(btn=>btn.onclick=async()=>{await fetch(`${API}/reportes-falla/${btn.dataset.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirmar_falla:true})});await renderAvisos();}); }
async function saveAviso(event) { event.preventDefault(); const option=document.getElementById('avisoEquipo').selectedOptions[0]; const payload={equipo_id:document.getElementById('avisoEquipo').value,codigo_equipo:document.getElementById('avisoCodigo').value,area:document.getElementById('avisoArea').value.trim(),fecha_hora:document.getElementById('avisoFecha').value,urgencia:document.getElementById('avisoUrgencia').value,descripcion:document.getElementById('avisoDescripcion').value.trim(),observaciones:document.getElementById('avisoNotas').value.trim()}; const r=await fetch(`${API}/reportes-falla`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}); const data=await r.json(); const box=document.getElementById('avisoResultado'); if (!r.ok) { box.style.display='block'; box.className='notice notice-error'; box.textContent=data.error||'No se pudo enviar'; return; } box.style.display='block'; paintScore(box,[{value:data.codigo,label:data.nombre_equipo},{value:data.estado,label:'Estado inicial',total:true}]); document.getElementById('avisoDescripcion').value=''; document.getElementById('avisoNotas').value=''; await renderAvisos(); showToast('Reporte enviado','success'); }
async function renderUsuarios() { if (!can('usuarios.gestionar')) return; const r=await fetch(`${API}/usuarios`); if(!r.ok)return; const users=await r.json(); const body=document.getElementById('usuariosBody'); if(body)body.innerHTML=users.map(u=>`<tr><td>${u.username}</td><td>${u.nombre} ${u.apellidos}</td><td>${u.rol}</td><td>${u.activo?'Activo':'Inactivo'}</td><td><button class="btn btn-secondary" onclick="toggleUser(${u.id},${!u.activo})">${u.activo?'Desactivar':'Activar'}</button></td></tr>`).join(''); }
async function toggleUser(id, active) { const r=await fetch(`${API}/usuarios/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({activo:active})});if(r.ok){showToast('Estado de usuario actualizado','success');renderUsuarios();} }
async function createUser() { const username=prompt('Nombre de usuario:'); if(!username)return; const password=prompt('Contraseña inicial (mínimo 10 caracteres):'); if(!password)return; const nombre=prompt('Nombre:')||username; const apellidos=prompt('Apellidos:')||'Usuario'; const rol=prompt('Rol: gestion, tecnico, supervisor o enfermeria','tecnico'); const r=await fetch(`${API}/usuarios`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password,nombre,apellidos,rol})});const data=await r.json();showToast(r.ok?'Usuario creado':data.error,r.ok?'success':'error');renderUsuarios(); }
/**
 * Carga todos los datos desde la API
 */
async function loadAllData() {
  try {
    const read = async (url, permission) => {
      if (!can(permission)) return [];
      const response = await fetch(url);
      return response.ok ? response.json() : [];
    };
    equipos = await read(`${API}/equipos`, 'inventario.ver');
    mantenimientos = await read(`${API}/mantenimientos`, 'mantenimiento.ver');
    historial = await read(`${API}/historial`, 'historial.ver');
    if (can('inventario.ver')) { renderDashboard(); renderEquipos(); renderEvaluacionesGE(); }
    if (can('mantenimiento.ver')) renderMantenimientos();
    if (can('historial.ver')) renderHistorial();
    if (can('reportes.ver')) renderReportes();
    populateEquipoSelects();
    renderUsuarios();
    if (can('falla.reportar')) await renderAvisos();
  } catch (error) {
    showToast('Error al conectar con el servidor. Verifique que esté ejecutándose.', 'error');
    console.error(error);
  }
}

// =============================================
// NAVEGACIÓN ENTRE SECCIONES
// =============================================

function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item, .bottom-nav-item');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const section = item.dataset.section;
      navigateTo(section);
      closeSidebar();
    });
  });

  document.getElementById('menuToggle').addEventListener('click', toggleSidebar);
  document.getElementById('sidebarOverlay').addEventListener('click', closeSidebar);
}

function navigateTo(sectionId) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.getElementById(`section-${sectionId}`).classList.add('active');

  document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(n => {
    n.classList.toggle('active', n.dataset.section === sectionId);
  });

  const info = sectionTitles[sectionId];
  document.getElementById('sectionTitle').textContent = info.title;
  document.getElementById('sectionSubtitle').textContent = info.subtitle;

  if (sectionId === 'reportes') renderReportes();
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebarOverlay').classList.toggle('active');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('active');
}

// =============================================
// MODALES
// =============================================

function initModals() {
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      closeModal(btn.dataset.close);
    });
  });

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });

  document.getElementById('btnNuevoEquipo').addEventListener('click', () => openEquipoModal());
  document.getElementById('btnNuevoMantenimiento').addEventListener('click', () => openMantenimientoModal());
  document.getElementById('btnConfirmDelete').addEventListener('click', confirmDelete);
  document.getElementById('btnImprimir').addEventListener('click', imprimirReporte);
  document.getElementById('btnExportarExcel').addEventListener('click', exportarReporteCSV);
  ['reportEquipo','reportDesde','reportHasta'].forEach(id => document.getElementById(id)?.addEventListener('change', renderReportes));
}

function reportQuery() {
  const params = new URLSearchParams();
  const equipo = document.getElementById('reportEquipo')?.value;
  const desde = document.getElementById('reportDesde')?.value;
  const hasta = document.getElementById('reportHasta')?.value;
  if (equipo) params.set('equipo_id', equipo);
  if (desde) params.set('desde', desde);
  if (hasta) params.set('hasta', hasta);
  return params;
}

async function exportarReporteCSV() {
  const response = await fetch(`${API}/reportes/export-completo.csv?${reportQuery()}`);
  if (!response.ok) { alert((await response.json()).error || 'No se pudo exportar'); return; }
  const blob = await response.blob();
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'bioimage-reporte.csv'; link.click(); URL.revokeObjectURL(link.href);
}

async function imprimirReporte() {
  await renderReportes();
  navigateTo('reportes');
  document.body.classList.add('printing');
  setTimeout(() => {
    window.print();
    document.body.classList.remove('printing');
  }, 400);
}

function openModal(id) {
  document.getElementById(id).classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
  document.body.style.overflow = '';
}

// =============================================
// FORMULARIOS CRUD
// =============================================

function initForms() {
  document.getElementById('formEquipo').addEventListener('submit', saveEquipo);
  document.getElementById('formMantenimiento').addEventListener('submit', saveMantenimiento);
}

function initFilters() {
  document.getElementById('searchEquipos').addEventListener('input', renderEquipos);
  document.getElementById('filterEstado').addEventListener('change', renderEquipos);
  document.getElementById('filterCriticidad').addEventListener('change', renderEquipos);
  document.getElementById('filterTipoMant').addEventListener('change', renderMantenimientos);
  document.getElementById('filterEquipoMant').addEventListener('change', renderMantenimientos);
  document.getElementById('filterHistorialEquipo').addEventListener('change', renderHistorial);
}

// --- EQUIPOS ---

function openEquipoModal(equipo = null) {
  const form = document.getElementById('formEquipo');
  form.reset();
  document.getElementById('modalEquipoTitle').textContent = equipo ? 'Editar equipo' : 'Agregar equipo';
  document.getElementById('equipoId').value = equipo ? equipo.id : '';

  if (equipo) {
    Object.keys(equipo).forEach(key => {
      const input = document.getElementById(key);
      if (input) input.value = equipo[key] || '';
    });
  }

  openModal('modalEquipo');
}

async function saveEquipo(e) {
  e.preventDefault();
  const id = document.getElementById('equipoId').value;
  const data = {
    nombre_equipo: document.getElementById('nombre_equipo').value,
    tipo_equipo: document.getElementById('tipo_equipo').value,
    marca: document.getElementById('marca').value,
    modelo: document.getElementById('modelo').value,
    numero_serie: document.getElementById('numero_serie').value,
    ubicacion: document.getElementById('ubicacion').value,
    fecha_adquisicion: document.getElementById('fecha_adquisicion').value,
    estado_operativo: document.getElementById('estado_operativo').value,
    criticidad: document.getElementById('criticidad').value,
    frecuencia_uso: document.getElementById('frecuencia_uso').value,
    riesgo_falla: document.getElementById('riesgo_falla').value,
    responsable: document.getElementById('responsable').value,
    observaciones: document.getElementById('observaciones').value
  };

  try {
    const url = id ? `${API}/equipos/${id}` : `${API}/equipos`;
    const method = id ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    if (!res.ok) throw new Error('Error al guardar');
    closeModal('modalEquipo');
    showToast(id ? 'Equipo actualizado correctamente' : 'Equipo agregado correctamente', 'success');
    await loadAllData();
  } catch (error) {
    showToast('Error al guardar el equipo', 'error');
  }
}

function editEquipo(id) {
  const equipo = equipos.find(e => e.id === id);
  if (equipo) openEquipoModal(equipo);
}

function editMantenimiento(id) {
  const mant = mantenimientos.find(m => m.id === id);
  if (mant) openMantenimientoModal(mant);
}

function deleteEquipo(id) {
  const equipo = equipos.find(e => e.id === id);
  const nombre = equipo ? equipo.nombre_equipo : 'este equipo';
  document.getElementById('confirmMessage').textContent =
    `¿Está seguro de que desea eliminar "${nombre}"? Esta acción no se puede deshacer.`;
  deleteCallback = async () => {
    try {
      await fetch(`${API}/equipos/${id}`, { method: 'DELETE' });
      closeModal('modalConfirm');
      showToast('Equipo eliminado correctamente', 'success');
      await loadAllData();
    } catch (error) {
      showToast('Error al eliminar el equipo', 'error');
    }
  };
  openModal('modalConfirm');
}

function viewEquipo(id) {
  const equipo = equipos.find(e => e.id === id);
  if (!equipo) return;

  document.getElementById('detalleTitulo').textContent = equipo.nombre_equipo;
  document.getElementById('detalleContenido').innerHTML = `
    <div class="equipo-card-badges" style="margin-bottom:20px">
      ${badgeEstado(equipo.estado_operativo)}
      ${badgeCriticidad(equipo.criticidad)}
    </div>
    <div class="detalle-grid">
      <div class="detalle-item"><label>Tipo</label><p>${equipo.tipo_equipo}</p></div>
      <div class="detalle-item"><label>Marca</label><p>${equipo.marca || '—'}</p></div>
      <div class="detalle-item"><label>Modelo</label><p>${equipo.modelo || '—'}</p></div>
      <div class="detalle-item"><label>N° Serie</label><p>${equipo.numero_serie || '—'}</p></div>
      <div class="detalle-item"><label>Ubicación</label><p>${equipo.ubicacion || '—'}</p></div>
      <div class="detalle-item"><label>Fecha adquisición</label><p>${formatDate(equipo.fecha_adquisicion)}</p></div>
      <div class="detalle-item"><label>Frecuencia de uso</label><p>${equipo.frecuencia_uso}</p></div>
      <div class="detalle-item"><label>Riesgo de falla</label><p>${equipo.riesgo_falla}</p></div>
      <div class="detalle-item"><label>Responsable</label><p>${equipo.responsable || '—'}</p></div>
      <div class="detalle-item"><label>Índice GE</label><p>${equipo.ge_total ? `${equipo.ge_total} (Función ${equipo.ge_funcion_puntos} + Riesgo ${equipo.ge_riesgo_puntos} + Mantenimiento ${equipo.ge_mantenimiento_puntos})` : 'Sin evaluación guardada'}</p></div>
      <div class="detalle-item" style="grid-column:1/-1"><label>Observaciones</label><p>${equipo.observaciones || 'Sin observaciones'}</p></div>
    </div>
  `;
  openModal('modalDetalle');
}

// --- MANTENIMIENTOS ---

function openMantenimientoModal(mant = null) {
  const form = document.getElementById('formMantenimiento');
  form.reset();
  populateEquipoSelects();
  document.getElementById('modalMantTitle').textContent = mant ? 'Editar mantenimiento' : 'Registrar mantenimiento';
  document.getElementById('mantenimientoId').value = mant ? mant.id : '';

  if (mant) {
    document.getElementById('mant_equipo_id').value = mant.equipo_id;
    document.getElementById('tipo_mantenimiento').value = mant.tipo_mantenimiento;
    document.getElementById('fecha_programada').value = mant.fecha_programada || '';
    document.getElementById('fecha_realizada').value = mant.fecha_realizada || '';
    document.getElementById('mant_descripcion').value = mant.descripcion || '';
    document.getElementById('mant_estado').value = mant.estado;
    document.getElementById('mant_responsable').value = mant.responsable || '';
    document.getElementById('mant_observaciones').value = mant.observaciones || '';
  }

  openModal('modalMantenimiento');
}

async function saveMantenimiento(e) {
  e.preventDefault();
  const id = document.getElementById('mantenimientoId').value;
  const data = {
    equipo_id: parseInt(document.getElementById('mant_equipo_id').value),
    tipo_mantenimiento: document.getElementById('tipo_mantenimiento').value,
    fecha_programada: document.getElementById('fecha_programada').value,
    fecha_realizada: document.getElementById('fecha_realizada').value || null,
    descripcion: document.getElementById('mant_descripcion').value,
    estado: document.getElementById('mant_estado').value,
    responsable: document.getElementById('mant_responsable').value,
    observaciones: document.getElementById('mant_observaciones').value
  };

  try {
    const url = id ? `${API}/mantenimientos/${id}` : `${API}/mantenimientos`;
    const method = id ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    if (!res.ok) throw new Error('Error al guardar');
    closeModal('modalMantenimiento');
    showToast(id ? 'Mantenimiento actualizado' : 'Mantenimiento registrado', 'success');
    await loadAllData();
  } catch (error) {
    showToast('Error al guardar el mantenimiento', 'error');
  }
}

function deleteMantenimiento(id) {
  document.getElementById('confirmMessage').textContent =
    '¿Está seguro de que desea eliminar este mantenimiento?';
  deleteCallback = async () => {
    try {
      await fetch(`${API}/mantenimientos/${id}`, { method: 'DELETE' });
      closeModal('modalConfirm');
      showToast('Mantenimiento eliminado', 'success');
      await loadAllData();
    } catch (error) {
      showToast('Error al eliminar', 'error');
    }
  };
  openModal('modalConfirm');
}

function confirmDelete() {
  if (deleteCallback) deleteCallback();
}

// =============================================
// RENDERIZADO DE SECCIONES
// =============================================

function renderDashboard() {
  const total = equipos.length;
  const operativos = equipos.filter(e => e.estado_operativo === 'Operativo').length;
  const enMant = equipos.filter(e => e.estado_operativo === 'En mantenimiento').length;
  const fuera = equipos.filter(e => e.estado_operativo === 'Fuera de servicio').length;
  const criticos = equipos.filter(e => e.criticidad === 'Alta').length;
  const proximos = mantenimientos.filter(m => m.estado === 'Pendiente').length;

  const stats = [
    { icon: 'scan', color: 'stat-teal', value: total, label: 'Total de equipos' },
    { icon: 'check', color: 'stat-green', value: operativos, label: 'Equipos operativos' },
    { icon: 'wrench', color: 'stat-amber', value: enMant, label: 'En mantenimiento' },
    { icon: 'alert', color: 'stat-red', value: fuera, label: 'Fuera de servicio' },
    { icon: 'calendar', color: 'stat-cyan', value: proximos, label: 'Mantenimientos próximos' },
    { icon: 'shield', color: 'stat-rose', value: criticos, label: 'Alta criticidad' }
  ];

  document.getElementById('statsGrid').innerHTML = stats.map((s, i) => `
    <div class="stat-card" style="--delay: ${i * 0.07}s">
      ${iconCircle(s.icon, s.color)}
      <div class="stat-body">
        <div class="stat-value">${s.value}</div>
        <div class="stat-label">${s.label}</div>
      </div>
    </div>
  `).join('');

  // Barra de estados
  const pctOp = total ? Math.round((operativos / total) * 100) : 0;
  const pctMant = total ? Math.round((enMant / total) * 100) : 0;
  const pctFuera = total ? Math.round((fuera / total) * 100) : 0;

  document.getElementById('statusBar').innerHTML = `
    <div class="status-bar-item">
      <span class="status-bar-label">Operativo</span>
      <div class="status-bar-track"><div class="status-bar-fill operativo" style="width:${pctOp}%"></div></div>
      <span class="status-bar-pct">${pctOp}%</span>
    </div>
    <div class="status-bar-item">
      <span class="status-bar-label">En mantenimiento</span>
      <div class="status-bar-track"><div class="status-bar-fill mantenimiento" style="width:${pctMant}%"></div></div>
      <span class="status-bar-pct">${pctMant}%</span>
    </div>
    <div class="status-bar-item">
      <span class="status-bar-label">Fuera de servicio</span>
      <div class="status-bar-track"><div class="status-bar-fill fuera" style="width:${pctFuera}%"></div></div>
      <span class="status-bar-pct">${pctFuera}%</span>
    </div>
  `;

  // Próximos mantenimientos
  const pendientes = mantenimientos
    .filter(m => m.estado === 'Pendiente')
    .sort((a, b) => (a.fecha_programada || '').localeCompare(b.fecha_programada || ''))
    .slice(0, 5);

  document.getElementById('proximosMantenimientos').innerHTML = pendientes.length
    ? pendientes.map(m => `
      <div class="list-mini-item">
        <span class="list-icon">${icon(m.tipo_mantenimiento === 'Preventivo' ? 'wrench' : 'zap', 16)}</span>
        <div>
          <strong>${m.nombre_equipo}</strong><br>
          <small>${m.descripcion ? m.descripcion.substring(0, 50) + '...' : ''}</small>
        </div>
        <span class="item-date">${formatDate(m.fecha_programada)}</span>
      </div>
    `).join('')
    : '<div class="empty-state">No hay mantenimientos pendientes</div>';

  // Equipos críticos
  const criticosList = equipos.filter(e => e.criticidad === 'Alta');

  document.getElementById('equiposCriticos').innerHTML = criticosList.length
    ? criticosList.map(e => `
      <div class="list-mini-item">
        <span class="list-icon list-icon-critical">${icon('alertCircle', 16)}</span>
        <div>
          <strong>${e.nombre_equipo}</strong><br>
          <small>${e.ubicacion || ''}</small>
        </div>
        ${badgeEstado(e.estado_operativo)}
      </div>
    `).join('')
    : '<div class="empty-state">No hay equipos de alta criticidad</div>';
}

function renderEquipos() {
  const search = document.getElementById('searchEquipos').value.toLowerCase();
  const estado = document.getElementById('filterEstado').value;
  const criticidad = document.getElementById('filterCriticidad').value;

  const filtered = equipos.filter(e => {
    const matchSearch = !search || [
      e.nombre_equipo, e.tipo_equipo, e.marca, e.ubicacion, e.estado_operativo
    ].some(f => (f || '').toLowerCase().includes(search));
    const matchEstado = !estado || e.estado_operativo === estado;
    const matchCriticidad = !criticidad || e.criticidad === criticidad;
    return matchSearch && matchEstado && matchCriticidad;
  });

  const grid = document.getElementById('equiposGrid');

  if (!filtered.length) {
    grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">No se encontraron equipos</div>';
    return;
  }

  grid.innerHTML = filtered.map(e => {
    const accent = {
      'Operativo': 'accent-operativo',
      'En mantenimiento': 'accent-mantenimiento',
      'Fuera de servicio': 'accent-fuera'
    }[e.estado_operativo] || '';
    return `
    <div class="equipo-card ${accent}">
      <div class="equipo-card-header">
        <h4>${e.nombre_equipo}</h4>
      </div>
      <div class="equipo-card-badges">
        ${badgeEstado(e.estado_operativo)}
        ${badgeCriticidad(e.criticidad)}
      </div>
      <div class="equipo-card-info">${icon('mapPin', 14)} ${e.ubicacion || 'Sin ubicación'}</div>
      <div class="equipo-card-info">${icon('tag', 14)} ${e.tipo_equipo}</div>
      <div class="equipo-card-info">${icon('settings', 14)} ${e.marca || ''} ${e.modelo || ''}</div>
      <div class="equipo-card-info">${icon('user', 14)} ${e.responsable || 'Sin responsable'}</div>
      <div class="equipo-card-info">${icon('activity', 14)} ${e.ge_total ? `GE ${e.ge_total} = ${e.ge_funcion_puntos} + ${e.ge_riesgo_puntos} + ${e.ge_mantenimiento_puntos}` : 'GE sin evaluar'}</div>
      <div class="equipo-card-actions">
        <button class="btn btn-sm btn-secondary" onclick="viewEquipo(${e.id})">Ver detalle</button>
        ${can('inventario.editar') ? `<button class="btn btn-sm btn-primary" onclick="editEquipo(${e.id})">Editar</button><button class="btn btn-sm btn-danger" onclick="deleteEquipo(${e.id})">Eliminar</button>` : ''}
      </div>
    </div>
  `;
  }).join('');
}

function renderMantenimientos() {
  const tipo = document.getElementById('filterTipoMant').value;
  const equipoId = document.getElementById('filterEquipoMant').value;

  const filtered = mantenimientos.filter(m => {
    const matchTipo = !tipo || m.tipo_mantenimiento === tipo;
    const matchEquipo = !equipoId || m.equipo_id === parseInt(equipoId);
    return matchTipo && matchEquipo;
  });

  const tbody = document.getElementById('mantenimientosBody');

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No hay mantenimientos registrados</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(m => `
    <tr>
      <td><strong>${m.nombre_equipo}</strong></td>
      <td>${badgeTipoMant(m.tipo_mantenimiento)}</td>
      <td>${formatDate(m.fecha_programada)}</td>
      <td>${badgeEstadoMant(m.estado)}</td>
      <td>${m.responsable || '—'}</td>
      <td class="table-actions">
        ${can('mantenimiento.editar') ? `<button class="btn-icon" title="Editar" onclick="editMantenimiento(${m.id})">${icon('edit', 16)}</button><button class="btn-icon btn-icon-danger" title="Eliminar" onclick="deleteMantenimiento(${m.id})">${icon('trash', 16)}</button>` : '<span class="print-hint">Solo consulta</span>'}
      </td>
    </tr>
  `).join('');
}

function renderHistorial() {
  const equipoId = document.getElementById('filterHistorialEquipo').value;
  const container = document.getElementById('historialContainer');

  let items = historial;
  if (equipoId) {
    items = historial.filter(h => h.equipo_id === parseInt(equipoId));
  }

  if (!items.length) {
    container.innerHTML = '<div class="empty-state">No hay registros en el historial</div>';
    return;
  }

  // Agrupar por equipo
  const grouped = {};
  items.forEach(h => {
    if (!grouped[h.equipo_id]) {
      grouped[h.equipo_id] = { nombre: h.nombre_equipo, eventos: [] };
    }
    grouped[h.equipo_id].eventos.push(h);
  });

  container.innerHTML = Object.values(grouped).map(g => `
    <div class="historial-equipo">
      <h4 class="card-title-inline">${icon('scan', 18)} ${g.nombre}</h4>
      <div class="timeline">
        ${g.eventos.map(h => `
          <div class="timeline-item">
            <div class="timeline-date">${formatDate(h.fecha)}</div>
            <div class="timeline-event">${h.evento}</div>
            <div class="timeline-desc">${h.descripcion || ''}</div>
            <div class="timeline-states">
              ${h.estado_anterior ? `Estado: ${h.estado_anterior} → ${h.estado_nuevo}` : ''}
              ${h.responsable ? ` | Responsable: ${h.responsable}` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');
}

async function renderReportes() {
  try {
    const query = reportQuery();
    const [data, detail] = await Promise.all([
      fetch(`${API}/reportes/resumen?${query}`).then(async r => { const value = await r.json(); if (!r.ok) throw new Error(value.error || 'No se pudo cargar el reporte'); return value; }),
      fetch(`${API}/reportes/detalle?${query}`).then(async r => { const value = await r.json(); if (!r.ok) throw new Error(value.error || 'No se pudo cargar el detalle'); return value; })
    ]);
    const container = document.getElementById('reportesContainer');
    const fecha = new Date().toLocaleDateString('es-ES', {
      day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    container.innerHTML = `
      <div class="print-report-header">
        <div class="print-report-brand">
          ${icon('scan', 28)}
          <div>
            <h1>BioImage Gestión</h1>
            <p>Reporte del equipamiento médico de imagenología</p>
          </div>
        </div>
        <p class="print-report-date">Generado el ${fecha} · Usuario: ${data.usuario_responsable || session?.user?.username || ''} · Periodo: ${data.periodo?.desde || 'Todos'} a ${data.periodo?.hasta || 'Todos'}</p>
      </div>

      <h3 class="reportes-heading">${icon('chart', 20)} Resumen del equipamiento</h3>
      <div class="reportes-grid">
        <div class="reporte-stat">
          <div class="value">${data.total_equipos}</div>
          <div class="label">Total equipos</div>
        </div>
        <div class="reporte-stat">
          <div class="value">${data.porcentaje_operativos}%</div>
          <div class="label">Operativos</div>
        </div>
        <div class="reporte-stat">
          <div class="value">${data.porcentaje_mantenimiento}%</div>
          <div class="label">En mantenimiento</div>
        </div>
        <div class="reporte-stat">
          <div class="value">${data.equipos_fuera_servicio}</div>
          <div class="label">Fuera de servicio</div>
        </div>
        <div class="reporte-stat">
          <div class="value">${data.criticidad_alta}</div>
          <div class="label">Criticidad alta</div>
        </div>
        <div class="reporte-stat">
          <div class="value">${data.criticidad_media}</div>
          <div class="label">Criticidad media</div>
        </div>
        <div class="reporte-stat">
          <div class="value">${data.criticidad_baja}</div>
          <div class="label">Criticidad baja</div>
        </div>
        <div class="reporte-stat">
          <div class="value">${data.mantenimientos_preventivos}</div>
          <div class="label">Mant. preventivos</div>
        </div>
        <div class="reporte-stat">
          <div class="value">${data.mantenimientos_correctivos}</div>
          <div class="label">Mant. correctivos</div>
        </div>
        <div class="reporte-stat">
          <div class="value">${data.mantenimientos_atrasados}</div>
          <div class="label">Mant. atrasados</div>
        </div>
      </div>

      <h3 class="reportes-heading reportes-heading-spaced">${icon('activity', 20)} Indicadores calculados desde la base de datos</h3>
      <div class="reportes-grid">
        <div class="reporte-stat"><div class="value">${data.indicadores?.mtbf == null ? 'Datos insuficientes' : `${data.indicadores.mtbf.toFixed(2)} h`}</div><div class="label">MTBF = operación / fallas</div></div>
        <div class="reporte-stat"><div class="value">${data.indicadores?.mttr == null ? 'Datos insuficientes' : `${data.indicadores.mttr.toFixed(2)} h`}</div><div class="label">MTTR = reparación / reparaciones</div></div>
        <div class="reporte-stat"><div class="value">${data.indicadores?.disponibilidad == null ? 'Datos insuficientes' : `${data.indicadores.disponibilidad.toFixed(2)}%`}</div><div class="label">Disponibilidad operativa</div></div>
        <div class="reporte-stat"><div class="value">${data.indicadores?.cumplimiento_preventivo == null ? 'Datos insuficientes' : `${data.indicadores.cumplimiento_preventivo.toFixed(2)}%`}</div><div class="label">Cumplimiento preventivo</div></div>
      </div>

      <h3 class="reportes-heading reportes-heading-spaced">${icon('clipboard', 20)} Tabla resumen de equipos</h3>
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>Equipo</th>
              <th>Tipo</th>
              <th>Ubicación</th>
              <th>Estado</th>
              <th>Criticidad</th>
              <th>Responsable</th>
            </tr>
          </thead>
          <tbody>
            ${data.equipos.map(e => `
              <tr>
                <td><strong>${e.nombre_equipo}</strong></td>
                <td>${e.tipo_equipo}</td>
                <td>${e.ubicacion || '—'}</td>
                <td>${badgeEstado(e.estado_operativo)} <span class="print-text">${e.estado_operativo}</span></td>
                <td>${badgeCriticidad(e.criticidad)} <span class="print-text">${e.criticidad}</span></td>
                <td>${e.responsable || '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <h3 class="reportes-heading reportes-heading-spaced">${icon('wrench', 20)} Mantenimientos del periodo</h3>
      <div class="table-container"><table class="data-table"><thead><tr><th>Equipo</th><th>Tipo</th><th>Programado</th><th>Estado</th><th>Responsable</th></tr></thead><tbody>
        ${(detail.maintenance || []).map(m => `<tr><td>${m.nombre_equipo}</td><td>${m.tipo_mantenimiento}</td><td>${m.fecha_programada || '—'}</td><td>${m.estado}</td><td>${m.responsable || '—'}</td></tr>`).join('') || '<tr><td colspan="5">Sin mantenimientos en el periodo</td></tr>'}
      </tbody></table></div>

      <h3 class="reportes-heading reportes-heading-spaced">${icon('alertCircle', 20)} Situaciones prioritarias</h3>
      <div class="priority-list">${(detail.priorities || []).map(p => `<div class="priority-item"><strong>${p.nombre_equipo}</strong><span>${p.estado_operativo} · Criticidad ${p.criticidad}</span></div>`).join('') || '<p>Sin situaciones prioritarias registradas.</p>'}</div>

      <div class="print-report-footer">
        <p>BioImage Gestión · Gestión de equipamiento médico de imagenología</p>
        <p>Proyecto académico · Ingeniería Biomédica</p>
      </div>
    `;
  } catch (error) {
    console.error(error); document.getElementById('reportesContainer').innerHTML = `<div class="notice notice-error">${error.message}</div>`;
  }
}

// =============================================
// UTILIDADES
// =============================================

function populateEquipoSelects() {
  const options = equipos.map(e =>
    `<option value="${e.id}">${e.nombre_equipo}</option>`
  ).join('');

  ['mant_equipo_id', 'filterEquipoMant', 'filterHistorialEquipo', 'geEquipo', 'reportEquipo', 'indEquipo'].forEach(id => {
    const select = document.getElementById(id);
    if (!select) return;
    const current = select.value;
    const defaultOpt = id.includes('filter')
      ? '<option value="">Todos los equipos</option>'
      : '<option value="">Seleccionar equipo...</option>';
    select.innerHTML = defaultOpt + options;
    if (current) select.value = current;
  });
}

function badgeEstado(estado) {
  const map = {
    'Operativo': 'badge-operativo',
    'En mantenimiento': 'badge-mantenimiento',
    'Fuera de servicio': 'badge-fuera'
  };
  return `<span class="badge ${map[estado] || ''}">${estado}</span>`;
}

function badgeCriticidad(c) {
  const map = { 'Alta': 'badge-alta', 'Media': 'badge-media', 'Baja': 'badge-baja' };
  return `<span class="badge ${map[c] || ''}">${c}</span>`;
}

function badgeTipoMant(tipo) {
  const cls = tipo === 'Preventivo' ? 'badge-preventivo' : 'badge-correctivo';
  return `<span class="badge ${cls}">${tipo}</span>`;
}

function badgeEstadoMant(estado) {
  const map = {
    'Pendiente': 'badge-pendiente',
    'Realizado': 'badge-realizado',
    'Reprogramado': 'badge-reprogramado'
  };
  return `<span class="badge ${map[estado] || ''}">${estado}</span>`;
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// =============================================
// PWA - Service Worker e instalación
// =============================================

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/service-worker.js')
      .then(() => console.log('Service Worker registrado'))
      .catch(err => console.log('Service Worker no registrado:', err));
  }
}

function initPWAInstall() {
  let deferredPrompt;
  const btn = document.getElementById('btnInstall');

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    btn.style.display = 'block';
  });

  btn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    btn.style.display = 'none';
  });
}

// Exponer funciones usadas en onclick del HTML
window.openEquipoModal = openEquipoModal;
window.openMantenimientoModal = openMantenimientoModal;
window.editEquipo = editEquipo;
window.editMantenimiento = editMantenimiento;
window.viewEquipo = viewEquipo;
window.deleteEquipo = deleteEquipo;
window.deleteMantenimiento = deleteMantenimiento;
