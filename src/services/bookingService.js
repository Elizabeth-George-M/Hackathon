const { v4: uuidv4 } = require('uuid');
const moment = require('moment');

class BookingService {
  constructor(database, roomManager) {
    this.database = database;
    this.roomManager = roomManager;
  }

  async findAvailableRooms(criteria) {
    try {
      const { startTime, endTime, minCapacity, building, floor, roomType } = criteria;
      
      // Get all rooms that match the criteria
      let availableRooms = this.roomManager.searchRooms({
        building,
        floor,
        roomType,
        minCapacity
      });

      // Check availability for each room
      const availableRoomsWithConflicts = availableRooms.map((room) => {
        const conflicts = this.database.checkConflicts(
          room.id,
          startTime,
          endTime
        );
        
        return {
          ...room,
          conflicts: conflicts.length,
          isAvailable: conflicts.length === 0
        };
      });

      // Filter to only available rooms and sort by capacity
      const available = availableRoomsWithConflicts
        .filter(room => room.isAvailable)
        .sort((a, b) => a.capacity - b.capacity);

      return available;
    } catch (error) {
      console.error('Error finding available rooms:', error);
      throw error;
    }
  }

  async createBooking(bookingData) {
    try {
      const bookingId = uuidv4();
      
      // Double-check availability before booking
      const conflicts = this.database.checkConflicts(
        bookingData.roomId,
        bookingData.startTime,
        bookingData.endTime
      );

      if (conflicts.length > 0) {
        throw new Error('Room is no longer available for the requested time slot');
      }

      // Create the booking
      const booking = this.database.createBooking({
        id: bookingId,
        userId: bookingData.userId,
        userName: bookingData.userName,
        roomId: bookingData.roomId,
        roomName: bookingData.roomName,
        building: bookingData.building,
        floor: bookingData.floor,
        startTime: bookingData.startTime,
        endTime: bookingData.endTime,
        duration: bookingData.duration,
        attendees: bookingData.attendees,
        purpose: bookingData.purpose || ''
      });

      return booking;
    } catch (error) {
      console.error('Error creating booking:', error);
      throw error;
    }
  }

  async getUserBookings(userId, status = 'confirmed') {
    try {
      return this.database.getUserBookings(userId, status);
    } catch (error) {
      console.error('Error getting user bookings:', error);
      throw error;
    }
  }

  async getBooking(bookingId) {
    try {
      return this.database.getBooking(bookingId);
    } catch (error) {
      console.error('Error getting booking:', error);
      throw error;
    }
  }

  async modifyBooking(bookingId, updates) {
    try {
      const existingBooking = this.database.getBooking(bookingId);
      if (!existingBooking) {
        throw new Error('Booking not found');
      }

      // If time is being changed, check for conflicts
      if (updates.startTime || updates.endTime) {
        const newStartTime = updates.startTime || existingBooking.start_time;
        const newEndTime = updates.endTime || existingBooking.end_time;
        
        const conflicts = this.database.checkConflicts(
          existingBooking.room_id,
          newStartTime,
          newEndTime,
          bookingId // Exclude current booking from conflict check
        );

        if (conflicts.length > 0) {
          throw new Error('Room is not available for the new time slot');
        }
      }

      // Update the booking
      const result = this.database.updateBooking(bookingId, updates);
      
      if (result.changes === 0) {
        throw new Error('No changes were made to the booking');
      }

      return this.database.getBooking(bookingId);
    } catch (error) {
      console.error('Error modifying booking:', error);
      throw error;
    }
  }

  async cancelBooking(bookingId) {
    try {
      const result = this.database.cancelBooking(bookingId);
      
      if (result.changes === 0) {
        throw new Error('Booking not found or already cancelled');
      }

      return { success: true, message: 'Booking cancelled successfully' };
    } catch (error) {
      console.error('Error cancelling booking:', error);
      throw error;
    }
  }

  async deleteBooking(bookingId) {
    try {
      const result = this.database.deleteBooking(bookingId);
      
      if (result.changes === 0) {
        throw new Error('Booking not found');
      }

      return { success: true, message: 'Booking deleted successfully' };
    } catch (error) {
      console.error('Error deleting booking:', error);
      throw error;
    }
  }

