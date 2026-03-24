import React, { useState, useEffect } from 'react';
import ApiKeyInput from './ApiKeyInput';
import { KeyIcon, XMarkIcon } from '@heroicons/react/24/outline';

interface ApiKeyModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (apiKey: string) => void;
    initialApiKey?: string;
}

const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ isOpen, onClose, onSave, initialApiKey = '' }) => {
    const [apiKey, setApiKey] = useState(initialApiKey);

    useEffect(() => {
        if (isOpen) {
            setApiKey(initialApiKey);
        }
    }, [isOpen, initialApiKey]);

    if (!isOpen) return null;

    const handleSave = () => {
        onSave(apiKey.trim());
        onClose();
    };

    const handleClear = () => {
        setApiKey('');
        onSave('');
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-75 z-50 flex items-center justify-center p-4">
            <div className="bg-gray-800 rounded-lg shadow-xl border border-gray-700 w-full max-w-md overflow-hidden animate-fade-in-up">
                <div className="px-6 py-4 border-b border-gray-700 flex justify-between items-center bg-gray-800/50">
                    <h3 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
                        <KeyIcon className="h-5 w-5 text-blue-400" />
                        Gemini API Configuration
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-200 transition-colors">
                        <XMarkIcon className="h-6 w-6" />
                    </button>
                </div>

                <div className="p-6">
                    <p className="text-gray-300 text-sm mb-4 leading-relaxed">
                        Enter your Google Gemini API Key below. This key is used strictly for AI features such as knowledge parsing and querying. It is stored securely in your browser's local storage and is never sent to any servers other than Google's secure APIs.
                    </p>

                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-300 mb-1">
                            API Key
                        </label>
                        <ApiKeyInput
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            placeholder="AIzaSy..."
                        />
                    </div>

                    <div className="flex justify-between items-center mt-6">
                        <button
                            onClick={handleClear}
                            className="text-red-400 hover:text-red-300 text-sm font-medium transition-colors"
                        >
                            Clear Stored Key
                        </button>
                        <div className="flex gap-3">
                            <button
                                onClick={onClose}
                                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm font-medium rounded-md transition-colors border border-gray-600"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSave}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-md transition-colors shadow-lg shadow-blue-500/20"
                            >
                                Save Configuration
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ApiKeyModal;
