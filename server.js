const express = require('express');
const cron = require('node-cron');
const cors = require('cors');
require('dotenv').config();

const { scanAllSheetsForNotFoundCEOs } = require('./services/googleSheetsService');
const { initializeTelegramBot } = require('./services/telegramBot');
const { initializeDatabase } = require('./services/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize services
async function initializeServices() {
  try {
    console.log('🚀 Initializing Railway CEO Bot...');
    
    // Initialize database
    await initializeDatabase();
    console.log('✅ Database initialized');
    
    // Initialize Telegram bot
    await initializeTelegramBot();
    console.log('✅ Telegram bot initialized');
    
    // Start scheduled scanning
    startScheduledScanning();
    console.log('✅ Scheduled scanning started');
    
    console.log('🎉 All services initialized successfully!');
  } catch (error) {
    console.error('❌ Failed to initialize services:', error);
    process.exit(1);
  }
}

// Scheduled scanning for NOT_FOUND CEOs
function startScheduledScanning() {
  // Scan every 30 minutes
  cron.schedule('*/30 * * * *', async () => {
    console.log('🔍 Scanning for NOT_FOUND CEOs...');
    try {
      await scanAllSheetsForNotFoundCEOs();
    } catch (error) {
      console.error('❌ Scanning error:', error);
    }
  });
  
  // Also scan immediately on startup
  setTimeout(async () => {
    console.log('🔍 Initial scan for NOT_FOUND CEOs...');
    try {
      await scanAllSheetsForNotFoundCEOs();
    } catch (error) {
      console.error('❌ Initial scan error:', error);
    }
  }, 5000);
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'Railway CEO Bot',
    timestamp: new Date().toISOString()
  });
});

// Manual scan endpoint (for testing)
app.post('/api/scan-now', async (req, res) => {
  try {
    console.log('🔍 Manual scan triggered');
    await scanAllSheetsForNotFoundCEOs();
    res.json({ success: true, message: 'Scan completed' });
  } catch (error) {
    console.error('❌ Manual scan error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Queue status endpoint
app.get('/api/queue-status', async (req, res) => {
  try {
    const { getQueueStatus } = require('./services/database');
    const status = await getQueueStatus();
    res.json(status);
  } catch (error) {
    console.error('❌ Queue status error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Railway CEO Bot running on port ${PORT}`);
  initializeServices();
});

module.exports = app;
