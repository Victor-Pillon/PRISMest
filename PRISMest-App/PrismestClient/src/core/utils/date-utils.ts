const TIMEZONE_REGEX = /(Z|[+-]\d{2}:?\d{2})$/;

/**
 * Parses an ISO date string (with or without timezone information) into a Date
 * object representing the same absolute instant. If no timezone information is
 * present, the value is assumed to be UTC.
 */
export function parseUtcDate(input: string | Date | null | undefined): Date {
  if (input instanceof Date) {
    return new Date(input.getTime());
  }

  if (!input) {
    return new Date(NaN);
  }

  const trimmed = input.trim();
  const normalized = TIMEZONE_REGEX.test(trimmed) ? trimmed : `${trimmed}Z`;
  const result = new Date(normalized);

  if (Number.isNaN(result.getTime())) {
    return new Date();
  }

  return result;
}
