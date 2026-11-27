// Zones d'intervention — dérivé de communes.ts (source unique), pour ne jamais recopier la liste.
import { communes } from "./communes";

export const zonesAbidjan: string[] = communes.map((c) => c.name);
export const autresVilles: string[] = []; // à compléter
