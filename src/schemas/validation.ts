export interface SchemaValidationIssue {
  path: string;
  message: string;
}

export interface SchemaValidationResult {
  valid: boolean;
  issues: SchemaValidationIssue[];
}

const warnedSignatures = new Set<string>();

export function okValidation(): SchemaValidationResult {
  return { valid: true, issues: [] };
}

export function createValidationResult(issues: SchemaValidationIssue[]): SchemaValidationResult {
  return {
    valid: issues.length === 0,
    issues,
  };
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isNullableFiniteNumber(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

/**
 * Emits a deduplicated development-time warning when canonical schema validation fails.
 * Silent in production builds (`NODE_ENV === 'production'`).
 */
export function warnInvalidSchema(componentName: string, result: SchemaValidationResult): void {
  if (result.valid) return;
  if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production') {
    return;
  }
  const summary = result.issues.map((item) => `${item.path}: ${item.message}`).join('; ');
  const signature = `${componentName}|${summary}`;
  if (warnedSignatures.has(signature)) return;
  warnedSignatures.add(signature);
  console.warn(`[@zetamat-ai/matsci-viz-kit] Invalid data passed to ${componentName}: ${summary}`);
}

export function clearSchemaWarningCache(): void {
  warnedSignatures.clear();
}
