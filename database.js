const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = process.env.DATABASE_URL || './monitor.db';

const db = new sqlite3.Database(dbPath);

// Initialize database
db.serialize(() => {
  // Users table
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    api_key TEXT UNIQUE NOT NULL,
    tier TEXT DEFAULT 'free',
    max_monitors INTEGER DEFAULT 3,
    alert_email TEXT,
    alert_phone TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Monitors table
  db.run(`CREATE TABLE IF NOT EXISTS monitors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    interval_minutes INTEGER DEFAULT 5,
    expected_status INTEGER DEFAULT 200,
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  // Checks table
  db.run(`CREATE TABLE IF NOT EXISTS checks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    monitor_id INTEGER NOT NULL,
    status_code INTEGER,
    response_time_ms INTEGER,
    is_up BOOLEAN,
    error_message TEXT,
    checked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (monitor_id) REFERENCES monitors(id)
  )`);

  // Alerts table
  db.run(`CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    monitor_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    message TEXT NOT NULL,
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    acknowledged BOOLEAN DEFAULT 0,
    FOREIGN KEY (monitor_id) REFERENCES monitors(id)
  )`);

  // Payments table
  db.run(`CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    tier TEXT NOT NULL,
    amount REAL NOT NULL,
    tx_hash TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
});

// Helper functions
const dbHelpers = {
  // Users
  createUser: (email, apiKey) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO users (email, api_key) VALUES (?, ?)',
        [email, apiKey],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, email, apiKey });
        }
      );
    });
  },

  getUserByApiKey: (apiKey) => {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE api_key = ?', [apiKey], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  // Monitors
  createMonitor: (userId, name, url, interval) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO monitors (user_id, name, url, interval_minutes) VALUES (?, ?, ?, ?)',
        [userId, name, url, interval],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID, name, url });
        }
      );
    });
  },

  getMonitorsByUser: (userId) => {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM monitors WHERE user_id = ?', [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  getActiveMonitors: () => {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM monitors WHERE is_active = 1', (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  // Checks
  createCheck: (monitorId, statusCode, responseTime, isUp, errorMessage) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO checks (monitor_id, status_code, response_time_ms, is_up, error_message) VALUES (?, ?, ?, ?, ?)',
        [monitorId, statusCode, responseTime, isUp, errorMessage],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  },

  getLatestCheck: (monitorId) => {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM checks WHERE monitor_id = ? ORDER BY checked_at DESC LIMIT 1',
        [monitorId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  },

  // Alerts
  createAlert: (monitorId, type, message) => {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO alerts (monitor_id, type, message) VALUES (?, ?, ?)',
        [monitorId, type, message],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  },

  // Stats
  getUptimeStats: (monitorId, hours = 24) => {
    return new Promise((resolve, reject) => {
      db.get(
        `SELECT 
          COUNT(*) as total_checks,
          SUM(CASE WHEN is_up = 1 THEN 1 ELSE 0 END) as up_checks
        FROM checks 
        WHERE monitor_id = ? AND checked_at > datetime('now', '-${hours} hours')`,
        [monitorId],
        (err, row) => {
          if (err) reject(err);
          else {
            const uptime = row.total_checks > 0 
              ? (row.up_checks / row.total_checks * 100).toFixed(2)
              : 100;
            resolve({ uptime: parseFloat(uptime), total: row.total_checks });
          }
        }
      );
    });
  }
};

module.exports = { db, dbHelpers };
