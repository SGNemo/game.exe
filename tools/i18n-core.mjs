// Herz der Übersetzung: findet deutsche Texte im TypeScript-Code und setzt beim Bauen __T("Text", [Werte]) ein,
// aber nur für Texte, die in src/lang/en/*.json stehen. Der Quellcode selbst bleibt deutsch und unverändert.
//
// Ein Text = eine Zeichenkette oder das Stück einer Vorlage zwischen zwei HTML-Tags (<b>, <em>, <i> bleiben drin),
// dazu title/aria-label/placeholder. ${...} wird zu {0}, {1} … in Lese-Reihenfolge.
import { parseSync } from 'vite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replaceAll('\\', '/');
const EN = ROOT + 'src/lang/en/';
/** Dateien, deren Texte zugleich Kennungen sind (Unterkategorien der Leiste). Übersetzt wird erst bei der Anzeige mit __T(). */
const SKIP = new Set(['places.ts']);

/** Alle Wörterbücher zusammen. Schlüssel „datei.ts|Text“ gilt nur für diese Datei. */
export function loadDict() {
  const out = {};
  for (const f of readdirSync(EN).filter(f => f.endsWith('.json')).sort()) {
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(EN + f, 'utf8')))) {
      if (k in out && out[k] !== v) throw new Error(`Übersetzung doppelt und verschieden: „${k}“ (${f})`);
      out[k] = v;
    }
  }
  return out;
}

const H0 = '\uE000', H1 = '\uE001'; // Klammern um die Nummer einer Lücke
const HOLE = /\uE000(\d+)\uE001/g;
const INLINE = '(?!\\/?(?:b|em|i|strong)>)';
const TAG = new RegExp(`<${INLINE}[a-zA-Z/!][^<>]*>`, 'g');
const ATTR = /\b(title|aria-label|placeholder)="([^"]*)"/g;

/** Textstücke [von, bis] in einer Zeichenkette mit Lücken. */
function runs(s) {
  const out = [];
  const add = (a, b) => {
    while (a < b && /\s/.test(s[a])) a++;
    while (b > a && /\s/.test(s[b - 1])) b--;
    if (b > a) out.push([a, b]);
  };
  let at = 0;
  for (const m of s.matchAll(TAG)) {
    add(at, m.index);
    for (const x of m[0].matchAll(ATTR)) {
      const a = m.index + x.index + x[1].length + 2;
      add(a, a + x[2].length);
    }
    at = m.index + m[0].length;
  }
  add(at, s.length);
  return out;
}

function keyOf(run) {
  const holes = [];
  const key = run.replace(HOLE, (_, i) => { holes.push(Number(i)); return `{${holes.length - 1}}`; }).replace(/\s*\n\s*/g, ' ');
  return { key, holes };
}

/** Felder, deren Wert eine Kennung ist und kein Anzeige-Text. */
const ID_PROPS = new Set(['id', 'group', 'cat', 'kind', 'sheet', 'anim', 'type', 'key', 'code']);
/** Aufrufe, deren Argumente mit Kennungen vergleichen. */
const ID_CALLS = new Set(['includes', 'has', 'get', 'set', 'indexOf', 'startsWith', 'endsWith', 'split', 'replace', 'replaceAll', 'querySelector', 'querySelectorAll', 'getItem', 'setItem', 'boughtIn']);

const nameOf = n => n?.type === 'Identifier' ? n.name : n?.type === 'Literal' ? n.value : null;

function visitStrings(program, fn) {
  const walk = (x, parent) => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { for (const y of x) walk(y, parent); return; }
    switch (x.type) {
      case 'ImportDeclaration': case 'ExportAllDeclaration': case 'ImportExpression':
      case 'TSTypeAliasDeclaration': case 'TSInterfaceDeclaration': case 'TSTypeAnnotation': case 'TSTypeParameterInstantiation': case 'TSEnumDeclaration':
        return;
      case 'TSAsExpression': case 'TSSatisfiesExpression': walk(x.expression, x); return;
      case 'TaggedTemplateExpression': walk(x.quasi.expressions, x); return;
      case 'ExpressionStatement': if (x.directive) return; break;
      case 'Property': case 'PropertyDefinition':
        if (x.computed) walk(x.key, x);
        if (ID_PROPS.has(nameOf(x.key)) && x.value?.type === 'Literal') return;
        walk(x.value, x); return;
      case 'MemberExpression': walk(x.object, x); if (x.computed && x.property.type !== 'Literal') walk(x.property, x); return;
      case 'BinaryExpression':
        if (/^[!=]==?$|^in$/.test(x.operator)) { for (const y of [x.left, x.right]) if (y.type !== 'Literal') walk(y, x); return; }
        break;
      case 'SwitchCase': if (x.test?.type !== 'Literal') walk(x.test, x); walk(x.consequent, x); return;
      case 'CallExpression': {
        const m = x.callee.type === 'MemberExpression' ? nameOf(x.callee.property) : nameOf(x.callee);
        if (ID_CALLS.has(m) && (x.callee.type === 'MemberExpression' || m === 'boughtIn')) {
          if (x.callee.type === 'MemberExpression' && x.callee.object.type !== 'ArrayExpression') walk(x.callee.object, x);
          // Ersetzungen dürfen Text enthalten, der gesuchte Teil nicht
          for (const [i, a] of x.arguments.entries()) if (a.type !== 'Literal' || (i > 0 && /^replace/.test(m))) walk(a, x);
          return;
        }
        break;
      }
      case 'NewExpression': if (/^(Set|Map|RegExp|URL)$/.test(nameOf(x.callee))) return; break;
      case 'Literal': if (typeof x.value === 'string') fn(x, parent); return;
      case 'TemplateLiteral': fn(x, parent); return;
    }
    for (const k in x) if (k !== 'type' && k !== 'start' && k !== 'end') walk(x[k], x);
  };
  walk(program, null);
  return walk;
}

