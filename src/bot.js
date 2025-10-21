require('dotenv').config();
const { BotFrameworkAdapter, MemoryStorage, ConversationState, UserState, TurnContext } = require('botbuilder');
const restify = require('restify');
const { v4: uuidv4 } = require('uuid');
const moment = require('moment');

// Import our custom modules
const { RoomManager } = require('./data/rooms');
const JsonDatabase = require('./database/jsonDatabase');
const IntentParser = require('./nlp/intentParser');
const BookingService = require('./services/bookingService');
const CalendarService = require('./services/calendarService');
const VoiceService = require('./services/voiceService');

// Create server
const server = restify.createServer();
server.use(restify.plugins.bodyParser());

// Create adapter
const adapter = new BotFrameworkAdapter({
  appId: process.env.MICROSOFT_APP_ID,
  appPassword: process.env.MICROSOFT_APP_PASSWORD
});

// Add error handling
adapter.onTurnError = async (context, error) => {
  console.error(`\n [onTurnError] unhandled error: ${error}`);
  
  await context.sendTraceActivity(
    'OnTurnError Trace',
    `${error}`,
    'https://www.botframework.com/schemas/error',
    'TurnError'
  );

  await context.sendActivity('Sorry, I encountered an error. Please try again.');
};

// Create storage and state
const memoryStorage = new MemoryStorage();
const conversationState = new ConversationState(memoryStorage);
const userState = new UserState(memoryStorage);

// Initialize services
const roomManager = new RoomManager();
const database = new JsonDatabase();
const intentParser = new IntentParser();
const bookingService = new BookingService(database, roomManager);
const calendarService = new CalendarService();
const voiceService = new VoiceService();

// Create bot
class MeetingRoomBot {
  constructor(conversationState, userState) {
    this.conversationState = conversationState;
    this.userState = userState;
    this.conversationDataAccessor = conversationState.createProperty('ConversationData');
    this.userProfileAccessor = userState.createProperty('UserProfile');
  }

  async onTurn(turnContext) {
    const conversationData = await this.conversationDataAccessor.get(turnContext, () => ({}));
    const userProfile = await this.userProfileAccessor.get(turnContext, () => ({}));

    // Get user info
    const userId = turnContext.activity.from.id;
    const userName = turnContext.activity.from.name || 'User';

    // Update user profile
    if (!userProfile.userId) {
      userProfile.userId = userId;
      userProfile.userName = userName;
    }

    // Process the message
    await this.processMessage(turnContext, conversationData, userProfile);
  }

  async processMessage(turnContext, conversationData, userProfile) {
    let text = turnContext.activity.text;
    let isVoiceInput = false;

    // Check if this is a voice message
    if (!text && turnContext.activity.attachments && turnContext.activity.attachments.length > 0) {
      const voiceAttachment = turnContext.activity.attachments.find(attachment => 
        attachment.contentType && attachment.contentType.startsWith('audio/')
      );

      if (voiceAttachment && voiceService.isVoiceEnabled()) {
        try {
          console.log('Processing voice input...');
          const voiceResult = await voiceService.processVoiceMessage(turnContext.activity);
          
          if (voiceResult.success) {
            text = voiceResult.text;
            isVoiceInput = true;
            console.log('Voice input converted to text:', text);
            
            // Send acknowledgment that voice was received
            await turnContext.sendActivity('🎤 I heard your voice message. Let me help you with that!');
          } else {
            await turnContext.sendActivity('Sorry, I couldn\'t understand your voice message. Please try typing your request or speak more clearly.');
            return;
          }
        } catch (error) {
          console.error('Error processing voice input:', error);
          await turnContext.sendActivity('Sorry, I had trouble processing your voice message. Please try typing your request instead.');
          return;
        }
      }
    }

    if (!text) {
      const helpMessage = 'I can help you book meeting rooms! You can:\n\n' +
        '💬 **Type your request** (e.g., "book a room for tomorrow at 2pm")\n' +
        '🎤 **Send a voice message** (if voice features are enabled)\n\n' +
        'Just tell me what you need!';
      await turnContext.sendActivity(helpMessage);
      return;
    }

    // Parse user input
    const parsedInput = intentParser.parseUserInput(text);
    console.log('Parsed input:', parsedInput);

    // Handle different intents
    switch (parsedInput.intent) {
      case 'greeting':
        await this.handleGreeting(turnContext, conversationData, isVoiceInput);
        break;
      
      case 'bookRoom':
        await this.handleBookRoom(turnContext, conversationData, userProfile, parsedInput, isVoiceInput);
        break;
      
      case 'checkAvailability':
        await this.handleCheckAvailability(turnContext, conversationData, parsedInput, isVoiceInput);
        break;
      
      case 'modifyBooking':
        await this.handleModifyBooking(turnContext, conversationData, userProfile, parsedInput, isVoiceInput);
        break;
      
      case 'cancelBooking':
        await this.handleCancelBooking(turnContext, conversationData, userProfile, parsedInput, isVoiceInput);
        break;
      
      case 'viewBookings':
        await this.handleViewBookings(turnContext, conversationData, userProfile, isVoiceInput);
        break;
      
      case 'help':
        await this.handleHelp(turnContext, isVoiceInput);
        break;
      
      default:
        await this.handleUnknown(turnContext, conversationData, isVoiceInput);
        break;
    }
  }

