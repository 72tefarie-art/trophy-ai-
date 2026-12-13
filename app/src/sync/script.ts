import template from "./Code.gs?raw";

/** The Apps Script to paste into the sheet, with this device's secret key filled in. */
export const appsScriptSource = (secret: string): string => template.replace("__SECRET__", secret);
