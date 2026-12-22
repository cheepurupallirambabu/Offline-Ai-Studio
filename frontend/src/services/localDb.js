import Dexie from 'dexie';

export const localDb = new Dexie('OfflineAIStudioDB');

localDb.version(1).stores({
  conversations: 'id, updatedAt, folder, *tags, pinned, favorite',
  settings: 'key',
});

localDb.version(2).stores({
  conversations: 'id, updatedAt, folder, *tags, pinned, favorite',
  settings: 'key',
  ragCollections: 'id, updatedAt',
  ragDocuments: 'id, collectionId, createdAt',
  ragChunks: 'chunkId, docId, collectionId',
});

localDb.version(3).stores({
  conversations: 'id, updatedAt, folder, *tags, pinned, favorite',
  settings: 'key',
  ragCollections: 'id, updatedAt',
  ragDocuments: 'id, collectionId, createdAt',
  ragChunks: 'chunkId, docId, collectionId',
  imageGallery: 'id, createdAt, favorite, *tags',
});
