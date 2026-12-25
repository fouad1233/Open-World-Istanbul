/** Reads declarations out of TypeScript text without a compiler: names, one-line signatures, first doc sentence, members. */

const OPEN = '([{', CLOSE = ')]}';

/** Calls `visit(char, index, depth)` for code only: strings, templates, regular comments are skipped. Returns the stop index. */
function walk(text, from, visit) {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '/') i = (text.indexOf('\n', i) + text.length) % text.length;
    else if (c === '/' && text[i + 1] === '*') i = text.indexOf('*/', i) + 1 || text.length;
    else if (c === "'" || c === '"' || c === '`') {
      for (i++; i < text.length && text[i] !== c; i++) if (text[i] === '\\') i++;
    } else {
      if (CLOSE.includes(c)) depth--;
      if (visit(c, i, depth) === true) return i;
      if (OPEN.includes(c)) depth++;
    }
  }
  return text.length;
}

const squeeze = (s, max = 260) => {
  const t = s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ').replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/,? \)/g, ')').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

const cleanDoc = (s) => s.replace(/^\/\*\*?|\*\/$/g, '').replace(/^\s*\* ?/gm, '').replace(/\s+/g, ' ').trim().slice(0, 400);

/** Doc comment that ends right before `at` (only blanks and `export`/`declare` words between). */
function docBefore(text, at) {
  const before = text.slice(Math.max(0, at - 1500), at), end = before.trimEnd();
  if (!end.endsWith('*/')) return '';
  const start = end.lastIndexOf('/**');
  return start < 0 || end.indexOf('*/', start) < end.length - 2 ? '' : cleanDoc(end.slice(start));
}

const lineCounter = (text) => {
  let at = 0, line = 1;
  return (i) => {
    if (i < at) at = 0, line = 1;
    for (; at < i; at++) if (text.charCodeAt(at) === 10) line++;
    return line;
  };
};

/** Members of an interface or class whose `{` is at `open`. */
export function members(text, open, isClass = false) {
  const out = [], line = lineCounter(text);
  let start = open + 1;
  const push = (end, cut = end) => {
    const raw = text.slice(start, cut), lead = /^(\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/.exec(raw)[0], sig = squeeze(raw.slice(lead.length));
    const m = /^(?:(?:readonly|static|async|get|set|public|override) )*(?:'([^']+)'|"([^"]+)"|\[?([\w$#]+))/.exec(sig), name = m && (m[1] ?? m[2] ?? m[3]);
    if (name && !(isClass && /^(private|protected|declare|#|_|constructor)/.test(sig))) {
      const docs = [...lead.matchAll(/\/\*\*[\s\S]*?\*\//g)].at(-1);
      out.push({ name, sig, doc: docs ? cleanDoc(docs[0]) : '', line: line(start + lead.length) });
    }
    start = end + 1;
  };
  walk(text, open + 1, (c, i, depth) => {
    if (depth < 0) {
      if (text.slice(start, i).trim()) push(i);
      return true;
    }
    if (depth) return false;
    if (c === ';') push(i);
    // A method body ends the member; an initialiser or a type literal does not.
    else if (isClass && c === '}' && !/[=:]\s*\{/.test(text.slice(start, i).split(')').at(-1).slice(0, 80))) {
      const body = bodyStart(text, start, i);
      push(i, body);
    }
    return false;
  });
  return out;
}

function bodyStart(text, from, to) {
  let found = to;
  walk(text, from, (c, i, depth) => {
    if (i >= to) return true;
    if (c === '{' && depth === 0 && !/[:|&<,]\s*$/.test(text.slice(from, i))) {
      found = i;
      return true;
    }
    return false;
  });
  return found;
}

const DECLARATION = /^[ \t]*(export )?(?:default )?(?:declare )?(?:async )?(?:abstract )?(function\*?|const|class|interface|type) ([\w$]+)/gm;

/** `all`: interfaces inside `declare module` blocks too (contracts); otherwise only what is exported. */
export function declarations(text, { all = false } = {}) {
  const out = [], line = lineCounter(text);
  for (const m of text.matchAll(DECLARATION)) {
    const [whole, exported, kind, name] = m;
    if (!exported && !(all && kind === 'interface')) continue;
    const at = m.index, after = at + whole.length;
    let end = text.length, list = [];
    if (kind === 'interface' || kind === 'class') {
      end = walk(text, after, (c, i, depth) => c === '{' && depth === 0);
      list = members(text, end, kind === 'class');
    } else if (kind === 'type') end = walk(text, after, (c, i, depth) => c === ';' && depth === 0);
    else if (kind === 'const') {
      end = walk(text, after, (c, i, depth) => depth === 0 && ((c === '=' && text[i + 1] === '>') || c === ';' || (c === '=' && text[i + 1] !== '>' && !/^\s*(async )?(\(|<|\w+ =>)/.test(text.slice(i + 1, i + 40)))));
    } else {
      const close = walk(text, text.indexOf('(', after) + 1, (c, i, depth) => depth < 0);
      end = bodyStart(text, close + 1, text.length);
    }
    out.push({ name, kind: kind.replace('*', ''), sig: squeeze(text.slice(at, end).replace(/^\s*(export )?(default )?(declare )?/, '')), doc: docBefore(text, at), line: line(at + (whole.length - whole.trimStart().length)), ...(list.length ? { members: list } : {}) });
  }
  return out;
}

/** `services.get('x')`, `events.on('y')`, `jobs.run('z')` with their lines. */
export function references(text) {
  const out = [], line = lineCounter(text);
  for (const m of text.matchAll(/\b(services|events|jobs)\s*\??\.(get|tryGet|provide|on|once|emit|run|main)(?:<[^>(]*>)?\(\s*'([\w:/-]+)'/g)) out.push({ what: m[1].slice(0, -1), verb: m[2], target: m[3], line: line(m.index) });
  return out;
}
