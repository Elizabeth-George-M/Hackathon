const fs = require('fs');
const path = require('path');

class JsonDatabase {
  constructor(dbPath = './data/bookings.json') {
    this.dbPath = dbPath;
    this.data = {
      bookings: [],
      userPreferences: []
    };
    this.init();
  }

  init() {
    // Ensure data directory exists
    const dataDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // Load existing data or create new file
    if (fs.existsSync(this.dbPath)) {
      try {
        const fileContent = fs.readFileSync(this.dbPath, 'utf8');
        this.data = JSON.parse(fileContent);
        console.log('Loaded existing database');
      } catch (err) {
        console.error('Error loading database, creating new one:', err.message);
        this.saveData();
      }
    } else {
      console.log('Creating new database');
      this.saveData();
    }
  }

  saveData() {
    try {
      fs.writeFileSync(this.dbPath, JSON.stringify(this.data, null, 2));
    } catch (err) {
      console.error('Error saving database:', err.message);
    }
  }

  // Booking operations
  createBooking(bookingData) {
    try {
      const {
        id, userId, userName, roomId, roomName, building, floor,
        startTime, endTime, duration, attendees, purpose = ''
      } = bookingData;

      const booking = {
        id,
        user_id: userId,
        user_name: userName,
        room_id: roomId,
        room_name: roomName,
        building,
        floor,
        start_time: startTime,
        end_time: endTime,
        duration,
        attendees,
        purpose,
        status: 'confirmed',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      this.data.bookings.push(booking);
      this.saveData();

      return { id, bookingId: this.data.bookings.length };
    } catch (err) {
      throw err;
    }
  }

  getBooking(bookingId) {
    try {
      return this.data.bookings.find(booking => booking.id === bookingId);
    } catch (err) {
      throw err;
    }
  }

  getUserBookings(userId, status = null) {
    try {
      let bookings = this.data.bookings.filter(booking => booking.user_id === userId);
      
      if (status) {
        bookings = bookings.filter(booking => booking.status === status);
      }

      return bookings.sort((a, b) => new Date(b.start_time) - new Date(a.start_time));
    } catch (err) {
      throw err;
    }
  }

  updateBooking(bookingId, updates) {
    try {
      const bookingIndex = this.data.bookings.findIndex(booking => booking.id === bookingId);
      
      if (bookingIndex === -1) {
        return { changes: 0 };
      }

      // Update the booking
      this.data.bookings[bookingIndex] = {
        ...this.data.bookings[bookingIndex],
        ...updates,
        updated_at: new Date().toISOString()
      };

      this.saveData();
      return { changes: 1 };
    } catch (err) {
      throw err;
    }
  }

  cancelBooking(bookingId) {
    return this.updateBooking(bookingId, { status: 'cancelled' });
  }

  deleteBooking(bookingId) {
    try {
      const initialLength = this.data.bookings.length;
      this.data.bookings = this.data.bookings.filter(booking => booking.id !== bookingId);
      this.saveData();
      
      return { changes: initialLength - this.data.bookings.length };
    } catch (err) {
      throw err;
    }
  }

  // Check for conflicts
  checkConflicts(roomId, startTime, endTime, excludeBookingId = null) {
    try {
      return this.data.bookings.filter(booking => {
        // Skip if not the same room
        if (booking.room_id !== roomId) return false;
        
        // Skip if not confirmed
        if (booking.status !== 'confirmed') return false;
        
        // Skip if this is the booking we're excluding (for updates)
        if (excludeBookingId && booking.id === excludeBookingId) return false;
        
        // Check for time conflicts
        const bookingStart = new Date(booking.start_time);
        const bookingEnd = new Date(booking.end_time);
        const requestedStart = new Date(startTime);
        const requestedEnd = new Date(endTime);
        
        // Check if there's any overlap
        return (bookingStart < requestedEnd && bookingEnd > requestedStart);
      });
    } catch (err) {
      throw err;
    }
  }

  getRoomAvailability(roomId, startDate, endDate) {
    try {
      return this.data.bookings.filter(booking => {
        if (booking.room_id !== roomId) return false;
        if (booking.status !== 'confirmed') return false;
        
        const bookingStart = new Date(booking.start_time);
        const bookingEnd = new Date(booking.end_time);
        const requestedStart = new Date(startDate);
        const requestedEnd = new Date(endDate);
        
        return (bookingStart >= requestedStart && bookingEnd <= requestedEnd);
      }).sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
    } catch (err) {
      throw err;
    }
  }

  // User preferences
  getUserPreferences(userId) {
    try {
      return this.data.userPreferences.find(pref => pref.user_id === userId);
    } catch (err) {
      throw err;
    }
  }

  updateUserPreferences(userId, preferences) {
    try {
      const existingIndex = this.data.userPreferences.findIndex(pref => pref.user_id === userId);
      
      const userPref = {
        user_id: userId,
        ...preferences,
        created_at: existingIndex === -1 ? new Date().toISOString() : this.data.userPreferences[existingIndex].created_at,
        updated_at: new Date().toISOString()
      };

      if (existingIndex === -1) {
        this.data.userPreferences.push(userPref);
      } else {
        this.data.userPreferences[existingIndex] = userPref;
      }

      this.saveData();
      return { changes: 1 };
    } catch (err) {
      throw err;
    }
  }

  // Analytics
  getBookingStats(startDate, endDate) {
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      const relevantBookings = this.data.bookings.filter(booking => {
        if (booking.status !== 'confirmed') return false;
        
        const bookingStart = new Date(booking.start_time);
        const bookingEnd = new Date(booking.end_time);
        
        return (bookingStart >= start && bookingEnd <= end);
      });

      // Group by building, floor, and room type
      const stats = {};
      
      relevantBookings.forEach(booking => {
        const key = `${booking.building}-${booking.floor}-${booking.room_type || 'Unknown'}`;
        
        if (!stats[key]) {
          stats[key] = {
            building: booking.building,
            floor: booking.floor,
            room_type: booking.room_type || 'Unknown',
            booking_count: 0,
            total_duration: 0,
            total_attendees: 0
          };
        }
        
        stats[key].booking_count++;
        stats[key].total_duration += booking.duration;
        stats[key].total_attendees += booking.attendees;
      });

      // Calculate averages and format
      return Object.values(stats).map(stat => ({
        ...stat,
        avg_duration: stat.total_duration / stat.booking_count,
        avg_attendees: stat.total_attendees / stat.booking_count
      })).sort((a, b) => b.booking_count - a.booking_count);
    } catch (err) {
      throw err;
    }
  }

  close() {
    // JSON database doesn't need explicit closing
    console.log('JSON database connection closed');
  }
}

module.exports = JsonDatabase;
