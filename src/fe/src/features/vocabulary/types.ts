export interface VocabularyAudioAsset {
  storageKey: string;
  mimeType: string;
  durationMs: number | null;
  sourceType: string;
  speechRate: number;
  voiceKey: string | null;
}

export interface VocabularyTranslation {
  languageCode: string;
  translatedText: string;
  preferred: boolean;
  note: string | null;
}

export interface VocabularyExampleTranslation {
  languageCode: string;
  translatedSentence: string;
}

export interface VocabularyPronunciation {
  localeCode: string;
  ipa: string | null;
  phoneticText: string | null;
  defaultPronunciation: boolean;
  audioAssets: VocabularyAudioAsset[];
}

export interface VocabularyExample {
  sentence: string;
  languageCode: string;
  context: string | null;
  cefrLevel: string | null;
  translations: VocabularyExampleTranslation[];
  audioAssets: VocabularyAudioAsset[];
}

export interface VocabularySense {
  id: number;
  term: string;
  languageCode: string;
  termType: string;
  partOfSpeech: string;
  definitionEn: string;
  contextNote: string | null;
  cefrLevel: string | null;
  difficultyScore: number | null;
  primary: boolean;
  translations: VocabularyTranslation[];
  pronunciations: VocabularyPronunciation[];
  examples: VocabularyExample[];
}

export interface ObjectVocabulary {
  sceneId: number;
  objectDefinitionId: number;
  objectCode: string;
  objectName: string;
  senses: VocabularySense[];
}
