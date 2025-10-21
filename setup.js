#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

console.log('🏢 Setting up Microsoft Teams Meeting Room Booking Bot...\n');

// Create data directory
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
  console.log('✅ Created data directory');
} else {
  console.log('✅ Data directory already exists');
}

// Check if .env file exists
const envFile = path.join(__dirname, '.env');
if (!fs.existsSync(envFile)) {
  console.log('⚠️  .env file not found. Please copy env.example to .env and configure your settings.');
  console.log('   cp env.example .env');
} else {
  console.log('✅ .env file found');
}

// Check if node_modules exists
const nodeModulesDir = path.join(__dirname, 'node_modules');
if (!fs.existsSync(nodeModulesDir)) {
  console.log('⚠️  Dependencies not installed. Please run: npm install');
} else {
  console.log('✅ Dependencies installed');
}

console.log('\n📋 Next Steps:');
console.log('1. Copy env.example to .env and configure your Microsoft Bot credentials');
console.log('2. Run: npm install (if not already done)');
console.log('3. Run: npm start (to start the bot)');
console.log('4. Configure your Microsoft Teams bot with the messaging endpoint');
console.log('5. Test the bot in Microsoft Teams');

console.log('\n🔧 Configuration Required:');
console.log('- MICROSOFT_APP_ID: Your Microsoft Bot App ID');
console.log('- MICROSOFT_APP_PASSWORD: Your Microsoft Bot App Password');
console.log('- PORT: Server port (default: 3978)');

console.log('\n📚 For detailed setup instructions, see README.md');
console.log('\n🎉 Setup complete! Happy booking!');
