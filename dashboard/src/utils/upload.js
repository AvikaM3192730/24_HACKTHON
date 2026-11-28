/**
 * Upload your own data. Runs in the browser only. Nothing is sent or stored.
 * Reads a JSON file (nodes, links, optional changes) or CSV files (services,
 * links, optional changes), checks them, and builds a graph in the same shape as
 * the built-in graph.json. The impact engine is not touched.
 */

export const KINDS = ['API', 'Data', 'Event', 'Auth'];
export const STRENGTHS = ['Hard', 'Soft', 'Unknown'];
export const EVIDENCES = ['Confirmed', 'Observed', 'Inferred', 'Unknown'];
export const CHANGE_TYPES = [
  'Unavailable',
  'API incompatible',
  'Data incompatible',
  'Event incompatible',
  'Auth incompatible',
  'Schema incompatible',
];
export const URGENCIES = ['Emergency', 'Planned'];
export const MAX_SERVICES = 400;
export const MAX_LINKS = 4000;
export const MAX_BYTES = 1024 * 1024;

const RULES =
  'Impact flows provider -> consumer. High = hard confirmed link, Degraded = soft confirmed link, Uncertain = inferred or unknown. Path risk is the weakest link, strongest path wins. Simulated exposure, not an outage prediction.';

// ---------- templates ----------
export const TEMPLATE_JSON = JSON.stringify(
  {
    nodes: [
      { id: 'S1', name: 'web-app', owner: 'Team Web', criticality: 'Tier 1', domain: 'Frontend', type: 'API' },
      { id: 'S2', name: 'checkout-api', owner: 'Team Shop', criticality: 'Tier 0', domain: 'Commerce', type: 'API' },
      { id: 'S3', name: 'payments-gateway', owner: 'Team Pay', criticality: 'Tier 0', domain: 'Billing', type: 'Gateway' },
      { id: 'S4', name: 'orders-db', owner: 'Team Shop', criticality: 'Tier 0', domain: 'Commerce', type: 'Database' },
      { id: 'S5', name: 'email-worker', owner: 'Team Comms', criticality: 'Tier 2', domain: 'Platform', type: 'Worker' },
      { id: 'S6', name: 'reports-job', owner: 'Team Data', criticality: 'Tier 2', domain: 'Analytics', type: 'Scheduler' },
    ],
    links: [
      { source: 'S1', target: 'S2', kind: 'API', strength: 'Hard', evidence: 'Confirmed' },
      { source: 'S2', target: 'S3', kind: 'API', strength: 'Hard', evidence: 'Observed' },
      { source: 'S2', target: 'S4', kind: 'Data', strength: 'Hard', evidence: 'Confirmed' },
      { source: 'S5', target: 'S2', kind: 'Event', strength: 'Soft', evidence: 'Confirmed' },
      { source: 'S6', target: 'S4', kind: 'Data', strength: 'Soft', evidence: 'Inferred' },
      { source: 'S3', target: 'S5', kind: 'Event', strength: 'Unknown', evidence: 'Inferred' },
    ],
    changes: [
      { id: 'C1', component: 'S4', type: 'Schema incompatible', urgency: 'Planned', description: 'Rename columns in orders-db' },
      { id: 'C2', component: 'S3', type: 'Unavailable', urgency: 'Emergency', description: 'Payments gateway down' },
    ],
  },
  null,
  2
);
export const TEMPLATE_SERVICES_CSV =
  'id,name,owner,criticality,domain,type\n' +
  'S1,web-app,Team Web,Tier 1,Frontend,API\n' +
  'S2,checkout-api,Team Shop,Tier 0,Commerce,API\n' +
  'S3,payments-gateway,Team Pay,Tier 0,Billing,Gateway\n' +
  'S4,orders-db,Team Shop,Tier 0,Commerce,Database\n' +
  'S5,email-worker,Team Comms,Tier 2,Platform,Worker\n' +
  'S6,reports-job,Team Data,Tier 2,Analytics,Scheduler\n';
export const TEMPLATE_LINKS_CSV =
  'source,target,kind,strength,evidence\n' +
  'S1,S2,API,Hard,Confirmed\n' +
  'S2,S3,API,Hard,Observed\n' +
  'S2,S4,Data,Hard,Confirmed\n' +
  'S5,S2,Event,Soft,Confirmed\n' +
  'S6,S4,Data,Soft,Inferred\n' +
  'S3,S5,Event,Unknown,Inferred\n';
