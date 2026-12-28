import type { ModuleDef, ModuleOptions } from '../../shared/module.ts';
import { homeOf, type Catalogue } from '../catalogue.ts';
import { questionsFor, questionState, type QuestionState } from './questions.ts';
import type { Day } from './useDay.ts';

export interface Asked {
  def: ModuleDef;
  question: ModuleDef['questions'][number];
  state: QuestionState;
}

export interface Section {
  id: string;
  name: string;
  asked: Asked[];
  /** Modules that ask nothing until the user lists what to log, such as supplements. */
  needsSetup: { name: string; packageId: string | null }[];
}

/** What the day asks, split by package. Modules in no package come last, under Other. */
export function sectionsOf(
  { enabled, items, packages }: Pick<Catalogue, 'enabled' | 'items' | 'packages'>,
  optionsOf: (id: string) => ModuleOptions,
  day: Pick<Day, 'entries' | 'last'>,
): Section[] {
  const sections = new Map<string, Section>(
    [...packages, { id: 'other', name: 'Other' }].map(({ id, name }) => [id, { id, name, asked: [], needsSetup: [] }]),
  );
  for (const def of enabled) {
    const options = optionsOf(def.id);
    const partOf = (questionId: string) => Object.entries(def.parts).find(([, p]) => p.questions?.includes(questionId))!;
    const sectionOf = (partId: string) => sections.get(homeOf(`${def.id}/${partId}`, packages)?.id ?? 'other')!;

    const questions = questionsFor(
      def,
      options,
      (field) => day.entries(def.id, [field])[field]?.value,
      (field, days) => day.last(def.id, field, days) !== undefined,
    );
    for (const question of questions) {
      sectionOf(partOf(question.id)[0]).asked.push({
        def, question, state: questionState(question, def, options, day.entries(def.id, question.fields)),
      });
    }
    for (const q of def.questions) {
      const lists = q.fields.some((id) => def.fields[id]!.type === 'checklist');
      if (!lists || !q.when || q.when(options)) continue;
      const [partId, part] = partOf(q.id);
      const packageId = items.find((i) => i.def.id === def.id && i.partId === partId)!.packageId;
      sectionOf(partId).needsSetup.push({ name: part.name, packageId });
    }
  }
  return [...sections.values()].filter((s) => s.asked.length + s.needsSetup.length > 0);
}
