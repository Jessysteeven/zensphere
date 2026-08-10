'use client';

import { useCallback, useRef, useState } from 'react';
import { CloudUpload, FileText, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FileDropzoneProps {
  files: string[];
  onChange: (files: string[]) => void;
  className?: string;
}

export function FileDropzone({ files, onChange, className }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const addFiles = useCallback(
    (list: FileList | null) => {
      if (!list) return;
      const names = Array.from(list).map((f) => f.name);
      onChange([...files, ...names]);
    },
    [files, onChange],
  );

  return (
    <div className={cn('space-y-2', className)}>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={cn(
          'flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors',
          dragging
            ? 'border-indigo-400 bg-indigo-50'
            : 'border-slate-300 bg-slate-50 hover:border-indigo-300 hover:bg-indigo-50/50',
        )}
      >
        <CloudUpload className={cn('size-6', dragging ? 'text-indigo-500' : 'text-slate-400')} />
        <p className="text-sm font-medium text-slate-700">
          {dragging ? 'Drop files to attach' : 'Click to upload or drag & drop'}
        </p>
        <p className="text-xs text-slate-400">Screenshot, PDF or document — up to 5 MB</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </button>

      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((name) => (
            <li
              key={name}
              className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm"
            >
              <FileText className="size-4 shrink-0 text-indigo-500" />
              <span className="min-w-0 flex-1 truncate text-slate-700">{name}</span>
              <button
                type="button"
                onClick={() => onChange(files.filter((f) => f !== name))}
                className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600"
                aria-label={`Remove ${name}`}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
