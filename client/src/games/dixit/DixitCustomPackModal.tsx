import React, { useEffect, useRef, useState } from 'react';
import { Download, ImagePlus, Link as LinkIcon, Trash2, Upload, X } from 'lucide-react';
import type { DixitCardDef } from '@al7bayb/shared';
import { useI18n } from '../../i18n';

interface CustomDraftCard {
  id: string;
  title: string;
  imageDataUrl: string;
}

interface DixitCustomPackModalProps {
  open: boolean;
  onClose: () => void;
  existingCustomCards: DixitCardDef[];
  existingMode: 'append' | 'only';
  onSavePack: (cards: CustomDraftCard[], mode: 'append' | 'only') => void;
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const targetW = 280;
        const targetH = 392;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        // Center-crop cover
        const scale = Math.max(targetW / img.width, targetH / img.height);
        const sw = targetW / scale;
        const sh = targetH / scale;
        const sx = (img.width - sw) / 2;
        const sy = (img.height - sh) / 2;
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        const webp = canvas.toDataURL('image/webp', 0.78);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const DixitCustomPackModal: React.FC<DixitCustomPackModalProps> = ({
  open,
  onClose,
  existingCustomCards,
  existingMode,
  onSavePack,
}) => {
  const { lang } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [cards, setCards] = useState<CustomDraftCard[]>([]);
  const [mode, setMode] = useState<'append' | 'only'>(existingMode);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      setCards(
        existingCustomCards.map((c) => ({
          id: c.id,
          title: c.title.ar || c.title.en,
          imageDataUrl: c.imagePath,
        }))
      );
      setMode(existingMode);
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open, existingCustomCards, existingMode]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const added: CustomDraftCard[] = [];
      for (const file of Array.from(files).slice(0, 30)) {
        const compressed = await compressImageFile(file);
        added.push({
          id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          title: file.name.replace(/\.[^.]+$/, ''),
          imageDataUrl: compressed,
        });
      }
      setCards((prev) => [...prev, ...added].slice(0, 80));
    } finally {
      setBusy(false);
    }
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setCards((prev) => [
      ...prev,
      {
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: titleInput.trim() || (lang === 'ar' ? 'بطاقة مخصصة' : 'Custom Card'),
        imageDataUrl: trimmed,
      },
    ]);
    setUrlInput('');
    setTitleInput('');
  };

  const handleImportJson = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { cards?: Array<{ title?: string; imageDataUrl?: string; imageUrl?: string }> };
      if (!Array.isArray(parsed.cards)) return;
      const imported: CustomDraftCard[] = parsed.cards
        .filter((c) => c.imageDataUrl || c.imageUrl)
        .map((c, idx) => ({
          id: `custom_${Date.now()}_${idx}`,
          title: c.title || `Card ${idx + 1}`,
          imageDataUrl: c.imageDataUrl || c.imageUrl || '',
        }));
      setCards((prev) => [...prev, ...imported].slice(0, 80));
    } catch {
      // ignore invalid json
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ cards }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dixit-custom-pack.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <dialog
      ref={dialogRef}
      className="dixit-dialog dixit-pack-dialog"
      aria-labelledby="dixit-pack-title"
      closedby="any"
      onClose={onClose}
    >
      <div className="dixit-dialog-header">
        <h2 id="dixit-pack-title">
          {lang === 'ar' ? 'تخصيص وإضافة حزم البطاقات' : 'Custom Card Packs'}
        </h2>
        <button type="button" className="dixit-dialog-close" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
      </div>

      <div className="dixit-pack-body">
        <div className="dixit-pack-mode-row">
          <label className="dixit-radio-pill">
            <input
              type="radio"
              name="packMode"
              checked={mode === 'append'}
              onChange={() => setMode('append')}
            />
            <span>{lang === 'ar' ? 'دمج مع البطاقات الفنية (72+)' : 'Merge with Built-in Art Cards'}</span>
          </label>
          <label className="dixit-radio-pill">
            <input
              type="radio"
              name="packMode"
              checked={mode === 'only'}
              onChange={() => setMode('only')}
            />
            <span>{lang === 'ar' ? 'اللعب بالحزمة المخصصة فقط (تتطلب بطاقات كافية)' : 'Play Custom Pack Only'}</span>
          </label>
        </div>

        <div className="dixit-pack-actions-grid">
          <label className="dixit-upload-btn">
            <ImagePlus size={16} />
            <span>{busy ? (lang === 'ar' ? 'جارٍ الضغط...' : 'Compressing...') : lang === 'ar' ? 'رفع صور من الجهاز' : 'Upload Images'}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => handleFiles(e.target.files)}
            />
          </label>

          <label className="dixit-upload-btn secondary">
            <Upload size={16} />
            <span>{lang === 'ar' ? 'استيراد حزمة JSON' : 'Import JSON Pack'}</span>
            <input
              type="file"
              accept="application/json"
              hidden
              onChange={(e) => handleImportJson(e.target.files)}
            />
          </label>

          {cards.length > 0 && (
            <button type="button" className="dixit-upload-btn secondary" onClick={handleExportJson}>
              <Download size={16} />
              <span>{lang === 'ar' ? 'تصدير JSON' : 'Export JSON'}</span>
            </button>
          )}
        </div>

        <div className="dixit-url-add-row">
          <input
            type="text"
            className="dixit-input"
            placeholder={lang === 'ar' ? 'عنوان البطاقة (اختياري)' : 'Card title (optional)'}
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
          />
          <input
            type="url"
            className="dixit-input"
            placeholder={lang === 'ar' ? 'رابط صورة مباشر (https://...)' : 'Direct image URL (https://...)'}
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
          />
          <button type="button" className="btn btn-secondary" onClick={handleAddUrl}>
            <LinkIcon size={15} />
            <span>{lang === 'ar' ? 'إضافة' : 'Add'}</span>
          </button>
        </div>

        <div className="dixit-pack-preview-grid">
          {cards.length === 0 ? (
            <p className="dixit-pack-empty">
              {lang === 'ar'
                ? 'لم تُضف بطاقات مخصصة بعد. يمكنك رفع صورك وسيتم ضغطها تلقائياً ومشاركتها مع الغرفة.'
                : 'No custom cards added yet. Upload images to share with the room.'}
            </p>
          ) : (
            cards.map((c) => (
              <div key={c.id} className="dixit-pack-thumb">
                <img src={c.imageDataUrl} alt={c.title} />
                <button
                  type="button"
                  className="dixit-pack-remove"
                  onClick={() => setCards((prev) => prev.filter((x) => x.id !== c.id))}
                  aria-label="Remove"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="dixit-dialog-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {lang === 'ar' ? 'إلغاء' : 'Cancel'}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            onSavePack(cards, mode);
            onClose();
          }}
        >
          {lang === 'ar' ? `حفظ الحزمة (${cards.length})` : `Save Pack (${cards.length})`}
        </button>
      </div>
    </dialog>
  );
};
