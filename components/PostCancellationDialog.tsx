import React from 'react';
import { XMarkIcon, LightBulbIcon } from '@heroicons/react/24/solid';

interface PostCancellationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onProcessWithAI: () => void; // Callback if user wants to proceed
}

const PostCancellationDialog: React.FC<PostCancellationDialogProps> = ({
  isOpen,
  onClose,
  onProcessWithAI,
}) => {
  const titleId = 'post-cancel-dialog-title';
  const descriptionId = 'post-cancel-dialog-description';

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-[70] transition-opacity duration-300 ease-in-out" // Higher z-index
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <div className="bg-gray-800 p-6 rounded-lg shadow-xl w-full max-w-lg transform transition-all duration-300 ease-in-out scale-100">
        <div className="flex justify-between items-center mb-4">
          <h2 id={titleId} className="text-xl font-semibold text-yellow-400 flex items-center">
            <LightBulbIcon className="h-6 w-6 mr-2" />
            Document Processing Cancelled
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-200"
            aria-label="Close dialog"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>
        <p id={descriptionId} className="text-sm text-gray-300 mb-6">
          The detailed AI analysis of the document was cancelled. However, the full text has already
          been extracted from the document.
          <br />
          <br />
          Would you like to send this full extracted text for a single AI suggestion pass? This
          might be quicker.
        </p>
        <div className="flex justify-end space-x-3">
          <button
            onClick={onClose}
            className="bg-gray-600 hover:bg-gray-500 text-white font-semibold py-2 px-4 rounded-md transition-colors"
          >
            No, Thanks
          </button>
          <button
            onClick={onProcessWithAI}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 px-4 rounded-md flex items-center transition-colors"
          >
            Yes, Process Full Text
          </button>
        </div>
      </div>
    </div>
  );
};

export default PostCancellationDialog;
