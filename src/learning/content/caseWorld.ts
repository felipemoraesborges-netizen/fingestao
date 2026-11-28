import { pick } from './buildWorld.ts';
import { brl, calculation } from './caseModels.ts';
import type { CaseModel } from './caseModels.ts';
import { worldSchema } from './schema.ts';
import type { ContentLesson, ContentStep, ContentWorld } from './schema.ts';
import type { StudyDifficulty } from '../contracts.ts';

interface WorldDraft extends Omit<ContentWorld, 'lessons' | 'exam'> {
  practice: ContentLesson['practice'];
  model: CaseModel;
  models?: Readonly<Record<string, CaseModel>>;
  distractor: string;
  difficulty: StudyDifficulty;
}

interface StageDraft {
  id: string;
  title: string;
  situation: string;
  claim: string;
  trueClaim: boolean;
  claimFeedback: string;
  recommendation: string;
  mistake: string;
  explanation: string;
  figures: [number, number, number, number];
}

function makeStage(meta: WorldDraft, draft: StageDraft, index: number, legacy: ContentLesson | undefined): ContentLesson {
  const { id, title, situation, recommendation, mistake, explanation, figures } = draft;
  const model = meta.models?.[id] ?? meta.model;
  const formatted = figures.map(model.format ?? brl);
  const statement = model.measures.map((label, i) => label + ': ' + formatted[i]).join(' · ');
  const context = situation + ' Dados da simulação: ' + statement + '.';
  const figuresData = model.figures(figures);
  if (figuresData.length !== 6) throw new Error('Quantidade de cálculos inválida em ' + id);
  const identify = [1, 3, 5][index % 3];
  const decisionChoices = [recommendation, mistake, meta.distractor];
  const rotation = (id.length + index) % decisionChoices.length;
  const rotationChoices = [...decisionChoices.slice(rotation), ...decisionChoices.slice(0, rotation)];
  const correctIndex = rotationChoices.indexOf(recommendation) + 1;

  const pairIndices = [0, 2, 4];
  const procedure = (index: number) => ({ id: 'procedimento-' + index, text: figuresData[index][2] });
  const methods = [1, 3, 5];
  const bank: ContentStep[] = [
    { ...pick('scenario', situation + ' Qual decisão atende melhor ao objetivo apresentado?', explanation, correctIndex, ...rotationChoices),
      id: id + '-decisao', tags: [id] },
    { id: id + '-afirmacao', kind: 'boolean', prompt: situation + ' Avalie a afirmação: ' + draft.claim,
      correct: draft.trueClaim, tags: [id], explanation: draft.claimFeedback },
    {
      id: id + '-associacao', kind: 'pairs', prompt: situation + ' Associe cada pergunta ao procedimento que a resolve.',
      left: pairIndices.map(i => ({ id: 'pergunta-' + i, text: figuresData[i][0] })),
      right: [4, 0, 2].map(procedure),
      correct: Object.fromEntries(pairIndices.map(i => ['pergunta-' + i, procedure(i).id])),
      explanation: 'Cada operação responde a uma pergunta diferente. Observe quais dados são necessários em cada uma.',
      tags: [id],
    },
    {
      id: id + '-interpretacao', kind: 'choice',
      prompt: situation + ' Qual é o procedimento adequado para esta pergunta? ' + figuresData[identify][0],
      options: methods.map(procedure), correct: procedure(identify).id,
      explanation: figuresData[identify][2],
      tags: [id],
    },
  ];
  const exam = index === 9;
  const difficulty = index >= 7 && meta.difficulty === 'basica' ? 'intermediaria' : meta.difficulty;
  const figuresBank = figuresData.map((figure, i) => calculation(id + '-conta-' + (i + 1), id, context, figure));
  const numericOrder = difficulty === 'avancada' ? [3, 4, 5, 0, 1, 2] : [0, 1, 2, 3, 4, 5];
  const [first, second, third, ...extra] = numericOrder.map(position => figuresBank[position]);
  const ordered = [bank[0], first, bank[1], bank[2], second, bank[3], third, ...extra];
  const sessionSize = exam ? 8 : difficulty === 'basica' ? 5 : difficulty === 'intermediaria' ? 6 : 7;
  const oldQuestionCount = legacy?.steps.filter(step => step.kind !== 'note').length;
  return {
    id, title: legacy?.title ?? title, objective: legacy?.objective ?? 'Use o caso de ' + title.toLocaleLowerCase('pt-BR') + ' para tomar uma decisão e interpretar os valores.',
    minutes: exam || difficulty === 'avancada' ? 5 : difficulty === 'intermediaria' ? 4 : 3,
    practice: legacy?.practice ?? meta.practice, difficulty, sessionSize,
    initialSize: exam ? sessionSize : oldQuestionCount ?? sessionSize,
    steps: [
      ...(legacy?.steps ?? [{ id: id + '-leitura', kind: 'note', prompt: title, body: explanation, example: context } as const]),
      ...ordered,
    ],
  };
}

export function caseWorld(meta: WorldDraft, drafts: StageDraft[], legacy: ReadonlyMap<string, ContentLesson>): ContentWorld {
  if (drafts.length !== 10) throw new Error(meta.id + ' deve conter nove lições e uma prova.');
  const stages = drafts.map((draft, index) => makeStage(meta, draft, index, legacy.get(draft.id)));
  const { id, title, description, icon, color, badge } = meta;
  return worldSchema.parse({ id, title, description, icon, color, badge, lessons: stages.slice(0, -1), exam: stages[9] });
}