  async handleGreeting(turnContext, conversationData, isVoiceInput = false) {
    const greetings = [
      "Hello! I'm your Meeting Room Assistant. I can help you book meeting rooms in our Bangalore campus.",
      "Hi there! I'm here to help you with meeting room bookings. What can I do for you?",
      "Welcome! I can assist you with booking meeting rooms, checking availability, and managing your reservations."
    ];
    
    const randomGreeting = greetings[Math.floor(Math.random() * greetings.length)];
    
    if (isVoiceInput && voiceService.isVoiceEnabled()) {
      const voiceResponse = await voiceService.createVoiceResponse(randomGreeting);
      await turnContext.sendActivity(voiceResponse);
    } else {
      await turnContext.sendActivity(randomGreeting);
    }
    
    // Reset conversation data
    conversationData.bookingInProgress = false;
    conversationData.bookingData = {};
  }

  async handleBookRoom(turnContext, conversationData, userProfile, parsedInput, isVoiceInput = false) {
    // Start or continue booking process
    conversationData.bookingInProgress = true;
    
    // Merge new entities with existing booking data
    conversationData.bookingData = {
      ...conversationData.bookingData,
      ...parsedInput.entities
    };

    // Validate what we have so far
    const validation = intentParser.validateBookingRequest(conversationData.bookingData);
    
    if (!validation.isValid) {
      await this.askForMissingInformation(turnContext, validation.missingFields, conversationData, isVoiceInput);
    } else {
      await this.findAvailableRooms(turnContext, conversationData, userProfile, isVoiceInput);
    }
  }

  async askForMissingInformation(turnContext, missingFields, conversationData, isVoiceInput = false) {
    const questions = {
      date: "What date would you like to book the room for? (e.g., tomorrow, Monday, or specific date)",
      time: "What time would you like to start the meeting? (e.g., 2pm, 14:00, afternoon)",
      attendees: "How many people will be attending the meeting?"
    };

    const missingField = missingFields[0];
    const question = questions[missingField];
    
    if (question) {
      if (isVoiceInput && voiceService.isVoiceEnabled()) {
        const voiceResponse = await voiceService.createVoiceResponse(question);
        await turnContext.sendActivity(voiceResponse);
      } else {
        await turnContext.sendActivity(question);
      }
    } else {
      const message = "I need more information to help you book a room. Please provide the missing details.";
      if (isVoiceInput && voiceService.isVoiceEnabled()) {
        const voiceResponse = await voiceService.createVoiceResponse(message);
        await turnContext.sendActivity(voiceResponse);
      } else {
        await turnContext.sendActivity(message);
      }
    }
  }

  // Helper method to send voice or text response
  async sendResponse(turnContext, message, isVoiceInput = false) {
    if (isVoiceInput && voiceService.isVoiceEnabled()) {
      const voiceResponse = await voiceService.createVoiceResponse(message);
      await turnContext.sendActivity(voiceResponse);
    } else {
      await turnContext.sendActivity(message);
    }
  }

