import {
  ArrowRight,
  Check,
  ChevronDown,
  DatabaseZap,
  FileDiff,
  HelpCircle,
  Info,
  KeyRound,
  PlugZap,
  PowerOff,
  Radio,
  Search,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeType, GraphData } from '../types';
import { SCHEMA_NOTE_TEXT, SIMPLE_CHANGE_OPTIONS } from '../utils/formatters';
import { NodeTypeIcon } from './NodeTypeIcon';

interface SimpleWizardProps {
  graph: GraphData | null;
  componentId: string;
  onChangeComponent: (id: string) => void;
  changeType: ChangeType;
  onChangeType: (ct: ChangeType) => void;
  onTryExample: () => void;
  onShowResults: () => void;
  isLoadingGraph: boolean;
}

const CHANGE_ICON_MAP: Record<ChangeType, typeof PowerOff> = {
  Unavailable: PowerOff,
  'API incompatible': PlugZap,
  'Data incompatible': FileDiff,
  'Event incompatible': Radio,
  'Auth incompatible': KeyRound,
  'Schema incompatible': DatabaseZap,
};


function StepHelpBadge({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        title={text}
        aria-label={text}
        className="w-7 h-7 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-[#4F46E5] hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors"
      >
        <HelpCircle className="w-4 h-4" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute right-0 top-8 z-30 w-64 p-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-sm leading-snug shadow-lg"
        >
          {text}
        </div>
      )}
    </div>
  );
}

