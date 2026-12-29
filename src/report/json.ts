import type { DiagnosticReport } from '../types/report.js';

export class JsonRenderer {
  static render(report: DiagnosticReport): string {
    return JSON.stringify(report, null, 2);
  }
}
