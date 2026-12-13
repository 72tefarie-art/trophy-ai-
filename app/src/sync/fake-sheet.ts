/**
 * A tiny stand-in for Google's Apps Script runtime, so tests can run the real Code.gs.
 * It enforces the limit that matters (50,000 characters per cell) and treats cells as plain text,
 * like the script asks for.
 */
import script from "./Code.gs?raw";
import type { FetchLike } from "./client";

const CELL_LIMIT = 50_000;

class FakeRange {
  constructor(private readonly sheet: FakeSheet, private readonly row: number, private readonly col: number, private readonly rows: number, private readonly cols: number) {}
  getValue(): unknown { return this.sheet.cells.get(`${this.row},${this.col}`) ?? ""; }
  getValues(): unknown[][] {
    return Array.from({ length: this.rows }, (_, r) => Array.from({ length: this.cols }, (_, c) => this.sheet.cells.get(`${this.row + r},${this.col + c}`) ?? ""));
  }
  setValues(values: unknown[][]): this {
    if (values.length !== this.rows || values.some((v) => v.length !== this.cols)) throw new Error("setValues: wrong size");
    values.forEach((rowValues, r) =>
      rowValues.forEach((value, c) => {
        if (String(value).length > CELL_LIMIT) throw new Error("Cell exceeds 50000 characters");
        this.sheet.cells.set(`${this.row + r},${this.col + c}`, value);
      }),
    );
    return this;
  }
  setNumberFormat(): this { return this; }
  setFontWeight(): this { return this; }
}

class FakeSheet {
  cells = new Map<string, unknown>();
  getLastRow(): number {
    let last = 0;
    for (const key of this.cells.keys()) {
      const value = this.cells.get(key);
      if (value !== "" && value !== undefined) last = Math.max(last, Number(key.split(",")[0]));
    }
    return last;
  }
  clear(): this { this.cells.clear(); return this; }
  getRange(row: number, col: number, rows = 1, cols = 1): FakeRange { return new FakeRange(this, row, col, rows, cols); }
  setFrozenRows(): void {}
}

export class FakeSpreadsheet {
  readonly sheets = new Map<string, FakeSheet>();
  getSheetByName(name: string): FakeSheet | null { return this.sheets.get(name) ?? null; }
  insertSheet(name: string): FakeSheet { const s = new FakeSheet(); this.sheets.set(name, s); return s; }
  /** Plain rows of a tab, for assertions. */
  rows(name: string): string[][] {
    const sheet = this.sheets.get(name);
    if (!sheet) return [];
    return Array.from({ length: sheet.getLastRow() }, (_, r) => Array.from({ length: 4 }, (_, c) => String(sheet.cells.get(`${r + 1},${c + 1}`) ?? "")));
  }
}

export interface FakeScript {
  readonly spreadsheet: FakeSpreadsheet;
  readonly fetch: FetchLike;
  /** Every request body the script received. */
  readonly requests: string[];
  offline: boolean;
}

/** Runs Code.gs with `secret`, against a fresh fake spreadsheet. */
export function deployFakeScript(secret: string, spreadsheet = new FakeSpreadsheet()): FakeScript {
  const source = script.replace("__SECRET__", secret);
  const output = (text: string) => ({ text, setMimeType() { return this; } });
  const api = new Function(
    "SpreadsheetApp", "LockService", "ContentService",
    `${source}\nreturn { doPost, doGet };`,
  )(
    { getActiveSpreadsheet: () => spreadsheet },
    { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    { createTextOutput: output, MimeType: { JSON: "json" } },
  ) as { doPost(e: { postData: { contents: string } }): { text: string } };

  const fake: FakeScript = {
    spreadsheet,
    requests: [],
    offline: false,
    fetch: async (_url, init) => {
      if (fake.offline) throw new TypeError("Failed to fetch");
      fake.requests.push(init.body);
      return { text: async () => api.doPost({ postData: { contents: init.body } }).text };
    },
  };
  return fake;
}
