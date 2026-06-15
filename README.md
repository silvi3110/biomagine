# BioImage Gestión

**Herramienta PWA para la gestión del equipamiento médico de imagenología en hospitales de tercer nivel.**

---

## Descripción

BioImage Gestión es una aplicación web progresiva (PWA) desarrollada como apoyo a un proyecto académico de Ingeniería Biomédica. Permite al personal biomédico **registrar, consultar y dar seguimiento** al inventario de equipos de imagenología, sus mantenimientos preventivos y correctivos, historial técnico, criticidad y estado operativo.

El sistema centraliza la información técnica de equipos como tomógrafos, resonancias magnéticas, mamógrafos, ecógrafos, equipos de rayos X, arcos en C y densitómetros óseos.

---

## Tecnologías utilizadas

| Capa | Tecnología |
|------|-----------|
| Frontend | HTML5, CSS3, JavaScript puro |
| Backend | Node.js + Express.js |
| Base de datos | SQLite (módulo `node:sqlite` de Node.js 22+) |
| PWA | manifest.json + Service Worker |

### ¿Por qué estas tecnologías?

Se eligieron **HTML, CSS y JavaScript** porque permiten construir una interfaz web sencilla y fácil de comprender, ideal para explicar en una defensa académica.

**Node.js y Express** permiten crear un servidor ligero para conectar la aplicación con la base de datos mediante una API REST.

**SQLite** es una base de datos local, liviana y suficiente para una demostración académica. Se usa el módulo `node:sqlite` incluido en Node.js 22+, sin dependencias adicionales ni compilación nativa.

**PWA (Progressive Web App)** permite que el sistema pueda utilizarse desde navegador y celular como una aplicación ligera e instalable.

---

## Requisitos previos

- [Node.js](https://nodejs.org/) versión 18 o superior
- Navegador web moderno (Chrome, Edge, Firefox)

---

## Instalación

1. Abrir una terminal en la carpeta del proyecto:

```bash
cd bioimage-gestion
```

2. Instalar las dependencias:

```bash
npm install
```

3. (Opcional) Generar iconos PNG para la PWA:

```bash
node scripts/generate-icons.js
```

---

## Ejecución

Iniciar el servidor:

```bash
npm start
```

Abrir en el navegador:

```
http://localhost:3000
```

La base de datos `biomedical_equipment.db` se crea automáticamente en la carpeta `server/` con datos de ejemplo al iniciar por primera vez.

---

## Estructura del proyecto

```
bioimage-gestion/
├── public/                  # Frontend (interfaz de usuario)
│   ├── index.html           # Página principal (SPA)
│   ├── styles.css           # Estilos visuales
│   ├── app.js               # Lógica del frontend
│   ├── manifest.json        # Configuración PWA
│   ├── service-worker.js    # Caché offline (PWA)
│   └── icons/               # Iconos de la aplicación
├── server/                  # Backend
│   ├── index.js             # Servidor Express + API REST
│   ├── database.js          # Configuración SQLite + datos ejemplo
│   └── biomedical_equipment.db  # Base de datos (se crea al iniciar)
├── package.json
└── README.md
```

---

## Módulos del sistema

### 1. Dashboard / Inicio
Muestra un resumen visual con tarjetas de estadísticas, barra de estados operativos, próximos mantenimientos y equipos críticos.

### 2. Inventario de Equipos
Permite listar, buscar, filtrar, agregar, editar, eliminar y ver el detalle de cada equipo médico.

### 3. Mantenimientos
Registro y seguimiento de mantenimientos preventivos y correctivos, con filtros por tipo y equipo.

### 4. Historial Técnico
Línea de tiempo de intervenciones por equipo: mantenimientos, fallas y cambios de estado.

### 5. Reportes
Estadísticas del inventario con porcentajes, criticidad y tabla resumen. Incluye botón para imprimir.

### 6. Beneficios
Sección informativa sobre las ventajas de la herramienta.

---

## Base de datos

La base de datos SQLite contiene tres tablas principales:

| Tabla | Descripción |
|-------|-------------|
| `equipos` | Inventario de equipos médicos con sus datos técnicos |
| `mantenimientos` | Registro de mantenimientos preventivos y correctivos |
| `historial` | Eventos técnicos e intervenciones por equipo |

Las tablas se crean automáticamente al iniciar el servidor. Si la base está vacía, se insertan **7 equipos de ejemplo** con mantenimientos e historial.

---

## PWA (Progressive Web App)

Según el documento del proyecto, la PWA se cumple con:

- **manifest.json**: nombre, iconos y colores de la aplicación
- **Service Worker**: caché de archivos estáticos
- **Diseño responsive**: usable en computadora y celular
- **Instalable desde el navegador**: Chrome y Edge muestran el botón **Instalar app** (arriba a la derecha) cuando la app cumple los requisitos

No hace falta una tarjeta extra en pantalla: el navegador detecta la PWA automáticamente (como el botón **Abrir en la app** que aparece en la barra de direcciones).

### ¿Local o en la nube?

| Modo | Uso |
|------|-----|
| **Local** (`localhost:3000`) | Ideal para desarrollo, defensa académica y demostración en el computador |
| **Nube** (Render, Railway, etc.) | Opcional para acceder desde el celular con una URL pública sin depender de la red local |

Para la exposición académica, ejecutar en local es suficiente. Subir a la nube es un paso opcional si se quiere que otras personas accedan desde internet.

---

## API REST

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/equipos` | Listar equipos |
| GET | `/api/equipos/:id` | Obtener un equipo |
| POST | `/api/equipos` | Crear equipo |
| PUT | `/api/equipos/:id` | Actualizar equipo |
| DELETE | `/api/equipos/:id` | Eliminar equipo |
| GET | `/api/mantenimientos` | Listar mantenimientos |
| POST | `/api/mantenimientos` | Crear mantenimiento |
| PUT | `/api/mantenimientos/:id` | Actualizar mantenimiento |
| DELETE | `/api/mantenimientos/:id` | Eliminar mantenimiento |
| GET | `/api/historial` | Listar historial |
| GET | `/api/historial/:equipo_id` | Historial por equipo |
| POST | `/api/historial` | Registrar evento |
| GET | `/api/reportes/resumen` | Resumen estadístico |

---

## Usuario objetivo

Personal de **ingeniería biomédica** y técnicos de mantenimiento en el área de imagenología de hospitales de tercer nivel, que necesitan centralizar y consultar información técnica del equipamiento médico.

---

## Propósito académico

Este sistema fue desarrollado como herramienta de apoyo al proyecto:

> *"Diseño de una herramienta de gestión para el equipamiento médico del área de imagenología en un hospital de tercer nivel"*

Su objetivo es demostrar de forma funcional cómo una aplicación web sencilla puede facilitar la gestión biomédica hospitalaria, siendo fácil de explicar, instalar y presentar en una exposición académica.

---

## Licencia

MIT — Proyecto académico.
