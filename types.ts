export interface VoiceOption {
  name: string;
  displayName: string;
  nature: string;
  gender: 'Male' | 'Female' | 'Neutral';
}

export interface LanguageOption {
  code: string;
  displayName: string;
}

export interface Preset {
  id: string;
  name: string;
  voiceName: string;
  languageCode: string;
}