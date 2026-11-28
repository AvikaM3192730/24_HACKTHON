import {
  AlertCircle,
  Download,
  HelpCircle,
  Info,
  Moon,
  RefreshCw,
  ShieldAlert,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type {
  GraphData,
  WhatIfResult,
} from '../types';

interface TopBarProps {
  graph: GraphData | null;
  result: WhatIfResult | null;
  isDark: boolean;
  onToggleTheme: () => void;
  onExportMarkdown: () => void;
  loadError: string | null;
  onRetryLoad: () => void;
  isAdvancedView: boolean;
  onToggleAdvancedView: () => void;
  onOpenUpload: () => void;
  customLabel: string | null;
  onUseBuiltIn: () => void;
}

export function TopBar({
  graph,
  result,
  isDark,
  onToggleTheme,
  onExportMarkdown,
  loadError,
  onRetryLoad,
  isAdvancedView,
  onToggleAdvancedView,
  onOpenUpload,
  customLabel,
  onUseBuiltIn,
}: TopBarProps) {
  return (
    <div className="shrink-0 z-30">
      {/* Main Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-4 lg:px-8 py-3 border-b border-indigo-100 dark:border-slate-800 bg-white dark:bg-[#0B1222]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-md shadow-indigo-200 dark:shadow-none flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            Before It Breaks
          </h1>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {(
            <>
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span>Use your own data</span>
              </button>
              {/* Export report as PDF */}
              <button
                type="button"
                disabled={!graph || !result}
                onClick={onExportMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Save as PDF</span>
              </button>

            </>
          )}

          {/* Optional Dark Mode Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Small Advanced View Switch (Top-Right, OFF by default) */}
          <button
            type="button"
            role="switch"
            aria-checked={isAdvancedView}
            onClick={onToggleAdvancedView}
            className="inline-flex items-center gap-2.5 px-3 py-1.5 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Advanced view</span>
            <span
              className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                isAdvancedView
                  ? 'bg-[#4F46E5] justify-end'
                  : 'bg-slate-300 dark:bg-slate-700 justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
            </span>
          </button>
        </div>
      </header>

      {customLabel && (
        <div className="px-4 lg:px-8 py-2.5 bg-indigo-50 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900 flex flex-wrap items-center justify-between gap-3 text-sm text-indigo-900 dark:text-indigo-200">
          <span>Showing your uploaded data ({customLabel}). Nothing is saved; a page refresh goes back to the built-in data.</span>
          <button
            type="button"
            onClick={onUseBuiltIn}
            className="px-3 py-1.5 min-h-[36px] rounded-lg border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 font-medium hover:bg-indigo-100 dark:hover:bg-slate-800"
          >
            Back to built-in data
          </button>
        </div>
      )}

      {/* Friendly Load Error Banner with Retry */}
      {loadError && (
        <div
          role="alert"
          className="px-4 lg:px-8 py-3 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-800 flex flex-wrap items-center justify-between gap-3 text-base text-red-800 dark:text-red-200"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0" />
            <span>Could not load your system map: {loadError}</span>
          </div>
          <button
            type="button"
            onClick={onRetryLoad}
            className="inline-flex items-center gap-2 px-4 min-h-[48px] text-base font-medium rounded-xl border border-red-300 dark:border-red-700 bg-white dark:bg-slate-900 text-red-700 dark:text-red-300 hover:bg-red-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
