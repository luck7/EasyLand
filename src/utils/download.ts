/** 触发浏览器下载（dataURL → <a download>）；环境不支持时静默 */
export function downloadDataUrl(dataUrl: string, filename: string): void {
  try {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {
    // 无 DOM 交互能力的环境：放弃下载
  }
}
