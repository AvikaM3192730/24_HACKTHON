import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Upload, X } from 'lucide-react';
import {
  parseUpload,
  TEMPLATE_JSON,
  TEMPLATE_SERVICES_CSV,
  TEMPLATE_LINKS_CSV,
  TEMPLATE_CHANGES_CSV,
} from '../utils/upload';

interface UploadDialogProps {
  onClose: () => void;
  onUse: (raw: unknown, label: string) => void;
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const linkBtn =
  'inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors';

export function UploadDialog({ onClose, onUse }: UploadDialogProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [ok, setOk] = useState<{ raw: unknown; label: string; text: string } | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    setErrors([]);
    setOk(null);
    if (!fileList || !fileList.length) return;
    const files = await Promise.all(
      Array.from(fileList).map(async (f) => ({ name: f.name, size: f.size, text: f.size > 1024 * 1024 ? '' : await f.text() }))
    );
    const r = parseUpload(files) as
      | { ok: true; raw: unknown; summary: { services: number; links: number; changes: number; unsure: number } }
      | { ok: false; errors: string[] };
    if (!r.ok) {
      setErrors(r.errors);
      return;
    }
    const s = r.summary;
    setOk({
      raw: r.raw,
      label: files.map((f) => f.name).join(', '),
      text: `${s.services} services, ${s.links} links (${s.unsure} not confirmed)` + (s.changes ? `, ${s.changes} listed changes` : ''),
    });
  };

  const shown = errors.slice(0, 12);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50" role="dialog" aria-modal="true" aria-label="Use your own data">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Use your own data</h2>
            <p className="text-base text-slate-600 dark:text-slate-300 mt-1">
              Upload your services and the links between them. The same check runs on them. Your file stays in this browser tab. Nothing is sent or saved.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">1. Get the template</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={linkBtn} onClick={() => download('before-it-breaks-template.json', TEMPLATE_JSON, 'application/json')}>
              <Download className="w-4 h-4" /> Template (JSON)
            </button>
            <button type="button" className={linkBtn} onClick={() => download('services.csv', TEMPLATE_SERVICES_CSV, 'text/csv')}>
              <Download className="w-4 h-4" /> services.csv
            </button>
            <button type="button" className={linkBtn} onClick={() => download('links.csv', TEMPLATE_LINKS_CSV, 'text/csv')}>
              <Download className="w-4 h-4" /> links.csv
            </button>
            <button type="button" className={linkBtn} onClick={() => download('changes.csv', TEMPLATE_CHANGES_CSV, 'text/csv')}>
              <Download className="w-4 h-4" /> changes.csv (optional)
            </button>
          </div>
          <ul className="text-sm text-slate-600 dark:text-slate-300 list-disc pl-5 space-y-0.5">
            <li>Services: id, name, owner, criticality (Tier 0, Tier 1 or Tier 2). Optional: domain, type.</li>
            <li>Links: source (the one that depends), target (the one it depends on), kind (API, Data, Event, Auth), strength (Hard, Soft, Unknown), evidence (Confirmed, Observed, Inferred, Unknown).</li>
            <li>Changes are optional. Without them you pick a service and a change yourself.</li>
          </ul>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">2. Choose your file</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">One JSON file, or the services and links CSV files together (select both at once).</p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".json,.csv,application/json,text/csv"
            onChange={(e) => handleFiles(e.target.files)}
            aria-label="Choose your data file"
            className="block w-full text-sm text-slate-700 dark:text-slate-200 file:mr-3 file:px-4 file:py-2 file:rounded-lg file:border-0 file:bg-indigo-600 file:text-white file:font-medium"
          />
        </div>

        {errors.length > 0 && (
          <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-800 dark:text-red-200 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Could not use this file. Fix these and choose it again:
            </div>
            <ul className="list-disc pl-5 space-y-1">
              {shown.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
            {errors.length > shown.length && <p>...and {errors.length - shown.length} more.</p>}
          </div>
        )}

        {ok && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-sm text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              File is valid: {ok.text}.
            </span>
            <button
              type="button"
              onClick={() => onUse(ok.raw, ok.label)}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-lg bg-[#4F46E5] hover:bg-indigo-700 text-white font-semibold"
            >
              <Upload className="w-4 h-4" /> Use this data
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
