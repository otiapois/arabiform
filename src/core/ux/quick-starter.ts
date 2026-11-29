export function generateQuickStarterCsv(): Uint8Array<ArrayBuffer> {
  // Fixed, synthetic RFC 4180 records keep the production roster parser out of the initial client bundle.
  return new TextEncoder().encode('\uFEFFName,ID,Title,Notes\r\n'
    + 'مُحَمَّد سَالِم,00123,Participant,"Synthetic Sample, workshop ""A"""\r\n'
    + 'لَيْلَى حَسَن,00007,Participant,Synthetic Sample\r\n');
}
