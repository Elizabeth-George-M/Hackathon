const natural = require('natural');
const moment = require('moment');

class IntentParser {
  constructor() {
    this.tokenizer = new natural.WordTokenizer();
    this.stemmer = natural.PorterStemmer;
    
    // Intent patterns
    this.intentPatterns = {
      greeting: [
        'hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening',
        'greetings', 'howdy', 'whats up', 'sup'
      ],
      bookRoom: [
        'book', 'reserve', 'schedule', 'arrange', 'meeting room', 'conference room',
        'presentation room', 'training room', 'video conference', 'room booking'
      ],
      checkAvailability: [
        'available', 'availability', 'free', 'open', 'check', 'show me',
        'what rooms', 'which rooms', 'room status'
      ],
      modifyBooking: [
        'modify', 'change', 'update', 'reschedule', 'move', 'edit booking'
      ],
      cancelBooking: [
        'cancel', 'delete', 'remove', 'unbook', 'free up'
      ],
      viewBookings: [
        'my bookings', 'my meetings', 'show bookings', 'list bookings',
        'what did i book', 'my schedule'
      ],
      help: [
        'help', 'assist', 'support', 'how to', 'what can you do', 'commands'
      ]
    };

    // Entity patterns
    this.entityPatterns = {
      time: [
        /\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/gi,
        /\b(\d{1,2})\s*(am|pm)\b/gi,
        /\b(morning|afternoon|evening|night)\b/gi,
        /\b(dawn|dusk|noon|midnight)\b/gi
      ],
      date: [
        /\b(today|tomorrow|yesterday)\b/gi,
        /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi,
        /\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/gi,
        /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/gi,
        /\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/gi
      ],
      duration: [
        /\b(\d+)\s*(hour|hr|hours|hrs|minute|min|minutes|mins)\b/gi,
        /\b(\d+)\s*(h|m)\b/gi
      ],
      number: [
        /\b(\d+)\s*(people|person|attendees|members|participants)\b/gi,
        /\bfor\s+(\d+)\b/gi
      ],
      building: [
        /\b(ecoworld|6b|7|8a)\b/gi,
        /\b(building|floor)\b/gi
      ],
      roomType: [
        /\b(conference|presentation|training|video|conf|meeting)\s*room\b/gi,
        /\b(conference|presentation|training|video|meeting)\b/gi
      ]
    };
  }

  parseIntent(text) {
    const normalizedText = text.toLowerCase().trim();
    const tokens = this.tokenizer.tokenize(normalizedText);
    
    let bestIntent = 'unknown';
    let bestScore = 0;

    for (const [intent, patterns] of Object.entries(this.intentPatterns)) {
      let score = 0;
      
      for (const pattern of patterns) {
        if (normalizedText.includes(pattern)) {
          score += 1;
        }
        
        // Check for stemmed matches
        const stemmedPattern = this.stemmer.stem(pattern);
        const stemmedTokens = tokens.map(token => this.stemmer.stem(token));
        
        if (stemmedTokens.includes(stemmedPattern)) {
          score += 0.5;
        }
      }
      
      if (score > bestScore) {
        bestScore = score;
        bestIntent = intent;
      }
    }

    return {
      intent: bestIntent,
      confidence: bestScore / Math.max(1, Object.keys(this.intentPatterns[bestIntent] || {}).length)
    };
  }

  extractEntities(text) {
    const entities = {
      time: null,
      date: null,
      duration: null,
      attendees: null,
      building: null,
      floor: null,
      roomType: null,
      roomName: null
    };

    // Extract time
    for (const pattern of this.entityPatterns.time) {
      const match = text.match(pattern);
      if (match) {
        entities.time = this.parseTime(match[0]);
        break;
      }
    }

    // Extract date
    for (const pattern of this.entityPatterns.date) {
      const match = text.match(pattern);
      if (match) {
        entities.date = this.parseDate(match[0]);
        break;
      }
    }

    // Extract duration
    for (const pattern of this.entityPatterns.duration) {
      const match = text.match(pattern);
      if (match) {
        entities.duration = this.parseDuration(match[0]);
        break;
      }
    }

    // Extract number of attendees
    for (const pattern of this.entityPatterns.number) {
      const match = text.match(pattern);
      if (match) {
        entities.attendees = parseInt(match[1]);
        break;
      }
    }

    // Extract building
    for (const pattern of this.entityPatterns.building) {
      const match = text.match(pattern);
      if (match) {
        entities.building = this.parseBuilding(match[0]);
        break;
      }
    }

    // Extract room type
    for (const pattern of this.entityPatterns.roomType) {
      const match = text.match(pattern);
      if (match) {
        entities.roomType = this.parseRoomType(match[0]);
        break;
      }
    }

    return entities;
  }

