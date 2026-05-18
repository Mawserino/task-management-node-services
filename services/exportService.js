const fs = require('fs');
const path = require('path');
const csv = require('fast-csv');
const XLSX = require('xlsx');
const axios = require('axios');
const { logger } = require('../utils/logger');

class ExportService {
  async exportTasks(teamId, format, filters, token) {
    try {
      // Fetch tasks from Laravel
      const response = await axios.get(`${process.env.LARAVEL_API_URL}/teams/${teamId}/tasks`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { ...filters, per_page: 1000 }
      });
      
      const tasks = response.data.data;
      const exportData = this.formatExportData(tasks);
      
      // Log export
      logger.info(`Exporting ${tasks.length} tasks for team ${teamId} in ${format} format`);
      
      switch (format) {
        case 'csv':
          return await this.exportToCSV(exportData);
        case 'json':
          return await this.exportToJSON(exportData);
        case 'xlsx':
          return await this.exportToExcel(exportData);
        default:
          throw new Error('Unsupported format');
      }
    } catch (error) {
      logger.error(`Export error: ${error.message}`);
      throw error;
    }
  }
  
  formatExportData(tasks) {
    return tasks.map(task => ({
      'Task ID': task.id,
      'Title': task.title,
      'Description': task.description || '',
      'Status': task.status,
      'Priority': task.priority,
      'Assigned To': task.assigned_user?.name || 'Unassigned',
      'Created By': task.creator?.name || 'Unknown',
      'Due Date': task.due_date || 'Not set',
      'Created At': task.created_at,
      'Updated At': task.updated_at
    }));
  }
  
  async exportToCSV(data) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      const csvStream = csv.format({ headers: true });
      
      csvStream.on('data', chunk => chunks.push(chunk));
      csvStream.on('end', () => resolve(Buffer.concat(chunks)));
      csvStream.on('error', reject);
      
      data.forEach(row => csvStream.write(row));
      csvStream.end();
    });
  }
  
  async exportToJSON(data) {
    return Buffer.from(JSON.stringify(data, null, 2));
  }
  
  async exportToExcel(data) {
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Tasks');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    return buffer;
  }
}

module.exports = new ExportService();