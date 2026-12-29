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
// Additive upgrade. Existing lesson, progress, audio and settings keys are unchanged.
listeningDB.version(2).stores({
  study: 'id,day,startedAt',
  manual: 'id,day',
  events: 'id,day',
  comprehension: 'id,lessonId',
  partial: 'lessonId',
  speaking: 'id,at,sessionId,item',
  recordings: 'id,item',
})
// The singleton "current" and committed sessions share a transactional store.
listeningDB.version(3).stores({ focus: 'id,startedAt' })
