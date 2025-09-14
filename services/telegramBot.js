const TelegramBot = require('node-telegram-bot-api');
const { Pool } = require('pg');
const { 
  getNextCEOFromQueue, 
  updateCEOStatus, 
  getQueueStatus, 
  setUserSession, 
  getUserSession 
} = require('./database');
const { updateCEOInSheet } = require('./googleSheetsService');

// Database connection for stop command
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

let bot = null;

// Initialize Telegram bot
async function initializeTelegramBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN || '8455240209:AAEqbLll7Hu6IapBzCA-JA85JcLj-OF4jm4';
  
  if (!token) {
    console.error('❌ TELEGRAM_BOT_TOKEN not found in environment variables');
    return;
  }
  
  bot = new TelegramBot(token, { polling: true });
  
  console.log('🤖 Telegram bot initialized');
  
  // Set up command handlers
  setupCommandHandlers();
  
  // Set up message handlers
  setupMessageHandlers();
  
  console.log('✅ Telegram bot ready and listening for messages');
}

// Setup command handlers
function setupCommandHandlers() {
  // Start command
  bot.onText(/\/start/, async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id.toString();
    const username = msg.from.username || msg.from.first_name || 'User';
    
    await setUserSession(userId, null, true);
    
    const welcomeMessage = `
🚀 *CEO Lookup Bot*

Hello ${username}! I help you find CEO names for companies in your Google Sheets.

*Commands:*
/start - Start CEO lookup session
/status - Check queue status
/next - Get next CEO to lookup
/skip - Skip current CEO
/pause - Pause current session
/help - Show this help message

Ready to start? Use /next to get your first CEO!
    `;
    
    bot.sendMessage(chatId, welcomeMessage, { parse_mode: 'Markdown' });
  });
  
  // Status command
  bot.onText(/\/status/, async (msg) => {
    const chatId = msg.chat.id;
    
    try {
      const status = await getQueueStatus();
      
      const statusMessage = `
📊 *Queue Status*

📋 Total CEOs: ${status.total}
⏳ Pending: ${status.pending}
🔄 Processing: ${status.processing}
✅ Completed: ${status.completed}
⏭️ Skipped: ${status.skipped}
📈 Completed today: ${status.recentCompleted}

${status.pending > 0 ? 'Ready for more CEOs! Use /next' : 'No pending CEOs at the moment.'}
      `;
      
      bot.sendMessage(chatId, statusMessage, { parse_mode: 'Markdown' });
    } catch (error) {
      console.error('❌ Status command error:', error);
      bot.sendMessage(chatId, '❌ Error getting status. Please try again.');
    }
  });
  
  // Next command
  bot.onText(/\/next/, async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id.toString();
    
    try {
      await processNextCEO(chatId, userId);
    } catch (error) {
      console.error('❌ Next command error:', error);
      bot.sendMessage(chatId, '❌ Error getting next CEO. Please try again.');
    }
  });
  
  // Skip command
  bot.onText(/\/skip/, async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id.toString();
    
    try {
      const session = await getUserSession(userId);
      
      if (session && session.current_ceo_id) {
        await updateCEOStatus(session.current_ceo_id, 'skipped', null, userId);
        await setUserSession(userId, null, true);
        
        bot.sendMessage(chatId, '⏭️ CEO skipped. Use /next for the next one.');
      } else {
        bot.sendMessage(chatId, '❌ No active CEO to skip. Use /next to start.');
      }
    } catch (error) {
      console.error('❌ Skip command error:', error);
      bot.sendMessage(chatId, '❌ Error skipping CEO. Please try again.');
    }
  });
  
  // Pause command
  bot.onText(/\/pause/, async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id.toString();
    
    try {
      await setUserSession(userId, null, false);
      bot.sendMessage(chatId, '⏸️ Session paused. Use /start to resume.');
    } catch (error) {
      console.error('❌ Pause command error:', error);
      bot.sendMessage(chatId, '❌ Error pausing session. Please try again.');
    }
  });
  
  // Stop command - unsubscribe from bot
  bot.onText(/\/stop/, async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id.toString();
    
    try {
      // Remove user session completely
      await pool.query(`
        DELETE FROM user_sessions WHERE user_id = $1
      `, [userId]);
      
      // Cancel any current CEO processing
      await pool.query(`
        UPDATE ceo_queue 
        SET status = 'pending', user_id = NULL, processed_at = NULL 
        WHERE user_id = $1 AND status = 'processing'
      `, [userId]);
      
      bot.sendMessage(chatId, '🛑 You have been unsubscribed from the CEO Lookup Bot.\n\nYou will no longer receive messages from this bot.\n\nTo start receiving messages again, send /start');
    } catch (error) {
      console.error('❌ Stop command error:', error);
      bot.sendMessage(chatId, '❌ Error unsubscribing. Please try again.');
    }
  });
  
  // Help command
  bot.onText(/\/help/, async (msg) => {
    const chatId = msg.chat.id;
    
    const helpMessage = `
🆘 *CEO Lookup Bot Help*

*How it works:*
1. I scan your Google Sheets for companies with "NOT_FOUND" CEO names
2. I ask you one by one: "Who's the CEO of [Domain]?"
3. You provide the CEO name
4. I update your Google Sheet automatically

*Commands:*
/start - Start a new session
/next - Get next CEO to lookup
/status - Check how many CEOs are waiting
/skip - Skip current CEO (mark as skipped)
/pause - Pause your session
/stop - Unsubscribe from bot (stop receiving messages)
/help - Show this help

*Tips:*
• You can answer with just the CEO's name
• Use /skip if you don't know the CEO
• The bot works 24/7 - answer when convenient
• Multiple users can work simultaneously
• Use /stop to unsubscribe completely
    `;
    
    bot.sendMessage(chatId, helpMessage, { parse_mode: 'Markdown' });
  });
}

