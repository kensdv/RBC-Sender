// Small HTML helpers shared by the composer and preview.

const escapeHtmlText = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const plainPreviewDoc = (text) => `<!doctype html><html><body style="margin:0;background:#f4f4f5"><div style="max-width:600px;width:100%;margin:24px auto;background:#fff;border:1px solid #e4e4e7;border-radius:8px;padding:32px;font-family:-apple-system,'Segoe UI',Arial,sans-serif;font-size:14px;line-height:1.7;color:#27272a;white-space:pre-wrap;box-sizing:border-box">${escapeHtmlText(text)}</div></body></html>`;

// Preview-only responsive shell. The sent email is untouched; this keeps a
// fixed-width letter inside the preview frame on any screen size.
const PREVIEW_FIT = `<style>
  html,body{margin:0;padding:0;background:#fff;max-width:100%;}
  *,*::before,*::after{box-sizing:border-box;}
  img,video{max-width:100%!important;height:auto!important;}
  table{max-width:100%!important;}
  td,th,div,p,span,a,li{overflow-wrap:anywhere;word-break:break-word;}
  pre{white-space:pre-wrap;overflow-wrap:anywhere;}
</style>
<script>
(function(){
  function fit(){
    var d=document.documentElement,b=document.body;
    if(!b) return;
    b.style.transform='';b.style.width='';
    var w=d.clientWidth||0;
    var sw=Math.max(b.scrollWidth||0,d.scrollWidth||0);
    if(w>0&&sw>w+1){
      var s=w/sw;
      b.style.transformOrigin='top left';
      b.style.transform='scale('+s+')';
      b.style.width=(100/s)+'%';
    }
  }
  document.addEventListener('DOMContentLoaded',fit);
  window.addEventListener('load',fit);
  window.addEventListener('resize',fit);
  setTimeout(fit,60);
  setTimeout(fit,400);
})();
</script>`;

function fitPreviewDoc(input) {
  const html = String(input || '');
  if (!html) return '';
  if (/<\/head\s*>/i.test(html)) return html.replace(/<\/head\s*>/i, `${PREVIEW_FIT}</head>`);
  if (/<body[^>]*>/i.test(html)) return html.replace(/<body[^>]*>/i, (m) => `${m}${PREVIEW_FIT}`);
  return `${PREVIEW_FIT}${html}`;
}

function stripPageHtml(input) {
  let out = String(input || '');
  if (!/<!doctype|<html[\s>]/i.test(out)) return out;
  const styles = [];
  out = out.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, (m) => { styles.push(m); return ''; });
  out = out
    .replace(/<!doctype[^>]*>/gi, '')
    .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, '')
    .replace(/<\/?html[^>]*>/gi, '')
    .replace(/<body([^>]*)>/i, '<div$1>')
    .replace(/<\/body>/gi, '</div>');
  return styles.join('\n') + '\n' + out.trim();
}


export { escapeHtmlText, plainPreviewDoc, stripPageHtml, fitPreviewDoc };
