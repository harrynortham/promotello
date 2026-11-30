// One rule for writing a spreadsheet cell, because there are two
// files now -- the customer list and the scan log -- and the rule
// that matters is easy to get wrong in one of them.
//
// A cell beginning with any of these is read as a formula by Excel,
// Numbers and Sheets, so a customer called "=cmd" would run when the
// file is opened. An apostrophe in front makes it text again.
const FORMULA = /^[=+\-@\t\r]/;

export function csvCell(value: string | number | null | undefined): string {
    const text = value === null || value === undefined ? "" : String(value);
    const safe = FORMULA.test(text) ? `'${text}` : text;

    return `"${safe.replace(/"/g, '""')}"`;
}

export function csvRows(rows: (string | number | null)[][]): string {
    return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
