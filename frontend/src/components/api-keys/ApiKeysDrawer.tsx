import { X } from 'lucide-react';
import { ApiKeysManager } from './ApiKeysManager';

export function ApiKeysDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      role="dialog"
      onClick={onClose}
    >
      <div
        className="glass-panel h-full w-full max-w-md overflow-y-auto rounded-none border-l border-white/10 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="btn-ghost mb-4 ml-auto flex px-2 py-2"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <ApiKeysManager enabled={open} />
      </div>
    </div>
  );
}