  parseTime(timeStr) {
    const normalized = timeStr.toLowerCase().trim();
    
    // Handle relative times
    if (normalized.includes('morning')) return '09:00';
    if (normalized.includes('afternoon')) return '14:00';
    if (normalized.includes('evening')) return '18:00';
    if (normalized.includes('night')) return '20:00';
    if (normalized.includes('noon')) return '12:00';
    if (normalized.includes('midnight')) return '00:00';

    // Handle specific times
    const timeMatch = normalized.match(/(\d{1,2}):?(\d{2})?\s*(am|pm)?/);
    if (timeMatch) {
      let hours = parseInt(timeMatch[1]);
      const minutes = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
      const period = timeMatch[3];

      if (period === 'pm' && hours !== 12) hours += 12;
      if (period === 'am' && hours === 12) hours = 0;

      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    }

    return null;
  }

  parseDate(dateStr) {
    const normalized = dateStr.toLowerCase().trim();
    const now = moment();

    if (normalized === 'today') return now.format('YYYY-MM-DD');
    if (normalized === 'tomorrow') return now.add(1, 'day').format('YYYY-MM-DD');
    if (normalized === 'yesterday') return now.subtract(1, 'day').format('YYYY-MM-DD');

    // Handle day names
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayIndex = dayNames.indexOf(normalized);
    if (dayIndex !== -1) {
      const targetDay = now.clone().day(dayIndex);
      if (targetDay.isBefore(now)) {
        targetDay.add(1, 'week');
      }
      return targetDay.format('YYYY-MM-DD');
    }

    // Handle specific dates
    const dateMatch = normalized.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
    if (dateMatch) {
      let year = parseInt(dateMatch[3]);
      if (year < 100) year += 2000;
      return `${year}-${dateMatch[2].padStart(2, '0')}-${dateMatch[1].padStart(2, '0')}`;
    }

    return null;
  }

  parseDuration(durationStr) {
    const normalized = durationStr.toLowerCase().trim();
    const durationMatch = normalized.match(/(\d+)\s*(hour|hr|hours|hrs|minute|min|minutes|mins|h|m)/);
    
    if (durationMatch) {
      const value = parseInt(durationMatch[1]);
      const unit = durationMatch[2];
      
      if (unit.includes('h') || unit.includes('hour')) {
        return value * 60; // Convert to minutes
      } else if (unit.includes('m') || unit.includes('min')) {
        return value;
      }
    }

    return null;
  }

  parseBuilding(buildingStr) {
    const normalized = buildingStr.toLowerCase().trim();
    
    if (normalized.includes('6b')) return 'AP IND BAN Ecoworld 6B';
    if (normalized.includes('7')) return 'AP IND BAN Ecoworld 7';
    if (normalized.includes('8a')) return 'AP IND BAN Ecoworld 8A';
    
    return null;
  }

  parseRoomType(roomTypeStr) {
    const normalized = roomTypeStr.toLowerCase().trim();
    
    if (normalized.includes('conference')) return 'Conference Room';
    if (normalized.includes('presentation')) return 'Presentation Room';
    if (normalized.includes('training')) return 'Training Room';
    if (normalized.includes('video') || normalized.includes('conf')) return 'Video-Conf. Room';
    
    return null;
  }

  parseUserInput(text) {
    const intent = this.parseIntent(text);
    const entities = this.extractEntities(text);
    
    return {
      intent: intent.intent,
      confidence: intent.confidence,
      entities: entities,
      originalText: text
    };
  }

  // Helper method to check if all required entities are present
  validateBookingRequest(entities) {
    const required = ['date', 'time', 'attendees'];
    const missing = required.filter(field => !entities[field]);
    
    return {
      isValid: missing.length === 0,
      missingFields: missing
    };
  }
}

module.exports = IntentParser;
