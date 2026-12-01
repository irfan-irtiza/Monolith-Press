import React from 'react';
import { AlertCircle, CheckCircle2, Download, X } from 'lucide-react';
import type { ExportResult } from '../types/pdf';

interface ExportToastProps {
  result: ExportResult | null;
  errorMessage: string | null;
  onDismissResult: () => void;
  onDismissError: () => void;
}

export function ExportToast({
  result,
  errorMessage,
  onDismissResult,
  onDismissError,
}: ExportToastProps) {
  if (!result && !errorMessage) return null;

  return (
    <div className="fixed bottom-[72px] lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-40 flex flex-col gap-2.5 sm:max-w-[330px] sm:w-full">
      {errorMessage && (
        <div
          role="alert"
          className="ios-glass-elevated flex items-center gap-3 rounded-[18px] p-3.5 text-white"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-zinc-200" aria-hidden="true" />
          <p className="flex-1 min-w-0 text-[12px] text-zinc-200 leading-snug">{errorMessage}</p>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error"
            className="text-zinc-400 hover:text-white p-1 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {result && (
        <div
          role="status"
          data-testid="export-success-toast"
          className="ios-glass-elevated flex items-center gap-2.5 rounded-[18px] px-3.5 py-2.5 text-white"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />
          <p className="flex-1 min-w-0 font-mono-tabular text-[12px] text-white truncate">
            {result.filename}
          </p>
          <a
            href={result.blobUrl}
            download={result.filename}
            aria-label="Download PDF"
            title="Download"
            className="ios-glass-button inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] text-white"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={onDismissResult}
            aria-label="Dismiss notification"
            className="text-zinc-400 hover:text-white p-1 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