  async findAvailableRooms(turnContext, conversationData, userProfile, isVoiceInput = false) {
    try {
      const { date, time, attendees, building, floor, roomType } = conversationData.bookingData;
      
      // Calculate end time (default 1 hour if not specified)
      const duration = conversationData.bookingData.duration || 60;
      const startTime = moment(`${date} ${time}`, 'YYYY-MM-DD HH:mm');
      const endTime = startTime.clone().add(duration, 'minutes');

      // Find available rooms
      const availableRooms = await bookingService.findAvailableRooms({
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        minCapacity: attendees,
        building,
        floor,
        roomType
      });

      if (availableRooms.length === 0) {
        await this.sendResponse(turnContext, "Sorry, no rooms are available for your requested time slot. Would you like to try a different time or date?", isVoiceInput);
        return;
      }

      // Show available rooms
      let message = `I found ${availableRooms.length} available room(s) for ${startTime.format('MMMM Do, YYYY')} at ${startTime.format('h:mm A')}:\n\n`;
      
      availableRooms.slice(0, 5).forEach((room, index) => {
        message += `${index + 1}. **${room.fullName}**\n`;
        message += `   📍 ${room.location}\n`;
        message += `   👥 Capacity: ${room.capacity} people\n`;
        message += `   🏢 Type: ${room.type}\n\n`;
      });

      if (availableRooms.length > 5) {
        message += `... and ${availableRooms.length - 5} more rooms available.\n\n`;
      }

      message += "Please reply with the number of the room you'd like to book, or say 'show more' to see additional options.";

      await this.sendResponse(turnContext, message, isVoiceInput);
      
      // Store available rooms for selection
      conversationData.availableRooms = availableRooms;
      conversationData.bookingData.startTime = startTime.toISOString();
      conversationData.bookingData.endTime = endTime.toISOString();

    } catch (error) {
      console.error('Error finding available rooms:', error);
      await turnContext.sendActivity("Sorry, I encountered an error while searching for rooms. Please try again.");
    }
  }

  async handleCheckAvailability(turnContext, conversationData, parsedInput, isVoiceInput = false) {
    // Implementation for checking room availability
    await this.sendResponse(turnContext, "I can help you check room availability. What specific information are you looking for?", isVoiceInput);
  }

  async handleModifyBooking(turnContext, conversationData, userProfile, parsedInput, isVoiceInput = false) {
    // Get user's bookings
    const bookings = await bookingService.getUserBookings(userProfile.userId);
    
    if (bookings.length === 0) {
      await this.sendResponse(turnContext, "You don't have any active bookings to modify.", isVoiceInput);
      return;
    }

    let message = "Here are your current bookings:\n\n";
    bookings.forEach((booking, index) => {
      const startTime = moment(booking.start_time);
      message += `${index + 1}. **${booking.room_name}**\n`;
      message += `   📅 ${startTime.format('MMMM Do, YYYY')}\n`;
      message += `   🕐 ${startTime.format('h:mm A')} - ${moment(booking.end_time).format('h:mm A')}\n`;
      message += `   📍 ${booking.building} - ${booking.floor}\n\n`;
    });

    message += "Please reply with the number of the booking you'd like to modify.";
    await this.sendResponse(turnContext, message, isVoiceInput);
    
    conversationData.modifyMode = true;
    conversationData.userBookings = bookings;
  }

  async handleCancelBooking(turnContext, conversationData, userProfile, parsedInput, isVoiceInput = false) {
    // Similar to modify, but for cancellation
    const bookings = await bookingService.getUserBookings(userProfile.userId);
    
    if (bookings.length === 0) {
      await this.sendResponse(turnContext, "You don't have any active bookings to cancel.", isVoiceInput);
      return;
    }

    let message = "Here are your current bookings:\n\n";
    bookings.forEach((booking, index) => {
      const startTime = moment(booking.start_time);
      message += `${index + 1}. **${booking.room_name}**\n`;
      message += `   📅 ${startTime.format('MMMM Do, YYYY')}\n`;
      message += `   🕐 ${startTime.format('h:mm A')} - ${moment(booking.end_time).format('h:mm A')}\n\n`;
    });

    message += "Please reply with the number of the booking you'd like to cancel.";
    await this.sendResponse(turnContext, message, isVoiceInput);
    
    conversationData.cancelMode = true;
    conversationData.userBookings = bookings;
  }

