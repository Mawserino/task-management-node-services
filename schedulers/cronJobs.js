const cron = require('node-cron');
const axios = require('axios');
const { sendNotification } = require('../services/notificationService');
const { logger } = require('../utils/logger');

class CronScheduler {
  constructor() {
    this.jobs = [];
  }
  
  start() {
    // Daily digest - Every morning at 8 AM
    this.jobs.push(
      cron.schedule('0 8 * * *', async () => {
        logger.info('Running daily digest job');
        await this.sendDailyDigest();
      })
    );
    
    // Deadline reminder - Every 2 hours
    this.jobs.push(
      cron.schedule('0 */2 * * *', async () => {
        logger.info('Running deadline reminder job');
        await this.sendDeadlineReminders();
      })
    );
    
    // Task cleanup - Daily at midnight
    this.jobs.push(
      cron.schedule('0 0 * * *', async () => {
        logger.info('Running task cleanup job');
        await this.cleanupTasks();
      })
    );
    
    logger.info('Cron jobs scheduled successfully');
  }
  
  async sendDailyDigest() {
    try {
      // Fetch all users and their incomplete tasks
      const usersResponse = await axios.get(`${process.env.LARAVEL_API_URL}/users`, {
        params: { per_page: 1000 }
      });
      
      const users = usersResponse.data.data;
      
      for (const user of users) {
        const tasksResponse = await axios.get(`${process.env.LARAVEL_API_URL}/tasks`, {
          params: {
            assigned_to: user.id,
            status: ['pending', 'in_progress'],
            per_page: 100
          }
        });
        
        const tasks = tasksResponse.data.data;
        
        if (tasks.length > 0) {
          // Send digest email via notification service
          await this.sendDigestEmail(user, tasks);
        }
      }
      
      logger.info(`Daily digest sent to ${users.length} users`);
    } catch (error) {
      logger.error(`Daily digest error: ${error.message}`);
    }
  }
  
  async sendDeadlineReminders() {
    try {
      const now = new Date();
      const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      
      // Fetch tasks due in next 24 hours
      const response = await axios.get(`${process.env.LARAVEL_API_URL}/tasks`, {
        params: {
          status: ['pending', 'in_progress'],
          due_date_from: now.toISOString(),
          due_date_to: next24Hours.toISOString(),
          per_page: 1000
        }
      });
      
      const tasks = response.data.data;
      
      for (const task of tasks) {
        await sendNotification(
          task.id,
          task.assigned_to,
          'deadline_reminder',
          { due_date: task.due_date },
          null // No token needed for system notifications
        );
      }
      
      logger.info(`Sent ${tasks.length} deadline reminders`);
    } catch (error) {
      logger.error(`Deadline reminder error: ${error.message}`);
    }
  }
  
  async cleanupTasks() {
    try {
      // Fetch cancelled tasks older than 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const response = await axios.get(`${process.env.LARAVEL_API_URL}/tasks`, {
        params: {
          status: 'cancelled',
          updated_at_before: thirtyDaysAgo.toISOString(),
          per_page: 1000
        }
      });
      
      const tasks = response.data.data;
      
      for (const task of tasks) {
        await axios.delete(`${process.env.LARAVEL_API_URL}/tasks/${task.id}/archive`);
      }
      
      logger.info(`Cleaned up ${tasks.length} old cancelled tasks`);
    } catch (error) {
      logger.error(`Task cleanup error: ${error.message}`);
    }
  }
  
  async sendDigestEmail(user, tasks) {
    // Implementation for digest email
    logger.info(`Sending digest to ${user.email} with ${tasks.length} tasks`);
  }
  
  stop() {
    this.jobs.forEach(job => job.stop());
    logger.info('Cron jobs stopped');
  }
}

// Handle graceful shutdown
const scheduler = new CronScheduler();
scheduler.start();

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, stopping cron jobs...');
  scheduler.stop();
  process.exit(0);
});

module.exports = scheduler;