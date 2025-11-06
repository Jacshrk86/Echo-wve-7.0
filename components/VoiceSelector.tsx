import React, { useMemo } from 'react';
import { VoiceOption, Preset } from '../types';

interface VoiceSelectorProps {
  voices: VoiceOption[];
  presets: Preset[];
  selectedVoice: VoiceOption;
  onSelectVoice: (voice: VoiceOption) => void;
  onLoadPreset: (preset: Preset) => void;
}

const VoiceSelector: React.FC<VoiceSelectorProps> = ({ voices, presets, selectedVoice, onSelectVoice, onLoadPreset }) => {
  const groupedVoices = useMemo(() => {
    const groups: { [key in VoiceOption['gender']]: VoiceOption[] } = {
        Male: [],
        Female: [],
        Neutral: [],
    };
    voices.forEach(voice => {
        if (groups[voice.gender]) {
            groups[voice.gender].push(voice);
        }
    });
    return groups;
  }, [voices]);
  
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { value } = e.target;
    if (value.startsWith('preset_')) {
      const presetId = value.replace('preset_', '');
      const preset = presets.find(p => p.id === presetId);
      if (preset) {
        onLoadPreset(preset);
      }
    } else {
      const voice = voices.find(v => v.name === value);
      if (voice) {
        onSelectVoice(voice);
      }
    }
  };

  // The value of the selector should reflect the currently selected voice name,
  // unless a preset is active that matches the current selection.
  const activePreset = presets.find(p => p.voiceName === selectedVoice.name && p.languageCode === (document.getElementById('language-selector') as HTMLSelectElement)?.value);
  const currentValue = activePreset ? `preset_${activePreset.id}` : selectedVoice.name;

  return (
    <div>
      <label htmlFor="voice-selector" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        Voice
      </label>
      <select
        id="voice-selector"
        value={currentValue}
        onChange={handleChange}
        className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
      >
        {presets.length > 0 && (
            <optgroup label="Saved Presets">
                {presets.map((preset) => (
                    <option key={preset.id} value={`preset_${preset.id}`}>
                        {preset.name}
                    </option>
                ))}
            </optgroup>
        )}
        
        {(Object.keys(groupedVoices) as Array<keyof typeof groupedVoices>).map((gender) => {
            const voiceList = groupedVoices[gender];
            return (
                voiceList.length > 0 && (
                    <optgroup key={gender} label={gender}>
                        {voiceList.map((voice) => (
                            <option key={voice.name} value={voice.name}>
                                {voice.displayName}
                            </option>
                        ))}
                    </optgroup>
                )
            );
        })}
      </select>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 h-8">
        {selectedVoice.nature}
      </p>
    </div>
  );
};

export default VoiceSelector;
