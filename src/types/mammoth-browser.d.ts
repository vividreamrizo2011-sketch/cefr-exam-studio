declare module "mammoth/mammoth.browser.min.js" {
  export interface MammothRawTextResult {
    value: string;
    messages?: unknown[];
  }

  export function extractRawText(input: {
    arrayBuffer: ArrayBuffer;
  }): Promise<MammothRawTextResult>;

  const mammoth: {
    extractRawText: typeof extractRawText;
  };

  export default mammoth;
}
