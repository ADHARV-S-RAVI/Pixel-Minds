export const getPageCount = (totalItems: number, pageSize: number): number =>
  pageSize > 0 ? Math.ceil(Math.max(0, totalItems) / pageSize) : 0;

export const normalizePage = (page: number, totalItems: number, pageSize: number): number => {
  const pageCount = Math.max(1, getPageCount(totalItems, pageSize));
  return Math.min(pageCount, Math.max(1, Math.floor(page) || 1));
};

export const paginateItems = <T>(items: readonly T[], page: number, pageSize: number): T[] => {
  if (pageSize <= 0 || items.length === 0) return [];
  const safePage = normalizePage(page, items.length, pageSize);
  const start = (safePage - 1) * pageSize;
  return items.slice(start, start + pageSize);
};
