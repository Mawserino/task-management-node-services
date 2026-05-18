// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { authenticateJWT } = require('./middleware/auth');
const notificationRoutes = require('./routes/notifications');
const analyticsRoutes = require('./routes/analytics');
const exportRoutes = require('./routes/exports');
const { logger } = require('./utils/logger');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.get('/', (req, res) => {
  res.json({
    message: 'Task Management Node.js Services',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: 'GET /health',
      notifications: 'POST /api/notifications/send',
      analytics: 'GET /api/analytics/team/:teamId',
      systemAnalytics: 'GET /api/analytics/system',
      export: 'POST /api/export/tasks'
    }
  });
});

// Routes
app.use('/api/notifications', authenticateJWT, notificationRoutes);
app.use('/api/analytics', authenticateJWT, analyticsRoutes);
app.use('/api/export', authenticateJWT, exportRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error(err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Node.js service running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});