import jsPDF from 'jspdf';

/**
 * Safely triggers a file download from a Blob inside sandboxed iframes
 * without revoking the Object URL synchronously before the browser starts reading it.
 */
export function downloadBlobSafely(blob: Blob, filename: string): boolean {
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      try {
        if (link.parentNode) {
          link.parentNode.removeChild(link);
        }
        URL.revokeObjectURL(url);
      } catch {
        // Ignore cleanup errors
      }
    }, 3000);
    return true;
  } catch (err) {
    console.error('downloadBlobSafely error:', err);
    return false;
  }
}

/**
 * Safely saves a jsPDF document via Blob Object URL (with fallback to doc.save)
 * so downloads work reliably across modern browsers and sandboxed iframes.
 */
export function savePdfSafely(doc: jsPDF, filename: string): boolean {
  try {
    const blob = doc.output('blob');
    const ok = downloadBlobSafely(blob, filename);
    if (!ok) {
      doc.save(filename);
    }
    return true;
  } catch (err) {
    console.warn('Blob savePdfSafely fallback to doc.save:', err);
    try {
      doc.save(filename);
      return true;
    } catch (fallbackErr) {
      console.error('savePdfSafely failed:', fallbackErr);
      return false;
    }
  }
}

/**
 * Prints self-contained HTML inside a hidden offscreen iframe.
 * Avoids blocked window.open() popups and prevents printing the surrounding ERP app UI.
 */
export function printHtmlInIframe(htmlContent: string, onFallback?: () => void): void {
  try {
    const existing = document.getElementById('minsora-isolated-print-iframe');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'minsora-isolated-print-iframe';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '-9999px';
    iframe.style.width = '800px';
    iframe.style.height = '600px';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.border = '0';

    document.body.appendChild(iframe);

    const frameWin = iframe.contentWindow;
    const frameDoc = frameWin?.document || iframe.contentDocument;

    if (!frameWin || !frameDoc) {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      if (onFallback) onFallback();
      return;
    }

    frameDoc.open();
    frameDoc.write(htmlContent);
    frameDoc.close();

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      try {
        frameWin.focus();
        frameWin.print();
      } catch (err) {
        console.warn('Iframe print failed, invoking fallback:', err);
        if (onFallback) onFallback();
      } finally {
        const cleanup = () => {
          setTimeout(() => {
            if (iframe.parentNode) {
              iframe.parentNode.removeChild(iframe);
            }
          }, 1000);
        };
        try {
          frameWin.addEventListener('afterprint', cleanup, { once: true });
        } catch {
          // Ignore if cross-origin/restricted
        }
        setTimeout(cleanup, 60000);
      }
    };

    iframe.onload = () => setTimeout(triggerPrint, 180);
    setTimeout(triggerPrint, 350);
  } catch (err) {
    console.error('printHtmlInIframe error:', err);
    if (onFallback) onFallback();
  }
}
