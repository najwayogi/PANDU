import type { AlertLevel } from '#lib/api/types.ts';
import CircleCheck from '~icons/lucide/circle-check';
import OctagonAlert from '~icons/lucide/octagon-alert';
import Siren from '~icons/lucide/siren';
import TriangleAlert from '~icons/lucide/triangle-alert';

/** Hanya gaya tampilan. Nama level selalu berasal dari data. */
export const levelStyle = {
	1: { roman: 'I', icon: CircleCheck },
	2: { roman: 'II', icon: TriangleAlert },
	3: { roman: 'III', icon: OctagonAlert },
	4: { roman: 'IV', icon: Siren }
} satisfies Record<AlertLevel, unknown>;