export function SimpleWizard({
  graph,
  componentId,
  onChangeComponent,
  changeType,
  onChangeType,
  onTryExample,
  onShowResults,
  isLoadingGraph,
}: SimpleWizardProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const nodes = graph?.nodes ?? [];

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpen]);

  useEffect(() => {
    if (dropdownOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    } else {
      setSearchQuery('');
    }
  }, [dropdownOpen]);

  const [pickedService, setPickedService] = useState(false);
  const [pickedChange, setPickedChange] = useState(false);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === componentId) ?? null,
    [nodes, componentId]
  );

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return nodes;
    return nodes.filter(
      (n) =>
        n.name.toLowerCase().includes(q) || n.domain.toLowerCase().includes(q)
    );
  }, [nodes, searchQuery]);

  // The four parts with the most dependents, taken from the loaded graph
  const quickChips = useMemo(
    () =>
      [...nodes]
        .sort((a, b) => b.dependents - a.dependents)
        .slice(0, 4)
        .map((n) => ({ id: n.id, label: n.name })),
    [nodes]
  );

  const selectedChangeOption =
    SIMPLE_CHANGE_OPTIONS.find((opt) => opt.type === changeType) ??
    SIMPLE_CHANGE_OPTIONS[0];

  const completedSteps = (pickedService ? 1 : 0) + (pickedChange ? 1 : 0);
  const progressPercent = Math.round((completedSteps / 2) * 100);

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gradient-to-br from-indigo-50 via-slate-50 to-white dark:from-[#0B1020] dark:via-[#080E1A] dark:to-[#080E1A]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
        <div className="space-y-1.5">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            See what could break, <span className="text-[#4F46E5] dark:text-indigo-400">before you ship</span>
          </h2>
          <p className="text-lg text-slate-600 dark:text-slate-300">Three quick steps. No setup needed.</p>
        </div>

        {/* Progress Bar & Try Example Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 max-w-xl space-y-2">
            <div className="flex items-center justify-between text-base font-medium text-slate-700 dark:text-slate-200">
              <span>Check before you ship</span>
              <span className="text-slate-500 dark:text-slate-400 font-mono">
                {completedSteps} of 2 chosen
              </span>
            </div>
            <div
              className="h-2.5 w-full rounded-full bg-indigo-100 dark:bg-slate-800 overflow-hidden"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => { setPickedService(true); setPickedChange(true); onTryExample(); }}
            disabled={isLoadingGraph || nodes.length === 0}
            className="self-start sm:self-auto min-h-[48px] px-3 text-base font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline disabled:opacity-40 whitespace-nowrap"
          >
            Try the example
          </button>
        </div>

        {/* Three Big Numbered Steps Left to Right */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* ==================== STEP 1 ==================== */}
          <section className="rounded-3xl bg-white dark:bg-[#0B1222] border border-indigo-100 dark:border-slate-800 shadow-lg shadow-indigo-100/70 dark:shadow-none p-7 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-200 dark:shadow-none font-bold text-base flex items-center justify-center shrink-0">
                  1
                </span>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  What are you changing?
                </h2>
              </div>
              <StepHelpBadge text="Pick the part of your system that you plan to update." />
            </div>

            {/* Large Searchable Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                disabled={isLoadingGraph || nodes.length === 0}
                onClick={() => setDropdownOpen((o) => !o)}
                aria-expanded={dropdownOpen}
                aria-label="Choose a component to change"
                className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-left text-base font-medium text-slate-900 dark:text-slate-100 flex items-center justify-between gap-3 hover:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-500/40 transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {selectedNode && (
                    <NodeTypeIcon
                      type={selectedNode.type}
                      className="w-5 h-5 text-[#4F46E5] shrink-0"
                    />
                  )}
                  <span className="truncate">
                    {isLoadingGraph
                      ? 'Loading parts...'
                      : selectedNode?.name ?? 'Choose a part...'}
                  </span>
                </span>
                <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
              </button>

              {dropdownOpen && (
                <div className="absolute left-0 right-0 top-[58px] z-30 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
                  <div className="p-2.5 border-b border-slate-200 dark:border-slate-800">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name..."
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 text-base rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                      />
                    </div>
                  </div>
                  <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
                    {filteredNodes.length === 0 ? (
                      <p className="px-3 py-3 text-base text-slate-500 dark:text-slate-400">
                        Nothing matches that search.
                      </p>
                    ) : (
                      filteredNodes.map((n) => {
                        const isSelected = n.id === componentId;
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setPickedService(true); onChangeComponent(n.id);
                              setDropdownOpen(false);
                            }}
                            className={`w-full min-h-[48px] px-3 py-2 rounded-lg text-left text-base flex items-center justify-between gap-2 transition-colors ${
                              isSelected
                                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-200 font-semibold'
                                : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <NodeTypeIcon
                                type={n.type}
                                className="w-4 h-4 shrink-0 text-slate-500"
                              />
                              <span className="truncate">{n.name}</span>
                            </span>
                            {isSelected && (
                              <Check className="w-4 h-4 text-[#4F46E5] shrink-0" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 4 Big Friendly Chips (Plain Names, No IDs) */}
            <div className="space-y-2.5">
              <p className="text-base text-slate-500 dark:text-slate-400">
                Common picks
              </p>
              <div className="grid grid-cols-1 gap-2.5">
                {quickChips.map((chip) => {
                  const isActive = componentId === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => { setPickedService(true); onChangeComponent(chip.id); }}
                      className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-medium transition-colors truncate ${
                        isActive
                          ? 'border-[#4F46E5] bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ==================== STEP 2 ==================== */}
          <section className="rounded-3xl bg-white dark:bg-[#0B1222] border border-indigo-100 dark:border-slate-800 shadow-lg shadow-indigo-100/70 dark:shadow-none p-7 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-200 dark:shadow-none font-bold text-base flex items-center justify-center shrink-0">
                  2
                </span>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  What will happen to it?
                </h2>
              </div>
              <StepHelpBadge text="Choose how this change affects anything connected to it." />
            </div>

            <div className="space-y-2.5">
              {SIMPLE_CHANGE_OPTIONS.map((opt) => {
                const Icon = CHANGE_ICON_MAP[opt.type];
                const isSelected = changeType === opt.type;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    title={opt.tooltip}
                    onClick={() => { setPickedChange(true); onChangeType(opt.type); }}
                    className={`w-full min-h-[52px] px-4 py-2.5 rounded-2xl border text-left flex items-center gap-3.5 transition-colors ${
                      isSelected
                        ? 'border-[#4F46E5] bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-200 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#4F46E5] text-white'
                          : 'bg-indigo-50 text-[#4F46E5] dark:bg-slate-800 dark:text-indigo-300'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-base leading-snug">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {changeType === 'Schema incompatible' && (
              <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 text-sm text-slate-700 dark:text-slate-200 flex items-start gap-2 leading-relaxed">
                <Info className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400 shrink-0 mt-0.5" />
                <span className="flex-1">{SCHEMA_NOTE_TEXT}</span>
                <span
                  title={SCHEMA_NOTE_TEXT}
                  aria-label={SCHEMA_NOTE_TEXT}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0 mt-0.5"
                >
                  <HelpCircle className="w-4 h-4" />
                </span>
              </div>
            )}
          </section>

          {/* ==================== STEP 3 ==================== */}
          <section className="rounded-3xl bg-white dark:bg-[#0B1222] border border-indigo-100 dark:border-slate-800 shadow-lg shadow-indigo-100/70 dark:shadow-none p-7 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-200 dark:shadow-none font-bold text-base flex items-center justify-center shrink-0">
                    3
                  </span>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    See what could break
                  </h2>
                </div>
                <StepHelpBadge text="Press Show me to check every connected part in seconds." />
              </div>

              <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-slate-900/70 border border-indigo-100 dark:border-slate-800 space-y-3 text-base">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    Changing
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {selectedNode?.name ?? 'Pick a component'}
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    What happens
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {selectedChangeOption.label}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                disabled={!selectedNode || isLoadingGraph}
                onClick={onShowResults}
                className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-40 text-white text-lg font-semibold shadow-lg shadow-indigo-300/60 dark:shadow-none inline-flex items-center justify-center gap-2.5 transition-colors"
              >
                <span>Show me</span>
                <ArrowRight className="w-5 h-5" />
              </button>

              <p className="text-center text-base text-slate-500 dark:text-slate-400">
                Takes one click.{' '}
                <button
                  type="button"
                  onClick={() => { setPickedService(true); setPickedChange(true); onTryExample(); }}
                  className="font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline"
                >
                  Try the example
                </button>
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
