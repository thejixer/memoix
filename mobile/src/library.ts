export type LibrarySort = 'most' | 'least' | 'az' | 'za';

export function normalizeLibrarySearch(query: string): string {
  return query.trim().replace(/^[@#&]/, '').trim();
}

export function libraryOrder(sort: LibrarySort, name: string, id: string): string {
  const alphabetical = name + ' COLLATE NOCASE';
  switch (sort) {
    case 'least': return 'memory_count ASC, ' + alphabetical + ' ASC, ' + id + ' ASC';
    case 'az': return alphabetical + ' ASC, ' + id + ' ASC';
    case 'za': return alphabetical + ' DESC, ' + id + ' ASC';
    default: return 'memory_count DESC, ' + alphabetical + ' ASC, ' + id + ' ASC';
  }
}
