import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'money',
  name: 'Money',
  order: 125,
  parts: {
    income: { name: 'Money in', package: 'money', questions: ['income'] },
    saved: { name: 'Money saved', package: 'money', questions: ['saved'] },
    balance: { name: 'Account balance', package: 'money', questions: ['balance'] },
    debt: { name: 'Debt paid off', package: 'money', questions: ['debt'] },
  },
  fields: {
    income: { label: 'Money in', type: 'number', min: 0, step: 10, aim: 'total' },
    saved: { label: 'Money saved', type: 'number', min: 0, step: 10, aim: 'total' },
    balance: { label: 'Account balance', type: 'number', step: 50, aim: 'latest' },
    debt: { label: 'Debt paid off', type: 'number', min: 0, step: 10, aim: 'total' },
  },
  questions: [
    { id: 'income', prompt: 'How much money came in?', fields: ['income'] },
    { id: 'saved', prompt: 'How much did you save?', fields: ['saved'] },
    { id: 'balance', prompt: 'What is your account balance?', fields: ['balance'], everyDays: 7 },
    { id: 'debt', prompt: 'How much debt did you pay off?', fields: ['debt'] },
  ],
  targets: {
    saved: { label: 'Money saved', field: 'saved', direction: 'at-least', defaultValue: null },
    debt: { label: 'Debt paid off', field: 'debt', direction: 'at-least', defaultValue: null },
  },
  widgets: [
    { kind: 'bar', id: 'income', title: 'Money in', field: 'income' },
    { kind: 'bar', id: 'saved', title: 'Money saved', field: 'saved', target: 'saved' },
    { kind: 'line', id: 'balance', title: 'Account balance', field: 'balance' },
    { kind: 'bar', id: 'debt', title: 'Debt paid off', field: 'debt', target: 'debt' },
  ],
});