  async getRoomAvailability(roomId, startDate, endDate) {
    try {
      return this.database.getRoomAvailability(roomId, startDate, endDate);
    } catch (error) {
      console.error('Error getting room availability:', error);
      throw error;
    }
  }

  async getBookingStats(startDate, endDate) {
    try {
      return this.database.getBookingStats(startDate, endDate);
    } catch (error) {
      console.error('Error getting booking stats:', error);
      throw error;
    }
  }

  // Helper method to format booking data for display
  formatBookingForDisplay(booking) {
    const startTime = moment(booking.start_time);
    const endTime = moment(booking.end_time);
    
    return {
      id: booking.id,
      roomName: booking.room_name,
      building: booking.building,
      floor: booking.floor,
      date: startTime.format('MMMM Do, YYYY'),
      startTime: startTime.format('h:mm A'),
      endTime: endTime.format('h:mm A'),
      duration: booking.duration,
      attendees: booking.attendees,
      purpose: booking.purpose,
      status: booking.status,
      createdAt: moment(booking.created_at).format('MMMM Do, YYYY [at] h:mm A')
    };
  }

  // Helper method to validate booking data
  validateBookingData(bookingData) {
    const errors = [];

    if (!bookingData.userId) errors.push('User ID is required');
    if (!bookingData.roomId) errors.push('Room ID is required');
    if (!bookingData.startTime) errors.push('Start time is required');
    if (!bookingData.endTime) errors.push('End time is required');
    if (!bookingData.attendees || bookingData.attendees < 1) errors.push('Number of attendees must be at least 1');

    // Validate time
    const startTime = moment(bookingData.startTime);
    const endTime = moment(bookingData.endTime);
    
    if (!startTime.isValid()) errors.push('Invalid start time');
    if (!endTime.isValid()) errors.push('Invalid end time');
    if (endTime.isBefore(startTime)) errors.push('End time must be after start time');
    
    // Check if booking is in the future
    if (startTime.isBefore(moment())) errors.push('Cannot book rooms in the past');

    // Check if booking is not too far in the future (e.g., 1 year)
    if (startTime.isAfter(moment().add(1, 'year'))) errors.push('Cannot book rooms more than 1 year in advance');

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // Helper method to get room details
  getRoomDetails(roomId) {
    return this.roomManager.findRoomById(roomId);
  }

  // Helper method to suggest alternative times
  async suggestAlternativeTimes(roomId, preferredStartTime, preferredEndTime, maxSuggestions = 3) {
    try {
      const room = this.roomManager.findRoomById(roomId);
      if (!room) {
        throw new Error('Room not found');
      }

      const suggestions = [];
      const duration = moment(preferredEndTime).diff(moment(preferredStartTime), 'minutes');
      
      // Try different time slots on the same day
      const preferredDate = moment(preferredStartTime).format('YYYY-MM-DD');
      
      // Try 30-minute intervals before and after preferred time
      for (let offset = -120; offset <= 120; offset += 30) {
        const suggestedStart = moment(preferredStartTime).add(offset, 'minutes');
        const suggestedEnd = suggestedStart.clone().add(duration, 'minutes');
        
        // Skip if it's in the past or too late in the day
        if (suggestedStart.isBefore(moment()) || suggestedStart.hour() > 20) {
          continue;
        }
        
        const conflicts = this.database.checkConflicts(
          roomId,
          suggestedStart.toISOString(),
          suggestedEnd.toISOString()
        );
        
        if (conflicts.length === 0) {
          suggestions.push({
            startTime: suggestedStart.toISOString(),
            endTime: suggestedEnd.toISOString(),
            displayTime: `${suggestedStart.format('h:mm A')} - ${suggestedEnd.format('h:mm A')}`
          });
          
          if (suggestions.length >= maxSuggestions) {
            break;
          }
        }
      }
      
      return suggestions;
    } catch (error) {
      console.error('Error suggesting alternative times:', error);
      throw error;
    }
  }
}

module.exports = BookingService;
