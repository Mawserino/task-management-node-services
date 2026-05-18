const express = require('express');
const router = express.Router();
const exportService = require('../services/exportService');
const { checkRole } = require('../middleware/auth');

router.post('/tasks', checkRole(['admin', 'manager']), async (req, res) => {
  try {
    const { team_id, format, filters = {} } = req.body;
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!team_id || !format) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    
    if (!['csv', 'json', 'xlsx'].includes(format)) {
      return res.status(400).json({ message: 'Invalid format. Use csv, json, or xlsx' });
    }
    
    const buffer = await exportService.exportTasks(team_id, format, filters, token);
    
    const contentType = {
      csv: 'text/csv',
      json: 'application/json',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    }[format];
    
    const filename = `tasks_export_${Date.now()}.${format}`;
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;