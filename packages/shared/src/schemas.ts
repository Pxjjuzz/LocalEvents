import { z } from "zod";
import { CATEGORIES, EVENT_STATUSES, EVENT_TYPES } from "./types.js";

export const categorySchema = z.enum(CATEGORIES);
export const eventTypeSchema = z.enum(EVENT_TYPES);
export const eventStatusSchema = z.enum(EVENT_STATUSES);
export const scheduleSchema = z.enum(["any", "weekend", "weekday", "evening", "morning"]);
export const themeSchema = z.enum(["dark", "light"]);
export const timeOfDaySchema = z.enum(["morning", "afternoon", "evening", "night"]);

/** Query strings arrive as "true"/"false"; z.coerce.boolean would read "false" as true. */
const booleanish = z.preprocess((value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value === "true" || value === "1";
  if (typeof value === "number") return value === 1;
  return value;
}, z.boolean());

const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(128, "Keep the password under 128 characters.");

export const signupSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  username: z
    .string()
    .trim()
    .min(3, "Use at least 3 characters.")
    .max(30, "Use 30 characters or fewer.")
    .regex(/^[A-Za-z0-9_]+$/, "Letters, numbers and underscores only."),
  displayName: z.string().trim().min(1, "Add a display name.").max(60),
  password: passwordSchema,
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email or username.").max(254),
  password: z.string().min(1, "Enter your password.").max(128),
});

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
});

export const preferencesSchema = z.object({
  cityId: z.number().int().positive().nullable().optional(),
  stateCode: z.string().trim().length(2).nullable().optional(),
  budgetMaxPaise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  radiusKm: z.number().int().min(1).max(500).nullable().optional(),
  schedule: scheduleSchema.optional(),
  theme: themeSchema.optional(),
  personalizationEnabled: z.boolean().optional(),
  historyEnabled: z.boolean().optional(),
  useApproxLocation: z.boolean().optional(),
  approxLat: z.number().min(-90).max(90).nullable().optional(),
  approxLng: z.number().min(-180).max(180).nullable().optional(),
});

export const interestsSchema = z.object({
  category: categorySchema,
  weight: z.number().min(0).max(1),
});

export const interestsUpdateSchema = z.object({
  interests: z.array(interestsSchema).max(CATEGORIES.length),
  tagWeights: z
    .array(z.object({ tag: z.string().trim().min(1).max(40), weight: z.number().min(0).max(1) }))
    .max(30)
    .optional(),
});

export const interactionSchema = z.object({
  eventId: z.number().int().positive(),
  action: z.enum(["view", "dismiss"]),
});

const nullableDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")
  .nullable();

export const searchQuerySchema = z.object({
  q: z.string().trim().max(160).optional().default(""),
  cityId: z.coerce.number().int().positive().optional(),
  stateCode: z.string().trim().length(2).optional(),
  category: z.union([categorySchema, z.array(categorySchema)]).optional(),
  excludeCategory: z.union([categorySchema, z.array(categorySchema)]).optional(),
  tag: z.union([z.string(), z.array(z.string())]).optional(),
  maxPricePaise: z.coerce.number().int().min(0).max(100_000_000).optional(),
  includeUnknownPrice: booleanish.optional().default(false),
  radiusKm: z.coerce.number().min(0.5).max(500).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  dateFrom: nullableDate.optional(),
  dateTo: nullableDate.optional(),
  timeOfDay: timeOfDaySchema.optional(),
  eventType: eventTypeSchema.optional(),
  availableOnly: booleanish.optional().default(false),
  sort: z.enum(["relevance", "date", "price"]).optional().default("relevance"),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(48).optional().default(12),
});

export const bookingCreateSchema = z.object({
  eventId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(10),
  idempotencyKey: z.string().uuid(),
});

export const eventInputSchema = z.object({
  title: z.string().trim().min(3).max(160),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(180)
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and hyphens only."),
  summary: z.string().trim().min(10).max(280),
  description: z.string().trim().min(20).max(5000),
  category: categorySchema,
  eventType: eventTypeSchema,
  venue: z.string().trim().max(200).nullable().optional(),
  cityId: z.number().int().positive().nullable().optional(),
  stateCode: z.string().trim().length(2),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: nullableDate.optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  timePrecision: z.enum(["date", "datetime"]),
  priceMinPaise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  priceMaxPaise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  officialUrl: z.string().url().max(2000).nullable().optional(),
  image: z.string().max(500).nullable().optional(),
  imageKind: z.enum(["representative_artwork", "official", "none"]).optional(),
  imageCredit: z.string().max(300).nullable().optional(),
  status: eventStatusSchema.optional(),
  verifiedAt: z.string().datetime(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  sources: z
    .array(
      z.object({
        url: z.string().url().max(2000),
        publisher: z.string().trim().min(2).max(160),
        verifiedAt: z.string().datetime(),
        supports: z.array(z.string().max(40)).max(10),
        notes: z.string().max(600).nullable().optional(),
      }),
    )
    .min(1, "Add at least one source URL."),
  demoBookingEnabled: z.boolean().optional(),
  demoCapacity: z.number().int().min(1).max(5000).nullable().optional(),
});

export const eventStatusUpdateSchema = z.object({
  status: eventStatusSchema,
});

export const importPreviewSchema = z.object({
  records: z.array(z.record(z.unknown())).max(400),
});

export const importCommitSchema = z.object({
  records: z.array(z.record(z.unknown())).max(400),
  confirm: z.literal(true),
});

export const adminBookingActionSchema = z.object({
  action: z.enum(["cancel"]),
  reason: z.string().trim().max(300).optional(),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type PreferencesInput = z.infer<typeof preferencesSchema>;
export type SearchQueryInput = z.infer<typeof searchQuerySchema>;
export type EventInput = z.infer<typeof eventInputSchema>;
