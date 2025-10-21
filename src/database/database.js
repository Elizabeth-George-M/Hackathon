const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class DatabaseManager {
  constructor(dbPath = './data/bookings.db') {
    this.dbPath = dbPath;
    this.db = null;
    this.init();
  }

  init() {
    // Ensure data directory exists
    const dataDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    try {
      this.db = new Database(this.dbPath);
      console.log('Connected to SQLite database');
      this.createTables();
    } catch (err) {
      console.error('Error opening database:', err.message);
    }
  }

  createTables() {
    const createBookingsTable = `
      CREATE TABLE IF NOT EXISTS bookings (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        room_id TEXT NOT NULL,
        room_name TEXT NOT NULL,
        building TEXT NOT NULL,
        floor TEXT NOT NULL,
        start_time DATETIME NOT NULL,
        end_time DATETIME NOT NULL,
        duration INTEGER NOT NULL,
        attendees INTEGER NOT NULL,
        purpose TEXT,
        status TEXT DEFAULT 'confirmed',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `;

    const createUserPreferencesTable = `
      CREATE TABLE IF NOT EXISTS user_preferences (
        user_id TEXT PRIMARY KEY,
        preferred_building TEXT,
        preferred_floor TEXT,
        preferred_room_type TEXT,
        default_duration INTEGER DEFAULT 60,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `;

    this.db.exec(createBookingsTable);
    this.db.exec(createUserPreferencesTable);
  }

  // Booking operations
  createBooking(bookingData) {
    try {
      const {
        id, userId, userName, roomId, roomName, building, floor,
        startTime, endTime, duration, attendees, purpose = ''
      } = bookingData;

      const sql = `
        INSERT INTO bookings (
          id, user_id, user_name, room_id, room_name, building, floor,
          start_time, end_time, duration, attendees, purpose
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const stmt = this.db.prepare(sql);
      const result = stmt.run([
        id, userId, userName, roomId, roomName, building, floor,
        startTime, endTime, duration, attendees, purpose
      ]);

      return { id, bookingId: result.lastInsertRowid };
    } catch (err) {
      throw err;
    }
  }

  getBooking(bookingId) {
    try {
      const sql = 'SELECT * FROM bookings WHERE id = ?';
      const stmt = this.db.prepare(sql);
      return stmt.get(bookingId);
    } catch (err) {
      throw err;
    }
  }

  getUserBookings(userId, status = null) {
    try {
      let sql = 'SELECT * FROM bookings WHERE user_id = ?';
      const params = [userId];

      if (status) {
        sql += ' AND status = ?';
        params.push(status);
      }

      sql += ' ORDER BY start_time DESC';

      const stmt = this.db.prepare(sql);
      return stmt.all(params);
    } catch (err) {
      throw err;
    }
  }

  updateBooking(bookingId, updates) {
    try {
      const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
      const values = Object.values(updates);
      values.push(bookingId);

      const sql = `UPDATE bookings SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
      const stmt = this.db.prepare(sql);
      const result = stmt.run(values);

      return { changes: result.changes };
    } catch (err) {
      throw err;
    }
  }

  cancelBooking(bookingId) {
    return this.updateBooking(bookingId, { status: 'cancelled' });
  }

  deleteBooking(bookingId) {
    try {
      const sql = 'DELETE FROM bookings WHERE id = ?';
      const stmt = this.db.prepare(sql);
      const result = stmt.run(bookingId);

      return { changes: result.changes };
    } catch (err) {
      throw err;
    }
  }

  // Check for conflicts
  checkConflicts(roomId, startTime, endTime, excludeBookingId = null) {
    try {
      let sql = `
        SELECT * FROM bookings 
        WHERE room_id = ? 
        AND status = 'confirmed'
        AND (
          (start_time < ? AND end_time > ?) OR
          (start_time < ? AND end_time > ?) OR
          (start_time >= ? AND end_time <= ?)
        )
      `;
      const params = [roomId, endTime, startTime, endTime, startTime, startTime, endTime];

      if (excludeBookingId) {
        sql += ' AND id != ?';
        params.push(excludeBookingId);
      }

      const stmt = this.db.prepare(sql);
      return stmt.all(params);
    } catch (err) {
      throw err;
    }
  }

  getRoomAvailability(roomId, startDate, endDate) {
    try {
      const sql = `
        SELECT * FROM bookings 
        WHERE room_id = ? 
        AND status = 'confirmed'
        AND start_time >= ? 
        AND end_time <= ?
        ORDER BY start_time
      `;

      const stmt = this.db.prepare(sql);
      return stmt.all([roomId, startDate, endDate]);
    } catch (err) {
      throw err;
    }
  }

  // User preferences
  getUserPreferences(userId) {
    try {
      const sql = 'SELECT * FROM user_preferences WHERE user_id = ?';
      const stmt = this.db.prepare(sql);
      return stmt.get(userId);
    } catch (err) {
      throw err;
    }
  }

  updateUserPreferences(userId, preferences) {
    try {
      const fields = Object.keys(preferences).map(key => `${key} = ?`).join(', ');
      const values = Object.values(preferences);

      const sql = `
        INSERT INTO user_preferences (user_id, ${Object.keys(preferences).join(', ')})
        VALUES (?, ${Object.keys(preferences).map(() => '?').join(', ')})
        ON CONFLICT(user_id) DO UPDATE SET
        ${fields}, updated_at = CURRENT_TIMESTAMP
      `;

      const stmt = this.db.prepare(sql);
      const result = stmt.run([userId, ...values]);

      return { changes: result.changes };
    } catch (err) {
      throw err;
    }
  }

  // Analytics
  getBookingStats(startDate, endDate) {
    try {
      const sql = `
        SELECT 
          building,
          floor,
          room_type,
          COUNT(*) as booking_count,
          AVG(duration) as avg_duration,
          AVG(attendees) as avg_attendees
        FROM bookings 
        WHERE start_time >= ? AND end_time <= ? AND status = 'confirmed'
        GROUP BY building, floor, room_type
        ORDER BY booking_count DESC
      `;

      const stmt = this.db.prepare(sql);
      return stmt.all([startDate, endDate]);
    } catch (err) {
      throw err;
    }
  }

  close() {
    if (this.db) {
      try {
        this.db.close();
        console.log('Database connection closed');
      } catch (err) {
        console.error('Error closing database:', err.message);
      }
    }
  }
}

module.exports = DatabaseManager;
