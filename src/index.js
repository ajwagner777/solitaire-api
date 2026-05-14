/**
 * Solitaire API Server
 * Stateless API for solitaire game interactions
 */

import express from 'express';
import gameRoutes from './routes/game.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/game', gameRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    ok: false,
    err: 'Not found'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Solitaire API listening on port ${PORT}`);
  console.log(`Try: http://localhost:${PORT}/game/new`);
  console.log(`Try: http://localhost:${PORT}/game/new?drawCount=3&difficulty=hard`);
});

export default app;
