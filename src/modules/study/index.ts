import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'study',
  name: 'Study',
  order: 90,
  parts: {
    hours: { name: 'Hours studied', package: 'learning', questions: ['hours'] },
    pages: { name: 'Pages read', package: 'learning', questions: ['pages'] },
    lessons: { name: 'Lessons finished', package: 'learning', questions: ['lessons'] },
    language: { name: 'Language practice', package: 'learning', questions: ['language'] },
  },
  fields: {
    hours: { label: 'Hours studied', type: 'number', unit: 'h', required: true, min: 0, max: 24, step: 0.5, aim: 'total' },
    pages: { label: 'Pages read', type: 'number', unit: 'pages', min: 0, step: 5, aim: 'total' },
    lessons: { label: 'Lessons finished', type: 'number', unit: 'lessons', min: 0, aim: 'total' },
    language: { label: 'Language practice', type: 'number', unit: 'min', min: 0, step: 5, aim: 'total' },
  },
  questions: [
    { id: 'hours', prompt: 'How many hours did you study?', fields: ['hours'] },
    { id: 'pages', prompt: 'How many pages did you read?', fields: ['pages'] },
    { id: 'lessons', prompt: 'How many lessons did you finish?', fields: ['lessons'] },
    { id: 'language', prompt: 'How long did you practise a language?', fields: ['language'] },
  ],
  targets: {
    hours: { label: 'Study', field: 'hours', direction: 'at-least', defaultValue: null },
    pages: { label: 'Pages', field: 'pages', direction: 'at-least', defaultValue: null },
    lessons: { label: 'Lessons', field: 'lessons', direction: 'at-least', defaultValue: null },
    language: { label: 'Language practice', field: 'language', direction: 'at-least', defaultValue: null },
  },
  widgets: [
    { kind: 'average-card', id: 'hours-average', title: 'Study', field: 'hours', target: 'hours' },
    { kind: 'bar', id: 'hours-daily', title: 'Hours studied', field: 'hours', target: 'hours' },
    { kind: 'bar', id: 'pages-daily', title: 'Pages read', field: 'pages', target: 'pages' },
    { kind: 'bar', id: 'lessons-daily', title: 'Lessons finished', field: 'lessons', target: 'lessons' },
    { kind: 'bar', id: 'language-daily', title: 'Language practice', field: 'language', target: 'language' },
  ],
});
