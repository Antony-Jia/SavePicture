import { domToBlob } from 'modern-screenshot';

export async function waitForExportResources(node: HTMLElement): Promise<void> {
  await document.fonts.ready;
  const images = Array.from(node.querySelectorAll('img'));
  await Promise.all(images.map((img) => {
    if (img.complete && img.naturalWidth > 0) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const done = () => resolve();
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      window.setTimeout(done, 1800);
    });
  }));
}

export async function exportNodeAsPngBlob(
  node: HTMLElement,
  options: { scale: 2 | 3; transparent: boolean },
): Promise<Blob> {
  await waitForExportResources(node);
  const blob = await domToBlob(node, {
    width: node.offsetWidth,
    height: node.offsetHeight,
    scale: options.scale,
    backgroundColor: options.transparent ? null : undefined,
    quality: 1,
  });
  if (!blob) throw new Error('图片导出失败');
  return blob;
}

export async function copyNodeAsPng(node: HTMLElement, options: { scale: 2 | 3; transparent: boolean }): Promise<void> {
  const blob = await exportNodeAsPngBlob(node, options);
  if (!('ClipboardItem' in window) || !navigator.clipboard?.write) {
    throw new Error('当前浏览器不支持直接写入图片剪贴板');
  }
  await navigator.clipboard.write([
    new ClipboardItem({ 'image/png': blob }),
  ]);
}

function sanitizeFilenamePart(value: string): string {
  return value.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '') || 'page';
}

export async function downloadNodeAsPng(
  node: HTMLElement,
  options: { scale: 2 | 3; transparent: boolean; domain: string },
): Promise<void> {
  const blob = await exportNodeAsPngBlob(node, options);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  anchor.href = url;
  anchor.download = `snapcard-${sanitizeFilenamePart(options.domain)}-${timestamp}.png`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
