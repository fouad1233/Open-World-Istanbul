/**
 * Counts what a fragment shader really does: every straight piece of the WGSL that three.js writes adds its operations to a counter,
 * so a branch that is not taken costs nothing. Scalar operations: a * b of two vec3 counts 3; a division or a root counts 1,
 * sin, cos, exp and log 4, pow 9; signs, casts and picking components are free. Texture reads are counted apart.
 * `counted(code)` is the same shader that paints the two numbers instead of a colour. It runs in the page, so it stands alone.
 */
export function wgslCounter() {
  const EACH = {
    floor: 1, ceil: 1, fract: 1, trunc: 1, round: 1, sign: 1, saturate: 1, abs: 1, min: 1, max: 1, step: 1, select: 1, sqrt: 1, inverseSqrt: 1, clamp: 2, mix: 3, smoothstep: 7, fma: 1, pow: 9,
    sin: 4, cos: 4, tan: 8, asin: 4, acos: 4, atan: 4, atan2: 6, exp: 4, exp2: 4, log: 4, log2: 4, dpdx: 1, dpdy: 1, fwidth: 3, dpdxCoarse: 1, dpdyCoarse: 1, dpdxFine: 1, dpdyFine: 1, degrees: 1, radians: 1,
  };
  const SCALAR = new Set(['length', 'dot', 'distance', 'determinant']), LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
  const vector = (t) => Number(/^vec(\d)/.exec(t)?.[1] ?? 1), matrix = (t) => /^mat(\d)x(\d)/.exec(t)?.slice(1).map(Number), inner = (t) => t.slice(t.indexOf('<') + 1, t.lastIndexOf('>'));
  const element = (t) => (matrix(t) ? `vec${matrix(t)[1]}<f32>` : t.startsWith('array') ? inner(t).replace(/,\d+u?$/, '') : t.startsWith('vec') ? inner(t) : t);

  function tokens(code) {
    const text = code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' '), out = [], find = /\s+|((?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?[fiuh]?|0x[\da-fA-F]+u?|[A-Za-z_]\w*|&&|\|\||<<=|>>=|<<|>>|<=|>=|==|!=|->|\+\+|--|[-+*/%&|^]=|.)/gy;
    for (let m; (m = find.exec(text)); ) if (m[1]) out.push(m[1]);
    return out;
  }

  return function counted(code) {
    const t = tokens(code), structs = {}, globals = {}, returns = {}, unknown = new Set();
    let at = 0, names = {}, ops = 0, reads = 0;
    const next = () => t[at++], eat = (x) => {
      if (t[at] !== x) throw new Error(`"${x}" expected, "${t.slice(at - 6, at + 6).join(' ')}" found`);
      at++;
    };
    const type = () => {
      let out = next();
      if (t[at] !== '<') return out;
      let depth = 0;
      do {
        const x = next();
        out += x;
        depth += x === '<' ? 1 : x === '>' ? -1 : x === '>>' ? -2 : 0;
      } while (depth > 0);
      return out;
    };
    const attributes = () => {
      let out = '';
      while (t[at] === '@') {
        out += ` ${next()}${next()}`;
        if (t[at] === '(') while (true) {
          const x = next();
          out += x;
          if (x === ')') break;
        }
      }
      return out;
    };
    const list = () => {
      const out = [];
      eat('(');
      while (t[at] !== ')') {
        out.push(expression());
        if (t[at] === ',') at++;
      }
      eat(')');
      return out;
    };
    function call(name) {
      const kind = t[at] === '<' ? (at--, type()) : name, args = list(), widest = args.reduce((a, b) => (vector(b) > vector(a) ? b : a), args[0] ?? 'f32'), w = vector(widest);
      if (/^(vec|mat|array|f32|i32|u32|bool|f16)/.test(kind) || structs[kind]) return kind;
      if (name.startsWith('texture')) {
        if (/Dimensions|Num/.test(name)) return /_3d|cube_a/.test(args[0]) ? 'vec3<u32>' : 'vec2<u32>';
        if (name === 'textureStore') return 'void';
        reads++;
        return /Compare/.test(name) || args[0].startsWith('texture_depth') ? (name.startsWith('textureGather') ? 'vec4<f32>' : 'f32') : `vec4<${/<([fiu]32)/.exec(args[0])?.[1] ?? 'f32'}>`;
      }
      if (returns[name]) return returns[name];
      if (SCALAR.has(name)) return (ops += name === 'dot' ? 2 * w - 1 : name === 'length' ? 2 * w : 3 * w), 'f32';
      if (name === 'any' || name === 'all') return (ops += w - 1), 'bool';
      if (name === 'arrayLength') return 'u32';
      if (name === 'bitcast') return kind.slice(8, -1);
      if (name === 'transpose') return kind;
      if (name === 'normalize') ops += 3 * w;
      else if (name === 'cross') ops += 9;
      else if (name === 'reflect') ops += 4 * w;
      else if (name in EACH) ops += EACH[name] * w;
      else unknown.add(name);
      return widest;
    }
    function primary() {
      const x = next();
      let kind;
      if (x === '(') {
        kind = expression();
        eat(')');
      } else if (x === '-' || x === '!' || x === '~' || x === '&' || x === '*') return primary();
      else if (/^[\d.]/.test(x)) kind = /u$/.test(x) ? 'u32' : /^\d+i?$/.test(x) ? 'i32' : 'f32';
      else if (x === 'true' || x === 'false') kind = 'bool';
      else if (t[at] === '(' || (t[at] === '<' && /^(vec\d|mat\dx\d|array|bitcast)$/.test(x))) kind = call(x);
      else kind = names[x] ?? globals[x] ?? 'f32';
      while (t[at] === '.' || t[at] === '[') {
        if (next() === '[') {
          expression();
          eat(']');
          kind = element(kind);
        } else {
          const part = next();
          kind = structs[kind]?.[part] ?? (part.length > 1 ? `vec${part.length}<${element(kind)}>` : element(kind));
        }
      }
      return kind;
    }
    function expression(level = 0) {
      if (level === LEVELS.length) return primary();
      let a = expression(level + 1);
      while (LEVELS[level].includes(t[at])) {
        const sign = next(), b = expression(level + 1), [m, n] = [matrix(a), matrix(b)], w = Math.max(vector(a), vector(b));
        if (sign === '*' && m && n) (ops += n[0] * m[1] * (2 * m[0] - 1)), (a = `mat${n[0]}x${m[1]}<f32>`);
        else if (sign === '*' && m && vector(b) > 1) (ops += m[1] * (2 * m[0] - 1)), (a = `vec${m[1]}<f32>`);
        else if (sign === '*' && n && vector(a) > 1) (ops += n[0] * (2 * n[1] - 1)), (a = `vec${n[0]}<f32>`);
        else {
          ops += m || n ? 16 : w;
          a = vector(b) > vector(a) || n ? b : a;
          if (/^([=!]=|[<>]=?)$/.test(sign)) a = w > 1 ? `vec${w}<bool>` : 'bool';
        }
      }
      return a;
    }
    const taken = (from) => t.slice(from, at).join(' ');
    /** Text of one simple statement; its cost stays in `ops` and `reads`. */
    function simple() {
      const from = at;
      if (['let', 'var', 'const'].includes(t[at])) {
        at++;
        if (t[at] === '<') while (next() !== '>');
        const name = next();
        let kind = t[at] === ':' ? (at++, type()) : undefined;
        if (t[at] === '=') {
          at++;
          const found = expression();
          kind ??= found;
        }
        names[name] = kind;
        return taken(from);
      }
      if (t[at] === '_') at++;
      else {
        const left = primary();
        if (/^[-+*/%&|^]=$|^(<<|>>)=$/.test(t[at] ?? '')) ops += vector(left);
        if (t[at] === '++' || t[at] === '--') return at++, ops++, taken(from);
      }
      if (/^([-+*/%&|^]|<<|>>)?=$/.test(t[at] ?? '')) {
        at++;
        expression();
      }
      return taken(from);
    }
    function block(main) {
      let out = '', run = '', cost = [0, 0];
      const save = () => ((cost[0] += ops), (cost[1] += reads), (ops = reads = 0));
      const flush = () => {
        save();
        out += `${cost[0] || cost[1] ? `owi_n += vec2<f32>( ${cost[0]}.0, ${cost[1]}.0 );\n` : ''}${run}`;
        run = '';
        cost = [0, 0];
      };
      eat('{');
      while (t[at] !== '}') {
        const from = at;
        if (t[at] === ';') at++;
        else if (t[at] === '{') flush(), (out += block(main));
        else if (t[at] === 'if') {
          let text = '';
          while (t[at] === 'if') {
            const head = at++;
            expression();
            // The condition belongs to what runs before the branch; the counts of the inside belong to the inside.
            save();
            const condition = taken(head), had = cost;
            text += `${condition} ${block(main)}`;
            cost = had;
            if (t[at] !== 'else') break;
            text += ` ${next()} `;
            if (t[at] === '{') {
              const kept = cost;
              text += block(main);
              cost = kept;
              break;
            }
          }
          flush();
          out += `${text}\n`;
        } else if (t[at] === 'for' || t[at] === 'while' || t[at] === 'loop') {
          flush();
          const head = at, word = next();
          if (word === 'for') {
            eat('(');
            if (t[at] !== ';') simple();
            ops = reads = 0;
            eat(';');
            if (t[at] !== ';') expression();
            eat(';');
            if (t[at] !== ')') simple();
            eat(')');
          } else if (word === 'while') expression();
          const each = `owi_n += vec2<f32>( ${ops}.0, ${reads}.0 );`, text = taken(head);
          ops = reads = 0;
          out += `${text} {\n${each}\n${block(main).replace('{', '')}`;
        } else if (t[at] === 'return') {
          at++;
          if (t[at] !== ';') expression();
          run += main ? 'return owi_out();\n' : `${taken(from)};\n`;
          eat(';');
        } else if (['break', 'continue', 'discard'].includes(t[at])) (run += `${next()};\n`), eat(';');
        else (run += `${simple()};\n`), eat(';');
      }
      eat('}');
      flush();
      return `{\n${out}}\n`;
    }

    // First the names: a function may call one that is written further down.
    for (let i = 0; i < t.length; i++) if (t[i] === 'fn') {
      let j = i + 2, depth = 0;
      do depth += t[j] === '(' ? 1 : t[j] === ')' ? -1 : 0;
      while ((j++, depth > 0));
      if (t[j] === '->') {
        at = j + 1;
        attributes();
        returns[t[i + 1]] = type();
      } else returns[t[i + 1]] = 'void';
    }
    at = 0;
    let out = 'var<private> owi_n : vec2<f32>;\n', main = '';
    while (at < t.length) {
      const from = at;
      if (['diagnostic', 'enable', 'requires', 'alias', 'const', 'override'].includes(t[at])) {
        while (next() !== ';');
        out = taken(from).startsWith('const') || t[from] === 'alias' || t[from] === 'override' ? `${out}${taken(from)}\n` : `${taken(from)}\n${out}`;
        continue;
      }
      const tags = attributes();
      if (t[at] === 'struct') {
        at++;
        const name = next(), parts = (structs[name] = {});
        eat('{');
        while (t[at] !== '}') {
          attributes();
          const part = next();
          eat(':');
          parts[part] = type();
          if (t[at] === ',') at++;
        }
        eat('}');
        if (t[at] === ';') at++;
        out += `${taken(from)}\n`;
      } else if (t[at] === 'var') {
        at++;
        if (t[at] === '<') while (next() !== '>');
        const name = next();
        if (t[at] === ':') at++, (globals[name] = type());
        while (next() !== ';');
        out += `${taken(from)}\n`;
      } else if (t[at] === 'fn') {
        at++;
        const name = next(), isMain = tags.includes('@fragment');
        names = {};
        eat('(');
        while (t[at] !== ')') {
          attributes();
          const part = next();
          eat(':');
          names[part] = type();
          if (t[at] === ',') at++;
        }
        eat(')');
        const head = taken(from);
        let result = '';
        if (t[at] === '->') {
          const arrow = at++;
          attributes();
          type();
          result = taken(arrow);
        }
        if (isMain) main = name;
        out += `${head} ${isMain ? '-> OwiOut' : result} ${block(isMain).replace(/\}\n$/, isMain ? 'return owi_out();\n}\n' : '}\n')}`;
      } else throw new Error(`"${t.slice(at, at + 8).join(' ')}" is not understood`);
    }
    if (/frag_depth/.test(code)) throw new Error('writes its own depth');
    out += 'struct OwiOut { @location( 0 ) ops : vec4<f32>, @location( 1 ) reads : vec4<f32>, @location( 2 ) pixels : vec4<f32> };\nfn owi_out() -> OwiOut { return OwiOut( vec4<f32>( owi_n.x ), vec4<f32>( owi_n.y ), vec4<f32>( 1.0 ) ); }\n';
    return { code: out.replace(/@\s+(\w)/g, '@$1').replace(/@ /g, '@'), main, unknown: [...unknown] };
  };
}
