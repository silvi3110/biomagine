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

const DB_PATH = path.join(__dirname, 'biomedical_equipment.db');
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
  `);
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

module.exports = db;
