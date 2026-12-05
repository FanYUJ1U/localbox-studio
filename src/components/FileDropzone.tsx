import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import type { Translations } from '../i18n/translations';

interface FileDropzoneProps {
  accept: string;
  multiple?: boolean;
  t: Translations;
  onFilesSelected: (files: File[]) => void;
}

export function FileDropzone({ accept, multiple = true, t, onFilesSelected }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  function handleIncoming(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    onFilesSelected(Array.from(fileList));
  }

  return (
    <div
      className={`dropzone ${dragging ? 'dragging' : ''}`}
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleIncoming(e.dataTransfer.files);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        style={{ display: 'none' }}
        onChange={(e) => {
          handleIncoming(e.target.files);
          e.target.value = '';
        }}
      />
      <div className="dropzone-icon">
        <Upload size={22} />
      </div>
      <p className="dropzone-hint">{t.dropHint}</p>
      <span className="btn btn-sm">{t.dropAction}</span>
    </div>
  );
}
