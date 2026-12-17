/**
 * MÓDULO DE BASE DE DATOS (SQLite)
 * ---------------------------------
 * Este archivo se encarga de:
 * - Crear la base de datos local biomedical_equipment.db
 * - Crear las tablas automáticamente al iniciar el servidor
 * - Insertar datos de ejemplo si la base está vacía
 *
 * Usa el módulo node:sqlite incluido en Node.js 22+ (sin dependencias nativas).
 */

const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const DB_PATH = process.env.BIOIMAGE_DB || path.join(__dirname, 'biomedical_equipment.db');
const db = new DatabaseSync(DB_PATH);

// Activar claves foráneas en SQLite
db.exec('PRAGMA foreign_keys = ON');

/**
 * Crea las tablas del sistema si no existen
 */
function crearTablas() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS equipos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre_equipo TEXT NOT NULL,
      tipo_equipo TEXT NOT NULL,
      marca TEXT,
      modelo TEXT,
      numero_serie TEXT,
      ubicacion TEXT,
      fecha_adquisicion TEXT,
      estado_operativo TEXT DEFAULT 'Operativo',
      criticidad TEXT DEFAULT 'Media',
      frecuencia_uso TEXT DEFAULT 'Media',
      riesgo_falla TEXT DEFAULT 'Medio',
      responsable TEXT,
      observaciones TEXT
    );

    CREATE TABLE IF NOT EXISTS mantenimientos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipo_id INTEGER NOT NULL,
      tipo_mantenimiento TEXT NOT NULL,
      fecha_programada TEXT,
      fecha_realizada TEXT,
      descripcion TEXT,
      estado TEXT DEFAULT 'Pendiente',
      responsable TEXT,
      observaciones TEXT,
      FOREIGN KEY(equipo_id) REFERENCES equipos(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS historial (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipo_id INTEGER NOT NULL,
      fecha TEXT NOT NULL,
      evento TEXT NOT NULL,
      estado_anterior TEXT,
      estado_nuevo TEXT,
      descripcion TEXT,
      responsable TEXT,
      FOREIGN KEY(equipo_id) REFERENCES equipos(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL UNIQUE,
      descripcion TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS permisos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      clave TEXT NOT NULL UNIQUE,
      descripcion TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rol_permisos (
      rol_id INTEGER NOT NULL,
      permiso_id INTEGER NOT NULL,
      PRIMARY KEY (rol_id, permiso_id),
      FOREIGN KEY(rol_id) REFERENCES roles(id) ON DELETE CASCADE,
      FOREIGN KEY(permiso_id) REFERENCES permisos(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      apellidos TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      rol_id INTEGER NOT NULL,
      activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
      creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      actualizado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ultimo_acceso TEXT,
      FOREIGN KEY(rol_id) REFERENCES roles(id)
    );

    CREATE TABLE IF NOT EXISTS sesiones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      usuario_id INTEGER NOT NULL,
      expira_en TEXT NOT NULL,
      creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS auditoria (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER,
      accion TEXT NOT NULL,
      entidad TEXT NOT NULL,
      entidad_id INTEGER,
      detalle TEXT,
      creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS fallas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipo_id INTEGER NOT NULL,
      fecha_inicio TEXT NOT NULL,
      fecha_fin TEXT,
      descripcion TEXT NOT NULL,
      horas_operacion REAL,
      usuario_id INTEGER,
      FOREIGN KEY(equipo_id) REFERENCES equipos(id) ON DELETE CASCADE,
      FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reparaciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipo_id INTEGER NOT NULL,
      mantenimiento_id INTEGER,
      inicio TEXT NOT NULL,
      fin TEXT,
      tecnico TEXT NOT NULL,
      repuestos TEXT,
      prueba_funcional TEXT,
      estado TEXT NOT NULL DEFAULT 'Pendiente',
      usuario_id INTEGER,
      FOREIGN KEY(equipo_id) REFERENCES equipos(id) ON DELETE CASCADE,
      FOREIGN KEY(mantenimiento_id) REFERENCES mantenimientos(id) ON DELETE SET NULL,
      FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS operacion_equipo (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipo_id INTEGER NOT NULL,
      periodo_inicio TEXT NOT NULL,
      periodo_fin TEXT NOT NULL,
      horas_operacion REAL NOT NULL CHECK (horas_operacion >= 0),
      usuario_id INTEGER,
      FOREIGN KEY(equipo_id) REFERENCES equipos(id) ON DELETE CASCADE,
      FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS indisponibilidades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipo_id INTEGER NOT NULL,
      inicio TEXT NOT NULL,
      fin TEXT,
      motivo TEXT NOT NULL,
      usuario_id INTEGER,
      FOREIGN KEY(equipo_id) REFERENCES equipos(id) ON DELETE CASCADE,
      FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS evaluaciones_ge (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipo_id INTEGER NOT NULL,
      funcion_puntos INTEGER NOT NULL,
      riesgo_puntos INTEGER NOT NULL,
      mantenimiento_puntos INTEGER NOT NULL,
      funcion_criterio TEXT NOT NULL,
      riesgo_criterio TEXT NOT NULL,
      mantenimiento_criterio TEXT NOT NULL,
      total_ge INTEGER NOT NULL,
      justificacion TEXT,
      evaluado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      usuario_id INTEGER,
      FOREIGN KEY(equipo_id) REFERENCES equipos(id) ON DELETE CASCADE,
      FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS calculos_indicadores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipo_id INTEGER NOT NULL,
      desde TEXT NOT NULL,
      hasta TEXT NOT NULL,
      horas_operacion REAL NOT NULL,
      fallas INTEGER NOT NULL,
      horas_reparacion REAL NOT NULL,
      reparaciones INTEGER NOT NULL,
      mtbf REAL NOT NULL,
      mttr REAL NOT NULL,
      disponibilidad REAL NOT NULL,
      preventivos_programados INTEGER NOT NULL,
      preventivos_realizados INTEGER NOT NULL,
      cumplimiento REAL NOT NULL,
      usuario_id INTEGER,
      creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(equipo_id) REFERENCES equipos(id) ON DELETE CASCADE,
      FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reportes_falla (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo TEXT NOT NULL UNIQUE,
      equipo_id INTEGER NOT NULL,
      codigo_equipo TEXT,
      area TEXT NOT NULL,
      fecha_hora TEXT NOT NULL,
      descripcion TEXT NOT NULL,
      urgencia TEXT NOT NULL,
      observaciones TEXT,
      estado TEXT NOT NULL DEFAULT 'Pendiente',
      falla_confirmada INTEGER NOT NULL DEFAULT 0,
      usuario_id INTEGER,
      creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      actualizado_en TEXT,
      FOREIGN KEY(equipo_id) REFERENCES equipos(id) ON DELETE CASCADE,
      FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
    );
  `);

  const addColumn = (table, column, definition) => {
    const columns = db.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some(c => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  };
  addColumn('equipos', 'codigo_inventario', 'TEXT');
  addColumn('equipos', 'caracteristicas_tecnicas', 'TEXT');
  addColumn('equipos', 'ge_funcion_puntos', 'INTEGER');
  addColumn('equipos', 'ge_riesgo_puntos', 'INTEGER');
  addColumn('equipos', 'ge_mantenimiento_puntos', 'INTEGER');
  addColumn('equipos', 'ge_total', 'INTEGER');
  addColumn('mantenimientos', 'inicio_intervencion', 'TEXT');
  addColumn('mantenimientos', 'fin_intervencion', 'TEXT');
  addColumn('mantenimientos', 'repuestos', 'TEXT');
  addColumn('mantenimientos', 'prueba_funcional', 'TEXT');
  // Los registros históricos no siempre tenían código de inventario; asignar un
  // identificador técnico derivado evita reportes sin referencia al equipo.
  db.exec("UPDATE equipos SET codigo_inventario = 'BIO-' || printf('%04d', id) WHERE codigo_inventario IS NULL OR codigo_inventario = ''");
}

function insertarConfiguracionSegura() {
  const roles = [
    ['gestion', 'Responsable de gestión técnica'],
    ['tecnico', 'Personal técnico de mantenimiento'],
    ['supervisor', 'Responsable de supervisión'],
    ['enfermeria', 'Personal de enfermería que reporta una falla observada']
  ];
  const insertRole = db.prepare('INSERT OR IGNORE INTO roles (nombre, descripcion) VALUES (?, ?)');
  roles.forEach(role => insertRole.run(...role));
  const permissions = [
    ['inventario.ver', 'Consultar inventario'], ['inventario.editar', 'Crear y editar equipos'],
    ['criticidad.editar', 'Evaluar criticidad y GE'], ['mantenimiento.ver', 'Consultar mantenimientos'],
    ['mantenimiento.editar', 'Crear y actualizar mantenimientos'], ['historial.ver', 'Consultar historial'],
    ['historial.editar', 'Registrar eventos técnicos'], ['reportes.ver', 'Consultar reportes e indicadores'],
    ['usuarios.gestionar', 'Administrar usuarios'], ['seguridad.respaldar', 'Gestionar respaldos'],
    ['falla.reportar', 'Reportar una falla observada en un equipo'],
    ['indicadores.editar', 'Registrar variables y guardar indicadores'],
    ['reportes.gestionar', 'Revisar y cambiar el estado de reportes de falla']
  ];
  const insertPermission = db.prepare('INSERT OR IGNORE INTO permisos (clave, descripcion) VALUES (?, ?)');
  permissions.forEach(permission => insertPermission.run(...permission));
  const rolePermission = db.prepare('INSERT OR IGNORE INTO rol_permisos (rol_id, permiso_id) SELECT ?, id FROM permisos WHERE clave = ?');
  const all = permissions.map(p => p[0]);
  all.forEach(key => rolePermission.run(db.prepare("SELECT id FROM roles WHERE nombre = 'gestion'").get().id, key));
  ['inventario.ver', 'mantenimiento.ver', 'mantenimiento.editar', 'historial.ver', 'historial.editar', 'reportes.ver', 'indicadores.editar', 'falla.reportar', 'reportes.gestionar'].forEach(key =>
    rolePermission.run(db.prepare("SELECT id FROM roles WHERE nombre = 'tecnico'").get().id, key));
  ['inventario.ver', 'mantenimiento.ver', 'historial.ver', 'reportes.ver', 'indicadores.editar', 'falla.reportar', 'reportes.gestionar'].forEach(key =>
    rolePermission.run(db.prepare("SELECT id FROM roles WHERE nombre = 'supervisor'").get().id, key));
  rolePermission.run(db.prepare("SELECT id FROM roles WHERE nombre = 'enfermeria'").get().id, 'falla.reportar');
}

/**
 * Inserta datos de ejemplo para la demostración académica
 */
function insertarDatosEjemplo() {
  const count = db.prepare('SELECT COUNT(*) as total FROM equipos').get();
  if (count.total > 0) return;

  const insertEquipo = db.prepare(`
    INSERT INTO equipos (
      nombre_equipo, tipo_equipo, marca, modelo, numero_serie, ubicacion,
      fecha_adquisicion, estado_operativo, criticidad, frecuencia_uso,
      riesgo_falla, responsable, observaciones
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const equipos = [
    ['Tomógrafo Siemens Somatom', 'Tomografía computarizada', 'Siemens', 'Somatom Definition AS+', 'CT-2021-0045', 'Sala de Tomografía - Piso 2', '2019-03-15', 'Operativo', 'Alta', 'Alta', 'Medio', 'Ing. Carlos Méndez', 'Equipo principal de TC. Requiere mantenimiento preventivo semestral.'],
    ['Resonancia Magnética GE Signa', 'Resonancia magnética', 'GE Healthcare', 'Signa Explorer 1.5T', 'RM-2018-0012', 'Sala de RM - Piso 2', '2018-07-22', 'Operativo', 'Alta', 'Alta', 'Alto', 'Ing. Ana Rodríguez', 'Sistema de refrigeración Helio verificado mensualmente.'],
    ['Mamógrafo Hologic Selenia', 'Mamografía', 'Hologic', 'Selenia Dimensions', 'MG-2020-0089', 'Mamografía - Piso 1', '2020-11-10', 'En mantenimiento', 'Media', 'Media', 'Medio', 'Téc. Luis Herrera', 'En calibración de detector digital. Estimado 3 días.'],
    ['Ecógrafo Philips Affiniti', 'Ecografía', 'Philips', 'Affiniti 70', 'US-2022-0034', 'Consultorio Ecografía - Piso 1', '2022-01-18', 'Operativo', 'Media', 'Alta', 'Bajo', 'Téc. María Gómez', 'Transductor abdominal y vascular disponibles.'],
    ['Equipo Rayos X Digital', 'Radiografía convencional', 'Carestream', 'DRX-Evolution', 'RX-2017-0156', 'Radiología General - Piso 1', '2017-05-30', 'Operativo', 'Baja', 'Alta', 'Bajo', 'Téc. Pedro Sánchez', 'Detector digital portátil en buen estado.'],
    ['Arco en C Ziehm Vision', 'Arco en C', 'Ziehm Imaging', 'Vision RFD 3D', 'AC-2016-0078', 'Quirófano 3 - Piso 4', '2016-09-12', 'Fuera de servicio', 'Alta', 'Media', 'Alto', 'Ing. Carlos Méndez', 'Falla en generador de alto voltaje. Repuesto en tránsito.'],
    ['Densitómetro Lunar Prodigy', 'Densitometría ósea', 'GE Healthcare', 'Lunar Prodigy', 'DX-2021-0023', 'Consultorio Densitometría - Piso 1', '2021-04-08', 'Operativo', 'Baja', 'Baja', 'Bajo', 'Téc. Luis Herrera', 'Calibración anual al día.']
  ];

  equipos.forEach(e => insertEquipo.run(...e));

  const insertMant = db.prepare(`
    INSERT INTO mantenimientos (
      equipo_id, tipo_mantenimiento, fecha_programada, fecha_realizada,
      descripcion, estado, responsable, observaciones
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const mantenimientos = [
    [1, 'Preventivo', '2026-06-20', null, 'Mantenimiento preventivo semestral: limpieza, calibración y verificación de tubo de rayos X.', 'Pendiente', 'Ing. Carlos Méndez', 'Programar con proveedor Siemens.'],
    [2, 'Preventivo', '2026-06-25', null, 'Revisión del sistema de refrigeración con Helio y verificación de bobinas.', 'Pendiente', 'Ing. Ana Rodríguez', ''],
    [3, 'Correctivo', '2026-06-10', '2026-06-12', 'Reemplazo y calibración del detector digital del mamógrafo.', 'Realizado', 'Téc. Luis Herrera', 'Detector calibrado correctamente.'],
    [4, 'Preventivo', '2026-07-01', null, 'Limpieza de transductores y actualización de firmware.', 'Pendiente', 'Téc. María Gómez', ''],
    [5, 'Preventivo', '2025-12-15', '2025-12-16', 'Mantenimiento anual: verificación de exposición y calibración del detector.', 'Realizado', 'Téc. Pedro Sánchez', 'Dosis dentro de parámetros normales.'],
    [6, 'Correctivo', '2026-06-08', null, 'Reparación del generador de alto voltaje del arco en C.', 'Pendiente', 'Ing. Carlos Méndez', 'Equipo fuera de servicio hasta completar reparación.'],
    [7, 'Preventivo', '2026-08-15', null, 'Calibración anual del densitómetro con fantoma de referencia.', 'Pendiente', 'Téc. Luis Herrera', ''],
    [1, 'Correctivo', '2026-03-10', '2026-03-12', 'Reemplazo de ventilador del sistema de refrigeración del tubo.', 'Realizado', 'Ing. Carlos Méndez', 'Intervención exitosa. Equipo operativo.'],
    [2, 'Correctivo', '2026-01-20', '2026-01-22', 'Falla en compresor de Helio. Recarga y verificación de fugas.', 'Realizado', 'Ing. Ana Rodríguez', 'Nivel de Helio restaurado al 95%.']
  ];

  mantenimientos.forEach(m => insertMant.run(...m));

  const insertHist = db.prepare(`
    INSERT INTO historial (
      equipo_id, fecha, evento, estado_anterior, estado_nuevo, descripcion, responsable
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const historial = [
    [1, '2026-03-12', 'Mantenimiento correctivo', 'Operativo', 'Operativo', 'Reemplazo de ventilador del tubo de rayos X. Pruebas de imagen satisfactorias.', 'Ing. Carlos Méndez'],
    [1, '2025-12-10', 'Mantenimiento preventivo', 'Operativo', 'Operativo', 'Limpieza general, calibración de dosis y verificación de alineación.', 'Ing. Carlos Méndez'],
    [2, '2026-01-22', 'Reparación de Helio', 'Operativo', 'Operativo', 'Recarga del sistema de refrigeración. Verificación de fugas negativa.', 'Ing. Ana Rodríguez'],
    [2, '2025-09-05', 'Mantenimiento preventivo', 'Operativo', 'Operativo', 'Revisión de bobinas, gradientes y sistema de enfriamiento.', 'Ing. Ana Rodríguez'],
    [3, '2026-06-12', 'Calibración de detector', 'Operativo', 'En mantenimiento', 'Inicio de calibración del detector digital. Equipo temporalmente fuera de servicio.', 'Téc. Luis Herrera'],
    [4, '2026-02-18', 'Mantenimiento preventivo', 'Operativo', 'Operativo', 'Limpieza de transductores y verificación de conectores.', 'Téc. María Gómez'],
    [5, '2025-12-16', 'Mantenimiento anual', 'Operativo', 'Operativo', 'Calibración de exposición y verificación del detector digital.', 'Téc. Pedro Sánchez'],
    [6, '2026-06-08', 'Falla reportada', 'Operativo', 'Fuera de servicio', 'Generador de alto voltaje presenta falla intermitente. Equipo retirado de servicio.', 'Ing. Carlos Méndez'],
    [6, '2025-11-20', 'Mantenimiento preventivo', 'Operativo', 'Operativo', 'Revisión de brazo en C, cables y sistema de imagen.', 'Ing. Carlos Méndez'],
    [7, '2025-04-10', 'Calibración anual', 'Operativo', 'Operativo', 'Calibración con fantoma de referencia. Resultados dentro de norma ISCD.', 'Téc. Luis Herrera']
  ];

  historial.forEach(h => insertHist.run(...h));

  console.log('✅ Datos de ejemplo insertados correctamente.');
}

// Inicializar base de datos al cargar el módulo
crearTablas();
insertarDatosEjemplo();
insertarConfiguracionSegura();

module.exports = db;
