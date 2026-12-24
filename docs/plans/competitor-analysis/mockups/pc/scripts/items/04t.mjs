import * as m from './04.mjs';
export const slug = m.slug;
export const shots = Object.fromEntries(Object.entries(m.shots).filter(([k]) => k.endsWith('-today') || k.includes('-today-')));
