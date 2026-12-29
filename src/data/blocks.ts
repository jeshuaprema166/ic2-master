import type { BlockMeta } from '../core/types';

export const BLOCKS: BlockMeta[] = [
  {
    id: 'A',
    title: 'Bloque A',
    subtitle: 'Vida cotidiana y entorno',
    lessonRange: 'L11–L13',
    lessonIds: ['l11', 'l12', 'l13'],
    accentColor: '#0f766e',
    accentSoft: '#e6f7f5',
  },
  {
    id: 'B',
    title: 'Bloque B',
    subtitle: 'Social, salud y relaciones',
    lessonRange: 'L14–L16',
    lessonIds: ['l14', 'l15', 'l16'],
    accentColor: '#3730a3',
    accentSoft: '#eef2ff',
    bonusNote: 'Incluye hito de repaso: Keeping It Casual (L11–L15)',
  },
  {
    id: 'C',
    title: 'Bloque C',
    subtitle: 'Autonomía y viajes',
    lessonRange: 'L17–L20',
    lessonIds: ['l17', 'l18', 'l19', 'l20'],
    accentColor: '#b45309',
    accentSoft: '#fef3c7',
  },
];

export function getBlockById(id: string): BlockMeta {
  return BLOCKS.find((b) => b.id === id) ?? BLOCKS[0];
}
