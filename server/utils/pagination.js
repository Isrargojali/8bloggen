// server/utils/pagination.js

/**
 * Standardizes pagination parameter extraction and validation.
 * 
 * @param {Object} query - The Express request query object (req.query)
 * @param {Object} options - Configuration options { defaultPageSize: number, maxPageSize: number }
 * @returns {{ page: number, pageSize: number, limit: number, skip: number }}
 */
function parsePagination(query = {}, options = {}) {
  const defaultPageSize = options.defaultPageSize || 20;
  const maxPageSize = options.maxPageSize || 50;

  const rawPage = parseInt(query.page, 10);
  const rawPageSize = parseInt(query.pageSize, 10);

  const page = Math.max(1, isNaN(rawPage) ? 1 : rawPage);
  const pageSize = Math.min(
    maxPageSize,
    Math.max(1, isNaN(rawPageSize) ? defaultPageSize : rawPageSize)
  );
  const skip = (page - 1) * pageSize;

  return {
    page,
    pageSize,
    limit: pageSize,
    skip
  };
}

module.exports = { parsePagination };
