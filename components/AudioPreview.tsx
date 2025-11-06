import React, { useState, useEffect, useRef } from 'react';
// FIX: Added .tsx extension to fix module resolution error.
import { PlayIcon, PauseIcon } from './Icons.tsx';

// Helper functions from Gemini API documentation to handle raw PCM audio
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const floorSeconds = Math.floor(seconds);
    const min = Math.floor(floorSeconds / 60);
    const sec = floorSeconds % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
};

interface AudioPreviewProps {
  audioData: string;
}

const AudioPreview: React.FC<AudioPreviewProps> = ({ audioData }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const playbackStartTimeRef = useRef(0);
  const pauseOffsetRef = useRef(0);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const cleanupPlayback = () => {
    if (sourceRef.current) {
      sourceRef.current.onended = null;
      try { sourceRef.current.stop(); } catch (e) { /* Already stopped */ }
      sourceRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  };

  const play = (offset: number) => {
    if (!audioBufferRef.current || !audioContextRef.current) return;
    cleanupPlayback();

    const audioCtx = audioContextRef.current;
    const source = audioCtx.createBufferSource();
    source.buffer = audioBufferRef.current;
    source.connect(audioCtx.destination);
    source.start(0, offset);
    sourceRef.current = source;
    playbackStartTimeRef.current = audioCtx.currentTime - offset;
    setIsPlaying(true);

    const updateLoop = () => {
        if (!sourceRef.current) return;
        const newTime = audioCtx.currentTime - playbackStartTimeRef.current;
        setCurrentTime(Math.min(newTime, duration));
        animationFrameRef.current = requestAnimationFrame(updateLoop);
    };
    updateLoop();

    source.onended = () => {
        cleanupPlayback();
        setIsPlaying(false);
        const finalTime = audioCtx.currentTime - playbackStartTimeRef.current;
        if (finalTime >= duration - 0.01) { // Ended naturally
            setCurrentTime(duration);
            pauseOffsetRef.current = 0;
        } else { // Was stopped manually (paused)
            pauseOffsetRef.current = finalTime;
        }
    };
  };

  useEffect(() => {
    if (!audioContextRef.current) {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContext) {
            // Explicitly set the sample rate to match the API's output.
            // This prevents the "bottled" or distorted sound that can occur
            // when the browser's default sample rate doesn't match the source.
            audioContextRef.current = new AudioContext({ sampleRate: 24000 });
        } else {
            console.error('Web Audio API is not supported in this browser.');
        }
    }

    let isMounted = true;
    const processAudio = async () => {
      if (audioData && audioContextRef.current) {
        try {
          cleanupPlayback();
          setIsPlaying(false);
          setCurrentTime(0);
          setDuration(0);
          pauseOffsetRef.current = 0;
          
          const decodedBytes = decode(audioData);
          // The API provides audio at 24000 Hz, and we've configured our AudioContext to match.
          const buffer = await decodeAudioData(decodedBytes, audioContextRef.current, 24000, 1);
          if (isMounted) {
            audioBufferRef.current = buffer;
            setDuration(buffer.duration);
          }
        } catch (error) {
          console.error("Error decoding audio data:", error);
        }
      }
    };
    processAudio();

    return () => {
        isMounted = false;
        cleanupPlayback();
    };
  }, [audioData]);

  const togglePlay = () => {
    if (!audioBufferRef.current || !audioContextRef.current) return;
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }

    if (isPlaying) {
      cleanupPlayback();
    } else {
      play(pauseOffsetRef.current);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!duration || !progressBarRef.current) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = progressBarRef.current.clientWidth;
    const seekRatio = Math.max(0, Math.min(1, clickX / width));
    const seekTime = duration * seekRatio;
    
    pauseOffsetRef.current = seekTime;
    setCurrentTime(seekTime);
    
    if (isPlaying) {
      play(seekTime);
    }
  };

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex items-center justify-center p-4 bg-gray-100 dark:bg-gray-700 rounded-lg w-full space-x-4">
      <button
        onClick={togglePlay}
        disabled={!audioBufferRef.current}
        className="flex-shrink-0 p-3 rounded-full bg-indigo-500 text-white hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-300 dark:focus:ring-offset-gray-700"
        aria-label={isPlaying ? 'Pause' : 'Play'}
      >
        {isPlaying ? <PauseIcon className="w-6 h-6" /> : <PlayIcon className="w-6 h-6" />}
      </button>
      
      <div className="flex items-center w-full space-x-2">
        <span className="text-xs text-gray-700 dark:text-gray-300 font-mono w-10 text-center">{formatTime(currentTime)}</span>
        <div 
          ref={progressBarRef}
          onClick={handleSeek}
          className="w-full h-2 bg-gray-300 dark:bg-gray-600 rounded-full cursor-pointer group"
          role="slider"
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={currentTime}
          tabIndex={0}
        >
          <div 
            className="h-full bg-indigo-500 rounded-full relative"
            style={{ width: `${progressPercentage}%` }}
          >
            <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-4 h-4 bg-white dark:bg-gray-300 rounded-full border-2 border-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>
          </div>
        </div>
        <span className="text-xs text-gray-700 dark:text-gray-300 font-mono w-10 text-center">{formatTime(duration)}</span>
      </div>
    </div>
  );
};

export default AudioPreview;