import React, { useState } from 'react';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';

interface ApiKeyInputProps {
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    placeholder?: string;
    className?: string;
}

const ApiKeyInput: React.FC<ApiKeyInputProps> = ({ value, onChange, placeholder, className }) => {
    const [showKey, setShowKey] = useState(false);

    return (
        <div className={`relative ${className || ''}`}>
            <input
                type={showKey ? 'text' : 'password'}
                value={value}
                onChange={onChange}
                placeholder={placeholder || 'Enter your Gemini API Key'}
                className="w-full bg-gray-700 text-gray-100 border border-gray-600 rounded-md py-2 pl-3 pr-10 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
            />
            <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-200"
                aria-label={showKey ? 'Hide API Key' : 'Show API Key'}
            >
                {showKey ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
            </button>
        </div>
    );
};

export default ApiKeyInput;
