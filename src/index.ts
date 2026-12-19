/**
 * Public entry point, imported by `eaa.config.ts`:
 *
 *   import { defineConfig } from 'eaa-kit'
 *
 * or by a tool that wants an audit without spawning the CLI:
 *
 *   import { audit } from 'eaa-kit'
 *   const { outcome, report } = await audit({ cwd: projectRoot })
 *
 * The CLI is a separate entry, and `audit` imports the engines only when it is
 * called, so importing this does not pull in jsdom or axe-core.
 */

export type { AuditMessage, AuditOptions, AuditOutcome, AuditResult } from './api.ts'
export { audit } from './api.ts'
export type { ImpactLevel } from './audit/impact.ts'
export type {
  JsonFinding,
  JsonIncomplete,
  JsonNode,
  JsonPage,
  JsonReport,
  JsonRule,
  JsonSummary,
  ReportOutcome,
} from './audit/report/json.ts'
export type {
  AssessmentMethod,
  ComplianceStatus,
  Country,
  EaaConfig,
  EaaConfigInput,
  IssueReason,
  KnownIssue,
  StatementLocale,
} from './config/define.ts'
export {
  ASSESSMENT_METHODS,
  COMPLIANCE_STATUSES,
  COUNTRIES,
  ConfigError,
  configSchema,
  defineConfig,
  ISSUE_REASONS,
  parseConfig,
  STATEMENT_LOCALES,
} from './config/define.ts'
export type { LoadConfigOptions, LoadedConfig } from './config/load.ts'
export { CONFIG_FILENAMES, findConfigFile, loadConfig } from './config/load.ts'
export type { NextStep } from './next.ts'
export { StatementError } from './statement/error.ts'
export type { EvidenceInput, EvidenceProblem, EvidenceSeverity } from './statement/evidence.ts'
export { checkStatementEvidence, refuses } from './statement/evidence.ts'
export type { AuditFinding, AuditSummary } from './statement/findings.ts'
export { readAuditReport, summariseAuditReport } from './statement/findings.ts'
export type { HtmlDocumentOptions } from './statement/html.ts'
export { toHtmlBody, toHtmlDocument } from './statement/html.ts'
export type { RenderedStatement, RenderStatementOptions } from './statement/render.ts'
export { renderStatement } from './statement/render.ts'
