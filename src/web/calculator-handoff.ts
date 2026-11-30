type Handoff = { csv: string; filename: string };

export function calculatorHandoff(form: HTMLFormElement, status: HTMLElement, transferError?: string) {
  const handoff = form.querySelector<HTMLButtonElement>('[data-starter-handoff]')!;
  const download = form.querySelector<HTMLButtonElement>('[data-starter-csv]')!;
  let row: Handoff | undefined;
  handoff.addEventListener('click', () => {
    if (!row) return;
    try {
      const url = new URL(form.dataset.estimateUrl!, location.href);
      if (url.origin !== location.origin) throw new Error('Handoff requires the same origin');
      sessionStorage.setItem(url.hash, JSON.stringify({ csv: row.csv, expires: Date.now() + 60_000 }));
      location.assign(url);
    } catch {
      status.textContent = transferError ?? 'تعذّر فتح القالب بالنتيجة. نزّل صف CSV، وافتح العينة الاصطناعية، ثم استبدل جدولها بالملف المنزّل.';
      download.hidden = false;
    }
  });
  download.addEventListener('click', () => {
    if (!row) return;
    const url = URL.createObjectURL(new Blob([row.csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = row.filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  });
  return (value?: Handoff) => {
    row = value;
    handoff.hidden = !row;
    download.hidden = true;
  };
}

export function showBilingualNote(element: HTMLElement, note: { en: string; ar: string }) {
  element.querySelector('[lang="ar"]')!.textContent = note.ar;
  element.querySelector('[lang="en"]')!.textContent = note.en;
  element.hidden = false;
}
