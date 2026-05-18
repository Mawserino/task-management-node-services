const express = require('express');
const router = express.Router();
const { sendNotification } = require('../services/notificationService');
const { logger } = require('../utils/logger');

router.post('/send', async (req, res) => {
  try {
    const { task_id, user_id, event_type, details } = req.body;
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!task_id || !user_id || !event_type) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    
    await sendNotification(task_id, user_id, event_type, details, token);
    
    res.json({ message: 'Notification queued successfully' });
  } catch (error) {
    logger.error(`Notification route error: ${error.message}`);
    res.status(500).json({ message: 'Failed to queue notification' });
  }
});

module.exports = router;