export const TEMPLATE_CHANGES_CSV =
  'id,component,type,urgency,description\n' +
  'C1,S4,Schema incompatible,Planned,Rename columns in orders-db\n' +
  'C2,S3,Unavailable,Emergency,Payments gateway down\n';

// ---------- CSV ----------
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let q = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') {
        if (s[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

function csvToObjects(text) {
  const rows = parseCsv(text);
  if (!rows.length) return { header: [], items: [] };
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const items = rows.slice(1).map((r, i) => {
    const o = { __row: i + 2 };
    header.forEach((h, j) => { if (h) o[h] = (r[j] ?? '').trim(); });
    return o;
  });
  return { header, items };
}

// ---------- helpers ----------
const str = (v) => (v === undefined || v === null ? '' : String(v).trim());
function pick(list, value) {
  const v = str(value).toLowerCase();
  return list.find((x) => x.toLowerCase() === v) || null;
}
function tier(value) {
  const v = str(value).toLowerCase().replace(/\s+/g, ' ');
  if (['tier 0', 'tier0', '0', 'critical'].includes(v)) return 'Tier 0';
  if (['tier 1', 'tier1', '1', 'high'].includes(v)) return 'Tier 1';
  if (['tier 2', 'tier2', '2', 'medium'].includes(v)) return 'Tier 2';
  if (['tier 3', 'tier3', '3', 'low'].includes(v)) return 'Low';
  return null;
}
const list = (a) => a.join(', ');

/**
 * files: [{ name, text }]. Returns { ok: true, raw, summary } or { ok: false, errors: string[] }.
 */
export function parseUpload(files) {
  const errors = [];
  if (!files || !files.length) return { ok: false, errors: ['No file chosen. Pick a JSON file, or the services and links CSV files.'] };

  let nodesIn = null;
  let linksIn = null;
  let changesIn = null;
  let where = { n: 'service', l: 'link', c: 'change' };

  for (const f of files) {
    if (f.size > MAX_BYTES) errors.push(`"${f.name}" is bigger than 1 MB. Split it or remove columns you do not need.`);
  }
  if (errors.length) return { ok: false, errors };

  const jsonFiles = files.filter((f) => /\.json$/i.test(f.name));
  const csvFiles = files.filter((f) => /\.csv$/i.test(f.name));
  const other = files.filter((f) => !/\.(json|csv)$/i.test(f.name));
  if (other.length) {
    return { ok: false, errors: [`"${other[0].name}" is not a .json or .csv file. Use the template to see the format.`] };
  }
  if (jsonFiles.length && csvFiles.length) {
    return { ok: false, errors: ['Choose either one JSON file or the CSV files, not both together.'] };
  }
  if (jsonFiles.length > 1) return { ok: false, errors: ['Choose just one JSON file.'] };

  if (jsonFiles.length) {
    let data;
    try {
      data = JSON.parse(jsonFiles[0].text.replace(/^\uFEFF/, ''));
    } catch (e) {
      return { ok: false, errors: [`"${jsonFiles[0].name}" is not valid JSON (${e.message}). Check for a missing comma, bracket or quote.`] };
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, errors: ['The JSON file should be an object with a "nodes" list and a "links" list. See the template.'] };
    }
    nodesIn = data.nodes ?? data.services;
    linksIn = data.links;
    changesIn = data.changes ?? null;
    if (!Array.isArray(nodesIn)) errors.push('The file has no "nodes" list (your services). See the template.');
    if (!Array.isArray(linksIn)) errors.push('The file has no "links" list (who depends on whom). See the template.');
    if (changesIn !== null && !Array.isArray(changesIn)) errors.push('"changes" should be a list, or left out.');
    if (errors.length) return { ok: false, errors };
    nodesIn = nodesIn.map((o, i) => ({ ...(o && typeof o === 'object' ? o : {}), __row: i + 1 }));
    linksIn = linksIn.map((o, i) => ({ ...(o && typeof o === 'object' ? o : {}), __row: i + 1 }));
    if (changesIn) changesIn = changesIn.map((o, i) => ({ ...(o && typeof o === 'object' ? o : {}), __row: i + 1 }));
    where = { n: 'Service', l: 'Link', c: 'Change' };
    where.fmt = (w, r) => `${w} number ${r}`;
  } else {
    where = { n: 'Services file', l: 'Links file', c: 'Changes file' };
    where.fmt = (w, r) => `${w}, row ${r}`;
    for (const f of csvFiles) {
      const { header, items } = csvToObjects(f.text);
      if (header.includes('component')) changesIn = items;
      else if (header.includes('source') && header.includes('target')) linksIn = items;
      else if (header.includes('id') && header.includes('name')) nodesIn = items;
      else errors.push(`Could not tell what "${f.name}" is. Services need the columns id, name, owner, criticality. Links need source, target, kind, strength, evidence.`);
    }
    if (!nodesIn && !errors.length) errors.push('The services CSV is missing. It needs the columns id, name, owner, criticality.');
    if (!linksIn && !errors.length) errors.push('The links CSV is missing. It needs the columns source, target, kind, strength, evidence.');
    if (errors.length) return { ok: false, errors };
  }

  const at = (w, r) => (where.fmt ? where.fmt(w, r) : `${w} ${r}`);
  const push = (msg) => errors.push(msg);

  if (nodesIn.length < 2) push('Add at least 2 services.');
  if (nodesIn.length > MAX_SERVICES) push(`Too many services (${nodesIn.length}). The limit is ${MAX_SERVICES}.`);
  if (linksIn.length < 1) push('Add at least 1 link.');
  if (linksIn.length > MAX_LINKS) push(`Too many links (${linksIn.length}). The limit is ${MAX_LINKS}.`);
  if (errors.length) return { ok: false, errors };

  // services
  const nodes = [];
  const idSet = new Set();
  const byName = new Map();
  nodesIn.forEach((o) => {
    const w = at(where.n, o.__row);
    const id = str(o.id);
    const name = str(o.name) || id;
    const owner = str(o.owner);
    if (!id) { push(`${w}: "id" is empty. Give every service a short unique id.`); return; }
    if (idSet.has(id)) { push(`${w}: the id "${id}" is used twice. Every service needs its own id.`); return; }
    idSet.add(id);
    if (!owner) push(`${w} ("${name}"): "owner" is empty. Add the team that owns it.`);
    const crit = tier(o.criticality);
    if (!str(o.criticality)) push(`${w} ("${name}"): "criticality" is empty. Use Tier 0, Tier 1 or Tier 2 (or Critical, High, Medium, Low).`);
    else if (!crit) push(`${w} ("${name}"): criticality "${str(o.criticality)}" is not recognised. Use Tier 0, Tier 1 or Tier 2 (or Critical, High, Medium, Low).`);
    const key = name.toLowerCase();
    byName.set(key, byName.has(key) ? null : id);
    nodes.push({
      id,
      name,
      domain: str(o.domain) || 'Uploaded',
      type: str(o.type) || 'Service',
      criticality: crit || 'Low',
      version: str(o.version) || '',
      owner,
      dependents: 0,
      unsure: false,
      unsureReason: null,
    });
  });
  const resolve = (v) => {
    const s = str(v);
    if (idSet.has(s)) return s;
    const n = byName.get(s.toLowerCase());
    return n || null;
  };

  // links
  const links = [];
  const seen = new Set();
  const nameOf = new Map(nodes.map((n) => [n.id, n.name]));
  linksIn.forEach((o) => {
    const w = at(where.l, o.__row);
    const s = resolve(o.source);
    const t = resolve(o.target);
    let bad = false;
    if (!str(o.source)) { push(`${w}: "source" is empty. It is the service that depends on another.`); bad = true; }
    else if (!s) { push(`${w}: source "${str(o.source)}" is not in your services list.`); bad = true; }
    if (!str(o.target)) { push(`${w}: "target" is empty. It is the service being depended on.`); bad = true; }
    else if (!t) { push(`${w}: target "${str(o.target)}" is not in your services list.`); bad = true; }
    if (!bad && s === t) { push(`${w}: a service cannot depend on itself (${str(o.source)}).`); bad = true; }
    const kind = pick(KINDS, o.kind);
    const strength = pick(STRENGTHS, o.strength);
    const evidence = pick(EVIDENCES, o.evidence);
    if (!kind) { push(`${w}: "kind" is ${str(o.kind) ? `"${str(o.kind)}"` : 'empty'}. Use one of: ${list(KINDS)}.`); bad = true; }
    if (!strength) { push(`${w}: "strength" is ${str(o.strength) ? `"${str(o.strength)}"` : 'empty'}. Use one of: ${list(STRENGTHS)}.`); bad = true; }
    if (!evidence) { push(`${w}: "evidence" is ${str(o.evidence) ? `"${str(o.evidence)}"` : 'empty'}. Use one of: ${list(EVIDENCES)}.`); bad = true; }
    if (bad) return;
    const dup = `${s}>${t}>${kind}`;
    if (seen.has(dup)) { push(`${w}: this link (${str(o.source)} to ${str(o.target)}, ${kind}) is listed twice.`); return; }
    seen.add(dup);
    let unsure = false;
    let reason = null;
    if (evidence === 'Inferred') { unsure = true; reason = 'this link is inferred from indirect evidence, not confirmed'; }
    else if (evidence === 'Unknown') { unsure = true; reason = 'it is not known whether this link is confirmed'; }
    else if (strength === 'Unknown') { unsure = true; reason = 'it is not known how strongly this link is relied on'; }
    const link = { source: s, target: t, kind, strength, evidence, unsure, unsureReason: reason };
    const tl = o.telemetry;
    if (tl && typeof tl === 'object' && Number.isFinite(tl.calls) && Number.isFinite(tl.errorRate)) {
      link.telemetry = {
        calls: tl.calls,
        observations: Number.isFinite(tl.observations) ? tl.observations : 0,
        errorRate: tl.errorRate,
        avgLatencyMs: Number.isFinite(tl.avgLatencyMs) ? tl.avgLatencyMs : 0,
        lastSeen: str(tl.lastSeen),
      };
    }
    links.push(link);
  });

  // changes (optional)
  const changes = [];
  const changeIds = new Set();
  (changesIn || []).forEach((o) => {
    const w = at(where.c, o.__row);
    const comp = resolve(o.component);
    const type = pick(CHANGE_TYPES, o.type);
    let bad = false;
    if (!comp) { push(`${w}: component "${str(o.component)}" is not in your services list.`); bad = true; }
    if (!type) { push(`${w}: type "${str(o.type)}" is not recognised. Use one of: ${list(CHANGE_TYPES)}.`); bad = true; }
    let urgency = 'Planned';
    if (str(o.urgency)) {
      urgency = pick(URGENCIES, o.urgency);
      if (!urgency) { push(`${w}: urgency "${str(o.urgency)}" should be Planned or Emergency, or left empty.`); bad = true; }
    }
    if (bad) return;
    let id = str(o.id) || `C${changes.length + 1}`;
    if (changeIds.has(id)) { push(`${w}: the change id "${id}" is used twice.`); return; }
    changeIds.add(id);
    changes.push({
      id,
      component: comp,
      type,
      urgency,
      description: str(o.description) || `Proposed change to ${nameOf.get(comp)}: ${type}.`,
    });
  });

  if (errors.length) return { ok: false, errors };

  // derived fields: transitive dependents, and which services touch an unsure link
  const consumers = new Map(nodes.map((n) => [n.id, []]));
  for (const l of links) consumers.get(l.target).push(l.source);
  for (const n of nodes) {
    const seenIds = new Set();
    const stack = [n.id];
    while (stack.length) {
      const x = stack.pop();
      for (const c of consumers.get(x) || []) {
        if (c !== n.id && !seenIds.has(c)) { seenIds.add(c); stack.push(c); }
      }
    }
    n.dependents = seenIds.size;
    const mine = links.filter((l) => l.unsure && (l.source === n.id || l.target === n.id));
    if (mine.length) {
      n.unsure = true;
      n.unsureReason =
        `${mine.length} link(s) on this service are not confirmed: ` +
        mine.map((l) => `${nameOf.get(l.source)} -> ${nameOf.get(l.target)} (${l.unsureReason})`).join('; ');
    }
  }

  const now = new Date().toISOString();
  const raw = {
    dataset: 'custom',
    scannedAt: now,
    scanNote: { previousScannedAt: null, addedNodes: [], removedNodes: [], addedLinks: [], removedLinks: [] },
    history: [],
    rules: RULES,
    nodes,
    links,
    changes,
  };
  return {
    ok: true,
    raw,
    summary: { services: nodes.length, links: links.length, changes: changes.length, unsure: links.filter((l) => l.unsure).length },
  };
}
