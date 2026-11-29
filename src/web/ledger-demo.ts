function templateSha(digit: string) {
  return `1c8${digit}9053e621${'f6d72a18'.repeat(7)}`.slice(0, 64);
}

function entry(filename: string, digest: string) {
  return { filename: `${filename}.pdf`, sha256: digest.repeat(64), bytes: 2048 };
}

export function ledgerDemo() {
  const cohort = {
    version: 1, templateSha256: templateSha('5'), rosterSha256: '1'.repeat(64),
    exportScope: 'all-ready', selectedRowNumbers: [2, 4],
    entries: [entry('00123', '4'), entry('00007', '5')],
  };
  const makeup = {
    version: 2, templateSha256: templateSha('5'), rosterSha256: '2'.repeat(64),
    exportScope: 'selected-subset', selectedRowNumbers: [3, 9],
    entries: [entry('00123', '6'), entry('00201', '7')],
    flattenedEntries: [entry('00123', '8'), entry('00201', '9')],
    mergedPdfSha256: 'a'.repeat(64),
  };
  const reissue = {
    version: 1, templateSha256: templateSha('9'), rosterSha256: '3'.repeat(64),
    exportScope: 'all-ready', selectedRowNumbers: [5, 7],
    entries: [entry('00300', 'b'), entry('00009', 'c')],
    redactedReview: true, redactedFields: ['Student name'],
  };
  const encoder = new TextEncoder();
  return [
    { name: 'cohort-a-custody.json', bytes: encoder.encode(JSON.stringify(cohort)) },
    { name: 'makeup-b-custody.json', bytes: encoder.encode(JSON.stringify(makeup)) },
    { name: 'reissue-c-review-custody.json', bytes: encoder.encode(JSON.stringify(reissue)) },
  ];
}
