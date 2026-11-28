import { SCENARIOS } from '../adapter.js';
import type {
  GraphData,
  ImpactSummary,
  MitigationItem,
  RiskLevel,
  WhatIfResult,
} from '../types';
import {
  SIMPLE_CHANGE_OPTIONS,
  buildSimpleOneLineReason,
} from '../utils/formatters';

interface ReportViewProps {
  graph: GraphData | null;
  result: WhatIfResult | null;
  summary: ImpactSummary;
  mitigations: MitigationItem[];
  scenario: string;
  rules: string[];
}

const GROUPS: { level: RiskLevel; title: string; color: string }[] = [
  { level: 'High', title: 'Will likely break', color: '#B91C1C' },
  { level: 'Degraded', title: 'May slow down', color: '#B45309' },
  { level: 'Uncertain', title: 'Not sure, check by hand', color: '#475569' },
];

// Print-only page. Hidden on screen, shown when the browser prints or saves as PDF.
export function ReportView({ graph, result, summary, mitigations, scenario, rules }: ReportViewProps) {
  if (!graph || !result) return null;
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const target = nodeMap.get(result.componentId);
  const targetName = target?.name ?? result.componentId;
  const changeLabel =
    SIMPLE_CHANGE_OPTIONS.find((o) => o.type === result.changeType)?.label ?? result.changeType;
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  const rows = (level: RiskLevel) =>
    Object.entries(result.affected)
      .filter(([, e]) => e.level === level)
      .sort(([, a], [, b]) => a.distance - b.distance)
      .map(([id, entry]) => {
        const node = nodeMap.get(id);
        if (!node) return null;
        return { id, node, reason: buildSimpleOneLineReason(node, entry, nodeMap, targetName) };
      })
      .filter(Boolean) as { id: string; node: NonNullable<typeof target>; reason: string }[];

  return (
    <div className="print-only report-root">
      <header className="report-head">
        <div>
          <div className="report-kicker">Before It Breaks</div>
          <h1>Change check report</h1>
        </div>
        <div className="report-date">{date}</div>
      </header>

      <section>
        <h2>What changed</h2>
        <table className="report-facts">
          <tbody>
            <tr><th>Component</th><td>{targetName}</td></tr>
            <tr><th>Change type</th><td>{changeLabel} ({result.changeType})</td></tr>
            <tr><th>Scenario</th><td>{SCENARIOS.find((s) => s.id === scenario)?.label ?? scenario}</td></tr>
          </tbody>
        </table>
      </section>

      <section>
        <h2>Summary</h2>
        <div className="report-counts">
          <div className="report-count" style={{ borderColor: '#FCA5A5', background: '#FEF2F2' }}>
            <b style={{ color: '#B91C1C' }}>{summary.High}</b><span>Will likely break</span>
          </div>
          <div className="report-count" style={{ borderColor: '#FCD34D', background: '#FFFBEB' }}>
            <b style={{ color: '#B45309' }}>{summary.Degraded}</b><span>May slow down</span>
          </div>
          <div className="report-count" style={{ borderColor: '#CBD5E1', background: '#F8FAFC' }}>
            <b style={{ color: '#475569' }}>{summary.Uncertain}</b><span>Not sure</span>
          </div>
          <div className="report-count" style={{ borderColor: '#C7D2FE', background: '#EEF2FF' }}>
            <b style={{ color: '#4338CA' }}>{summary.total}</b><span>All affected</span>
          </div>
        </div>
        <p className="report-line">
          {summary.direct} directly connected, {summary.indirect} reached through other parts.
        </p>
      </section>

      <section>
        <h2>What is affected</h2>
        {summary.total === 0 && <p className="report-line">Nothing is exposed by this change.</p>}
        {GROUPS.map((g) => {
          const list = rows(g.level);
          if (list.length === 0) return null;
          return (
            <div key={g.level} className="report-group">
              <h3 style={{ color: g.color }}>{g.title} ({list.length})</h3>
              <table className="report-table">
                <thead><tr><th>Component</th><th>Why</th><th>Owner</th></tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td><b>{r.node.name}</b></td>
                      <td>{r.reason}</td>
                      <td>{r.node.owner}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </section>

      <section>
        <h2>Rules applied</h2>
        <ul className="report-rules">
          {rules.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Before you ship</h2>
        {mitigations.length === 0 ? (
          <p className="report-line">Nothing to check for this change.</p>
        ) : (
          <ol className="report-actions">
            {mitigations.map((m) => (
              <li key={m.id}>{m.text}</li>
            ))}
          </ol>
        )}
      </section>

      <footer className="report-foot">
        This is a simulation, not an outage prediction.
      </footer>
    </div>
  );
}
