/** The text of a pull request: complete enough that somebody can judge it without asking back? The form is .github/PULL_REQUEST_TEMPLATE.md. */

/** What one sees in the game when it changes. */
const VISIBLE = /^(src\/(content|kit)\/|src\/modules\/(engine\/(world|terrain|streets|buildings|vegetation|water|sky|render|environment|lights|street-props|landmarks|vehicles)|ui)\/|public\/(worlds|textures|characters)\/)/;
const isDocument = (f) => /\.md$/.test(f) || f.startsWith('docs/') || f.startsWith('.github/');
/** Paragraphs below a heading, without the comments of the form. */
function section(text, title) {
  const body = text.replace(/<!--(?! report )[\s\S]*?-->/g, ''), start = body.search(new RegExp(`^##\\s+${title}\\s*$`, 'mi'));
  if (start < 0) return null;
  const rest = body.slice(body.indexOf('\n', start) + 1), end = rest.search(/^##\s/m);
  return (end < 0 ? rest : rest.slice(0, end)).trim();
}

/** `isPart(sha)`: is this commit in the branch? `since(sha)`: files that changed after it. */
export function judgeText(text, { files, isPart, since }) {
  const out = [], say = (name, ok, said) => out.push({ name, ok, said });
  const what = section(text, 'What and why');
  say('Text: what and why', !!what && what.length >= 60, what ? `${what.length} characters` : 'the heading "What and why" is missing');
  const issue = /\b(Fixes|Part of)\s+#(\d+)/i.exec(text);
  say('Text: issue', !!issue, issue ? issue[0] : 'name the issue: "Fixes #12" or "Part of #12"');

  const pictures = section(text, 'Pictures') ?? '', count = (pictures.match(/!\[[^\]]*\]\(https:\/\/[^)]+\)|<img\s[^>]*src="https:\/\//g) ?? []).length, nothing = /Nothing to see:\s*\S.{8,}/i.test(pictures);
  const visible = files.some((f) => VISIBLE.test(f) && !isDocument(f) && !/\.test\.ts$/.test(f));
  say('Text: pictures', !visible || count >= 2 || nothing, nothing ? 'none, with a reason' : `${count} pictures${visible && count < 2 ? '; what one sees changes, so before and after are needed (or "Nothing to see: <reason>")' : ''}`);

  const found = /<!-- report ([0-9a-f]{40}) (complete|not complete) -->/.exec(text);
  if (!found) say('Text: report', false, 'paste shots/report.md, written by `npm run report`, below "Report"');
  else {
    const [, sha, state] = found, later = isPart(sha) ? since(sha).filter((f) => !isDocument(f)) : null;
    say('Text: report', state === 'complete' && later?.length === 0, state !== 'complete' ? 'the pasted report says that something fails' : !later ? `${sha.slice(0, 7)} is no commit of this branch` : later.length ? `${later.length} files changed after the report was made: run it again` : `made for ${sha.slice(0, 7)}`);
  }
  const untried = section(text, 'Not tried');
  say('Text: not tried', !!untried && untried.length >= 4, untried ? 'filled in' : 'say under "Not tried" what you did not check or what still differs; "nothing" is an answer');
  const open = (text.match(/^\s*[-*] \[ \]/gm) ?? []).length;
  say('Text: promises', open === 0 && /^\s*[-*] \[x\]/im.test(text), open ? `${open} boxes are not ticked` : /\[x\]/i.test(text) ? 'all ticked' : 'the list of promises is missing');
  return out;
}
