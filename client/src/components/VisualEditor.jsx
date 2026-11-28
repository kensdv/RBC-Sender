import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import {
  Bold, Italic, Underline, Link2, AlignLeft, AlignCenter, AlignRight,
  Image as ImageIcon, Type, Square, Minus, Sparkles, GripVertical,
  Trash2, Monitor, Smartphone, Plus, ExternalLink, MousePointerClick,
} from 'lucide-react';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SNIPPETS = {
  heading: '<h1 style="font-size:28px;line-height:1.25;margin:0 0 14px;color:#1b1d16;font-family:Arial,Helvetica,sans-serif">New heading</h1>',
  text: '<p style="font-size:15px;line-height:1.65;margin:0 0 14px;color:#3f473b;font-family:Arial,Helvetica,sans-serif">Write your paragraph here. Select it and use AI EDIT to rewrite.</p>',
  button: '<p style="margin:18px 0"><a href="https://example.com" style="display:inline-block;background:#a06659;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:13px 26px;border-radius:8px;font-family:Arial,Helvetica,sans-serif">Click here</a></p>',
  image: '<p style="margin:14px 0"><img src="https://" alt="Image" style="max-width:100%;height:auto;border-radius:8px"></p>',
  divider: '<hr style="border:none;border-top:1px solid #e6d3c8;margin:22px 0">',
  spacer: '<div style="height:24px;line-height:24px">&nbsp;</div>',
  quote: '<blockquote style="border-left:4px solid #a06659;margin:14px 0;padding:4px 16px;color:#4f473b;font-family:Arial,Helvetica,sans-serif">Quote text</blockquote>',
};

function legacyBlocksToHtml(input) {
  try {
    const blocks = JSON.parse(input);
    if (!Array.isArray(blocks)) return '';
    const html = blocks.map((b) => {
      const align = b.align || 'left';
      const color = b.color || '#3f473b';
      const size = b.size || 14;
      switch (b.type) {
        case 'header': return `<h1 style="font-size:${size}px;color:${color};text-align:${align};margin:0 0 14px">${esc(b.text)}</h1>`;
        case 'text': return `<p style="font-size:${size}px;color:${color};text-align:${align};line-height:${b.lineHeight || 1.6};margin:0 0 14px">${esc(b.text)}</p>`;
        case 'button': return `<p style="margin:18px 0"><a href="${esc(b.url || '#')}" style="display:inline-block;padding:${b.padding || '12px 24px'};background:${b.bgColor || '#a06659'};color:${b.color || '#fff'};border-radius:${b.radius || 6}px;text-decoration:none;font-weight:700">${esc(b.text || 'Click here')}</a></p>`;
        case 'image': return `<p style="margin:14px 0"><img src="${esc(b.url || '')}" alt="${esc(b.alt || '')}" style="max-width:100%;border-radius:${b.radius || 0}px"></p>`;
        case 'divider': return `<hr style="border:none;border-top:2px solid ${b.color || '#e6d3c8'};margin:${b.margin || '20px 0'}">`;
        case 'footer': return `<p style="font-size:${size}px;color:${color};text-align:${align};margin:24px 0 0">${esc(b.text)}</p>`;
        case 'social': return `<p style="margin:14px 0;text-align:${align}">${(b.icons || []).map((i) => `<a href="${esc(i.url || '#')}" style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;background:${esc(i.bgColor || '#1b1d16')};color:#fff;border-radius:50%;text-decoration:none;margin-right:6px">${esc(i.icon || 'S')}</a>`).join('')}</p>`;
        default: return '';
      }
    }).join('');
    return `<div style="max-width:600px;margin:0 auto;padding:24px;background:#fffdfa;font-family:Arial,Helvetica,sans-serif">${html}</div>`;
  } catch { return ''; }
}

function normalizeHtml(input) {
  let html = String(input || '').trim();
  if (!html) return '';
  if (html.startsWith('[')) html = legacyBlocksToHtml(html) || html;
  if (/<html[\s>]/i.test(html)) {
    try {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      html = doc.body.innerHTML;
    } catch { /* keep as-is */ }
  }
  return html;
}

function blockLabel(el) {
  const tag = el.tagName.toLowerCase();
  if (tag === 'img') return el.getAttribute('alt') || 'Image';
  if (tag === 'hr') return 'Divider';
  if (tag === 'table') return 'Table / section';
  if (tag === 'a') return el.textContent?.trim() || 'Link';
  const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
  if (text) return text.slice(0, 62);
  if (el.querySelector('img')) return 'Image';
  if (el.querySelector('a')) return el.querySelector('a').textContent?.trim() || 'Button / link';
  return tag.toUpperCase();
}

