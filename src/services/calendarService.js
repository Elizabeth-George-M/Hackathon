const moment = require('moment');

class CalendarService {
  constructor() {
    this.calendarApiKey = process.env.CALENDAR_API_KEY;
    this.calendarApiUrl = process.env.CALENDAR_API_URL;
  }

  // Generate calendar links for different calendar applications
  generateCalendarLinks(bookingData) {
    const startTime = moment(bookingData.startTime);
    const endTime = moment(bookingData.endTime);
    
    // Format times for calendar URLs
    const startTimeFormatted = startTime.format('YYYYMMDDTHHmmss');
    const endTimeFormatted = endTime.format('YYYYMMDDTHHmmss');
    const dateFormatted = startTime.format('YYYY-MM-DD');
    
    const title = `Meeting - ${bookingData.roomName}`;
    const description = `Meeting in ${bookingData.roomName} at ${bookingData.building} - ${bookingData.floor}`;
    const location = `${bookingData.building}, ${bookingData.floor}, ${bookingData.roomName}`;

    const calendarLinks = {
      google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${startTimeFormatted}/${endTimeFormatted}&details=${encodeURIComponent(description)}&location=${encodeURIComponent(location)}`,
      
      outlook: `https://outlook.live.com/calendar/0/deeplink/compose?subject=${encodeURIComponent(title)}&startdt=${startTime.toISOString()}&enddt=${endTime.toISOString()}&body=${encodeURIComponent(description)}&location=${encodeURIComponent(location)}`,
      
      yahoo: `https://calendar.yahoo.com/?v=60&view=d&type=20&title=${encodeURIComponent(title)}&st=${startTimeFormatted}&et=${endTimeFormatted}&desc=${encodeURIComponent(description)}&in_loc=${encodeURIComponent(location)}`,
      
      ics: this.generateICSFile(bookingData)
    };

    return calendarLinks;
  }

  // Generate ICS file content for download
  generateICSFile(bookingData) {
    const startTime = moment(bookingData.startTime);
    const endTime = moment(bookingData.endTime);
    
    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Meeting Room Bot//EN',
      'BEGIN:VEVENT',
      `UID:${bookingData.id}@meetingroombot.com`,
      `DTSTART:${startTime.format('YYYYMMDDTHHmmss')}Z`,
      `DTEND:${endTime.format('YYYYMMDDTHHmmss')}Z`,
      `SUMMARY:Meeting - ${bookingData.roomName}`,
      `DESCRIPTION:Meeting in ${bookingData.roomName} at ${bookingData.building} - ${bookingData.floor}`,
      `LOCATION:${bookingData.building}, ${bookingData.floor}, ${bookingData.roomName}`,
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'TRIGGER:-PT15M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Reminder: Meeting starting in 15 minutes',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    return icsContent;
  }

  // Create calendar event (if API integration is available)
  async createCalendarEvent(bookingData) {
    try {
      if (!this.calendarApiKey || !this.calendarApiUrl) {
        console.log('Calendar API not configured, returning calendar links only');
        return this.generateCalendarLinks(bookingData);
      }

      // This would integrate with Microsoft Graph API or Google Calendar API
      // For now, we'll return the calendar links
      return this.generateCalendarLinks(bookingData);
    } catch (error) {
      console.error('Error creating calendar event:', error);
      // Fallback to calendar links
      return this.generateCalendarLinks(bookingData);
    }
  }

  // Update calendar event
  async updateCalendarEvent(bookingId, updates) {
    try {
      if (!this.calendarApiKey || !this.calendarApiUrl) {
        console.log('Calendar API not configured');
        return { success: false, message: 'Calendar API not configured' };
      }

      // This would update the event in the calendar system
      // For now, we'll return a success message
      return { success: true, message: 'Calendar event updated' };
    } catch (error) {
      console.error('Error updating calendar event:', error);
      throw error;
    }
  }

  // Delete calendar event
  async deleteCalendarEvent(bookingId) {
    try {
      if (!this.calendarApiKey || !this.calendarApiUrl) {
        console.log('Calendar API not configured');
        return { success: false, message: 'Calendar API not configured' };
      }

      // This would delete the event from the calendar system
      // For now, we'll return a success message
      return { success: true, message: 'Calendar event deleted' };
    } catch (error) {
      console.error('Error deleting calendar event:', error);
      throw error;
    }
  }

