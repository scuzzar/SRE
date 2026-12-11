import { z } from 'zod';

/** Die zehn psionischen Reichweiten (SE 24), Close zuerst; die ersten fünf sind die Reichweiten des Kampfs. */
export const psiRanges = ['close', 'short', 'medium', 'long', 'veryLong', 'distant', 'veryDistant', 'regional', 'continental', 'planetary'] as const;
export const PsiRangeSchema = z.enum(psiRanges);

/** Die sechs Talente in der Reihenfolge des Trainings (SR 57–58). */
export const psiTalentIds = ['telepathy', 'clairvoyance', 'telekinesis', 'awareness', 'teleportation', 'special'] as const;
export const PsiTalentIdSchema = z.enum(psiTalentIds);

/**
 * Ein Talent (Domänenmodell: PsiTalent). `training`: Zielwert im Training; `practice`: Wurf der
 * Erfahrung, fehlt bei Special; `start`: Stufe nach dem Training; `rangeCosts`: Punkte je
 * Reichweite, Close zuerst, so viele, wie das Talent Reichweiten hat.
 */
export const PsiTalentSchema = z.object({
  id: PsiTalentIdSchema,
  name: z.string().min(1),
  short: z.string().length(3),
  training: z.number().int().min(2).max(12),
  practice: z.number().int().min(2).max(12).optional(),
  start: z.number().int().min(1).max(15),
  rangeCosts: z.array(z.number().int().min(0)).max(psiRanges.length),
});

/**
 * Eine Tätigkeit (Domänenmodell: PsiAbility, SE 24). `seconds` fehlt bei ständigen Tätigkeiten und
 * bei Teleportation; `perPoint`: Grundkosten je Punkt (Awareness); `ranged`: die Kosten der
 * Reichweite kommen dazu; `constant`: wirkt ständig, ohne Einsatz (Shield, Direction).
 */
export const PsiAbilitySchema = z.object({
  id: z.string().min(1),
  talent: PsiTalentIdSchema,
  name: z.string().min(1),
  level: z.number().int().min(1).max(15),
  seconds: z.number().int().min(1).optional(),
  cost: z.number().int().min(0),
  perPoint: z.boolean(),
  ranged: z.boolean(),
  constant: z.boolean(),
});

/** Die Referenzdaten der Psionik (SR 57–61, SE 24; 2026-12-10b). */
export const PsionicsTablesSchema = z
  .object({
    talents: z.array(PsiTalentSchema).length(psiTalentIds.length),
    abilities: z.array(PsiAbilitySchema).min(1),
  })
  .superRefine((data, ctx) => {
    if (data.talents.some((t, i) => t.id !== psiTalentIds[i])) ctx.addIssue({ code: 'custom', message: 'Die Talente stehen nicht in der Reihenfolge des Trainings' });
    if (new Set(data.abilities.map((a) => a.id)).size !== data.abilities.length) ctx.addIssue({ code: 'custom', message: 'Eine Tätigkeit steht zweimal da' });
    for (const a of data.abilities) {
      const talent = data.talents.find((t) => t.id === a.talent)!;
      if (a.ranged && talent.rangeCosts.length === 0) ctx.addIssue({ code: 'custom', message: `Die Tätigkeit ${a.id}: ihr Talent hat keine Reichweiten` });
    }
  });

export type PsiRange = z.infer<typeof PsiRangeSchema>;
export type PsiTalentId = z.infer<typeof PsiTalentIdSchema>;
export type PsiTalent = z.infer<typeof PsiTalentSchema>;
export type PsiAbility = z.infer<typeof PsiAbilitySchema>;
export type PsionicsTables = z.infer<typeof PsionicsTablesSchema>;
