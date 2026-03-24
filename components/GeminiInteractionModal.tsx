import React, { useState, useEffect } from 'react';
import { XMarkIcon, PaperAirplaneIcon } from '@heroicons/react/24/solid';

interface GeminiInteractionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (text: string) => Promise<void>;
  isLoading: boolean;
  initialText?: string | null; // New prop
}

const GeminiInteractionModal: React.FC<GeminiInteractionModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isLoading,
  initialText,
}) => {
  const [inputText, setInputText] = useState('');
  const titleId = 'gemini-modal-title';
  const descriptionId = 'gemini-modal-description';

  useEffect(() => {
    if (isOpen) {
      setInputText(initialText || ''); // Pre-fill if initialText is provided
    } else {
      setInputText(''); // Clear when modal is not open
    }
  }, [isOpen, initialText]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isLoading) return;
    await onSubmit(inputText.trim());
    // setInputText(''); // Keep text after submit for now, parent manages modal visibility
  };

  const handleClose = () => {
    if (isLoading) return;
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50 transition-opacity duration-300 ease-in-out"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <div className="bg-gray-800 p-6 rounded-lg shadow-xl w-full max-w-lg transform transition-all duration-300 ease-in-out scale-100">
        <div className="flex justify-between items-center mb-4">
          <h2 id={titleId} className="text-xl font-semibold text-indigo-400">
            AI Ontology Generation
          </h2>
          <button
            onClick={handleClose}
            disabled={isLoading}
            className="text-gray-400 hover:text-gray-200 disabled:opacity-50"
            aria-label="Close AI suggestions modal"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>
        <p id={descriptionId} className="text-sm text-gray-400 mb-4">
          Enter a central concept or domain (e.g., "E-commerce Business", "University System",
          "Recipe Management"). Gemini will generate a foundational ontology with common entities
          (as nodes), relationships (as edges), and typical attributes for that area. This helps
          bootstrap your knowledge graph structure.
        </p>
        <form onSubmit={handleSubmit}>
          <textarea
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder="Enter concept or domain here..."
            rows={5}
            className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-gray-100 resize-none mb-4"
            disabled={isLoading}
            aria-label="Text input for AI ontology generation"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isLoading || !inputText.trim()}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-500 text-white font-semibold py-2 px-4 rounded-md flex items-center transition-colors"
            >
              {isLoading ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Generating...
                </>
              ) : (
                <>
                  <PaperAirplaneIcon className="h-5 w-5 mr-2 transform rotate-45" />
                  Generate Ontology
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default GeminiInteractionModal;
