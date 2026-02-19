const axios = require('axios');
const { dbHelpers } = require('./database');
const nodemailer = require('nodemailer');

// Email transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

// Check a single website
async function checkWebsite(monitor) {
  const startTime = Date.now();
  
  try {
    const response = await axios.get(monitor.url, {
      timeout: 30000,
      validateStatus: () => true // Don't throw on error status
    });
    
    const responseTime = Date.now() - startTime;
    const isUp = response.status === monitor.expected_status;
    
    // Save check
    await dbHelpers.createCheck(
      monitor.id,
      response.status,
      responseTime,
      isUp,
      isUp ? null : `Expected ${monitor.expected_status}, got ${response.status}`
    );
    
    return {
      monitorId: monitor.id,
      statusCode: response.status,
      responseTime,
      isUp
    };
    
  } catch (error) {
    const responseTime = Date.now() - startTime;
    
    // Save failed check
    await dbHelpers.createCheck(
      monitor.id,
      null,
      responseTime,
      false,
      error.message
    );
    
    return {
      monitorId: monitor.id,
      statusCode: null,
      responseTime,
      isUp: false,
      error: error.message
    };
  }
}

// Check all active monitors
async function checkAllMonitors() {
  console.log(`[${new Date().toISOString()}] Checking all monitors...`);
  
  const monitors = await dbHelpers.getActiveMonitors();
  
  for (const monitor of monitors) {
    try {
      const result = await checkWebsite(monitor);
      
      // Check if status changed
      const latestCheck = await dbHelpers.getLatestCheck(monitor.id);
      const previousCheck = await getPreviousCheck(monitor.id, latestCheck.id);
      
      if (previousCheck && previousCheck.is_up !== result.isUp) {
        // Status changed - send alert
        if (!result.isUp) {
          await sendDownAlert(monitor, result);
        } else {
          await sendUpAlert(monitor, result);
        }
      }
      
      console.log(`  ✅ ${monitor.name}: ${result.isUp ? 'UP' : 'DOWN'} (${result.responseTime}ms)`);
      
    } catch (error) {
      console.error(`  ❌ Error checking ${monitor.name}:`, error.message);
    }
  }
  
  console.log(`[${new Date().toISOString()}] Check complete.\n`);
}

// Get previous check (excluding the latest)
async function getPreviousCheck(monitorId, excludeId) {
  return new Promise((resolve, reject) => {
    const { db } = require('./database');
    db.get(
      'SELECT * FROM checks WHERE monitor_id = ? AND id != ? ORDER BY checked_at DESC LIMIT 1',
      [monitorId, excludeId],
      (err, row) => {
        if (err) reject(err);
        else resolve(row);
      }
    );
  });
}

// Send "website down" alert
async function sendDownAlert(monitor, result) {
  try {
    const { db } = require('./database');
    
    // Get user email
    const user = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE id = ?', [monitor.user_id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
    
    if (!user || !user.alert_email) return;
    
    const message = `🚨 ALERT: ${monitor.name} is DOWN!\n\nURL: ${monitor.url}\nStatus: ${result.statusCode || 'Connection Error'}\nError: ${result.error || 'N/A'}\nTime: ${new Date().toISOString()}`;
    
    // Save alert
    await dbHelpers.createAlert(monitor.id, 'down', message);
    
    // Send email
    await transporter.sendMail({
      from: process.env.SMTP_USER,
      to: user.alert_email,
      subject: `🚨 ${monitor.name} is DOWN`,
      text: message
    });
    
    console.log(`  📧 Down alert sent to ${user.alert_email}`);
    
  } catch (error) {
    console.error('  ❌ Failed to send down alert:', error.message);
  }
}

// Send "website up" alert (recovery)
async function sendUpAlert(monitor, result) {
  try {
    const { db } = require('./database');
    
    const user = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE id = ?', [monitor.user_id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
    
    if (!user || !user.alert_email) return;
    
    const message = `✅ RECOVERY: ${monitor.name} is back UP!\n\nURL: ${monitor.url}\nStatus: ${result.statusCode}\nResponse Time: ${result.responseTime}ms\nTime: ${new Date().toISOString()}`;
    
    // Save alert
    await dbHelpers.createAlert(monitor.id, 'up', message);
    
    // Send email
    await transporter.sendMail({
      from: process.env.SMTP_USER,
      to: user.alert_email,
      subject: `✅ ${monitor.name} is back UP`,
      text: message
    });
    
    console.log(`  📧 Up alert sent to ${user.alert_email}`);
    
  } catch (error) {
    console.error('  ❌ Failed to send up alert:', error.message);
  }
}

module.exports = {
  checkWebsite,
  checkAllMonitors
};
