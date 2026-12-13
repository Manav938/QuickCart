import { useState } from 'react';
import { Upload } from 'lucide-react';
import { uploadAdminImage } from '../../api/adminApi.js';
import { useNotify } from '../../context/NotificationContext.jsx';

export function ImageUploader({ label = 'Image URL', value = '', onChange, required = false }) {
  const notify = useNotify();
  const [uploading, setUploading] = useState(false);

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      notify('Image must be 3 MB or smaller.', 'error');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
      const res = await uploadAdminImage(dataUrl, file.name);
      onChange(res.url);
      notify('Image uploaded.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm">{label}</span>
        <label className="inline-flex cursor-pointer items-center gap-1.5 border border-line bg-paper px-2.5 py-1 text-xs text-forest hover:border-sage">
          <Upload size={12} />
          <span>{uploading ? 'Uploading…' : 'Upload image'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            disabled={uploading}
            onChange={handleFile}
          />
        </label>
      </div>
      <div className="flex items-center gap-2">
        <input
          className="field flex-1"
          required={required}
          placeholder="https://... or /uploads/..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {value && (
          <img
            src={value}
            alt=""
            className="h-10 w-10 shrink-0 border border-line bg-paper object-cover"
          />
        )}
      </div>
    </div>
  );
}
