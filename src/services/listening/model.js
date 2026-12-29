import { z } from 'zod'
export const speeds = [0.5, 0.65, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5]
export const levels = ['A1', 'A2', 'B1']
export const types = ['sentences', 'monologue', 'dialogue']
export const defaults = {
  volume: 100,
  gap: 1,
  speed: null,
  voices: [],
  auto: false,
  autoPlay: false,
}
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/)
const label = z.string().trim().min(1).max(160)
const line = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .regex(/[a-zA-Z0-9]/)
const audio = z
  .string()
  .max(200)
  // Match a local filename only. Use portable escapes in the exported schema.
  // eslint-disable-next-line no-control-regex
  .regex(/^[^/\\:*?"<>|\u0000-\u001f]+\.(?:[mM][pP]3|[wW][aA][vV])$/u)
  .nullable()
  .optional()
const speaker = z.strictObject({
  id,
  name: label,
  locale: z
    .string()
    .regex(/^en(?:[-_][a-zA-Z]{2,4})?$/)
    .optional(),
  gender: z.enum(['female', 'male', 'other', 'unknown']).optional(),
})
const sentence = z.strictObject({
  id,
  speakerId: id.nullable().optional(),
  text: line,
  translation: z.string().trim().max(800).optional(),
  acceptedAnswers: z.array(line).max(30).optional(),
  expandItIs: z.boolean().optional(),
  notes: z.array(label).max(20).optional(),
  audio,
  startTime: z.number().nonnegative().nullable().optional(),
  endTime: z.number().positive().nullable().optional(),
})
const answer = z.strictObject({
  text: z.string().trim().min(1).max(3000),
  translation: z.string().trim().min(1).max(4000),
})
const question = {
  id,
  question: line,
  questionVi: z.string().trim().min(1),
  evidenceSentenceIds: z.array(id).min(1),
}
const qa = z.strictObject({
  ...question,
  evidenceSentenceIds: question.evidenceSentenceIds.optional(),
  keywordHints: z.array(label).min(1),
  structureHint: line,
  sampleAnswers: z.array(answer).min(1),
})
const common = {
  ...question,
  category: z.enum([
    'main-idea',
    'detail',
    'time',
    'number',
    'location',
    'reason',
    'intention',
    'sequence',
  ]),
  explanationVi: z.string().trim().min(1),
}
const comprehension = z.discriminatedUnion('type', [
  z.strictObject({
    ...common,
    type: z.literal('multiple-choice'),
    options: z.array(z.strictObject({ id, text: line })).min(2),
    correctOptionId: id,
  }),
  z.strictObject({ ...common, type: z.literal('true-false'), correct: z.boolean() }),
  z.strictObject({
    ...common,
    type: z.literal('short-answer'),
    acceptedAnswers: z.array(line).min(1),
  }),
])
const entry = { id, topic: label, level: z.enum(levels), keywordHints: z.array(label).min(1) }
export const lessonModel = z.strictObject({
  id,
  title: label,
  titleVi: label.optional(),
  level: z.enum(levels),
  topic: label,
  type: z.enum([...types, 'speaking']),
  comprehensionQuestions: z.array(comprehension).optional(),
  speakingQuestions: z.array(qa).optional(),
  sentencePractice: z
    .array(
      z.strictObject({
        ...entry,
        text: line,
        translation: label,
        structureHint: line,
        alternatives: z.array(line).optional(),
      }),
    )
    .optional(),
  speakingTopics: z
    .array(
      z.strictObject({
        ...entry,
        title: label,
        titleVi: label,
        questions: z.array(line).min(1),
        outline: line,
        sample: answer,
      }),
    )
    .optional(),
  interviewQuestions: z.array(qa.extend({ topic: label, level: z.enum(levels) })).optional(),
  description: z.string().max(1200).optional(),
  defaultSpeed: z.union(speeds.map((n) => z.literal(n))).optional(),
  equivalents: z
    .array(z.strictObject({ written: line, spoken: line }))
    .max(50)
    .optional(),
  speakers: z.array(speaker).min(1).max(20).optional(),
  sentences: z.array(sentence).max(1000).default([]),
  audio,
})
export const bookModel = z.strictObject({
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  lessons: z.array(lessonModel).min(1),
})
export function jsonSchema() {
  return z.toJSONSchema(bookModel, { io: 'input', target: 'draft-2020-12' })
}
export const template = {
  schemaVersion: 2,
  lessons: [
    {
      id: 'a1-breakfast',
      comprehensionQuestions: [
        {
          id: 'cq1',
          type: 'short-answer',
          category: 'time',
          question: 'What time does Ben usually eat?',
          questionVi: 'Ben thường ăn lúc mấy giờ?',
          acceptedAnswers: ['seven', '7', 'at seven', 'at 7'],
          explanationVi: 'Ben nói thường ăn lúc bảy giờ.',
          evidenceSentenceIds: ['s02'],
        },
      ],
      speakingQuestions: [
        {
          id: 'sq1',
          question: 'When do you eat breakfast?',
          questionVi: 'Bạn ăn sáng khi nào?',
          structureHint: 'I usually … at …',
          keywordHints: ['eat', 'seven'],
          sampleAnswers: [
            { text: 'At seven.', translation: 'Lúc bảy giờ.' },
            { text: 'I usually eat at seven.', translation: 'Tôi thường ăn lúc bảy giờ.' },
          ],
        },
      ],
      title: 'Breakfast',
      titleVi: 'Bữa sáng',
      level: 'A1',
      topic: 'Daily Life',
      type: 'dialogue',
      defaultSpeed: 0.8,
      speakers: [
        { id: 'anna', name: 'Anna', gender: 'female', locale: 'en-US' },
        { id: 'ben', name: 'Ben', gender: 'male', locale: 'en-US' },
      ],
      sentences: [
        {
          id: 's01',
          speakerId: 'anna',
          text: 'When do you have breakfast?',
          translation: 'Bạn ăn sáng lúc mấy giờ?',
          acceptedAnswers: [],
          audio: null,
          startTime: null,
          endTime: null,
        },
        {
          id: 's02',
          speakerId: 'ben',
          text: 'I usually eat at seven.',
          translation: 'Tôi thường ăn lúc bảy giờ.',
          acceptedAnswers: ['I usually eat at 7.'],
          notes: ['usually — thường'],
        },
      ],
    },
  ],
}
