# Microsoft Teams Meeting Room Booking Bot

A comprehensive Microsoft Teams bot for booking meeting rooms in the Bangalore campus. The bot provides natural language interaction for room booking, availability checking, and booking management.

## Features

- 🏢 **Room Booking**: Book meeting rooms with natural language
- 📅 **Calendar Integration**: Generate calendar links for bookings
- 🔍 **Availability Checking**: Check room availability in real-time
- ✏️ **Booking Management**: Modify and cancel existing bookings
- 🤖 **Natural Language Processing**: Understand user requests in plain English
- 🎤 **Voice Support**: Send voice messages and receive voice responses
- 📊 **Conflict Detection**: Prevent double bookings
- 🏗️ **Multi-Building Support**: Support for multiple buildings and floors

## Supported Buildings

- **AP IND BAN Ecoworld 6B** (Floors 2, 3, 4, 6)
- **AP IND BAN Ecoworld 7** (Floors 7, 8)
- **AP IND BAN Ecoworld 8A** (Floor 4)

## Room Types

- Conference Rooms
- Presentation Rooms
- Training Rooms
- Video Conference Rooms

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd teams-meeting-room-bot
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` with your configuration:
   ```env
   MICROSOFT_APP_ID=your_app_id_here
   MICROSOFT_APP_PASSWORD=your_app_password_here
   PORT=3978
   DATABASE_PATH=./data/bookings.db
   ```

4. **Create data directory**
   ```bash
   mkdir -p data
   ```

## Microsoft Teams Bot Setup

1. **Register your bot with Microsoft**
   - Go to [Azure Portal](https://portal.azure.com)
   - Create a new Bot Channels Registration
   - Note down the App ID and App Password

2. **Configure messaging endpoint**
   - Set the messaging endpoint to: `https://your-domain.com/api/messages`
   - Enable Microsoft Teams channel

3. **Configure Voice Features (Optional)**
   - Go to [Azure Speech Services](https://portal.azure.com/#create/Microsoft.CognitiveServicesSpeechServices)
   - Create a Speech Service resource
   - Copy the key and region to your `.env` file

4. **Deploy to your server**
   - Deploy the bot to a server with HTTPS
   - Update the messaging endpoint in Azure

## Usage Examples

### Booking a Room
```
User: "I want to book a meeting room for tomorrow at 2pm for 5 people"
Bot: "What date would you like to book the room for? (e.g., tomorrow, Monday, or specific date)"
```

### Checking Availability
```
User: "What rooms are available tomorrow afternoon?"
Bot: "I found 3 available room(s) for tomorrow at 2:00 PM..."
```

### Voice Interaction
```
User: [Sends voice message] "Book a room for tomorrow at 2pm for 5 people"
Bot: [Voice response] "I heard your voice message. Let me help you with that!"
```

### Modifying Bookings
```
User: "I want to modify my booking"
Bot: "Here are your current bookings: 1. Conference Room A..."
```

### Cancelling Bookings
```
User: "Cancel my booking"
Bot: "Here are your current bookings: 1. Conference Room A..."
```

## Bot Commands

- **Greeting**: "hi", "hello", "hey"
- **Book Room**: "book a room", "reserve meeting room", "schedule conference room"
- **Check Availability**: "what rooms are available", "show me free rooms"
- **View Bookings**: "my bookings", "show my meetings"
- **Modify Booking**: "modify my booking", "change my meeting"
- **Cancel Booking**: "cancel my booking", "delete my reservation"
- **Help**: "help", "what can you do"

## Natural Language Processing

The bot understands various ways of expressing:
- **Dates**: "tomorrow", "Monday", "next week", "December 15th"
- **Times**: "2pm", "14:00", "afternoon", "morning"
- **Duration**: "1 hour", "90 minutes", "2 hours"
- **Attendees**: "for 5 people", "5 attendees", "5 participants"
- **Buildings**: "6B", "Ecoworld 7", "Building 8A"
- **Room Types**: "conference room", "presentation room", "training room"

## Database Schema

The bot uses SQLite database with the following tables:

### Bookings Table
- `id`: Unique booking identifier
- `user_id`: User who made the booking
- `room_id`: Room identifier
- `start_time`: Meeting start time
- `end_time`: Meeting end time
- `attendees`: Number of attendees
- `status`: Booking status (confirmed, cancelled)

### User Preferences Table
- `user_id`: User identifier
- `preferred_building`: User's preferred building
- `preferred_room_type`: User's preferred room type
- `default_duration`: Default meeting duration

## API Endpoints

- `POST /api/messages`: Bot Framework endpoint for receiving messages

## Development

### Running Locally
```bash
npm run dev
```

### Testing
```bash
npm test
```

### Production
```bash
npm start
```

## Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `MICROSOFT_APP_ID` | Microsoft Bot App ID | Yes |
| `MICROSOFT_APP_PASSWORD` | Microsoft Bot App Password | Yes |
| `PORT` | Server port | No (default: 3978) |
| `DATABASE_PATH` | SQLite database path | No (default: ./data/bookings.db) |
| `CALENDAR_API_KEY` | Calendar API key (optional) | No |
| `CALENDAR_API_URL` | Calendar API URL (optional) | No |
| `SPEECH_KEY` | Microsoft Speech Service key (optional) | No |
| `SPEECH_REGION` | Speech service region (optional) | No |
| `SPEECH_LANGUAGE` | Speech recognition language (optional) | No |

## Deployment

### Using Docker
```bash
docker build -t meeting-room-bot .
docker run -p 3978:3978 --env-file .env meeting-room-bot
```

### Using PM2
```bash
npm install -g pm2
pm2 start src/bot.js --name meeting-room-bot
```

## Troubleshooting

### Common Issues

1. **Bot not responding**
   - Check if the messaging endpoint is correctly configured
   - Verify the App ID and App Password
   - Ensure the server is accessible via HTTPS

2. **Database errors**
   - Check if the data directory exists and is writable
   - Verify database permissions

3. **Room availability issues**
   - Check if room data is correctly loaded
   - Verify database connection

### Logs

The bot logs important events to the console. Check the logs for debugging information.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For support and questions, please contact the development team or create an issue in the repository.