// Setup message handlers for CEO name responses
function setupMessageHandlers() {
  bot.on('message', async (msg) => {
    // Skip command messages (already handled)
    if (msg.text && msg.text.startsWith('/')) {
      return;
    }
    
    const chatId = msg.chat.id;
    const userId = msg.from.id.toString();
    const messageText = msg.text?.trim();
    
    if (!messageText) {
      return;
    }
    
    try {
      const session = await getUserSession(userId);
      
      if (session && session.current_ceo_id && session.is_active) {
        // User is responding with CEO name
        await processCEOResponse(chatId, userId, session.current_ceo_id, messageText);
      } else {
        // User sent a message but no active CEO session
        bot.sendMessage(chatId, '❓ No active CEO lookup. Use /next to start or /help for commands.');
      }
    } catch (error) {
      console.error('❌ Message handler error:', error);
      bot.sendMessage(chatId, '❌ Error processing your message. Please try again.');
    }
  });
}

// Process next CEO from queue
async function processNextCEO(chatId, userId) {
  const nextCEO = await getNextCEOFromQueue();
  
  if (!nextCEO) {
    bot.sendMessage(chatId, '🎉 No more CEOs in queue! All done for now.');
    return;
  }
  
  // Mark CEO as processing
  await updateCEOStatus(nextCEO.id, 'processing', null, userId);
  
  // Set user session
  await setUserSession(userId, nextCEO.id, true);
  
  // Send question to user
  const question = `
🎯 *Next CEO Lookup*

📊 Sheet: ${nextCEO.sheet_name}
🌐 Domain: *${nextCEO.domain}*
👤 Contact: ${nextCEO.full_name}
🏢 Company: ${nextCEO.company || 'N/A'}

❓ *Who's the CEO of ${nextCEO.domain}?*

Just type the CEO's name and I'll update your Google Sheet!
  `;
  
  bot.sendMessage(chatId, question, { parse_mode: 'Markdown' });
}

// Process CEO name response
async function processCEOResponse(chatId, userId, ceoId, ceoName) {
  try {
    // Get CEO details
    const { Pool } = require('pg');
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
    });
    
    const result = await pool.query(`
      SELECT * FROM ceo_queue WHERE id = $1
    `, [ceoId]);
    
    const ceo = result.rows[0];
    
    if (!ceo) {
      bot.sendMessage(chatId, '❌ CEO not found. Use /next to start fresh.');
      return;
    }
    
    // Update Google Sheet
    const updateSuccess = await updateCEOInSheet(ceo.sheet_id, ceo.row_number, ceoName);
    
    if (updateSuccess) {
      // Update database
      await updateCEOStatus(ceoId, 'completed', ceoName, userId);
      await setUserSession(userId, null, true);
      
      // Send success message
      const successMessage = `
✅ *CEO Updated Successfully!*

🌐 Domain: ${ceo.domain}
👤 CEO: *${ceoName}*
📊 Sheet: ${ceo.sheet_name}
📝 Row: ${ceo.row_number}

🎉 Updated in your Google Sheet!

Use /next for the next CEO or /status to check queue.
      `;
      
      bot.sendMessage(chatId, successMessage, { parse_mode: 'Markdown' });
      
      // Auto-send next CEO if available
      setTimeout(async () => {
        await processNextCEO(chatId, userId);
      }, 2000);
      
    } else {
      // Update failed
      await updateCEOStatus(ceoId, 'pending', null, null);
      await setUserSession(userId, null, true);
      
      bot.sendMessage(chatId, '❌ Failed to update Google Sheet. Please try again or use /skip.');
    }
    
  } catch (error) {
    console.error('❌ Error processing CEO response:', error);
    bot.sendMessage(chatId, '❌ Error updating CEO. Please try again.');
  }
}

module.exports = {
  initializeTelegramBot
};
