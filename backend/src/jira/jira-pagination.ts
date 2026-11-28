export const JIRA_PAGE_SIZE = 50;
export const JIRA_MAX_OFFSET = 500;
export const JIRA_MAX_PROJECT_PAGES = 40;

export type PaginatedRequest = {
  startAt: number;
  maxResults: number;
};

export function shouldStopPagination(
  pageLength: number,
  maxResults: number,
  startAt: number,
  total: number | undefined,
  isLast: boolean | undefined,
): boolean {
  if (pageLength === 0) {
    return true;
  }
  if (pageLength < maxResults) {
    return true;
  }
  if (isLast === true) {
    return true;
  }
  if (total !== undefined && startAt + pageLength >= total) {
    return true;
  }
  if (startAt + pageLength >= JIRA_MAX_OFFSET) {
    return true;
  }
  return false;
}