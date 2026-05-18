const axios = require('axios');
const nodemailer = require('nodemailer');
const { logger } = require('../utils/logger');
const Queue = require('bull');

// Setup email transporter
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Create notification queue
const notificationQueue = new Queue('notifications', {
  redis: {
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT
  }
});

// Process notifications
notificationQueue.process(async (job) => {
  const { task_id, user_id, event_type, details } = job.data;
  
  try {
    // Fetch user and task details from Laravel API
    const [userResponse, taskResponse] = await Promise.all([
      axios.get(`${process.env.LARAVEL_API_URL}/users/${user_id}`, {
        headers: { Authorization: `Bearer ${job.data.token}` }
      }),
      axios.get(`${process.env.LARAVEL_API_URL}/tasks/${task_id}`, {
        headers: { Authorization: `Bearer ${job.data.token}` }
      })
    ]);
    
    const user = userResponse.data;
    const task = taskResponse.data;
    
    // Send email
    await sendNotificationEmail(user, task, event_type, details);
    
    logger.info(`Notification sent to ${user.email} for task ${task.title}`);
    
    // Log notification
    await logNotification(user_id, task_id, event_type, 'sent');
    
    return { success: true };
  } catch (error) {
    logger.error(`Failed to send notification: ${error.message}`);
    await logNotification(user_id, task_id, event_type, 'failed', error.message);
    throw error;
  }
});

const sendNotificationEmail = async (user, task, eventType, details) => {
  let subject, html;
  
  if (eventType === 'assigned') {
    subject = `New Task Assigned: ${task.title}`;
    html = `
      <h2>New Task Assigned</h2>
      <p>Hello ${user.name},</p>
      <p>A new task has been assigned to you:</p>
      <ul>
        <li><strong>Task:</strong> ${task.title}</li>
        <li><strong>Description:</strong> ${task.description || 'No description'}</li>
        <li><strong>Priority:</strong> ${task.priority}</li>
        <li><strong>Due Date:</strong> ${task.due_date || 'Not set'}</li>
        <li><strong>Assigned by:</strong> ${details.assigned_by}</li>
      </ul>
      <a href="${process.env.FRONTEND_URL}/tasks/${task.id}">View Task</a>
    `;
  } else {
    subject = `Task Status Updated: ${task.title}`;
    html = `
      <h2>Task Status Updated</h2>
      <p>Hello ${user.name},</p>
      <p>The status of your task has been updated:</p>
      <ul>
        <li><strong>Task:</strong> ${task.title}</li>
        <li><strong>New Status:</strong> ${task.status}</li>
        <li><strong>Updated by:</strong> ${details.updated_by || 'System'}</li>
      </ul>
      <a href="${process.env.FRONTEND_URL}/tasks/${task.id}">View Task</a>
    `;
  }
  
  await transporter.sendMail({
    from: `"Task Management System" <${process.env.EMAIL_USER}>`,
    to: user.email,
    subject,
    html
  });
};

const logNotification = async (userId, taskId, eventType, status, error = null) => {
  // In production, you'd store this in a database
  logger.info({
    type: 'notification_log',
    userId,
    taskId,
    eventType,
    status,
    error,
    timestamp: new Date().toISOString()
  });
};

const sendNotification = async (taskId, userId, eventType, details, token) => {
  await notificationQueue.add({
    task_id: taskId,
    user_id: userId,
    event_type: eventType,
    details,
    token
  }, {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000
    }
  });
};

module.exports = { sendNotification, notificationQueue };