const flat = n => n.type === 'Literal' ? n.value : n.quasis.map((q, i) => (i ? H0 + (i - 1) + H1 : '') + q.value.cooked).join('');

export function findTexts(file, src) {
  const out = [];
  const { program } = parseSync(file, src);
  const fn = n => {
    const s = flat(n);
    for (const [a, b] of runs(s)) { const k = keyOf(s.slice(a, b)); out.push({ key: k.key, holes: k.holes.length, at: n.start }); }
    if (n.type === 'TemplateLiteral') for (const e of n.expressions) visitStrings(e, fn);
  };
  visitStrings(program, fn);
  return out;
}

const escT = s => s.replace(/[`\\]|\$(?=\{)/g, '\\$&').replace(/\r/g, '\\r');

/** Quelltext mit eingesetzten Übersetzungen, null = nichts zu tun. */
export function transform(file, src, dict) {
  const base = file.split('/').pop();
  const known = k => (base + '|' + k) in dict ? base : k in dict ? '' : null;
  let any = false;
  // Ausdruck [von, bis] mit schon übersetzten Teilen darin
  const render = (node, from, to) => {
    const edits = [];
    visitStrings(node, n => {
      const s = flat(n);
      const inner = n.type === 'TemplateLiteral' ? n.expressions.map(e => render(e, e.start, e.end)) : [];
      const hits = [];
      for (const [a, b] of runs(s)) {
        const { key, holes } = keyOf(s.slice(a, b)), f = known(key);
        if (f !== null) hits.push({ a, b, call: `__TX(${JSON.stringify(key)}${holes.length || f ? `, [${holes.map(i => inner[i]).join(', ')}]` : ''}${f ? `, ${JSON.stringify(f)}` : ''})` });
      }
      const holesBack = t => escT(t).replace(HOLE, (_, i) => '${' + inner[i] + '}');
      if (!hits.length) {
        if (n.type === 'TemplateLiteral') n.expressions.forEach((e, i) => edits.push([e.start, e.end, inner[i]]));
        return;
      }
      any = true;
      let out;
      if (hits.length === 1 && hits[0].a === 0 && hits[0].b === s.length) out = hits[0].call;
      else {
        let at = 0; out = '`';
        for (const h of hits) { out += holesBack(s.slice(at, h.a)) + '${' + h.call + '}'; at = h.b; }
        out += holesBack(s.slice(at)) + '`';
      }
      edits.push([n.start, n.end, out]);
    });
    edits.sort((p, q) => p[0] - q[0]);
    let r = '', at = from;
    for (const [a, b, t] of edits) { r += src.slice(at, a) + t; at = b; }
    return r + src.slice(at, to);
  };
  const out = render(parseSync(file, src).program, 0, src.length);
  return any ? `import { __T as __TX } from '/src/lang/rt.ts';` + out : null;
}

export function langPlugin() {
  const VID = '\0virtual:kb-en';
  let dict = loadDict();
  return {
    name: 'kruemel-sprache',
    enforce: 'pre',
    resolveId(id) { return id === 'virtual:kb-en' ? VID : null; },
    load(id) { return id === VID ? 'export default ' + JSON.stringify(dict) : null; },
    transform(code, id) {
      const p = id.split('?')[0].replaceAll('\\', '/');
      if (id.includes('?') || !p.startsWith(ROOT + 'src/') || !p.endsWith('.ts') || p.includes('/src/lang/') || SKIP.has(p.split('/').pop())) return null;
      const out = transform(p, code, dict);
      return out === null ? null : { code: out, map: null };
    },
    configureServer(server) {
      server.watcher.on('change', f => {
        if (!f.replaceAll('\\', '/').startsWith(EN)) return;
        try { dict = loadDict(); } catch (e) { server.config.logger.error(String(e)); return; }
        server.moduleGraph.invalidateAll();
        server.ws.send({ type: 'full-reload' });
      });
    },
  };
}
