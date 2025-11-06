import React from 'react';

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  maxLength: number;
}

const TextArea: React.FC<TextAreaProps> = ({ maxLength, ...props }) => {
  const characterCount = props.value?.toString().length || 0;
  // The native maxLength attribute on textarea will prevent typing past the limit,
  // but this state is useful for styling and for handling pasted text that exceeds the limit.
  const isOverLimit = characterCount > maxLength;

  const baseClasses = "shadow-sm block w-full sm:text-sm rounded-md font-mono transition-colors dark:bg-gray-700 dark:placeholder-gray-400 dark:text-white";
  const borderClasses = isOverLimit 
    ? "border-red-500 dark:border-red-500 focus:ring-red-500 focus:border-red-500"
    : "border-gray-300 dark:border-gray-600 focus:ring-indigo-500 focus:border-indigo-500";

  return (
    <div>
        <div className="flex justify-between items-center mb-1">
            <label htmlFor="text-input" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Enter Text or SSML
            </label>
            <span 
                className={`text-xs transition-colors ${isOverLimit ? 'text-red-500 font-medium' : 'text-gray-500 dark:text-gray-400'}`} 
                aria-live="polite"
            >
                {characterCount.toLocaleString()} / {maxLength.toLocaleString()} characters
            </span>
        </div>
        <textarea
            id="text-input"
            rows={10}
            className={`${baseClasses} ${borderClasses}`}
            maxLength={maxLength}
            {...props}
        />
    </div>
  );
};

export default TextArea;