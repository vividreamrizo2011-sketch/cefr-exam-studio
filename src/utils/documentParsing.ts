const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_TEXT_CHARS = 150_000;
const MAX_PDF_PAGES = 80;

let pdfWorkerConfigured = false;

export class DocumentParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentParseError";
  }
}

export interface ParsedDocument {
  text: string;
  format: "txt" | "pdf" | "docx";
  truncated: boolean;
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function extensionOf(name: string): string {
  const match = /\.([^.]+)$/.exec(name.toLowerCase());
  return match?.[1] ?? "";
}

async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfWorkerConfigured) {
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    pdfWorkerConfigured = true;
  }

  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  const document = await loadingTask.promise;
  const pageCount = Math.min(document.numPages, MAX_PDF_PAGES);
  const pages: string[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      let pageText = "";
      let line = "";
      let lastY: number | null = null;

      for (const rawItem of content.items) {
        if (!("str" in rawItem)) continue;
        const item = rawItem as {
          str: string;
          transform?: number[];
          hasEOL?: boolean;
        };
        const y = item.transform?.[5] ?? 0;

        if (
          lastY !== null &&
          Math.abs(y - lastY) > 3 &&
          line.trim().length > 0
        ) {
          pageText += `${line.trim()}\n`;
          line = "";
        }

        if (
          line.length > 0 &&
          !/\s$/.test(line) &&
          item.str.length > 0 &&
          !/^\s/.test(item.str)
        ) {
          line += " ";
        }
        line += item.str;

        if (item.hasEOL) {
          pageText += `${line.trim()}\n`;
          line = "";
          lastY = null;
          continue;
        }
        lastY = y;
      }

      if (line.trim()) pageText += line.trim();
      pages.push(pageText.trim());
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }

  const text = pages.filter(Boolean).join("\n\n");
  if (!text) {
    throw new DocumentParseError(
      "This PDF has no selectable text. It may be a scanned image, so try a text-based PDF or paste the article instead."
    );
  }
  return text;
}

async function extractDocxText(file: File): Promise<string> {
  const imported = await import("mammoth/mammoth.browser.min.js");
  const mammoth = (imported.default ?? imported) as {
    extractRawText: (input: {
      arrayBuffer: ArrayBuffer;
    }) => Promise<{ value: string }>;
  };

  const result = await mammoth.extractRawText({
    arrayBuffer: await file.arrayBuffer(),
  });
  if (!result.value.trim()) {
    throw new DocumentParseError(
      "This Word document appears to be empty. Add some text and upload it again."
    );
  }
  return result.value;
}

export async function parseDocumentFile(file: File): Promise<ParsedDocument> {
  if (file.size > MAX_FILE_BYTES) {
    throw new DocumentParseError(
      "That file is larger than 25 MB. Please upload a smaller document."
    );
  }

  const extension = extensionOf(file.name);
  let format: ParsedDocument["format"] = "txt";
  let raw: string;

  try {
    if (extension === "pdf" || file.type === "application/pdf") {
      format = "pdf";
      raw = await extractPdfText(file);
    } else if (
      extension === "docx" ||
      file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      format = "docx";
      raw = await extractDocxText(file);
    } else if (
      extension === "txt" ||
      extension === "md" ||
      extension === "markdown" ||
      file.type.startsWith("text/")
    ) {
      format = "txt";
      raw = await file.text();
    } else if (extension === "doc") {
      throw new DocumentParseError(
        "Older .doc files are not supported. Open the file in Word and save it as .docx, then upload it again."
      );
    } else {
      throw new DocumentParseError(
        "Unsupported file type. Upload a .txt, .md, .pdf or .docx document."
      );
    }
  } catch (error) {
    if (error instanceof DocumentParseError) throw error;
    throw new DocumentParseError(
      `Could not read this ${format === "pdf" ? "PDF" : "document"}. It may be password-protected or damaged.`
    );
  }

  const normalized = normalizeExtractedText(raw);
  if (!normalized) {
    throw new DocumentParseError(
      "No readable text was found in this document. Try another file or paste the text."
    );
  }

  return {
    text:
      normalized.length > MAX_TEXT_CHARS
        ? `${normalized.slice(0, MAX_TEXT_CHARS)}\n\n[Document truncated at ${MAX_TEXT_CHARS.toLocaleString()} characters.]`
        : normalized,
    format,
    truncated: normalized.length > MAX_TEXT_CHARS,
  };
}
