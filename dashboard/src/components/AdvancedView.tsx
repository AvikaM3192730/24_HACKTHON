import { Info, Play } from 'lucide-react';
import { linkCheckLabel } from '../adapter';
import { useMemo, useState } from 'react';
import type {
  ChangeType,
  GraphChange,
  GraphData,
  ImpactSummary,
  MitigationItem,
  WhatIfResult,
} from '../types';
import {
  CHANGE_TYPES,
  buildSimpleTrafficSentence,
} from '../utils/formatters';
import { SCENARIOS, getKindLine } from '../adapter.js';
import { DependencyGraph } from './DependencyGraph';

interface AdvancedViewProps {
  graph: GraphData | null;
  result: WhatIfResult | null;
  summary: ImpactSummary;
  mitigations: MitigationItem[];
  componentId: string;
  changeType: ChangeType;
  activeChangeId: string | null;
  onChangeComponent: (id: string) => void;
  onChangeType: (t: ChangeType) => void;
  onPickScenario: (c: GraphChange) => void;
  onCheck: () => void;
  isDark: boolean;
  isLoadingGraph: boolean;
  scenario: string;
  onChangeScenario: (s: string) => void;
  rules: string[];
  getWhy: (id: string) => { rule: string; text: string }[];
}

const NO_FILTERS = {
  search: '',
  level: 'all' as const,
  owner: 'all',
  onlyUnsure: false,
  hideUnaffected: true,
};

const selectCls =
  'w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40';

const cardCls =
  'rounded-3xl bg-white dark:bg-[#0B1222] border border-indigo-100 dark:border-slate-800 shadow-lg shadow-indigo-100/70 dark:shadow-none p-6';

function SectionTitle({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <span className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white font-bold flex items-center justify-center text-sm shrink-0">
        {n}
      </span>
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 leading-tight">{title}</h2>
        {hint && <p className="text-sm text-slate-500 dark:text-slate-400">{hint}</p>}
      </div>
    </div>
  );
}

