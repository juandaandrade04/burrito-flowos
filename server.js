// ─────────────────────────────────────────────
//  Burrito FlowOS — server.js
//  Punto de entrada principal de la aplicación
// ─────────────────────────────────────────────
require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const morgan   = require('morgan');
const path     = require('path');
const http     = require('http');
const { Server } = require('socket.io');

const connectDB      = require('./config/database');
const errorHandler   = require('./middlewares/errorHandler');
const sessionMW      = require('./middlewares/sessionConfig');
const sessionGuard   = require('./middlewares/sessionGuard');
const injectToken    = require('./middlewares/injectSessionToken');

// Rutas
const authProxy      = require('./middlewares/authProxy');
const insumosProxy   = require('./middlewares/insumosProxy');
const recetasProxy   = require('./middlewares/recetasProxy');
const ventasProxy    = require('./middlewares/ventasProxy');
const usuariosRoutes = require('./routes/usuarios.routes');
const dashboardGraphql = require('./routes/dashboard.graphql');

const app  = express();
const PORT = process.env.PORT || 3000;
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: true,
    credentials: true
  }
});

app.set('io', io);

// ── Middlewares globales ──────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(sessionMW); // express-session: controla el inicio de sesión
io.engine.use(sessionMW);

io.on('connection', (socket) => {
  const sesion = socket.request.session;
  if (!sesion?.usuario) {
    socket.disconnect(true);
    return;
  }

  socket.join('autenticados');
  socket.emit('ws:conectado', { mensaje: 'Conexión WebSocket establecida' });
});

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// El JWT de la sesión se inyecta en la cabecera Authorization para que los
// microservicios y las rutas locales lo verifiquen sin venir del navegador.
app.use(injectToken);

app.get('/health', (req, res) => {
  res.status(200).json({ servicio: 'api-gateway', estado: 'ok' });
});

// ── Frontend (React) ──────────────────────────
// El build de React vive en frontend-react/dist (generado con `npm --prefix frontend-react run build`).
const DIR_FRONTEND = path.join(__dirname, 'frontend-react', 'dist');
app.use(express.static(DIR_FRONTEND));

// ── Rutas API v1 ─────────────────────────────
app.use('/api/v1/auth',     authProxy);          // → auth-service (login/logout gestionan la sesión)
app.use('/api/v1/insumos',  sessionGuard, insumosProxy);       // → inventory-service
app.use('/api/v1/ventas',   sessionGuard, ventasProxy);        // → sales-service
app.use('/api/v1/recetas',  sessionGuard, recetasProxy);       // → recetas-service
app.use('/api/v1/usuarios', sessionGuard, usuariosRoutes);

// GraphQL: Nginx reenvía /api/ al gateway igual que para REST.
app.post('/api/graphql', sessionGuard, dashboardGraphql);

// ── Ruta raíz → frontend (React SPA) ─────────
app.get('/', (req, res) => {
  res.sendFile(path.join(DIR_FRONTEND, 'index.html'));
});

// ── Ruta 404 ─────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    error: {
      codigo:    404,
      mensaje:   `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
      timestamp: new Date().toISOString()
    }
  });
});

// ── Manejador global de errores ───────────────
app.use(errorHandler);

// ── Inicio del servidor ───────────────────────
if (require.main === module) {
  connectDB();
  httpServer.listen(PORT, () => {
    console.log('\n╔══════════════════════════════════════╗');
    console.log('║        🌯  Burrito FlowOS            ║');
    console.log('╠══════════════════════════════════════╣');
    console.log(`║  Servidor:  http://localhost:${PORT}     ║`);
    console.log(`║  API Base:  /api/v1/                 ║`);
    console.log(`║  WebSocket: /socket.io                ║`);
    console.log(`║  Entorno:   ${process.env.NODE_ENV || 'development'}               ║`);
    console.log('╚══════════════════════════════════════╝\n');
  });
}

module.exports = app;
