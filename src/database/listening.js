import Dexie from 'dexie'
// Kept separate from v1 backups and restores, which replace the old personal tables.
export const listeningDB = new Dexie('folio-listening')
listeningDB.version(1).stores({
  lessons: 'id',
  audio: '[lessonId+name],lessonId',
  progress: 'lessonId',
  history: '++key,lessonId',
  settings: 'id',
  marks: 'lessonId',
})
