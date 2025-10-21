const { IntentParser } = require('../nlp/intentParser');
const { RoomManager } = require('../data/rooms');

describe('Meeting Room Bot Tests', () => {
  let intentParser;
  let roomManager;

  beforeEach(() => {
    intentParser = new IntentParser();
    roomManager = new RoomManager();
  });

  describe('Intent Parser', () => {
    test('should parse greeting intent', () => {
      const result = intentParser.parseIntent('hello there');
      expect(result.intent).toBe('greeting');
    });

    test('should parse book room intent', () => {
      const result = intentParser.parseIntent('I want to book a meeting room');
      expect(result.intent).toBe('bookRoom');
    });

    test('should extract time entities', () => {
      const result = intentParser.parseUserInput('book a room for tomorrow at 2pm');
      expect(result.entities.time).toBe('14:00');
      expect(result.entities.date).toBeTruthy();
    });

    test('should extract attendee count', () => {
      const result = intentParser.parseUserInput('book a room for 5 people');
      expect(result.entities.attendees).toBe(5);
    });

    test('should extract duration', () => {
      const result = intentParser.parseUserInput('book a room for 2 hours');
      expect(result.entities.duration).toBe(120);
    });
  });

  describe('Room Manager', () => {
    test('should load all rooms', () => {
      const rooms = roomManager.getAllRooms();
      expect(rooms.length).toBeGreaterThan(0);
    });

    test('should find rooms by building', () => {
      const rooms = roomManager.getRoomsByBuilding('AP IND BAN Ecoworld 6B');
      expect(rooms.length).toBeGreaterThan(0);
      expect(rooms[0].building).toBe('AP IND BAN Ecoworld 6B');
    });

    test('should find rooms by capacity', () => {
      const rooms = roomManager.getRoomsByCapacity(10);
      expect(rooms.every(room => room.capacity >= 10)).toBe(true);
    });

    test('should find room by ID', () => {
      const room = roomManager.findRoomById('M-02-160');
      expect(room).toBeTruthy();
      expect(room.name).toBe('Birch');
    });

    test('should search rooms with criteria', () => {
      const rooms = roomManager.searchRooms({
        building: 'AP IND BAN Ecoworld 6B',
        minCapacity: 8
      });
      expect(rooms.length).toBeGreaterThan(0);
      expect(rooms.every(room => 
        room.building === 'AP IND BAN Ecoworld 6B' && 
        room.capacity >= 8
      )).toBe(true);
    });
  });

  describe('Booking Validation', () => {
    test('should validate complete booking request', () => {
      const entities = {
        date: '2024-01-15',
        time: '14:00',
        attendees: 5
      };
      const validation = intentParser.validateBookingRequest(entities);
      expect(validation.isValid).toBe(true);
    });

    test('should identify missing fields', () => {
      const entities = {
        date: '2024-01-15',
        attendees: 5
      };
      const validation = intentParser.validateBookingRequest(entities);
      expect(validation.isValid).toBe(false);
      expect(validation.missingFields).toContain('time');
    });
  });
});