  async handleViewBookings(turnContext, conversationData, userProfile, isVoiceInput = false) {
    const bookings = await bookingService.getUserBookings(userProfile.userId);
    
    if (bookings.length === 0) {
      await this.sendResponse(turnContext, "You don't have any bookings yet. Would you like to book a meeting room?", isVoiceInput);
      return;
    }

    let message = "Here are your current bookings:\n\n";
    bookings.forEach((booking, index) => {
      const startTime = moment(booking.start_time);
      message += `**${booking.room_name}**\n`;
      message += `📅 ${startTime.format('MMMM Do, YYYY')}\n`;
      message += `🕐 ${startTime.format('h:mm A')} - ${moment(booking.end_time).format('h:mm A')}\n`;
      message += `📍 ${booking.building} - ${booking.floor}\n`;
      message += `👥 ${booking.attendees} attendees\n`;
      if (booking.purpose) message += `📝 ${booking.purpose}\n`;
      message += `\n`;
    });

    await this.sendResponse(turnContext, message, isVoiceInput);
  }

  async handleHelp(turnContext, isVoiceInput = false) {
    const helpMessage = `
**Meeting Room Assistant Help**

I can help you with the following:

🏢 **Book a Room**
- "I want to book a meeting room for tomorrow at 2pm for 5 people"
- "Book a conference room for Monday morning"

📅 **Check Availability**
- "What rooms are available tomorrow afternoon?"
- "Show me available conference rooms"

✏️ **Modify Bookings**
- "I want to modify my booking"
- "Change my meeting time"

❌ **Cancel Bookings**
- "Cancel my booking"
- "I need to cancel my meeting"

📋 **View Bookings**
- "Show my bookings"
- "What meetings do I have?"

🎤 **Voice Features**
- Send voice messages for hands-free interaction
- Get voice responses for better accessibility

**Available Buildings:**
- AP IND BAN Ecoworld 6B
- AP IND BAN Ecoworld 7
- AP IND BAN Ecoworld 8A

**Room Types:**
- Conference Rooms
- Presentation Rooms
- Training Rooms
- Video Conference Rooms

Just start by saying "hi" or tell me what you need!
    `;
    
    await this.sendResponse(turnContext, helpMessage, isVoiceInput);
  }

  async handleUnknown(turnContext, conversationData, isVoiceInput = false) {
    const text = turnContext.activity.text.toLowerCase().trim();
    
    // Check if we're in the middle of a booking process
    if (conversationData.bookingInProgress) {
      // Check if user is selecting a room
      if (conversationData.availableRooms && /^\d+$/.test(text)) {
        const roomIndex = parseInt(text) - 1;
        if (roomIndex >= 0 && roomIndex < conversationData.availableRooms.length) {
          await this.confirmRoomSelection(turnContext, conversationData, roomIndex);
          return;
        }
      }
      
      // Check if user wants to see more rooms
      if (text.includes('show more') || text.includes('more rooms')) {
        await this.showMoreRooms(turnContext, conversationData);
        return;
      }
      
      // Try to parse the input as additional booking information
      const parsedInput = intentParser.parseUserInput(turnContext.activity.text);
      conversationData.bookingData = {
        ...conversationData.bookingData,
        ...parsedInput.entities
      };

      // Check if we have enough information now
      const validation = intentParser.validateBookingRequest(conversationData.bookingData);
      
      if (validation.isValid) {
        await this.findAvailableRooms(turnContext, conversationData, { userId: 'temp' });
      } else {
        await this.askForMissingInformation(turnContext, validation.missingFields, conversationData);
      }
    } 
    // Check if user is in modify mode
    else if (conversationData.modifyMode && /^\d+$/.test(text)) {
      const bookingIndex = parseInt(text) - 1;
      if (bookingIndex >= 0 && bookingIndex < conversationData.userBookings.length) {
        await this.startModifyBooking(turnContext, conversationData, bookingIndex);
        return;
      }
    }
    // Check if user is in cancel mode
    else if (conversationData.cancelMode && /^\d+$/.test(text)) {
      const bookingIndex = parseInt(text) - 1;
      if (bookingIndex >= 0 && bookingIndex < conversationData.userBookings.length) {
        await this.confirmCancelBooking(turnContext, conversationData, bookingIndex);
        return;
      }
    }
    // Check if user is confirming cancellation
    else if (conversationData.pendingCancellation) {
      if (text === 'yes' || text === 'y' || text === 'confirm') {
        await this.executeCancellation(turnContext, conversationData);
        return;
      } else if (text === 'no' || text === 'n' || text === 'cancel') {
        await turnContext.sendActivity("Cancellation cancelled. Your booking remains active.");
        conversationData.pendingCancellation = null;
        return;
      }
    }
    // Check if user is in modify mode and selecting what to change
    else if (conversationData.selectedBooking && /^\d+$/.test(text)) {
      const option = parseInt(text);
      if (option >= 1 && option <= 5) {
        await this.handleModifyOption(turnContext, conversationData, option);
        return;
      }
    }
    else {
      await this.sendResponse(turnContext, "I'm not sure what you're looking for. Type 'help' to see what I can do, or tell me you want to book a meeting room!", isVoiceInput);
    }
  }

