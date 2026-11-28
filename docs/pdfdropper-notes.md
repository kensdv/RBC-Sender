# PDFDropper Pro — REA notes (reference only)

Source: `C:\Users\USER\Downloads\Telegram Desktop\PDFDropper Pro.exe` (163 MB, PyInstaller onefile, Python 3.13). The native file was not modified. Extracted resources live under `%TEMP%\opencode\pdfdropper-fast\`.

## What it is

A **document-viewer overlay** tool, not an AI document generator.

- UI: pywebview (Qt / WebView2) with `pdfdropper_core/ui/{index.html,app.js,style.css}`.
- Render: **reportlab** draws a real vector dialog; **pypdf** adds `/Link` and `/FreeText` annotations; **pypdfium2 + PIL** render/blur the original page; output is merged in `flatten` or `overlay` mode.
- No AI endpoint or prompt. Generation is deterministic preset + user text + optional icon.

## Presets copied into RBC Sender

PDFDropper's built-ins are viewer/urgency prompts: `adobe`, `chrome`, `edge`, `viewdoc`, `invoice`, `protected`, `secure`, `signature`. Their useful fields are title, subtitle, body, body2, button, error code, accent, icon, radius, and filename.

RBC Sender now exposes the same archetypes as document presets:

- `viewer_adobe`, `viewer_chrome`, `viewer_edge`
- `viewer_generic`, `viewer_secure`, `viewer_signature`
- plus `ach_notice`, `payment_options`, `direct_deposit` from the downloaded sample PDFs.

## URL wiring (copied logic)

1. Field is a full URL; empty is invalid.
2. Gate: only `http://` or `https://`. No `javascript:`, no bare host, no auto-prefix.
3. The button rect gets the `/Link` + `/A /S /URI` annotation.
4. The URL is also printed as fallback text below the button.
5. RBC Sender additionally falls back to `PUBLIC_BASE_URL` when the operator leaves the field blank.

## PDF quality rules copied

- Real vector PDF, base-14 Helvetica, not an image.
- Multi-page flow instead of clipping at one page.
- `fitText()` with ellipsis for buttons/URLs.
- Metadata: title, author, subject, creator, producer.
- Link annotation carries `/F 4` (print) and `/Contents`.
- Warm palette is shared with the app: ink `#1b1d16`, clay `#a06659`, sand `#e8cba3`, paper `#fffdfa`.

## What was deliberately not copied

- License gating and GitHub license bot.
- PyInstaller packaging.
- The blurred-background flatten pipeline (RBC Sender generates its own pages).
- Dynamic filename `OpenAction` JavaScript (kept as a future option; some viewers warn on PDF JavaScript).