function VisualEditor({ draft, updateDraft, token, assets, setAssets, onClose }) {
  const [viewMode, setViewMode] = useState('desktop');
  const [wire, setWire] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedInfo, setSelectedInfo] = useState(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [assetPanelOpen, setAssetPanelOpen] = useState(false);
  const [assetName, setAssetName] = useState('');
  const [assetData, setAssetData] = useState('');
  const canvasRef = useRef(null);
  const seq = useRef(0);
  const draggedId = useRef(null);
  const lastHtml = useRef('');

  function collectBlocks() {
    const root = canvasRef.current;
    if (!root) return [];
    let container = root;
    if (root.children.length === 1) container = root.firstElementChild;
    if (container?.tagName === 'TABLE') container = container.tBodies?.[0] || container;
    let nodes = [...(container?.children || [])].filter((n) => !['STYLE', 'SCRIPT', 'LINK', 'META'].includes(n.tagName));
    if (!nodes.length && container) nodes = [container];
    return nodes;
  }

  function refreshWire() {
    const nodes = collectBlocks();
    const list = [];
    for (const el of nodes) {
      if (!el.dataset.veId) el.dataset.veId = `ve${++seq.current}`;
      el.classList.add('ve-live-block');
      el.setAttribute('draggable', 'true');
      list.push({ id: el.dataset.veId, tag: el.tagName.toLowerCase(), label: blockLabel(el) });
    }
    setWire(list);
  }

  function serialize() {
    const root = canvasRef.current;
    if (!root) return;
    const html = root.innerHTML;
    lastHtml.current = html;
    updateDraft('html', html);
    refreshWire();
  }

  function selectBlock(id) {
    setSelectedId(id);
    const root = canvasRef.current;
    root?.querySelectorAll('.ve-live-selected').forEach((n) => n.classList.remove('ve-live-selected'));
    const el = root?.querySelector(`[data-ve-id="${id}"]`);
    if (!el) { setSelectedInfo(null); return; }
    el.classList.add('ve-live-selected');
    const link = el.matches('a') ? el : el.querySelector('a');
    setSelectedInfo({
      id,
      tag: el.tagName.toLowerCase(),
      text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 300),
      href: link?.getAttribute('href') || '',
      color: el.style.color || '',
      align: el.style.textAlign || '',
      size: el.style.fontSize || '',
      hasLink: Boolean(link),
    });
  }

  function applyHtml(next) {
    const root = canvasRef.current;
    if (!root) return;
    root.innerHTML = next;
    serialize();
  }

  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    const initial = normalizeHtml(draft.html);
    root.innerHTML = initial;
    lastHtml.current = initial;
    refreshWire();
    if (initial && initial !== String(draft.html || '').trim()) updateDraft('html', initial);
  }, []);

  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    const incoming = normalizeHtml(draft.html);
    if (!incoming || incoming === lastHtml.current) return;
    if (document.activeElement === root || root.contains(document.activeElement)) return;
    root.innerHTML = incoming;
    lastHtml.current = incoming;
    refreshWire();
  }, [draft.html]);

  function exec(cmd, value = null) {
    const root = canvasRef.current;
    if (!root) return;
    root.focus();
    try { document.execCommand(cmd, false, value); } catch { /* older browser */ }
    serialize();
  }

  function addLink() {
    const root = canvasRef.current;
    if (!root) return;
    root.focus();
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      if (selectedInfo?.hasLink) {
        const el = root.querySelector(`[data-ve-id="${selectedInfo.id}"]`);
        const a = el?.matches('a') ? el : el?.querySelector('a');
        if (a) { const href = window.prompt('Link URL', a.getAttribute('href') || 'https://'); if (href) { a.setAttribute('href', href); serialize(); selectBlock(selectedInfo.id); } }
        return;
      }
      const href = window.prompt('Link URL', 'https://');
      if (href) exec('insertHTML', `<a href="${esc(href)}" style="color:#a06659;text-decoration:underline">${esc(href)}</a>`);
      return;
    }
    const href = window.prompt('Link URL', 'https://');
    if (href) exec('createLink', href);
  }

  function insertBlock(type) {
    const root = canvasRef.current;
    if (!root) return;
    root.focus();
    const snippet = SNIPPETS[type] || SNIPPETS.text;
    try { document.execCommand('insertHTML', false, snippet); } catch { root.insertAdjacentHTML('beforeend', snippet); }
    serialize();
  }

  function deleteSelected() {
    if (!selectedInfo) return;
    const el = canvasRef.current?.querySelector(`[data-ve-id="${selectedInfo.id}"]`);
    if (el) el.remove();
    setSelectedId(null); setSelectedInfo(null);
    serialize();
  }

  function moveBlock(id, dir) {
    const el = canvasRef.current?.querySelector(`[data-ve-id="${id}"]`);
    if (!el) return;
    const sibling = dir < 0 ? el.previousElementSibling : el.nextElementSibling;
    if (!sibling) return;
    if (dir < 0) sibling.before(el); else sibling.after(el);
    serialize();
  }

  function applyStyle(field, value) {
    if (!selectedInfo) return;
    const el = canvasRef.current?.querySelector(`[data-ve-id="${selectedInfo.id}"]`);
    if (!el) return;
    if (field === 'color') el.style.color = value;
    if (field === 'background') el.style.background = value;
    if (field === 'align') el.style.textAlign = value;
    if (field === 'size') el.style.fontSize = value;
    if (field === 'href') {
      const a = el.matches('a') ? el : el.querySelector('a');
      if (a) a.setAttribute('href', value);
    }
    serialize();
    selectBlock(selectedInfo.id);
  }

  function handleDragStart(e, id) {
    draggedId.current = id;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', id); } catch { /* older browser */ }
  }

  function handleDrop(e, targetId) {
    e.preventDefault();
    const sourceId = draggedId.current;
    if (!sourceId || sourceId === targetId) return;
    const root = canvasRef.current;
    const source = root?.querySelector(`[data-ve-id="${sourceId}"]`);
    const target = root?.querySelector(`[data-ve-id="${targetId}"]`);
    if (source && target && source !== target) {
      target.before(source);
      serialize();
    }
    draggedId.current = null;
  }

  async function aiEdit() {
    if (!aiPrompt.trim() || aiBusy) return;
    setAiBusy(true);
    try {
      const root = canvasRef.current;
      const selectedEl = selectedInfo ? root?.querySelector(`[data-ve-id="${selectedInfo.id}"]`) : null;
      const targetHtml = selectedEl ? selectedEl.outerHTML : root.innerHTML;
      const prompt = selectedEl
        ? `Edit ONLY this selected block. Keep the same tags, styles and placeholders outside the requested change. Return only the replacement HTML fragment.\n\nTask: ${aiPrompt}`
        : `Edit this email body. Return the complete body HTML only.\n\nTask: ${aiPrompt}`;
      const res = await api(token, '/api/ai/assist', {
        method: 'POST',
        body: { prompt, subject: draft.subject, html: targetHtml, text: draft.text, target: 'body' },
      });
      let out = String(res.result || '').trim();
      out = out.replace(/^```html\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
      if (!out) throw new Error('AI returned no content');
      if (!/<[a-z][\s\S]*>/i.test(out)) out = `<p style="font-size:15px;line-height:1.65;margin:0 0 14px;color:#3f473b">${esc(out)}</p>`;
      if (selectedEl) selectedEl.outerHTML = out;
      else root.innerHTML = out;
      serialize();
      if (selectedInfo) selectBlock(selectedInfo.id);
      setAiPrompt('');
      setAiOpen(false);
    } catch (err) {
      window.alert(`AI edit failed: ${err.message}`);
    } finally {
      setAiBusy(false);
    }
  }

  function saveAsset() {
    if (!assetName || !assetData) return;
    const dataUrl = assetData.startsWith('data:') ? assetData : `data:image/png;base64,${assetData}`;
    api(token, '/api/assets', { method: 'POST', body: { name: assetName, type: 'image', dataUrl } }).then((r) => {
      setAssets([...assets, { id: r.id, name: assetName, type: 'image', dataUrl, createdAt: new Date().toISOString() }]);
      setAssetName(''); setAssetData('');
    });
  }

  function useAsset(asset) {
    if (!selectedInfo) return;
    applyStyle('href', asset.dataUrl);
    const el = canvasRef.current?.querySelector(`[data-ve-id="${selectedInfo.id}"]`);
    const img = el?.querySelector('img');
    if (img) img.src = asset.dataUrl;
    serialize();
  }

  const selectedEl = selectedInfo ? canvasRef.current?.querySelector(`[data-ve-id="${selectedInfo.id}"]`) : null;
  const selectedLink = selectedEl ? (selectedEl.matches('a') ? selectedEl : selectedEl.querySelector('a')) : null;

  return (
    <div className="visual-editor ve2">
      <div className="ve-toolbar">
        <div className="ve-toolbar-left">
          <span className="ve-title">VISUAL EDITOR</span>
          <span className="ve-sub">Thunderbird-style wireframe · edits write real HTML</span>
        </div>
        <div className="ve-toolbar-actions">
          <button type="button" className={`btn-xs ${viewMode === 'desktop' ? 'btn-solid' : ''}`} onClick={() => setViewMode('desktop')} title="Desktop width"><Monitor size={12} /> DESKTOP</button>
          <button type="button" className={`btn-xs ${viewMode === 'mobile' ? 'btn-solid' : ''}`} onClick={() => setViewMode('mobile')} title="Mobile width"><Smartphone size={12} /> MOBILE</button>
          <button type="button" className="btn-xs" onClick={() => setAssetPanelOpen(!assetPanelOpen)}><ImageIcon size={12} /> ASSETS</button>
          {onClose && <button type="button" className="btn-xs" onClick={onClose} title="Back to HTML editor">CLOSE</button>}
        </div>
      </div>

      <div className="ve2-layout">
        <aside className="ve-wire">
          <div className="ve-panel-title">MESSAGE STRUCTURE</div>
          <div className="ve-wire-list">
            {!wire.length && <div className="ve-wire-empty">No blocks yet. Insert one below.</div>}
            {wire.map((b) => (
              <button
                type="button"
                key={b.id}
                className={`ve-wire-item ${selectedId === b.id ? 'on' : ''}`}
                draggable
                onDragStart={(e) => handleDragStart(e, b.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, b.id)}
                onClick={() => selectBlock(b.id)}
              >
                <GripVertical size={12} className="ve-grip" />
                <span className="ve-wire-tag">{b.tag}</span>
                <span className="ve-wire-label">{b.label}</span>
              </button>
            ))}
          </div>
          <div className="ve-panel-title">INSERT</div>
          <div className="ve-insert-grid">
            <button type="button" className="ve-insert" onClick={() => insertBlock('heading')}><Type size={12} /> H1</button>
            <button type="button" className="ve-insert" onClick={() => insertBlock('text')}><Type size={12} /> TEXT</button>
            <button type="button" className="ve-insert" onClick={() => insertBlock('button')}><Square size={12} /> BUTTON</button>
            <button type="button" className="ve-insert" onClick={() => insertBlock('image')}><ImageIcon size={12} /> IMAGE</button>
            <button type="button" className="ve-insert" onClick={() => insertBlock('divider')}><Minus size={12} /> LINE</button>
            <button type="button" className="ve-insert" onClick={() => insertBlock('spacer')}><Plus size={12} /> SPACE</button>
          </div>
          <div className="ve-panel-title">SELECTED</div>
          {selectedInfo ? (
            <div className="ve-selected-card">
              <div className="ve-selected-tag">{selectedInfo.tag}</div>
              <div className="ve-selected-copy">{selectedInfo.text || 'Visual block'}</div>
              <div className="ve-move-row">
                <button type="button" className="btn-xs" onClick={() => moveBlock(selectedInfo.id, -1)}>UP</button>
                <button type="button" className="btn-xs" onClick={() => moveBlock(selectedInfo.id, 1)}>DOWN</button>
                <button type="button" className="btn-xs btn-danger" onClick={deleteSelected}><Trash2 size={11} /> DELETE</button>
              </div>
            </div>
          ) : <div className="ve-wire-empty">Click a block in the wireframe or canvas.</div>}
        </aside>

        <main className="ve2-canvas">
          <div className="ve-format-bar">
            <button type="button" className="ve-fmt" title="Bold" onClick={() => exec('bold')}><Bold size={14} /></button>
            <button type="button" className="ve-fmt" title="Italic" onClick={() => exec('italic')}><Italic size={14} /></button>
            <button type="button" className="ve-fmt" title="Underline" onClick={() => exec('underline')}><Underline size={14} /></button>
            <span className="ve-fmt-sep" />
            <button type="button" className="ve-fmt" title="Link" onClick={addLink}><Link2 size={14} /></button>
            <button type="button" className="ve-fmt" title="Align left" onClick={() => exec('justifyLeft')}><AlignLeft size={14} /></button>
            <button type="button" className="ve-fmt" title="Align center" onClick={() => exec('justifyCenter')}><AlignCenter size={14} /></button>
            <button type="button" className="ve-fmt" title="Align right" onClick={() => exec('justifyRight')}><AlignRight size={14} /></button>
            <span className="ve-fmt-sep" />
            <button type="button" className={`ve-ai-toggle ${aiOpen ? 'on' : ''}`} onClick={() => setAiOpen(!aiOpen)}><Sparkles size={13} /> AI EDIT</button>
          </div>
          {aiOpen && (
            <div className="ve-ai-row">
              <input
                className="w-input"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') aiEdit(); }}
                placeholder={selectedInfo ? 'Tell AI how to change the selected block...' : 'Tell AI how to change the whole letter...'}
              />
              <button type="button" className="btn-primary" disabled={aiBusy || !aiPrompt.trim()} onClick={aiEdit}>{aiBusy ? 'THINKING...' : 'APPLY'}</button>
            </div>
          )}
          <div className="ve-canvas-hint">
            <MousePointerClick size={12} /> Click a block to select · drag the grip to reorder · edit text directly · this canvas is the final recipient render.
          </div>
          <div className={`ve-paper ${viewMode}`}>
            <div
              ref={canvasRef}
              className="ve-html"
              contentEditable
              suppressContentEditableWarning
              spellCheck
              onInput={serialize}
              onClick={(e) => {
                const block = e.target.closest?.('[data-ve-id]');
                if (block) selectBlock(block.dataset.veId);
                const link = e.target.closest?.('a');
                if (link) e.preventDefault();
              }}
              onDoubleClick={(e) => {
                const link = e.target.closest?.('a');
                if (link?.href) window.open(link.href, '_blank', 'noopener');
              }}
              onDragStart={(e) => {
                const block = e.target.closest?.('[data-ve-id]');
                if (block) handleDragStart(e, block.dataset.veId);
              }}
              onDragOver={(e) => { if (e.target.closest?.('[data-ve-id]')) e.preventDefault(); }}
              onDrop={(e) => {
                const block = e.target.closest?.('[data-ve-id]');
                if (block) handleDrop(e, block.dataset.veId);
              }}
            />
          </div>
        </main>

        <aside className="ve-props">
          <div className="ve-panel-title">PROPERTIES</div>
          {!selectedInfo && <div className="ve-wire-empty">Select a block to style it, change its link, or edit it with AI.</div>}
          {selectedInfo && (
            <div className="ve-props-form">
              <label className="field-label">BLOCK</label>
              <div className="ve-props-tag">{selectedInfo.tag} <span className="dim">{selectedInfo.id}</span></div>
              <label className="field-label">TEXT COLOR</label>
              <input className="w-input" type="color" value={selectedInfo.color || '#3f473b'} onChange={(e) => applyStyle('color', e.target.value)} />
              <label className="field-label">ALIGN</label>
              <select className="w-select" value={selectedInfo.align || 'left'} onChange={(e) => applyStyle('align', e.target.value)}>
                <option value="left">LEFT</option><option value="center">CENTER</option><option value="right">RIGHT</option>
              </select>
              <label className="field-label">FONT SIZE</label>
              <input className="w-input" value={selectedInfo.size || ''} placeholder="15px" onChange={(e) => applyStyle('size', e.target.value)} />
              <label className="field-label">LINK / BUTTON URL</label>
              <input className="w-input" value={selectedInfo.href || ''} onChange={(e) => applyStyle('href', e.target.value)} placeholder="https://..." />
              <div className="ve-props-actions">
                {selectedLink && <button type="button" className="btn-xs" onClick={() => window.open(selectedLink.href, '_blank', 'noopener')}><ExternalLink size={11} /> OPEN</button>}
                <button type="button" className="btn-xs" onClick={() => { setAiOpen(true); setAiPrompt('Make this block clearer and more compelling. Keep the same layout.'); }}><Sparkles size={11} /> AI</button>
              </div>
              <div className="ve-props-note">Tip: double-click a button in the canvas to open its link. Drag the grip in the wireframe to move a block.</div>
            </div>
          )}
          {assetPanelOpen && (
            <div className="ve-asset-panel2">
              <div className="ve-panel-title">ASSETS</div>
              <div className="ve-assets-list">
                {assets.filter((a) => a.type === 'image' || a.type === 'signature' || a.type === 'logo' || a.type === 'banner').map((a) => (
                  <button type="button" key={a.id} className="ve-asset2" onClick={() => useAsset(a)}>
                    <img src={a.dataUrl} alt={a.name} />
                    <span>{a.name}</span>
                  </button>
                ))}
              </div>
              <input className="w-input" placeholder="Asset name" value={assetName} onChange={(e) => setAssetName(e.target.value)} />
              <input className="w-input" placeholder="Paste base64 or data URL" value={assetData} onChange={(e) => setAssetData(e.target.value)} />
              <button type="button" className="btn-xs" disabled={!assetName || !assetData} onClick={saveAsset}>SAVE ASSET</button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default VisualEditor;
