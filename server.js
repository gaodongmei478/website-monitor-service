require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const { dbHelpers } = require('./database');
const { checkAllMonitors } = require('./monitor');
const cron = require('node-cron');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Rate limiting
const limiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 100
});
app.use(limiter);

// Generate API key
function generateApiKey() {
  return 'wm_' + crypto.randomBytes(16).toString('hex');
}

// Auth middleware
async function authMiddleware(req, res, next) {
  const apiKey = req.headers['x-api-key'];
  
  if (!apiKey) {
    return res.status(401).json({ error: 'API key required' });
  }
  
  const user = await dbHelpers.getUserByApiKey(apiKey);
  
  if (!user) {
    return res.status(401).json({ error: 'Invalid API key' });
  }
  
  req.user = user;
  next();
}

// Routes

// Home
app.get('/', (req, res) => {
  res.json({
    name: 'Website Monitor Service',
    version: '1.0.0',
    description: 'Monitor your website uptime with email alerts',
    documentation: '/docs',
    pricing: {
      free: { monitors: 3, interval: '5 min', price: '$0' },
      pro: { monitors: 20, interval: '1 min', price: '$9/month' },
      enterprise: { monitors: 'Unlimited', interval: '30 sec', price: '$49/month' }
    },
    payment: {
      crypto: '0xdef68D7130806C789fDD31B9DaC99364f54C8a9C (USDC on Base)'
    }
  });
});

// Register
app.post('/register', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ error: 'Email required' });
    }
    
    const apiKey = generateApiKey();
    const user = await dbHelpers.createUser(email, apiKey);
    
    res.json({
      success: true,
      apiKey: user.apiKey,
      message: 'Save this API key - it won\'t be shown again!'
    });
    
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Email already registered' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Create monitor
app.post('/monitors', authMiddleware, async (req, res) => {
  try {
    const { name, url, interval = 5 } = req.body;
    
    if (!name || !url) {
      return res.status(400).json({ error: 'Name and URL required' });
    }
    
    // Check monitor limit
    const monitors = await dbHelpers.getMonitorsByUser(req.user.id);
    const maxMonitors = req.user.max_monitors || 3;
    
    if (monitors.length >= maxMonitors) {
      return res.status(403).json({
        error: 'Monitor limit reached',
        message: `Free tier: ${maxMonitors} monitors. Upgrade to add more.`
      });
    }
    
    const monitor = await dbHelpers.createMonitor(req.user.id, name, url, interval);
    
    res.json({
      success: true,
      monitor: {
        id: monitor.id,
        name: monitor.name,
        url: monitor.url,
        interval: interval
      }
    });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// List monitors
app.get('/monitors', authMiddleware, async (req, res) => {
  try {
    const monitors = await dbHelpers.getMonitorsByUser(req.user.id);
    
    // Get stats for each monitor
    const monitorsWithStats = await Promise.all(
      monitors.map(async (monitor) => {
        const stats = await dbHelpers.getUptimeStats(monitor.id, 24);
        return {
          ...monitor,
          uptime_24h: stats.uptime,
          checks_24h: stats.total
        };
      })
    );
    
    res.json({
      monitors: monitorsWithStats,
      tier: req.user.tier,
      max_monitors: req.user.max_monitors
    });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get monitor stats
app.get('/monitors/:id/stats', authMiddleware, async (req, res) => {
  try {
    const { hours = 24 } = req.query;
    const stats = await dbHelpers.getUptimeStats(req.params.id, parseInt(hours));
    
    res.json({
      monitor_id: req.params.id,
      uptime_percent: stats.uptime,
      total_checks: stats.total,
      period_hours: parseInt(hours)
    });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start scheduled monitoring
cron.schedule('*/5 * * * *', () => {
  checkAllMonitors();
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Website Monitor running on port ${PORT}`);
  console.log(`💰 Payment: ${process.env.PAYMENT_ADDRESS}`);
  console.log(`⏰ Checking every 5 minutes`);
});
