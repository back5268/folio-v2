import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { db } from '../database/db'
import { backup, restore } from '../database/backup'
import { bootstrap, defaults, useFolio } from '../stores/useFolio'

const stored = async () => (await db.settings.get('preferences')).value
beforeEach(async () => {
  await db.settings.clear()
})

test('a fresh profile uses independent 100% speech and 85% feedback', async () => {
  await bootstrap({})
  expect(await stored()).toMatchObject({ volume: 85, speechVolume: 100, sound: true })
})

test.each([
  [35, 85],
  [0, 0],
  [12, 12],
  [68, 68],
  [100, 100],
])('legacy feedback %i migrates once and preserves the mute switch', async (volume, expected) => {
  const legacy = { ...defaults, volume, sound: false, theme: 'mist', rate: 1.2 }
  delete legacy.speechVolume
  await db.settings.put({ id: 'preferences', value: legacy })
  const old = await backup()
  await restore(old)
  await bootstrap({})
  expect(await stored()).toEqual({ ...legacy, volume: expected, speechVolume: 100 })
  expect(useFolio.getState().preferences).toEqual(await stored())
  useFolio.getState().configure({ volume: 35, speechVolume: 29 })
  await bootstrap({})
  expect(await stored()).toEqual({ ...legacy, volume: 35, speechVolume: 29 })
})

test('backups round-trip both sliders and reject invalid volumes without changing settings', async () => {
  await bootstrap({})
  useFolio.getState().configure({ volume: 51, speechVolume: 0 })
  const data = await backup()
  useFolio.getState().configure({ volume: 78, speechVolume: 75 })
  await restore(data)
  expect(await stored()).toMatchObject({ volume: 51, speechVolume: 0 })
  for (const value of [-1, 101, 1.5]) {
    data.tables.settings[0].value.speechVolume = value
    await expect(restore(data)).rejects.toThrow()
    expect(await stored()).toMatchObject({ volume: 51, speechVolume: 0 })
  }
})
