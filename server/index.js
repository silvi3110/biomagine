/**
 * SERVIDOR BACKEND (Node.js + Express)
 * -------------------------------------
 * Este archivo crea el servidor web que:
 * - Sirve los archivos estáticos del frontend (carpeta public/)
 * - Expone la API REST para equipos, mantenimientos, historial y reportes
 * - Se conecta a la base de datos SQLite
 */

const express = require('express');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware para interpretar JSON en las peticiones
app.use(express.json());

// Servir archivos estáticos del frontend (HTML, CSS, JS, PWA)
app.use(express.static(path.join(__dirname, '..', 'public')));

// =============================================
// API REST - EQUIPOS
// =============================================

// Obtener todos los equipos
app.get('/api/equipos', (req, res) => {
  try {
    const equipos = db.prepare('SELECT * FROM equipos ORDER BY nombre_equipo').all();
    res.json(equipos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Obtener un equipo por ID
app.get('/api/equipos/:id', (req, res) => {
  try {
    const equipo = db.prepare('SELECT * FROM equipos WHERE id = ?').get(req.params.id);
    if (!equipo) return res.status(404).json({ error: 'Equipo no encontrado' });
    res.json(equipo);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Crear un nuevo equipo
app.post('/api/equipos', (req, res) => {
  try {
    const {
      nombre_equipo, tipo_equipo, marca, modelo, numero_serie, ubicacion,
      fecha_adquisicion, estado_operativo, criticidad, frecuencia_uso,
      riesgo_falla, responsable, observaciones
    } = req.body;

    const result = db.prepare(`
      INSERT INTO equipos (
        nombre_equipo, tipo_equipo, marca, modelo, numero_serie, ubicacion,
        fecha_adquisicion, estado_operativo, criticidad, frecuencia_uso,
        riesgo_falla, responsable, observaciones
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      nombre_equipo, tipo_equipo, marca, modelo, numero_serie, ubicacion,
      fecha_adquisicion, estado_operativo, criticidad, frecuencia_uso,
      riesgo_falla, responsable, observaciones
    );

    const nuevo = db.prepare('SELECT * FROM equipos WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(nuevo);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Actualizar un equipo existente
app.put('/api/equipos/:id', (req, res) => {
  try {
    const {
      nombre_equipo, tipo_equipo, marca, modelo, numero_serie, ubicacion,
      fecha_adquisicion, estado_operativo, criticidad, frecuencia_uso,
      riesgo_falla, responsable, observaciones
    } = req.body;

    const existe = db.prepare('SELECT id FROM equipos WHERE id = ?').get(req.params.id);
    if (!existe) return res.status(404).json({ error: 'Equipo no encontrado' });

    db.prepare(`
      UPDATE equipos SET
        nombre_equipo = ?, tipo_equipo = ?, marca = ?, modelo = ?,
        numero_serie = ?, ubicacion = ?, fecha_adquisicion = ?,
        estado_operativo = ?, criticidad = ?, frecuencia_uso = ?,
        riesgo_falla = ?, responsable = ?, observaciones = ?
      WHERE id = ?
    `).run(
      nombre_equipo, tipo_equipo, marca, modelo, numero_serie, ubicacion,
      fecha_adquisicion, estado_operativo, criticidad, frecuencia_uso,
      riesgo_falla, responsable, observaciones, req.params.id
    );

    const actualizado = db.prepare('SELECT * FROM equipos WHERE id = ?').get(req.params.id);
    res.json(actualizado);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Eliminar un equipo
app.delete('/api/equipos/:id', (req, res) => {
  try {
    const existe = db.prepare('SELECT id FROM equipos WHERE id = ?').get(req.params.id);
    if (!existe) return res.status(404).json({ error: 'Equipo no encontrado' });

    db.prepare('DELETE FROM equipos WHERE id = ?').run(req.params.id);
    res.json({ mensaje: 'Equipo eliminado correctamente' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============================================
// API REST - MANTENIMIENTOS
// =============================================

// Obtener todos los mantenimientos (con nombre del equipo)
app.get('/api/mantenimientos', (req, res) => {
  try {
    const mantenimientos = db.prepare(`
      SELECT m.*, e.nombre_equipo
      FROM mantenimientos m
      JOIN equipos e ON m.equipo_id = e.id
      ORDER BY m.fecha_programada DESC
    `).all();
    res.json(mantenimientos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Obtener un mantenimiento por ID
app.get('/api/mantenimientos/:id', (req, res) => {
  try {
    const mant = db.prepare(`
      SELECT m.*, e.nombre_equipo
      FROM mantenimientos m
      JOIN equipos e ON m.equipo_id = e.id
      WHERE m.id = ?
    `).get(req.params.id);
    if (!mant) return res.status(404).json({ error: 'Mantenimiento no encontrado' });
    res.json(mant);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Crear un nuevo mantenimiento
app.post('/api/mantenimientos', (req, res) => {
  try {
    const {
      equipo_id, tipo_mantenimiento, fecha_programada, fecha_realizada,
      descripcion, estado, responsable, observaciones
    } = req.body;

    const result = db.prepare(`
      INSERT INTO mantenimientos (
        equipo_id, tipo_mantenimiento, fecha_programada, fecha_realizada,
        descripcion, estado, responsable, observaciones
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      equipo_id, tipo_mantenimiento, fecha_programada, fecha_realizada,
      descripcion, estado, responsable, observaciones
    );

    const nuevo = db.prepare(`
      SELECT m.*, e.nombre_equipo
      FROM mantenimientos m
      JOIN equipos e ON m.equipo_id = e.id
      WHERE m.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(nuevo);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Actualizar un mantenimiento
app.put('/api/mantenimientos/:id', (req, res) => {
  try {
    const {
      equipo_id, tipo_mantenimiento, fecha_programada, fecha_realizada,
      descripcion, estado, responsable, observaciones
    } = req.body;

    const existe = db.prepare('SELECT id FROM mantenimientos WHERE id = ?').get(req.params.id);
    if (!existe) return res.status(404).json({ error: 'Mantenimiento no encontrado' });

    db.prepare(`
      UPDATE mantenimientos SET
        equipo_id = ?, tipo_mantenimiento = ?, fecha_programada = ?,
        fecha_realizada = ?, descripcion = ?, estado = ?,
        responsable = ?, observaciones = ?
      WHERE id = ?
    `).run(
      equipo_id, tipo_mantenimiento, fecha_programada, fecha_realizada,
      descripcion, estado, responsable, observaciones, req.params.id
    );

    const actualizado = db.prepare(`
      SELECT m.*, e.nombre_equipo
      FROM mantenimientos m
      JOIN equipos e ON m.equipo_id = e.id
      WHERE m.id = ?
    `).get(req.params.id);

    res.json(actualizado);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Eliminar un mantenimiento
app.delete('/api/mantenimientos/:id', (req, res) => {
  try {
    const existe = db.prepare('SELECT id FROM mantenimientos WHERE id = ?').get(req.params.id);
    if (!existe) return res.status(404).json({ error: 'Mantenimiento no encontrado' });

    db.prepare('DELETE FROM mantenimientos WHERE id = ?').run(req.params.id);
    res.json({ mensaje: 'Mantenimiento eliminado correctamente' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============================================
// API REST - HISTORIAL TÉCNICO
// =============================================

// Obtener todo el historial (con nombre del equipo)
app.get('/api/historial', (req, res) => {
  try {
    const historial = db.prepare(`
      SELECT h.*, e.nombre_equipo
      FROM historial h
      JOIN equipos e ON h.equipo_id = e.id
      ORDER BY h.fecha DESC
    `).all();
    res.json(historial);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Obtener historial de un equipo específico
app.get('/api/historial/:equipo_id', (req, res) => {
  try {
    const historial = db.prepare(`
      SELECT h.*, e.nombre_equipo
      FROM historial h
      JOIN equipos e ON h.equipo_id = e.id
      WHERE h.equipo_id = ?
      ORDER BY h.fecha DESC
    `).all(req.params.equipo_id);
    res.json(historial);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Registrar un nuevo evento en el historial
app.post('/api/historial', (req, res) => {
  try {
    const { equipo_id, fecha, evento, estado_anterior, estado_nuevo, descripcion, responsable } = req.body;

    const result = db.prepare(`
      INSERT INTO historial (
        equipo_id, fecha, evento, estado_anterior, estado_nuevo, descripcion, responsable
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(equipo_id, fecha, evento, estado_anterior, estado_nuevo, descripcion, responsable);

    const nuevo = db.prepare(`
      SELECT h.*, e.nombre_equipo
      FROM historial h
      JOIN equipos e ON h.equipo_id = e.id
      WHERE h.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(nuevo);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============================================
// API REST - REPORTES
// =============================================

app.get('/api/reportes/resumen', (req, res) => {
  try {
    const total = db.prepare('SELECT COUNT(*) as count FROM equipos').get().count;
    const operativos = db.prepare("SELECT COUNT(*) as count FROM equipos WHERE estado_operativo = 'Operativo'").get().count;
    const mantenimiento = db.prepare("SELECT COUNT(*) as count FROM equipos WHERE estado_operativo = 'En mantenimiento'").get().count;
    const fueraServicio = db.prepare("SELECT COUNT(*) as count FROM equipos WHERE estado_operativo = 'Fuera de servicio'").get().count;
    const criticidadAlta = db.prepare("SELECT COUNT(*) as count FROM equipos WHERE criticidad = 'Alta'").get().count;
    const criticidadMedia = db.prepare("SELECT COUNT(*) as count FROM equipos WHERE criticidad = 'Media'").get().count;
    const criticidadBaja = db.prepare("SELECT COUNT(*) as count FROM equipos WHERE criticidad = 'Baja'").get().count;
    const mantPreventivos = db.prepare("SELECT COUNT(*) as count FROM mantenimientos WHERE tipo_mantenimiento = 'Preventivo' AND estado = 'Realizado'").get().count;
    const mantCorrectivos = db.prepare("SELECT COUNT(*) as count FROM mantenimientos WHERE tipo_mantenimiento = 'Correctivo' AND estado = 'Realizado'").get().count;
    const mantPendientes = db.prepare("SELECT COUNT(*) as count FROM mantenimientos WHERE estado = 'Pendiente'").get().count;

    const equipos = db.prepare('SELECT * FROM equipos ORDER BY nombre_equipo').all();

    res.json({
      total_equipos: total,
      equipos_operativos: operativos,
      equipos_mantenimiento: mantenimiento,
      equipos_fuera_servicio: fueraServicio,
      porcentaje_operativos: total > 0 ? Math.round((operativos / total) * 100) : 0,
      porcentaje_mantenimiento: total > 0 ? Math.round((mantenimiento / total) * 100) : 0,
      criticidad_alta: criticidadAlta,
      criticidad_media: criticidadMedia,
      criticidad_baja: criticidadBaja,
      mantenimientos_preventivos: mantPreventivos,
      mantenimientos_correctivos: mantCorrectivos,
      mantenimientos_pendientes: mantPendientes,
      equipos
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Ruta principal: servir la aplicación SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Iniciar el servidor (0.0.0.0 permite acceso desde el celular en la misma red WiFi)
const os = require('os');

function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

app.listen(PORT, '0.0.0.0', () => {
  const localIP = getLocalIP();
  console.log('');
  console.log('🏥 ============================================');
  console.log('   BioImage Gestión - Servidor iniciado');
  console.log('============================================');
  console.log(`   💻 En este PC:     http://localhost:${PORT}`);
  console.log(`   📱 En tu celular:  http://${localIP}:${PORT}`);
  console.log('   (Celular y PC deben estar en la misma WiFi)');
  console.log('============================================');
  console.log('');
});
