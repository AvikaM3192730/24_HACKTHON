import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SCENARIOS,
  getMitigations,
  getRules,
  getSummary,
  getWhy,
  loadGraph,
  prepareGraph,
  runWhatIf,
} from './adapter.js';
import { AdvancedView } from './components/AdvancedView';
import { ReportView } from './components/ReportView';
import { SimpleResultView } from './components/SimpleResultView';
import { SimpleWizard } from './components/SimpleWizard';
import { TopBar } from './components/TopBar';
import { UploadDialog } from './components/UploadDialog';
import type {
  ChangeType,
  DatasetName,
  GraphChange,
  GraphData,
  ImpactSummary,
  MitigationItem,
  WhatIfResult,
} from './types';

export default function App() {
  // Light theme by default; Advanced view OFF by default (Simple Wizard is default)
  const [isDark, setIsDark] = useState(false);
  const [isAdvancedView, setIsAdvancedView] = useState(false);
  const [simpleScreen, setSimpleScreen] = useState<'wizard' | 'result'>('wizard');
  const [dataset] = useState<DatasetName>('ps04');
  const [scenario, setScenario] = useState<string>(SCENARIOS[0].id);
  const scenarioRef = useRef(scenario);
  scenarioRef.current = scenario;
  const [reloadSeq, setReloadSeq] = useState(0);
  const [customRaw, setCustomRaw] = useState<unknown>(null);
  const [customLabel, setCustomLabel] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [graph, setGraph] = useState<GraphData | null>(null);
  const [isLoadingGraph, setIsLoadingGraph] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [componentId, setComponentId] = useState<string>('');
  const [changeType, setChangeType] = useState<ChangeType>('Unavailable');
  const [activeChangeId, setActiveChangeId] = useState<string | null>(null);
  const [result, setResult] = useState<WhatIfResult | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const executeWhatIf = useCallback(
    (g: GraphData, compId: string, cType: ChangeType) => {
      setResult(runWhatIf(g, compId, cType, scenarioRef.current) as WhatIfResult);
    },
    []
  );

  // Load the real graph, then run the first change from the change list
  useEffect(() => {
    let cancelled = false;
    async function init() {
      setIsLoadingGraph(true);
      setLoadError(null);
      try {
        const loaded = (customRaw ? prepareGraph(customRaw) : await loadGraph(dataset)) as GraphData;
        setSimpleScreen('wizard');
        if (cancelled) return;
        setGraph(loaded);
        const first = loaded.changes?.[0] ?? null;
        const comp = first?.component ?? loaded.nodes?.[0]?.id ?? '';
        const type: ChangeType = first?.type ?? 'Unavailable';
        setComponentId(comp);
        setChangeType(type);
        setActiveChangeId(first?.id ?? null);
        if (comp) executeWhatIf(loaded, comp, type);
      } catch (err) {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load the system map.');
      } finally {
        if (!cancelled) setIsLoadingGraph(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [dataset, reloadSeq, customRaw, executeWhatIf]);

  // Re-run the check when the scenario changes
  useEffect(() => {
    if (graph && componentId) executeWhatIf(graph, componentId, changeType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario]);

  const summary: ImpactSummary = useMemo(() => getSummary(result) as ImpactSummary, [result]);
  const mitigations: MitigationItem[] = useMemo(
    () => getMitigations(graph, result) as MitigationItem[],
    [graph, result]
  );
  const rules = useMemo(() => getRules(graph), [graph]);

  // Simple mode
  const handleTryExample = () => {
    const ex = graph?.changes?.[0];
    if (!ex) return;
    setComponentId(ex.component);
    setChangeType(ex.type);
    setActiveChangeId(ex.id);
  };

  const handleShowSimpleResults = () => {
    if (!graph || !componentId) return;
    executeWhatIf(graph, componentId, changeType);
    setSimpleScreen('result');
  };

  // Advanced view
  const handleRunWhatIf = () => {
    if (!graph || !componentId) return;
    setActiveChangeId(null);
    executeWhatIf(graph, componentId, changeType);
  };

  const handleSelectScenario = (change: GraphChange) => {
    if (!graph) return;
    setComponentId(change.component);
    setChangeType(change.type);
    setActiveChangeId(change.id);
    executeWhatIf(graph, change.component, change.type);
  };

  // Saves the report as a PDF through the browser's print dialog.
  const handleExport = () => {
    if (!graph || !result) return;
    window.print();
  };

  return (
    <>
      <div className="app-shell h-screen w-screen flex flex-col overflow-hidden bg-white text-slate-900 dark:bg-[#080E1A] dark:text-slate-100">
        <TopBar
          graph={graph}
          result={result}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onExportMarkdown={handleExport}
          loadError={loadError}
          onRetryLoad={() => setReloadSeq((s) => s + 1)}
          isAdvancedView={isAdvancedView}
          onToggleAdvancedView={() => setIsAdvancedView((v) => !v)}
          onOpenUpload={() => setUploadOpen(true)}
          customLabel={customLabel}
          onUseBuiltIn={() => {
            setCustomRaw(null);
            setCustomLabel(null);
          }}
        />
        {uploadOpen && (
          <UploadDialog
            onClose={() => setUploadOpen(false)}
            onUse={(raw, label) => {
              setCustomRaw(raw);
              setCustomLabel(label);
              setUploadOpen(false);
            }}
          />
        )}

        {!isAdvancedView ? (
          simpleScreen === 'wizard' ? (
            <SimpleWizard
              graph={graph}
              componentId={componentId}
              onChangeComponent={(id) => {
                setComponentId(id);
                setActiveChangeId(null);
              }}
              changeType={changeType}
              onChangeType={(ct) => {
                setChangeType(ct);
                setActiveChangeId(null);
              }}
              onTryExample={handleTryExample}
              onShowResults={handleShowSimpleResults}
              isLoadingGraph={isLoadingGraph}
            />
          ) : (
            <SimpleResultView
              graph={graph}
              result={result}
              summary={summary}
              mitigations={mitigations}
              onBackToWizard={() => setSimpleScreen('wizard')}
              onGoAdvanced={() => setIsAdvancedView(true)}
              onDownloadReport={handleExport}
              isDark={isDark}
            />
          )
        ) : (
          <AdvancedView
            graph={graph}
            result={result}
            summary={summary}
            mitigations={mitigations}
            componentId={componentId}
            changeType={changeType}
            activeChangeId={activeChangeId}
            onChangeComponent={(id) => {
              setComponentId(id);
              setActiveChangeId(null);
            }}
            onChangeType={(t) => {
              setChangeType(t);
              setActiveChangeId(null);
            }}
            onPickScenario={handleSelectScenario}
            onCheck={handleRunWhatIf}
            isDark={isDark}
            isLoadingGraph={isLoadingGraph}
            scenario={scenario}
            onChangeScenario={setScenario}
            rules={rules}
            getWhy={(id: string) => getWhy(graph, result, id)}
          />
        )}
      </div>
      <ReportView
        graph={graph}
        result={result}
        summary={summary}
        mitigations={mitigations}
        scenario={scenario}
        rules={rules}
      />
    </>
  );
}
