const axios = require('axios');
const { logger } = require('../utils/logger');

class AnalyticsService {
  async getTeamAnalytics(teamId, period, token) {
    try {
      // Fetch tasks from Laravel API
      const response = await axios.get(`${process.env.LARAVEL_API_URL}/teams/${teamId}/tasks`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { per_page: 1000 }
      });
      
      const tasks = response.data.data;
      
      // Calculate analytics
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter(t => t.status === 'completed').length;
      const inProgressTasks = tasks.filter(t => t.status === 'in_progress').length;
      const pendingTasks = tasks.filter(t => t.status === 'pending').length;
      const cancelledTasks = tasks.filter(t => t.status === 'cancelled').length;
      
      const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
      
      // Priority distribution
      const priorityDistribution = {
        high: tasks.filter(t => t.priority === 'high').length,
        medium: tasks.filter(t => t.priority === 'medium').length,
        low: tasks.filter(t => t.priority === 'low').length
      };
      
      // User performance
      const userPerformance = {};
      tasks.forEach(task => {
        if (!userPerformance[task.assigned_to.id]) {
          userPerformance[task.assigned_to.id] = {
            name: task.assigned_to.name,
            total: 0,
            completed: 0
          };
        }
        userPerformance[task.assigned_to.id].total++;
        if (task.status === 'completed') {
          userPerformance[task.assigned_to.id].completed++;
        }
      });
      
      // Average completion time
      const completedTasksWithDates = tasks.filter(t => t.status === 'completed' && t.created_at && t.updated_at);
      const avgCompletionTime = completedTasksWithDates.length > 0
        ? completedTasksWithDates.reduce((sum, task) => {
            const created = new Date(task.created_at);
            const completed = new Date(task.updated_at);
            const days = (completed - created) / (1000 * 60 * 60 * 24);
            return sum + days;
          }, 0) / completedTasksWithDates.length
        : 0;
      
      return {
        team_id: teamId,
        period,
        summary: {
          total_tasks: totalTasks,
          completed: completedTasks,
          in_progress: inProgressTasks,
          pending: pendingTasks,
          cancelled: cancelledTasks,
          completion_rate: completionRate.toFixed(2),
          avg_completion_time_days: avgCompletionTime.toFixed(2)
        },
        priority_distribution: priorityDistribution,
        user_performance: Object.values(userPerformance).map(up => ({
          ...up,
          completion_rate: up.total > 0 ? ((up.completed / up.total) * 100).toFixed(2) : 0
        }))
      };
    } catch (error) {
      logger.error(`Analytics error: ${error.message}`);
      throw error;
    }
  }
  
  async getSystemAnalytics(token) {
    try {
      // Fetch all users and tasks
      const [usersRes, tasksRes] = await Promise.all([
        axios.get(`${process.env.LARAVEL_API_URL}/users`, {
          headers: { Authorization: `Bearer ${token}` },
          params: { per_page: 1000 }
        }),
        axios.get(`${process.env.LARAVEL_API_URL}/tasks`, {
          headers: { Authorization: `Bearer ${token}` },
          params: { per_page: 1000 }
        })
      ]);
      
      const users = usersRes.data.data;
      const tasks = tasksRes.data.data;
      
      return {
        total_users: users.length,
        total_tasks: tasks.length,
        tasks_by_status: {
          pending: tasks.filter(t => t.status === 'pending').length,
          in_progress: tasks.filter(t => t.status === 'in_progress').length,
          completed: tasks.filter(t => t.status === 'completed').length,
          cancelled: tasks.filter(t => t.status === 'cancelled').length
        },
        tasks_by_priority: {
          high: tasks.filter(t => t.priority === 'high').length,
          medium: tasks.filter(t => t.priority === 'medium').length,
          low: tasks.filter(t => t.priority === 'low').length
        },
        users_by_role: {
          admin: users.filter(u => u.role === 'admin').length,
          manager: users.filter(u => u.role === 'manager').length,
          team_member: users.filter(u => u.role === 'team_member').length
        }
      };
    } catch (error) {
      logger.error(`System analytics error: ${error.message}`);
      throw error;
    }
  }
}

module.exports = new AnalyticsService();