export function AdvancedView({
  graph,
  result,
  summary,
  mitigations,
  componentId,
  changeType,
  activeChangeId,
  onChangeComponent,
  onChangeType,
  onPickScenario,
  onCheck,
  isDark,
  isLoadingGraph,
  scenario,
  onChangeScenario,
  rules,
  getWhy,
}: AdvancedViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const nodes = graph?.nodes ?? [];
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const maxHop = useMemo(
    () => Object.values(result?.affected ?? {}).reduce((m, e) => Math.max(m, e.distance), 0),
    [result]
  );
  const selectedEntry = selectedId ? result?.affected?.[selectedId] ?? null : null;
  const selectedNode = selectedId ? nodeMap.get(selectedId) ?? null : null;
  const changedName = nodeMap.get(componentId)?.name ?? componentId;

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gradient-to-br from-indigo-50 via-slate-50 to-white dark:from-[#0B1020] dark:via-[#080E1A] dark:to-[#080E1A]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            The full picture
          </h2>
          <p className="text-lg text-slate-600 dark:text-slate-300">
            Same check as the simple view, with the map and the reasons shown.
          </p>
        </div>

        {/* 1. Pick the change */}
        <section className={cardCls}>
          <SectionTitle n={1} title="Pick a change" hint="Choose one from the change list, or set it yourself." />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 md:col-span-2">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Change list</span>
              <select
                className={selectCls}
                value={activeChangeId ?? ''}
                onChange={(e) => {
                  const c = graph?.changes?.find((x) => x.id === e.target.value);
                  if (c) onPickScenario(c);
                }}
              >
                <option value="">Pick from the list...</option>
                {(graph?.changes ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} {nodeMap.get(c.component)?.name ?? c.component}, {c.type}, {c.urgency}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">What is changing</span>
              <select className={selectCls} value={componentId} onChange={(e) => onChangeComponent(e.target.value)}>
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>{n.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">What happens to it</span>
              <select className={selectCls} value={changeType} onChange={(e) => onChangeType(e.target.value as ChangeType)}>
                {CHANGE_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Which links to trust</span>
              <select className={selectCls} value={scenario} onChange={(e) => onChangeScenario(e.target.value)}>
                {SCENARIOS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </label>
            <div className="flex items-end">
              <button
                type="button"
                disabled={isLoadingGraph || !componentId}
                onClick={() => { setSelectedId(null); onCheck(); }}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-40 text-white font-semibold shadow-lg shadow-indigo-300/60 dark:shadow-none inline-flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                Check
              </button>
            </div>
          </div>
        </section>

        {/* 2. Result */}
        <section className={cardCls}>
          <SectionTitle n={2} title="What it means" hint={`Changing ${changedName}: ${changeType}`} />
          <p className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {buildSimpleTrafficSentence(summary)}
          </p>
          {result && getKindLine(result) && (
            <p className="text-base text-slate-600 dark:text-slate-300 -mt-2 mb-4">{getKindLine(result)}</p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 p-4">
              <div className="text-3xl font-bold text-rose-700 dark:text-rose-300">{summary.High}</div>
              <div className="text-sm text-rose-800 dark:text-rose-200">Will likely break</div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 p-4">
              <div className="text-3xl font-bold text-amber-700 dark:text-amber-300">{summary.Degraded}</div>
              <div className="text-sm text-amber-800 dark:text-amber-200">May slow down</div>
            </div>
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 dark:bg-slate-900 dark:border-slate-700 p-4">
              <div className="text-3xl font-bold text-slate-700 dark:text-slate-200">{summary.Uncertain}</div>
              <div className="text-sm text-slate-600 dark:text-slate-300">Not sure</div>
            </div>
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50 dark:bg-indigo-950/30 dark:border-indigo-900 p-4">
              <div className="text-3xl font-bold text-indigo-700 dark:text-indigo-300">{summary.direct}</div>
              <div className="text-sm text-indigo-800 dark:text-indigo-200">Directly connected</div>
            </div>
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50 dark:bg-indigo-950/30 dark:border-indigo-900 p-4">
              <div className="text-3xl font-bold text-indigo-700 dark:text-indigo-300">{summary.indirect}</div>
              <div className="text-sm text-indigo-800 dark:text-indigo-200">Reached through others</div>
            </div>
          </div>
        </section>

        {/* 3. Map + why */}
        <section className={cardCls}>
          <SectionTitle n={3} title="The map" hint="Click any box to see why it is affected." />
          <div className="h-[680px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col relative">
            <DependencyGraph
              simple
              graph={graph}
              result={result}
              summary={summary}
              currentHop={maxHop}
              maxHop={maxHop}
              isPlaying={false}
              onTogglePlay={() => {}}
              onStepHop={() => {}}
              onSetHop={() => {}}
              selectedNodeId={selectedId}
              onSelectNode={setSelectedId}
              focusNodeSignal={null}
              filters={NO_FILTERS}
              onToggleLevelFilter={() => {}}
              isDark={isDark}
              onRunChangeFromHere={() => {}}
              isLoadingGraph={isLoadingGraph}
              isFullscreen={false}
              onToggleFullscreen={() => {}}
            />
          </div>
          {selectedNode && selectedEntry ? (
            <div className="mt-4 rounded-2xl border border-indigo-100 dark:border-slate-700 bg-indigo-50/60 dark:bg-slate-900 p-4 space-y-2">
              <div className="font-semibold text-slate-900 dark:text-slate-100">Why is {selectedNode.name} affected?</div>
              <ul className="space-y-1.5">
                {getWhy(selectedNode.id).map((l, i) => (
                  <li key={i} className="flex gap-2.5 text-base text-slate-700 dark:text-slate-200">
                    <span className="shrink-0 w-8 h-6 mt-0.5 rounded-md bg-white dark:bg-slate-800 text-[#4F46E5] dark:text-indigo-300 text-xs font-semibold flex items-center justify-center">{l.rule}</span>
                    <span>{l.text}</span>
                  </li>
                ))}
              </ul>
              {selectedEntry.linkCheck && selectedEntry.linkCheck.total > 0 && (
                <p className="text-base text-slate-700 dark:text-slate-200">
                  <span className="font-semibold">Link check:</span> {linkCheckLabel(selectedEntry.linkCheck)}
                  <span className="block text-sm text-slate-500 dark:text-slate-400">This counts confirmed links on the path. It is not a probability.</span>
                </p>
              )}
              <p className="text-sm text-slate-500 dark:text-slate-400">Owner: {selectedNode.owner}</p>
            </div>
          ) : (
            <p className="mt-4 text-base text-slate-500 dark:text-slate-400">Nothing selected yet.</p>
          )}
        </section>

        {/* 4 + 5 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className={cardCls}>
            <SectionTitle n={4} title="Rules we applied" hint="The PS04 rules the engine uses." />
            <ul className="space-y-3">
              {rules.map((r, i) => (
                <li key={i} className="flex gap-3 text-base text-slate-700 dark:text-slate-200">
                  <span className="mt-2 w-2 h-2 rounded-full bg-[#4F46E5] shrink-0" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className={cardCls}>
            <SectionTitle n={5} title="Before you ship" hint="Check these first." />
            {mitigations.length === 0 ? (
              <p className="text-base text-slate-500 dark:text-slate-400">Nothing to check for this change.</p>
            ) : (
              <ul className="space-y-3">
                {mitigations.map((m) => (
                  <li key={m.id} className="flex gap-3 items-start">
                    <span
                      className={`mt-2 w-2.5 h-2.5 rounded-full shrink-0 ${
                        m.level === 'High' ? 'bg-rose-500' : m.level === 'Uncertain' ? 'bg-slate-400' : 'bg-indigo-400'
                      }`}
                    />
                    <div className="text-base text-slate-700 dark:text-slate-200">{m.text}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300 rounded-2xl bg-white/70 dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 p-4">
          <Info className="w-4 h-4 text-[#4F46E5] mt-0.5 shrink-0" />
          <span>This is a simulation of a change. It shows what could be affected. It is not a prediction of an outage.</span>
        </div>
      </div>
    </div>
  );
}
