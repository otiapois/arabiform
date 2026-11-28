import { decodePDFRawStream, degrees, grayscale, PDFArray, PDFContentStream, PDFDocument, PDFRawStream, rgb } from 'pdf-lib';

const decoder = new TextDecoder();

export function pdfOperators(stream: PDFRawStream | PDFContentStream) {
  return stream instanceof PDFContentStream ? decoder.decode(stream.getUnencodedContents()) : decoder.decode(decodePDFRawStream(stream).decode());
}

export function pageOperators(doc: PDFDocument, index = 0) {
  const contents = doc.getPage(index).node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map((ref) => doc.context.lookup(ref)) : [contents];
  return streams.map((stream) => stream instanceof PDFRawStream || stream instanceof PDFContentStream ? pdfOperators(stream) : '').join('\n');
}

export function textWidgetStream(doc: PDFDocument, name: string) {
  const widget = doc.getForm().getTextField(name).acroField.getWidgets()[0]!;
  const stream = doc.context.lookup(widget.getNormalAppearance());
  if (!(stream instanceof PDFRawStream)) throw new Error('Expected saved widget appearance');
  return stream;
}

export const chromaticOperator = /(?:^|\s)(?:rg|RG|k|K|cs|CS)(?=\s|$)/;

export async function monochromeFixture({
  rotation = 0, color = 0, colored = false, width = 400, height = 520,
}: { rotation?: number; color?: number; colored?: boolean; width?: number; height?: number } = {}) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const page = doc.addPage([width, height]);
  page.setCropBox(8, 10, width - 16, height - 20);
  page.setRotation(degrees(rotation));
  page.drawRectangle({ x: 36, y: 48, width: 82, height: 42, color: colored ? rgb(0.55, 0.18, 0.1) : grayscale(0.36) });
  const form = doc.getForm();
  const mappedColors = {
    backgroundColor: colored ? rgb(0.12, color, 0.25) : grayscale(1),
    borderColor: colored ? rgb(0.1, 0.2, 0.6) : grayscale(0),
    textColor: colored ? rgb(0.12, 0.2, 0.75) : grayscale(0),
  };
  form.createTextField('Name').addToPage(page, { x: 65, y: 300, width: 225, height: 27, ...mappedColors });
  form.createTextField('ID').addToPage(page, { x: 65, y: 259, width: 170, height: 25, ...mappedColors });
  const keep = form.createTextField('Keep');
  keep.setText('KEEP 00109');
  keep.addToPage(page, { x: 65, y: 205, width: 122, height: 25,
    backgroundColor: grayscale(1), borderColor: grayscale(0), textColor: colored ? rgb(0.65, 0.08, 0.4) : grayscale(0.12) });
  return doc.save({ updateFieldAppearances: false });
}
