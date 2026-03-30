'use client';

import { useDropzone } from 'react-dropzone';
import { cn } from '@/lib/utils';
import { Upload } from 'lucide-react';

interface FileUploadProps {
  accept?: Record<string, string[]>;
  onFileAccepted: (file: File) => void;
  className?: string;
}

export function FileUpload({ accept, onFileAccepted, className }: FileUploadProps) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept,
    maxFiles: 1,
    onDrop: (files) => {
      if (files[0]) onFileAccepted(files[0]);
    },
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors",
        isDragActive ? "border-primary bg-primary/10" : "border-muted-foreground/25",
        className
      )}
    >
      <input {...getInputProps()} />
      <Upload className="mx-auto h-10 w-10 text-muted-foreground" />
      <p className="mt-2 text-sm text-muted-foreground">
        {isDragActive ? "أفلت الملف هنا" : "اسحب الملف أو انقر للاختيار"}
      </p>
      <p className="text-xs text-muted-foreground">يدعم الصور و PDF</p>
    </div>
  );
}