  async confirmRoomSelection(turnContext, conversationData, roomIndex) {
    const selectedRoom = conversationData.availableRooms[roomIndex];
    const userProfile = await this.userProfileAccessor.get(turnContext, () => ({}));
    
    try {
      // Create the booking
      const booking = await bookingService.createBooking({
        userId: userProfile.userId,
        userName: userProfile.userName,
        roomId: selectedRoom.id,
        roomName: selectedRoom.fullName,
        building: selectedRoom.building,
        floor: selectedRoom.floor,
        startTime: conversationData.bookingData.startTime,
        endTime: conversationData.bookingData.endTime,
        duration: conversationData.bookingData.duration || 60,
        attendees: conversationData.bookingData.attendees,
        purpose: conversationData.bookingData.purpose || ''
      });

      // Generate calendar links
      const calendarLinks = calendarService.generateCalendarLinks({
        id: booking.id,
        roomName: selectedRoom.fullName,
        building: selectedRoom.building,
        floor: selectedRoom.floor,
        startTime: conversationData.bookingData.startTime,
        endTime: conversationData.bookingData.endTime
      });

      // Send confirmation message
      const confirmationMessage = calendarService.formatBookingConfirmation({
        id: booking.id,
        roomName: selectedRoom.fullName,
        building: selectedRoom.building,
        floor: selectedRoom.floor,
        startTime: conversationData.bookingData.startTime,
        endTime: conversationData.bookingData.endTime,
        attendees: conversationData.bookingData.attendees,
        purpose: conversationData.bookingData.purpose || ''
      });

      await turnContext.sendActivity(confirmationMessage);
      
      // Reset conversation data
      conversationData.bookingInProgress = false;
      conversationData.bookingData = {};
      conversationData.availableRooms = [];
      
    } catch (error) {
      console.error('Error creating booking:', error);
      await turnContext.sendActivity("Sorry, I encountered an error while creating your booking. Please try again.");
    }
  }

  async showMoreRooms(turnContext, conversationData) {
    const startIndex = conversationData.availableRooms.length;
    const moreRooms = conversationData.availableRooms.slice(startIndex, startIndex + 5);
    
    if (moreRooms.length === 0) {
      await turnContext.sendActivity("No more rooms available. Please select from the previous options or try a different time.");
      return;
    }

    let message = `Here are more available rooms:\n\n`;
    
    moreRooms.forEach((room, index) => {
      const roomNumber = startIndex + index + 1;
      message += `${roomNumber}. **${room.fullName}**\n`;
      message += `   📍 ${room.location}\n`;
      message += `   👥 Capacity: ${room.capacity} people\n`;
      message += `   🏢 Type: ${room.type}\n\n`;
    });

    message += "Please reply with the number of the room you'd like to book.";
    await turnContext.sendActivity(message);
  }

