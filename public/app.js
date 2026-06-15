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
  beneficios: { title: 'Beneficios', subtitle: 'Ventajas de la herramienta de gestión' }
};

// =============================================
// INICIALIZACIÓN
// =============================================

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initModals();
  initForms();
  initFilters();
  registerServiceWorker();
  initPWAInstall();
  loadAllData();
});

/**
 * Carga todos los datos desde la API
 */
async function loadAllData() {
  try {
    const [eq, mant, hist] = await Promise.all([
      fetch(`${API}/equipos`).then(r => r.json()),
      fetch(`${API}/mantenimientos`).then(r => r.json()),
      fetch(`${API}/historial`).then(r => r.json())
    ]);
    equipos = eq;
    mantenimientos = mant;
    historial = hist;
    renderDashboard();
    renderEquipos();
    renderMantenimientos();
    renderHistorial();
    renderReportes();
    populateEquipoSelects();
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
      <div class="equipo-card-actions">
        <button class="btn btn-sm btn-secondary" onclick="viewEquipo(${e.id})">Ver detalle</button>
        <button class="btn btn-sm btn-primary" onclick="editEquipo(${e.id})">Editar</button>
        <button class="btn btn-sm btn-danger" onclick="deleteEquipo(${e.id})">Eliminar</button>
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
        <button class="btn-icon" title="Editar" onclick="editMantenimiento(${m.id})">${icon('edit', 16)}</button>
        <button class="btn-icon btn-icon-danger" title="Eliminar" onclick="deleteMantenimiento(${m.id})">${icon('trash', 16)}</button>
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
    const data = await fetch(`${API}/reportes/resumen`).then(r => r.json());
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
        <p class="print-report-date">Generado el ${fecha}</p>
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

      <div class="print-report-footer">
        <p>BioImage Gestión · Gestión de equipamiento médico de imagenología</p>
        <p>Proyecto académico · Ingeniería Biomédica</p>
      </div>
    `;
  } catch (error) {
    console.error(error);
  }
}

// =============================================
// UTILIDADES
// =============================================

function populateEquipoSelects() {
  const options = equipos.map(e =>
    `<option value="${e.id}">${e.nombre_equipo}</option>`
  ).join('');

  ['mant_equipo_id', 'filterEquipoMant', 'filterHistorialEquipo'].forEach(id => {
    const select = document.getElementById(id);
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
