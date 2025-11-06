import React, { useState, useEffect } from 'react';
import Header from './components/Header.tsx';
import Footer from './components/Footer.tsx';
import VoiceSelector from './components/VoiceSelector.tsx';
import LanguageSelector from './components/LanguageSelector.tsx';
import TextArea from './components/TextArea.tsx';
import AudioPreview from './components/AudioPreview.tsx';
import DownloadButton, { createWavFile } from './components/DownloadButton.tsx';
import FileUploadButton from './components/FileUploadButton.tsx';
import Toast from './components/Toast.tsx';
import { XMarkIcon, SaveIcon, BackspaceIcon, DownloadIcon, LoadingIcon, ClockIcon } from './components/Icons.tsx';
import { VOICES, LANGUAGES } from './constants.ts';
import type { VoiceOption, LanguageOption, Preset } from './types.ts';
import { generateSpeech } from './services/geminiService.ts';

type ToastMessage = {
  id: number;
  type: 'loading' | 'success' | 'error';
  message: string;
};

type TextItem = {
  id: string;
  value: string;
};

type ResultItem = {
  id: string; // Corresponds to TextItem id
  text: string;
  audioData: string | null;
  error: string | null;
  status: 'queued' | 'loading' | 'success' | 'error';
};

const PRESETS_STORAGE_KEY = 'echoWave-presets';
const MAX_CHARACTERS = 10000;
const API_CALL_DELAY_MS = 1000; // Increased delay to more reliably avoid rate limiting

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const App: React.FC = () => {
  const [textItems, setTextItems] = useState<TextItem[]>([
    { id: Date.now().toString(), value: "Hi there! Type anything in this box, and I will read it aloud for you. You can add more text boxes to generate multiple audio files at once." }
  ]);
  const [results, setResults] = useState<ResultItem[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>(VOICES[0]);
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageOption>(LANGUAGES[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Preset state
  const [presets, setPresets] = useState<Preset[]>([]);

  // Load presets from localStorage on initial render
  useEffect(() => {
    try {
      const storedPresets = localStorage.getItem(PRESETS_STORAGE_KEY);
      if (storedPresets) {
        setPresets(JSON.parse(storedPresets));
      }
    } catch (error) {
      console.error("Failed to load presets from localStorage", error);
    }
  }, []);

  // Effect to persist presets whenever they change
  useEffect(() => {
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
    } catch (error) {
      console.error("Failed to save presets to localStorage", error);
    }
  }, [presets]);

  // Clear toast after a delay
  useEffect(() => {
    if (toast && toast.type !== 'loading') {
      const timer = setTimeout(() => {
        setToast(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const showToast = (type: 'loading' | 'success' | 'error', message: string) => {
    setToast({ id: Date.now(), type, message });
  };
  
  const handleUpdateText = (id: string, value: string) => {
    setTextItems(items => items.map(item => item.id === id ? { ...item, value } : item));
  };
  
  const addTextItem = () => {
    setTextItems(items => [...items, { id: Date.now().toString(), value: '' }]);
  };
  
  const removeTextItem = (id: string) => {
    setTextItems(items => items.filter(item => item.id !== id));
    setResults(res => res.filter(r => r.id !== id));
  };

  const generateFilename = (text: string, index: number) => {
    const sanitized = text.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const truncated = sanitized.substring(0, 30) || 'speech';
    return `${truncated}_${index}.wav`;
  };
  
  const handleGenerateAllSpeech = async () => {
    const itemsToProcess = textItems.filter(item => item.value.trim());
    if (itemsToProcess.length === 0) {
      showToast('error', 'Please enter some text to synthesize.');
      return;
    }
    
    const hasOverLimit = itemsToProcess.some(item => item.value.length > MAX_CHARACTERS);
    if (hasOverLimit) {
        showToast('error', `One or more text fields exceed the ${MAX_CHARACTERS.toLocaleString()} character limit.`);
        return;
    }

    setIsGenerating(true);
    showToast('loading', `Generating ${itemsToProcess.length} audio file(s)...`);

    // Initialize all results with 'queued' status
    const newResults: ResultItem[] = itemsToProcess.map(item => ({
      id: item.id,
      text: item.value,
      audioData: null,
      error: null,
      status: 'queued',
    }));
    setResults(newResults);

    let successCount = 0;
    
    for (const result of newResults) {
      // Add delay before each request to avoid hitting API rate limits.
      await sleep(API_CALL_DELAY_MS);
      
      // Update the current item to 'loading' status
      result.status = 'loading';
      setResults([...newResults]); // Update UI to show loading state for this item

      try {
        const data = await generateSpeech(result.text, selectedVoice.name, selectedLanguage.code);
        result.audioData = data;
        result.status = 'success';
        successCount++;
      } catch (err) {
        result.error = err instanceof Error ? err.message : 'An unknown error occurred.';
        result.status = 'error';
      } finally {
        // Update UI with the final result for this item
        setResults([...newResults]);
      }
    }
    
    setIsGenerating(false);
    if (successCount === itemsToProcess.length) {
      showToast('success', 'All speech generated successfully!');
    } else {
      showToast('error', `Finished with ${itemsToProcess.length - successCount} error(s).`);
    }
  };

  const handleTextUpload = (uploadedText: string, itemId: string) => {
    handleUpdateText(itemId, uploadedText);
  };

  const handleSavePreset = () => {
    const name = prompt("Enter a name for this preset:");
    if (!name || !name.trim()) return;

    const newPreset: Preset = {
        id: Date.now().toString(),
        name: name.trim(),
        voiceName: selectedVoice.name,
        languageCode: selectedLanguage.code,
    };
    setPresets(p => [...p, newPreset]);
    showToast('success', `Preset "${newPreset.name}" saved!`);
  };

  const handleLoadPreset = (preset: Preset) => {
      const voice = VOICES.find(v => v.name === preset.voiceName) || VOICES[0];
      const language = LANGUAGES.find(l => l.code === preset.languageCode) || LANGUAGES[0];
      setSelectedVoice(voice);
      setSelectedLanguage(language);
      showToast('success', `Preset "${preset.name}" loaded!`);
  };

  const handleDownloadAll = async () => {
      const successfulResults = results.filter(r => r.audioData && r.status === 'success');
      if (successfulResults.length === 0) {
          showToast('error', 'No audio files to download.');
          return;
      }

      showToast('success', `Starting download of ${successfulResults.length} files...`);

      const downloadFile = (blob: Blob, filename: string) => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
      };

      for (let i = 0; i < successfulResults.length; i++) {
          const result = successfulResults[i];
          if (result.audioData) {
              const wavBlob = createWavFile(result.audioData);
              const filename = generateFilename(result.text, i + 1);
              downloadFile(wavBlob, filename);
              // Add a small delay to help browser handle multiple downloads
              await new Promise(resolve => setTimeout(resolve, 300));
          }
      }
  };
  
  const successfulResults = results.filter(r => r.status === 'success');

  return (
    <div className="flex flex-col min-h-screen text-gray-900 dark:text-gray-100 font-sans">
      <Header />
      <main className="flex-grow container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 md:p-8 space-y-6">
            <h2 className="text-2xl font-semibold text-center text-gray-800 dark:text-gray-200">
              AI-Powered Voice Synthesis
            </h2>

            {/* --- Voice Configuration Section --- */}
            <div className="space-y-4">
                <div className="flex justify-end">
                    <button
                        onClick={handleSavePreset}
                        className="inline-flex items-center p-2 border border-gray-300 dark:border-gray-500 shadow-sm rounded-md text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                        title="Save current voice and language as a preset"
                    >
                        <SaveIcon className="w-5 h-5" />
                    </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                    <VoiceSelector
                      voices={VOICES}
                      presets={presets}
                      selectedVoice={selectedVoice}
                      onSelectVoice={setSelectedVoice}
                      onLoadPreset={handleLoadPreset}
                    />
                    <LanguageSelector
                      languages={LANGUAGES}
                      selectedLanguage={selectedLanguage}
                      onSelectLanguage={setSelectedLanguage}
                    />
                </div>
            </div>
            
            <div className="space-y-6">
                {textItems.map((item, index) => (
                    <div key={item.id} className="space-y-2">
                        <TextArea
                            value={item.value}
                            onChange={(e) => handleUpdateText(item.id, e.target.value)}
                            placeholder={`Enter text for audio #${index + 1}...`}
                            disabled={isGenerating}
                            maxLength={MAX_CHARACTERS}
                        />
                        <div className="flex items-center justify-end gap-2">
                            <FileUploadButton onTextUpload={(text) => handleTextUpload(text, item.id)} disabled={isGenerating} />
                            {item.value.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => handleUpdateText(item.id, '')}
                                    disabled={isGenerating}
                                    className="inline-flex items-center p-2 border border-transparent rounded-full text-gray-400 hover:bg-gray-200 hover:text-gray-600 dark:hover:bg-gray-600 dark:hover:text-gray-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                    title="Clear text"
                                >
                                    <BackspaceIcon className="w-5 h-5" />
                                </button>
                            )}
                            {textItems.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() => removeTextItem(item.id)}
                                    disabled={isGenerating}
                                    className="inline-flex items-center p-2 border border-transparent rounded-full text-gray-400 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/20 dark:hover:text-red-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                    title="Remove text field"
                                >
                                    <XMarkIcon className="w-5 h-5" />
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            <div className="flex items-center justify-between gap-4">
                <button
                    type="button"
                    onClick={addTextItem}
                    disabled={isGenerating}
                    className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 text-sm font-medium disabled:opacity-50"
                >
                    + Add another text field
                </button>
                <button
                    type="button"
                    onClick={handleGenerateAllSpeech}
                    disabled={isGenerating}
                    className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400 dark:disabled:bg-indigo-500 disabled:cursor-not-allowed dark:focus:ring-offset-gray-800"
                >
                    {isGenerating ? 'Generating...' : `Generate All (${textItems.filter(t => t.value.trim()).length})`}
                </button>
            </div>

            {/* --- Results Section --- */}
            {results.length > 0 && (
              <div className="space-y-6">
                <div className="flex justify-between items-center pb-4 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-200">
                      Generated Audio
                    </h3>
                    {successfulResults.length > 1 && (
                        <button
                            onClick={handleDownloadAll}
                            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                        >
                            <DownloadIcon className="w-5 h-5 mr-2" />
                            Download All ({successfulResults.length})
                        </button>
                    )}
                </div>
                <div className="space-y-4">
                    {results.map((result, index) => (
                        <div key={result.id} className="p-4 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                             <p className="text-sm text-gray-600 dark:text-gray-400 mb-2 truncate">
                                <strong>From:</strong> <em>"{result.text}"</em>
                             </p>
                             
                             {result.status === 'queued' && (
                                <div className="flex justify-center items-center p-4 space-x-2 text-sm text-gray-500 dark:text-gray-400">
                                  <ClockIcon className="w-5 h-5" />
                                  <span>Waiting in queue...</span>
                                </div>
                             )}

                             {result.status === 'loading' && (
                                <div className="flex justify-center items-center p-4 space-x-2 text-sm text-gray-500 dark:text-gray-400">
                                  <LoadingIcon className="w-5 h-5" />
                                  <span>Generating audio...</span>
                                </div>
                             )}

                             {result.status === 'error' && <p className="text-center text-sm text-red-500 p-4">Error: {result.error}</p>}
                             
                             {result.status === 'success' && result.audioData && (
                                <div className="flex flex-col sm:flex-row items-center gap-4">
                                    <div className="flex-grow w-full">
                                        <AudioPreview audioData={result.audioData} />
                                    </div>
                                    <div className="flex-shrink-0">
                                        <DownloadButton
                                            audioData={result.audioData}
                                            filename={generateFilename(result.text, index + 1)}
                                        />
                                    </div>
                                </div>
                             )}
                        </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
      {toast && (
        <Toast
          type={toast.type}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
};

export default App;