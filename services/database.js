const { Pool } = require('pg');

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Initialize database tables
async function initializeDatabase() {
  try {
    console.log('🗄️ Initializing database...');
    
    // Create CEO queue table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ceo_queue (
        id SERIAL PRIMARY KEY,
        sheet_id VARCHAR(255) NOT NULL,
        sheet_name VARCHAR(255) NOT NULL,
        company VARCHAR(255) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        domain VARCHAR(255),
        row_number INTEGER NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        ceo_name VARCHAR(255),
        added_at TIMESTAMP DEFAULT NOW(),
        processed_at TIMESTAMP,
        user_id VARCHAR(255)
      )
    `);
    
    // Create user sessions table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_sessions (
        user_id VARCHAR(255) PRIMARY KEY,
        current_ceo_id INTEGER REFERENCES ceo_queue(id),
        is_active BOOLEAN DEFAULT false,
        last_activity TIMESTAMP DEFAULT NOW()
      )
    `);
    
    // Create indexes for better performance
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_ceo_queue_status ON ceo_queue(status);
    `);
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_ceo_queue_sheet_company ON ceo_queue(sheet_id, company, full_name);
    `);
    
    console.log('✅ Database tables created successfully');
  } catch (error) {
    console.error('❌ Database initialization error:', error);
    throw error;
  }
}

// Add CEO to queue
async function addToCEOQueue(ceoData) {
  try {
    const { sheetId, sheetName, company, fullName, domain, rowNumber, status } = ceoData;
    
    const result = await pool.query(`
      INSERT INTO ceo_queue (sheet_id, sheet_name, company, full_name, domain, row_number, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id
    `, [sheetId, sheetName, company, fullName, domain, rowNumber, status]);
    
    console.log(`✅ Added CEO to queue: ${company} (ID: ${result.rows[0].id})`);
    return result.rows[0].id;
  } catch (error) {
    console.error('❌ Error adding CEO to queue:', error);
    throw error;
  }
}

// Check if CEO is already in queue (using domain as key)
async function isCEOInQueue(sheetId, domain, fullName) {
  try {
    const result = await pool.query(`
      SELECT id FROM ceo_queue 
      WHERE sheet_id = $1 AND domain = $2 AND full_name = $3 
      AND status IN ('pending', 'processing')
    `, [sheetId, domain, fullName]);
    
    return result.rows.length > 0;
  } catch (error) {
    console.error('❌ Error checking CEO in queue:', error);
    return false;
  }
}

// Get next CEO from queue
async function getNextCEOFromQueue() {
  try {
    const result = await pool.query(`
      SELECT * FROM ceo_queue 
      WHERE status = 'pending' 
      ORDER BY added_at ASC 
      LIMIT 1
    `);
    
    return result.rows[0] || null;
  } catch (error) {
    console.error('❌ Error getting next CEO from queue:', error);
    return null;
  }
}

// Update CEO status
async function updateCEOStatus(ceoId, status, ceoName = null, userId = null) {
  try {
    const updateFields = ['status = $2'];
    const values = [ceoId, status];
    let paramIndex = 3;
    
    if (ceoName) {
      updateFields.push(`ceo_name = $${paramIndex}`);
      values.push(ceoName);
      paramIndex++;
    }
    
    if (userId) {
      updateFields.push(`user_id = $${paramIndex}`);
      values.push(userId);
      paramIndex++;
    }
    
    if (status === 'completed' || status === 'skipped') {
      updateFields.push(`processed_at = NOW()`);
    }
    
    const query = `
      UPDATE ceo_queue 
      SET ${updateFields.join(', ')}
      WHERE id = $1
    `;
    
    await pool.query(query, values);
    console.log(`✅ Updated CEO ${ceoId} status to ${status}`);
  } catch (error) {
    console.error('❌ Error updating CEO status:', error);
    throw error;
  }
}

// Get queue status
async function getQueueStatus() {
  try {
    const result = await pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'processing' THEN 1 END) as processing,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
        COUNT(CASE WHEN status = 'skipped' THEN 1 END) as skipped
      FROM ceo_queue
    `);
    
    const stats = result.rows[0];
    
    // Get recent activity
    const recentResult = await pool.query(`
      SELECT COUNT(*) as recent_completed
      FROM ceo_queue 
      WHERE status = 'completed' 
      AND processed_at > NOW() - INTERVAL '24 hours'
    `);
    
    return {
      total: parseInt(stats.total),
      pending: parseInt(stats.pending),
      processing: parseInt(stats.processing),
      completed: parseInt(stats.completed),
      skipped: parseInt(stats.skipped),
      recentCompleted: parseInt(recentResult.rows[0].recent_completed)
    };
  } catch (error) {
    console.error('❌ Error getting queue status:', error);
    throw error;
  }
}

// Set user session
async function setUserSession(userId, ceoId = null, isActive = true) {
  try {
    await pool.query(`
      INSERT INTO user_sessions (user_id, current_ceo_id, is_active, last_activity)
      VALUES ($1, $2, $3, NOW())
      ON CONFLICT (user_id) 
      DO UPDATE SET 
        current_ceo_id = $2,
        is_active = $3,
        last_activity = NOW()
    `, [userId, ceoId, isActive]);
  } catch (error) {
    console.error('❌ Error setting user session:', error);
    throw error;
  }
}

// Get user session
async function getUserSession(userId) {
  try {
    const result = await pool.query(`
      SELECT * FROM user_sessions WHERE user_id = $1
    `, [userId]);
    
    return result.rows[0] || null;
  } catch (error) {
    console.error('❌ Error getting user session:', error);
    return null;
  }
}

module.exports = {
  initializeDatabase,
  addToCEOQueue,
  isCEOInQueue,
  getNextCEOFromQueue,
  updateCEOStatus,
  getQueueStatus,
  setUserSession,
  getUserSession
};
