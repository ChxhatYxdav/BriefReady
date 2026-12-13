declare module "word-extractor" {
  export interface ExtractedWordDocument {
    getBody(options?: { filterUnicode?: boolean }): string;
    getHeaders?(options?: { includeFooters?: boolean }): string;
    getFootnotes?(): string;
    getEndnotes?(): string;
  }

  export default class WordExtractor {
    extract(source: string | Buffer): Promise<ExtractedWordDocument>;
  }
}