  // Format booking confirmation message with calendar links
  formatBookingConfirmation(bookingData) {
    const startTime = moment(bookingData.startTime);
    const endTime = moment(bookingData.endTime);
    
    let message = `✅ **Booking Confirmed!**\n\n`;
    message += `📅 **Date:** ${startTime.format('MMMM Do, YYYY')}\n`;
    message += `🕐 **Time:** ${startTime.format('h:mm A')} - ${endTime.format('h:mm A')}\n`;
    message += `🏢 **Room:** ${bookingData.roomName}\n`;
    message += `📍 **Location:** ${bookingData.building} - ${bookingData.floor}\n`;
    message += `👥 **Attendees:** ${bookingData.attendees}\n`;
    if (bookingData.purpose) message += `📝 **Purpose:** ${bookingData.purpose}\n`;
    message += `🆔 **Booking ID:** ${bookingData.id}\n\n`;
    
    message += `📅 **Add to Calendar:**\n`;
    message += `• [Google Calendar](${this.generateCalendarLinks(bookingData).google})\n`;
    message += `• [Outlook](${this.generateCalendarLinks(bookingData).outlook})\n`;
    message += `• [Yahoo Calendar](${this.generateCalendarLinks(bookingData).yahoo})\n\n`;
    
    message += `💡 **Need to make changes?** Just let me know and I can help you modify or cancel this booking.`;

    return message;
  }

  // Format booking modification confirmation
  formatModificationConfirmation(bookingData) {
    const startTime = moment(bookingData.startTime);
    const endTime = moment(bookingData.endTime);
    
    let message = `✅ **Booking Updated!**\n\n`;
    message += `📅 **Date:** ${startTime.format('MMMM Do, YYYY')}\n`;
    message += `🕐 **Time:** ${startTime.format('h:mm A')} - ${endTime.format('h:mm A')}\n`;
    message += `🏢 **Room:** ${bookingData.roomName}\n`;
    message += `📍 **Location:** ${bookingData.building} - ${bookingData.floor}\n`;
    message += `👥 **Attendees:** ${bookingData.attendees}\n`;
    if (bookingData.purpose) message += `📝 **Purpose:** ${bookingData.purpose}\n`;
    message += `🆔 **Booking ID:** ${bookingData.id}\n\n`;
    
    message += `📅 **Updated Calendar Links:**\n`;
    message += `• [Google Calendar](${this.generateCalendarLinks(bookingData).google})\n`;
    message += `• [Outlook](${this.generateCalendarLinks(bookingData).outlook})\n`;
    message += `• [Yahoo Calendar](${this.generateCalendarLinks(bookingData).yahoo})\n\n`;
    
    message += `💡 **Need more changes?** Just let me know!`;

    return message;
  }

  // Format cancellation confirmation
  formatCancellationConfirmation(bookingData) {
    const startTime = moment(bookingData.startTime);
    
    let message = `❌ **Booking Cancelled**\n\n`;
    message += `📅 **Date:** ${startTime.format('MMMM Do, YYYY')}\n`;
    message += `🏢 **Room:** ${bookingData.roomName}\n`;
    message += `📍 **Location:** ${bookingData.building} - ${bookingData.floor}\n`;
    message += `🆔 **Booking ID:** ${bookingData.id}\n\n`;
    
    message += `The room is now available for others to book. If you need to book a different time, just let me know!`;

    return message;
  }

  // Check for calendar conflicts (if API integration is available)
  async checkCalendarConflicts(userId, startTime, endTime) {
    try {
      if (!this.calendarApiKey || !this.calendarApiUrl) {
        console.log('Calendar API not configured, skipping calendar conflict check');
        return [];
      }

      // This would check the user's calendar for conflicts
      // For now, we'll return an empty array (no conflicts)
      return [];
    } catch (error) {
      console.error('Error checking calendar conflicts:', error);
      return [];
    }
  }

  // Send calendar reminder (if API integration is available)
  async sendCalendarReminder(bookingData, reminderMinutes = 15) {
    try {
      if (!this.calendarApiKey || !this.calendarApiUrl) {
        console.log('Calendar API not configured, skipping reminder');
        return { success: false, message: 'Calendar API not configured' };
      }

      // This would send a reminder to the user's calendar
      // For now, we'll return a success message
      return { success: true, message: 'Reminder set' };
    } catch (error) {
      console.error('Error sending calendar reminder:', error);
      throw error;
    }
  }
}

module.exports = CalendarService;
