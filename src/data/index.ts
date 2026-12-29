import type { LessonData } from '../core/types';
import l11 from './lessons/l11.json';
import l12 from './lessons/l12.json';
import l13 from './lessons/l13.json';
import l14 from './lessons/l14.json';
import l15 from './lessons/l15.json';
import l16 from './lessons/l16.json';
import l17 from './lessons/l17.json';
import l18 from './lessons/l18.json';
import l19 from './lessons/l19.json';
import l20 from './lessons/l20.json';

export const LESSONS: LessonData[] = [
  l11 as LessonData,
  l12 as LessonData,
  l13 as LessonData,
  l14 as LessonData,
  l15 as LessonData,
  l16 as LessonData,
  l17 as LessonData,
  l18 as LessonData,
  l19 as LessonData,
  l20 as LessonData,
];

export function getLessonById(id: string): LessonData | undefined {
  return LESSONS.find((l) => l.id === id);
}
