const fs = require('node:fs');

const input = (n) => (process.env[`INPUT_${n.toUpperCase()}`] || '').trim();
const setOut = (n, v) => fs.appendFileSync(process.env.GITHUB_OUTPUT, `${n}<<EOF\n${v}\nEOF\n`);
const fail = (m) => { process.stdout.write(`::error::${m}\n`); process.exit(1); };

const ENDPOINT = input('endpoint') || 'https://mcp.hokmah.dev/mcp';
const TIMEOUT = Number(input('timeout_ms') || 60000);

async function mcp(method, params, sid) {
  const h = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  if (sid) h['mcp-session-id'] = sid;
  const r = await fetch(ENDPOINT, { method: 'POST', headers: h, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(TIMEOUT) });
  const text = await r.text();
  const nextSid = r.headers.get('mcp-session-id') || sid;
  for (const blk of text.split(/\r?\n\r?\n/)) {
    const d = blk.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('\n');
    if (d) { try { return { env: JSON.parse(d), sid: nextSid }; } catch {} }
  }
  return { env: text ? JSON.parse(text) : {}, sid: nextSid };
}

(async () => {
  try {
    const repoUrl = input('repo_url'); if (!repoUrl) throw new Error('repo_url is required');
    const branch = input('branch') || 'main';
    const query = input('query') || 'impact analysis for this pull request';
    const { sid } = await mcp('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'hokmah-action', version: '1.0.0' } });
    await mcp('notifications/initialized', {}, sid);
    const { env } = await mcp('tools/call', { name: 'hokmah_analyze', arguments: { repo_url: repoUrl, branch, query } }, sid);
    const res = env.result || {};
    const text = (res.content || []).find(c => c.type === 'text')?.text || '';
    let p = {}; try { p = JSON.parse(text); } catch { p = { raw: text }; }
    const risk = p.risk_score ?? '';
    const files = Array.isArray(p.affected_files) ? p.affected_files : [];
    const summary = res.isError ? `Hokmah error: ${text.slice(0, 200)}` : `Hokmah · risk=${risk} · ${files.length} file(s)`;
    setOut('risk_score', String(risk));
    setOut('affected_files', JSON.stringify(files));
    setOut('summary', summary);
    const evt = process.env.GITHUB_EVENT_PATH ? JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')) : {};
    const pr = evt.pull_request?.number;
    const token = input('github_token');
    if (pr && token && input('post_comment') !== 'false') {
      const [owner, repo] = (process.env.GITHUB_REPOSITORY || '/').split('/');
      const body = `## 🧠 Hokmah · Architectural Impact\n\n${summary}\n\n\`\`\`\n${text.slice(0, 1500)}\n\`\`\`\n\n<sub>Powered by [hokmah.dev](https://hokmah.dev)</sub>`;
      await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${pr}/comments`, { method: 'POST', headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' }, body: JSON.stringify({ body }) });
    }
  } catch (e) { fail(`Hokmah: ${e.message}`); }
})();
