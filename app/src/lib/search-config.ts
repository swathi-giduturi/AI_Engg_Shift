import type { Options } from 'minisearch'

export const SEARCH_OPTIONS: Options = {
  fields: ['heading', 'text', 'topic'],
  storeFields: ['topicId', 'topic', 'file', 'heading', 'anchor', 'excerpt'],
  idField: 'id',
}
export const SEARCH_QUERY = { prefix: true, fuzzy: 0.15, boost: { heading: 3, topic: 2 }, combineWith: 'AND' as const }
