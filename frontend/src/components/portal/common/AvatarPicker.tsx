'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Avatar } from './Avatar';
import { Button } from '@/components/ui/button';
import { isAcceptableImageFile, processProfileImage } from '@/utils/image';

interface AvatarPickerProps {
  name: string;
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  size?: string;
  allowRemove?: boolean;
}

export function AvatarPicker({
  name,
  value,
  onChange,
  size = 'size-20',
  allowRemove = true,
}: AvatarPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const invalid = isAcceptableImageFile(file);
    if (invalid) {
      toast.error(invalid);
      return;
    }

    setBusy(true);
    try {
      const dataUrl = await processProfileImage(file);
      onChange(dataUrl);
      toast.success(value ? 'Profile photo updated.' : 'Profile photo added.');
    } catch {
      toast.error('Could not process that image. Try another file.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative shrink-0">
        <Avatar
          name={name}
          src={value}
          className={cn(size, value && 'ring-2 ring-indigo-200')}
        />
        {busy && (
          <Loader2 className="absolute -bottom-1 -right-1 size-5 animate-spin rounded-full bg-white text-indigo-500" />
        )}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <ImagePlus className="size-4" />
            {value ? 'Change photo' : 'Upload photo'}
          </Button>
          {value && allowRemove && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onChange(null)}
              disabled={busy}
            >
              <X className="size-4" />
              Remove photo
            </Button>
          )}
        </div>
        <p className="text-[11px] text-slate-400">
          JPEG, PNG or WebP · up to 5 MB · optional
        </p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => void handleFile(e)}
      />
    </div>
  );
}