  async startModifyBooking(turnContext, conversationData, bookingIndex) {
    const booking = conversationData.userBookings[bookingIndex];
    conversationData.selectedBooking = booking;
    conversationData.modifyMode = false;
    
    let message = `**Modifying Booking:** ${booking.room_name}\n\n`;
    message += `What would you like to change?\n\n`;
    message += `1. **Time** - Change the date or time\n`;
    message += `2. **Duration** - Change how long the meeting lasts\n`;
    message += `3. **Room** - Change to a different room\n`;
    message += `4. **Attendees** - Change the number of people\n`;
    message += `5. **Purpose** - Update the meeting purpose\n\n`;
    message += `Please reply with the number of what you'd like to change.`;

    await turnContext.sendActivity(message);
  }

  async confirmCancelBooking(turnContext, conversationData, bookingIndex) {
    const booking = conversationData.userBookings[bookingIndex];
    
    let message = `**Cancel Booking Confirmation**\n\n`;
    message += `Are you sure you want to cancel this booking?\n\n`;
    message += `📅 **Date:** ${moment(booking.start_time).format('MMMM Do, YYYY')}\n`;
    message += `🕐 **Time:** ${moment(booking.start_time).format('h:mm A')} - ${moment(booking.end_time).format('h:mm A')}\n`;
    message += `🏢 **Room:** ${booking.room_name}\n`;
    message += `📍 **Location:** ${booking.building} - ${booking.floor}\n\n`;
    message += `Reply **'yes'** to confirm cancellation, or **'no'** to keep the booking.`;

    await turnContext.sendActivity(message);
    conversationData.pendingCancellation = booking;
    conversationData.cancelMode = false;
  }

  async executeCancellation(turnContext, conversationData) {
    const booking = conversationData.pendingCancellation;
    
    try {
      await bookingService.cancelBooking(booking.id);
      
      const cancellationMessage = calendarService.formatCancellationConfirmation({
        id: booking.id,
        roomName: booking.room_name,
        building: booking.building,
        floor: booking.floor,
        startTime: booking.start_time
      });
      
      await turnContext.sendActivity(cancellationMessage);
      
      // Reset conversation data
      conversationData.pendingCancellation = null;
      conversationData.userBookings = [];
      
    } catch (error) {
      console.error('Error cancelling booking:', error);
      await turnContext.sendActivity("Sorry, I encountered an error while cancelling your booking. Please try again.");
    }
  }

  async handleModifyOption(turnContext, conversationData, option) {
    const booking = conversationData.selectedBooking;
    
    switch (option) {
      case 1: // Time
        await turnContext.sendActivity(`What new date and time would you like for your meeting in ${booking.room_name}? (e.g., "tomorrow at 3pm" or "Monday morning")`);
        conversationData.modifyingTime = true;
        break;
        
      case 2: // Duration
        await turnContext.sendActivity(`What new duration would you like for your meeting? (e.g., "2 hours" or "90 minutes")`);
        conversationData.modifyingDuration = true;
        break;
        
      case 3: // Room
        await turnContext.sendActivity(`I'll help you find a different room. What are your preferences for the new room? (building, floor, room type, capacity)`);
        conversationData.modifyingRoom = true;
        break;
        
      case 4: // Attendees
        await turnContext.sendActivity(`How many people will be attending the meeting?`);
        conversationData.modifyingAttendees = true;
        break;
        
      case 5: // Purpose
        await turnContext.sendActivity(`What's the new purpose of the meeting?`);
        conversationData.modifyingPurpose = true;
        break;
    }
  }
}

// Create bot instance
const bot = new MeetingRoomBot(conversationState, userState);

// Listen for incoming requests
server.post('/api/messages', async (req, res) => {
  adapter.processActivity(req, res, async (context) => {
    await bot.onTurn(context);
  });
});

// Start server
const PORT = process.env.PORT || 3978;
server.listen(PORT, () => {
  console.log(`\n${server.name} listening to ${server.url}`);
  console.log('\nGet Bot Framework Emulator: https://aka.ms/botframework-emulator');
  console.log('\nTo talk to your bot, open the emulator select "Open Bot"');
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  database.close();
  process.exit(0);
});

module.exports = { MeetingRoomBot, bot };
