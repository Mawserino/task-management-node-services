const express = require('express');
const router = express.Router();
const analyticsService = require('../services/analyticsService');
const { checkRole } = require('../middleware/auth');

router.get('/team/:teamId', checkRole(['admin', 'manager']), async (req, res) => {
  try {
    const { teamId } = req.params;
    const { period = 'month' } = req.query;
    const token = req.headers.authorization?.split(' ')[1];
    
    const analytics = await analyticsService.getTeamAnalytics(teamId, period, token);
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/system', checkRole(['admin']), async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const analytics = await analyticsService.getSystemAnalytics(token);
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;