const sdk = require('microsoft-cognitiveservices-speech-sdk');
const fs = require('fs');
const path = require('path');

class VoiceService {
  constructor() {
    this.speechKey = process.env.SPEECH_KEY;
    this.speechRegion = process.env.SPEECH_REGION || 'eastus';
    this.speechLanguage = process.env.SPEECH_LANGUAGE || 'en-US';
    
    if (!this.speechKey) {
      console.warn('SPEECH_KEY not configured. Voice features will be disabled.');
    }
  }

  // Convert speech to text
  async speechToText(audioBuffer, audioFormat = 'wav') {
    if (!this.speechKey) {
      throw new Error('Speech service not configured. Please set SPEECH_KEY in environment variables.');
    }

    return new Promise((resolve, reject) => {
      try {
        // Create audio config from buffer
        const audioConfig = sdk.AudioConfig.fromWavFileInput(audioBuffer);
        
        // Create speech config
        const speechConfig = sdk.SpeechConfig.fromSubscription(this.speechKey, this.speechRegion);
        speechConfig.speechRecognitionLanguage = this.speechLanguage;
        
        // Create speech recognizer
        const speechRecognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);
        
        // Set up event handlers
        speechRecognizer.recognizeOnceAsync(
          (result) => {
            if (result.reason === sdk.ResultReason.RecognizedSpeech) {
              resolve({
                success: true,
                text: result.text,
                confidence: result.properties?.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult)
              });
            } else if (result.reason === sdk.ResultReason.NoMatch) {
              resolve({
                success: false,
                error: 'No speech could be recognized',
                text: ''
              });
            } else {
              resolve({
                success: false,
                error: `Recognition failed: ${result.reason}`,
                text: ''
              });
            }
            speechRecognizer.close();
          },
          (error) => {
            reject(error);
            speechRecognizer.close();
          }
        );
      } catch (error) {
        reject(error);
      }
    });
  }

  // Convert text to speech
  async textToSpeech(text, voiceName = 'en-US-AriaNeural') {
    if (!this.speechKey) {
      throw new Error('Speech service not configured. Please set SPEECH_KEY in environment variables.');
    }

    return new Promise((resolve, reject) => {
      try {
        // Create speech config
        const speechConfig = sdk.SpeechConfig.fromSubscription(this.speechKey, this.speechRegion);
        speechConfig.speechSynthesisVoiceName = voiceName;
        
        // Create audio config
        const audioConfig = sdk.AudioConfig.fromDefaultSpeakerOutput();
        
        // Create speech synthesizer
        const synthesizer = new sdk.SpeechSynthesizer(speechConfig, audioConfig);
        
        // Synthesize speech
        synthesizer.speakTextAsync(
          text,
          (result) => {
            if (result.reason === sdk.ResultReason.SynthesizingAudioCompleted) {
              resolve({
                success: true,
                audioData: result.audioData
              });
            } else {
              resolve({
                success: false,
                error: `Speech synthesis failed: ${result.reason}`
              });
            }
            synthesizer.close();
          },
          (error) => {
            reject(error);
            synthesizer.close();
          }
        );
      } catch (error) {
        reject(error);
      }
    });
  }

  // Convert text to speech and return audio buffer
  async textToSpeechBuffer(text, voiceName = 'en-US-AriaNeural') {
    if (!this.speechKey) {
      throw new Error('Speech service not configured. Please set SPEECH_KEY in environment variables.');
    }

    return new Promise((resolve, reject) => {
      try {
        // Create speech config
        const speechConfig = sdk.SpeechConfig.fromSubscription(this.speechKey, this.speechRegion);
        speechConfig.speechSynthesisVoiceName = voiceName;
        
        // Create synthesizer without audio output
        const synthesizer = new sdk.SpeechSynthesizer(speechConfig, null);
        
        // Synthesize speech
        synthesizer.speakTextAsync(
          text,
          (result) => {
            if (result.reason === sdk.ResultReason.SynthesizingAudioCompleted) {
              resolve({
                success: true,
                audioData: result.audioData
              });
            } else {
              resolve({
                success: false,
                error: `Speech synthesis failed: ${result.reason}`
              });
            }
            synthesizer.close();
          },
          (error) => {
            reject(error);
            synthesizer.close();
          }
        );
      } catch (error) {
        reject(error);
      }
    });
  }

  // Process voice message from Teams
  async processVoiceMessage(activity) {
    try {
      // Check if activity has attachments (voice message)
      if (!activity.attachments || activity.attachments.length === 0) {
        return {
          success: false,
          error: 'No voice attachment found'
        };
      }

      const voiceAttachment = activity.attachments.find(attachment => 
        attachment.contentType && attachment.contentType.startsWith('audio/')
      );

      if (!voiceAttachment) {
        return {
          success: false,
          error: 'No voice attachment found'
        };
      }

      // Get the audio content
      let audioBuffer;
      if (voiceAttachment.contentUrl) {
        // Download audio from URL
        const response = await fetch(voiceAttachment.contentUrl);
        audioBuffer = await response.arrayBuffer();
      } else if (voiceAttachment.content) {
        // Use content directly
        audioBuffer = Buffer.from(voiceAttachment.content, 'base64');
      } else {
        return {
          success: false,
          error: 'No audio content found in attachment'
        };
      }

      // Convert speech to text
      const result = await this.speechToText(Buffer.from(audioBuffer));
      return result;

    } catch (error) {
      console.error('Error processing voice message:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Create voice response for Teams
  async createVoiceResponse(text, voiceName = 'en-US-AriaNeural') {
    try {
      const result = await this.textToSpeechBuffer(text, voiceName);
      
      if (result.success) {
        return {
          type: 'message',
          attachments: [{
            contentType: 'audio/wav',
            content: result.audioData.toString('base64'),
            name: 'response.wav'
          }],
          text: text // Include text as well for accessibility
        };
      } else {
        return {
          type: 'message',
          text: text // Fallback to text only
        };
      }
    } catch (error) {
      console.error('Error creating voice response:', error);
      return {
        type: 'message',
        text: text // Fallback to text only
      };
    }
  }

  // Check if voice is enabled
  isVoiceEnabled() {
    return !!this.speechKey;
  }

  // Get available voices
  getAvailableVoices() {
    return [
      { name: 'en-US-AriaNeural', displayName: 'Aria (Female, US English)' },
      { name: 'en-US-DavisNeural', displayName: 'Davis (Male, US English)' },
      { name: 'en-US-JennyNeural', displayName: 'Jenny (Female, US English)' },
      { name: 'en-US-GuyNeural', displayName: 'Guy (Male, US English)' },
      { name: 'en-US-AmberNeural', displayName: 'Amber (Female, US English)' },
      { name: 'en-US-AnaNeural', displayName: 'Ana (Female, US English)' },
      { name: 'en-US-AshleyNeural', displayName: 'Ashley (Female, US English)' },
      { name: 'en-US-BrandonNeural', displayName: 'Brandon (Male, US English)' },
      { name: 'en-US-ChristopherNeural', displayName: 'Christopher (Male, US English)' },
      { name: 'en-US-CoraNeural', displayName: 'Cora (Female, US English)' },
      { name: 'en-US-ElizabethNeural', displayName: 'Elizabeth (Female, US English)' },
      { name: 'en-US-EricNeural', displayName: 'Eric (Male, US English)' },
      { name: 'en-US-JacobNeural', displayName: 'Jacob (Male, US English)' },
      { name: 'en-US-JaneNeural', displayName: 'Jane (Female, US English)' },
      { name: 'en-US-JasonNeural', displayName: 'Jason (Male, US English)' },
      { name: 'en-US-MichelleNeural', displayName: 'Michelle (Female, US English)' },
      { name: 'en-US-MonicaNeural', displayName: 'Monica (Female, US English)' },
      { name: 'en-US-NancyNeural', displayName: 'Nancy (Female, US English)' },
      { name: 'en-US-RogerNeural', displayName: 'Roger (Male, US English)' },
      { name: 'en-US-SaraNeural', displayName: 'Sara (Female, US English)' },
      { name: 'en-US-TonyNeural', displayName: 'Tony (Male, US English)' }
    ];
  }
}

module.exports = VoiceService;
