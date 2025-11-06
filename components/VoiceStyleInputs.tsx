import React from 'react';

interface VoiceStyleInputsProps {
  pitch: number;
  onPitchChange: (value: number) => void;
  speed: number;
  onSpeedChange: (value: number) => void;
  disabled: boolean;
}

const VoiceStyleInputs: React.FC<VoiceStyleInputsProps> = ({
  pitch,
  onPitchChange,
  speed,
  onSpeedChange,
  disabled,
}) => {
  const commonSliderClasses = `w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-600 ${disabled ? 'opacity-70 cursor-not-allowed' : ''}`;

  return (
    <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
            <div>
                <label htmlFor="pitch-slider" className="flex justify-between text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    <span>Pitch</span>
                    <span>{pitch.toFixed(2)}</span>
                </label>
                <input
                    type="range"
                    id="pitch-slider"
                    min="0.5"
                    max="1.5"
                    step="0.01"
                    value={pitch}
                    onChange={(e) => onPitchChange(parseFloat(e.target.value))}
                    disabled={disabled}
                    className={commonSliderClasses}
                    title={disabled ? 'Disabled when SSML is active' : 'Adjust the speaking pitch'}
                />
            </div>
             <div>
                <label htmlFor="speed-slider" className="flex justify-between text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    <span>Speed</span>
                    <span>{speed.toFixed(2)}x</span>
                </label>
                <input
                    type="range"
                    id="speed-slider"
                    min="0.5"
                    max="1.5"
                    step="0.01"
                    value={speed}
                    onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
                    disabled={disabled}
                    className={commonSliderClasses}
                    title={disabled ? 'Disabled when SSML is active' : 'Adjust the speaking speed'}
                />
            </div>
        </div>
    </div>
  );
};

export default VoiceStyleInputs;