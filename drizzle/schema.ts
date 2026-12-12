import {
  boolean,
  decimal,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

// ─── Core users (Manus OAuth + email/password clients) ───────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier or generated uid for email-registered users */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 32 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin", "worker"]).default("user").notNull(),

  /** Credits */
  credits: decimal("credits", { precision: 10, scale: 2 }).default("0.00").notNull(),
  creditsStandard: decimal("creditsStandard", { precision: 10, scale: 2 }).default("0.00").notNull(),
  creditsRecycling: decimal("creditsRecycling", { precision: 10, scale: 2 }).default("0.00").notNull(),

  /** Address fields */
  addressKvartal: varchar("addressKvartal", { length: 128 }),
  addressBlok: varchar("addressBlok", { length: 64 }),
  addressVhod: varchar("addressVhod", { length: 32 }),
  addressEtaj: varchar("addressEtaj", { length: 16 }),
  addressApartament: varchar("addressApartament", { length: 16 }),
  addressCity: varchar("addressCity", { length: 128 }),

  /** Auth extras */
  passwordHash: varchar("passwordHash", { length: 256 }),
  isFirstLogin: boolean("isFirstLogin").default(true).notNull(),
  bonusGranted: boolean("bonusGranted").default(false).notNull(),

  /** Firebase Cloud Messaging token for push notifications */
  fcmToken: varchar("fcmToken", { length: 512 }),
  isDeleted: boolean("isDeleted").default(false).notNull(),
  deletedAt: timestamp("deletedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  /** Nullable — set on first promo code entry, changeable later from profile */
  partnerId: int("partnerId"),
  /** Nullable — the exact promo code linked, needed since a partner can have multiple codes with different discount/commission */
  linkedPromoCodeId: int("linkedPromoCodeId"),
  /** Email verification — only enforced for email/password-registered users, not social login (Google/Apple already verify email ownership) */
  emailVerified: boolean("emailVerified").default(false).notNull(),
  emailVerificationToken: varchar("emailVerificationToken", { length: 64 }),
  emailVerificationExpires: timestamp("emailVerificationExpires"),
});
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Workers (created by admin only) ─────────────────────────────────────────
export const workers = mysqlTable("workers", {
  id: int("id").autoincrement().primaryKey(),
  /** Reference to users.openId */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name").notNull(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 256 }).notNull(),
  /** Must change password on first login */
  mustChangePassword: boolean("mustChangePassword").default(true).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  /** JSON array of district strings */
  activeDistricts: json("activeDistricts").$type<string[]>().default([]),
  /** JSON array of device token strings (max 4) */
  deviceTokens: json("deviceTokens").$type<string[]>().default([]),
  createdByAdmin: boolean("createdByAdmin").default(true).notNull(),
  /** Profile photo URL (stored in S3) */
  photoUrl: text("photoUrl"),
  /** FCM push notification token */
  fcmToken: varchar("fcmToken", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn"),
});

export type Worker = typeof workers.$inferSelect;
export type InsertWorker = typeof workers.$inferInsert;

// ─── Admin config (single row) ────────────────────────────────────────────────
export const adminConfig = mysqlTable("admin_config", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 64 }).notNull().default("admin"),
  passwordHash: varchar("passwordHash", { length: 256 }).notNull(),
  /** Once credentials are changed, default admin/admin is blocked */
  defaultBlocked: boolean("defaultBlocked").default(false).notNull(),
  /** Bcrypt hash of the currently active session token (set on login, cleared on logout) */
  activeTokenHash: varchar("activeTokenHash", { length: 256 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AdminConfig = typeof adminConfig.$inferSelect;
export type InsertAdminConfig = typeof adminConfig.$inferInsert;

// ─── App settings ─────────────────────────────────────────────────────────────
export const settings = mysqlTable("settings", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 128 }).notNull().unique(),
  value: text("value"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Setting = typeof settings.$inferSelect;
export type InsertSetting = typeof settings.$inferInsert;

// ─── Worker sessions (device token tracking) ─────────────────────────────────
export const workerSessions = mysqlTable("worker_sessions", {
  id: int("id").autoincrement().primaryKey(),
  workerId: int("workerId").notNull(),
  deviceToken: varchar("deviceToken", { length: 256 }).notNull().unique(),
  deviceName: varchar("deviceName", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  lastUsed: timestamp("lastUsed").defaultNow().onUpdateNow().notNull(),
});

export type WorkerSession = typeof workerSessions.$inferSelect;

// ─── Districts (admin-managed) ────────────────────────────────────────────────
export const cities = mysqlTable("cities", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull().unique(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type City = typeof cities.$inferSelect;
export type InsertCity = typeof cities.$inferInsert;
export const districts = mysqlTable("districts", {
  id: int("id").autoincrement().primaryKey(),
  cityId: int("cityId").notNull(),
  name: varchar("name", { length: 128 }).notNull(),
    isActive: boolean("isActive").default(true).notNull(),
  /** Позволени ли са заявки "с присъствие" (без постоянен достъп до входа) */
  allowOnDemand: boolean("allowOnDemand").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type District = typeof districts.$inferSelect;
export type InsertDistrict = typeof districts.$inferInsert;

// ─── Waste Disposal Requests ──────────────────────────────────────────────────
export const requests = mysqlTable("requests", {
  id: int("id").autoincrement().primaryKey(),
  /** Type of waste */
  type: mysqlEnum("type", ["standard", "recycling", "nonstandard", "construction"]).notNull(),
  /** Status of request */
  status: mysqlEnum("status", ["pending", "assigned", "completed", "cancelled", "pending_payment", "paid"]).default("pending").notNull(),
  /** User who created the request */
  userId: int("userId").notNull(),
  userOpenId: varchar("userOpenId", { length: 64 }).notNull(),
  /** Optional description */
  description: text("description"),
  /** Location fields */
  district: varchar("district", { length: 128 }).notNull(),
  blok: varchar("blok", { length: 64 }).notNull(),
  vhod: varchar("vhod", { length: 32 }).notNull(),
  etaj: varchar("etaj", { length: 16 }).notNull(),
  apartament: varchar("apartament", { length: 16 }).notNull(),
  /** Contact — at least one required */
  contactPhone: varchar("contactPhone", { length: 32 }),
  contactEmail: varchar("contactEmail", { length: 320 }),
  /** GPS coordinates (optional, visible only to worker/admin) */
  gpsLat: decimal("gpsLat", { precision: 10, scale: 7 }),
  gpsLng: decimal("gpsLng", { precision: 10, scale: 7 }),
  /** Image for non-standard/construction waste */
  imageUrl: text("imageUrl"),
  /** Estimated volume from AI vision (placeholder) */
  estimatedVolume: varchar("estimatedVolume", { length: 64 }),
  estimatedVolumeDescription: text("estimatedVolumeDescription"),
  /** Credits deducted */
  creditsUsed: decimal("creditsUsed", { precision: 10, scale: 2 }).default("0.00").notNull(),
  creditType: mysqlEnum("creditType", ["standard", "recycling", "none"]).default("none").notNull(),
  /** Worker assigned */
  workerId: int("workerId"),
  workerOpenId: varchar("workerOpenId", { length: 64 }),
  /** Problem flag — set when worker reports a problem on this request */
  hasProblem: boolean("hasProblem").default(false).notNull(),
  problemDescription: text("problemDescription"),
  /** Timestamps */
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  completedAt: timestamp("completedAt"),
    /** Nullable — snapshot of the promo code used at time of request, if any */
  promoCodeId: int("promoCodeId"),
  /** Достъп до входа: постоянен или "с присъствие" (клиентът отваря) */
  accessMode: mysqlEnum("accessMode", ["permanent", "on_demand"]).default("permanent").notNull(),
});

export type Request = typeof requests.$inferSelect;
export type InsertRequest = typeof requests.$inferInsert;

// ─── Cleaning Requests ────────────────────────────────────────────────────────
export const cleaningRequests = mysqlTable("cleaning_requests", {
  id: int("id").autoincrement().primaryKey(),
  /** Type: entrances / residence / other */
  type: mysqlEnum("type", ["entrances", "residence", "other"]).notNull(),
  status: mysqlEnum("status", ["pending", "reviewed", "completed", "cancelled"]).default("pending").notNull(),
  userId: int("userId").notNull(),
  userOpenId: varchar("userOpenId", { length: 64 }).notNull(),
  /** Entrances type fields */
  floors: int("floors"),
  aptsPerFloor: int("aptsPerFloor"),
  /** Residence type fields */
  rooms: int("rooms"),
  sqm: decimal("sqm", { precision: 8, scale: 2 }),
  residenceType: mysqlEnum("residenceType", ["apartment", "house"]),
  requirements: text("requirements"),
  /** Other type fields */
  description: text("description"),
  imageUrl: text("imageUrl"),
  proposedPrice: decimal("proposedPrice", { precision: 10, scale: 2 }),
  estimatedVolume: varchar("estimatedVolume", { length: 64 }),
  /** Contact */
  contactPhone: varchar("contactPhone", { length: 32 }),
  contactEmail: varchar("contactEmail", { length: 320 }),
  /** Address */
  district: varchar("district", { length: 128 }),
  address: text("address"),
  /** Admin notes */
  adminNotes: text("adminNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type CleaningRequest = typeof cleaningRequests.$inferSelect;
export type InsertCleaningRequest = typeof cleaningRequests.$inferInsert;

// ─── Transactions (credits purchase, transfer, deduction) ────────────────────
export const transactions = mysqlTable("transactions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  userOpenId: varchar("userOpenId", { length: 64 }).notNull(),
  /** Type of transaction */
  type: mysqlEnum("type", ["purchase", "transfer_in", "transfer_out", "deduction", "bonus", "admin_add", "admin_deduct"]).notNull(),
  /** Which credit type is affected */
  creditType: mysqlEnum("creditType", ["standard", "recycling"]).notNull(),
  /** Base amount purchased/transferred (without bonus) */
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  /** Bonus credits added (for package purchases) */
  bonusAmount: decimal("bonusAmount", { precision: 10, scale: 2 }).default("0.00").notNull(),
  /** Total credits added/removed */
  totalAmount: decimal("totalAmount", { precision: 10, scale: 2 }).notNull(),
  /** Price paid in EUR (for purchases) */
  pricePaid: decimal("pricePaid", { precision: 10, scale: 2 }),
  /** Stripe session ID for purchases */
  stripeSessionId: varchar("stripeSessionId", { length: 256 }),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 256 }),
  /** For transfers: the other user */
  transferToUserId: int("transferToUserId"),
  transferToOpenId: varchar("transferToOpenId", { length: 64 }),
  transferFromUserId: int("transferFromUserId"),
  transferFromOpenId: varchar("transferFromOpenId", { length: 64 }),
  /** Related request ID (for deductions) */
  requestId: int("requestId"),
  note: text("note"),
  /** Snapshot of user's saved address at time of purchase (for dispute resolution) */
  purchaseDistrict: varchar("purchaseDistrict", { length: 128 }),
  purchaseBlok: varchar("purchaseBlok", { length: 64 }),
  purchaseVhod: varchar("purchaseVhod", { length: 32 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Transaction = typeof transactions.$inferSelect;;
export type InsertTransaction = typeof transactions.$inferInsert;

// ─── Worker Problem Reports ───────────────────────────────────────────────────
export const workerProblems = mysqlTable("worker_problems", {
  id: int("id").autoincrement().primaryKey(),
  workerId: int("workerId").notNull(),
  workerOpenId: varchar("workerOpenId", { length: 64 }).notNull(),
  workerName: varchar("workerName", { length: 128 }),
  requestId: int("requestId"),
  imageUrl: text("imageUrl"),
  description: text("description").notNull(),
  status: mysqlEnum("status", ["open", "resolved", "forwarded", "rejected"]).default("open").notNull(),
  adminNotes: text("adminNotes"),
  forwardedToClientAt: timestamp("forwardedToClientAt"),
  resolvedAt: timestamp("resolvedAt"),
  rejectedAt: timestamp("rejectedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type WorkerProblem = typeof workerProblems.$inferSelect;
export type InsertWorkerProblem = typeof workerProblems.$inferInsert;

// ─── Worker District Preferences ─────────────────────────────────────────────
export const workerDistricts = mysqlTable("worker_districts", {
  id: int("id").autoincrement().primaryKey(),
  workerId: int("workerId").notNull(),
  workerOpenId: varchar("workerOpenId", { length: 64 }).notNull(),
  districtName: varchar("districtName", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type WorkerDistrict = typeof workerDistricts.$inferSelect;
export type InsertWorkerDistrict = typeof workerDistricts.$inferInsert;

// ─── Worker Quotes (for nonstandard/construction requests) ───────────────────
export const workerQuotes = mysqlTable("worker_quotes", {
  id: int("id").autoincrement().primaryKey(),
  requestId: int("requestId").notNull(),
  workerOpenId: varchar("workerOpenId", { length: 64 }).notNull(),
  workerName: varchar("workerName", { length: 128 }),
  /** Quoted price in BGN */
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  /** Proposed date/time as ISO string */
  proposedDate: varchar("proposedDate", { length: 64 }),
  note: text("note"),
  status: mysqlEnum("status", ["pending", "accepted", "rejected"]).default("pending").notNull(),
  /** If admin edited the quote, store who edited it */
  adminEditedBy: varchar("adminEditedBy", { length: 128 }),
  adminEditedAt: timestamp("adminEditedAt"),
  /** JSON array of worker IDs — only set when Admin sends the quote with one or more chosen workers */
  adminAssignedWorkerIds: text("adminAssignedWorkerIds"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type WorkerQuote = typeof workerQuotes.$inferSelect;
export type InsertWorkerQuote = typeof workerQuotes.$inferInsert;

// ─── Entrance Access Control (admin-managed per district/blok/vhod) ─────────
export const entranceAccess = mysqlTable("entrance_access", {
  id: int("id").autoincrement().primaryKey(),
  district: varchar("district", { length: 128 }).notNull(),
  blok: varchar("blok", { length: 64 }).notNull(),
  vhod: varchar("vhod", { length: 32 }).notNull(),
  isApproved: boolean("is_approved").notNull().default(false),
  contactPhone: varchar("contact_phone", { length: 32 }),
  contactEmail: varchar("contact_email", { length: 255 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type EntranceAccess = typeof entranceAccess.$inferSelect;
export type InsertEntranceAccess = typeof entranceAccess.$inferInsert;

// ─── Activity Descriptions (admin-managed per activity key) ──────────────────
export const usedBonusIdentifiers = mysqlTable("used_bonus_identifiers", {
  id: int("id").autoincrement().primaryKey(),
  identifierHash: varchar("identifierHash", { length: 128 }).notNull().unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type UsedBonusIdentifier = typeof usedBonusIdentifiers.$inferSelect;
export type InsertUsedBonusIdentifier = typeof usedBonusIdentifiers.$inferInsert;
export const activityDescriptions = mysqlTable("activity_descriptions", {
  id: int("id").autoincrement().primaryKey(),
  activityKey: varchar("activityKey", { length: 64 }).notNull().unique(),
  description: text("description"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ActivityDescription = typeof activityDescriptions.$inferSelect;
export type InsertActivityDescription = typeof activityDescriptions.$inferInsert;

// ─── Worker Profile Photos ────────────────────────────────────────────────────
// Stored as photoUrl on the workers table (added via migration)

export const subAdminCities = mysqlTable("sub_admin_cities", {
  id: int("id").autoincrement().primaryKey(),
  subAdminId: int("subAdminId").notNull(),
  cityId: int("cityId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type SubAdminCity = typeof subAdminCities.$inferSelect;
export type InsertSubAdminCity = typeof subAdminCities.$inferInsert;

// ─── Sub-Admins ───────────────────────────────────────────────────────────────
export const subAdmins = mysqlTable("sub_admins", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 100 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  name: varchar("name", { length: 150 }).notNull(),
  permissions: json("permissions").$type<string[]>().notNull(),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: int("createdAt", { unsigned: true }).notNull(),
  updatedAt: int("updatedAt", { unsigned: true }).notNull(),
});

// ─── Subscriptions ────────────────────────────────────────────────────────────
export const subscriptions = mysqlTable("subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  userOpenId: varchar("userOpenId", { length: 64 }).notNull(),
  userId: int("userId").notNull(),
  type: mysqlEnum("type", ["standard", "recycling"]).notNull(),
  visits: mysqlEnum("visits", ["15", "30"]).notNull(),
  timeSlot: mysqlEnum("timeSlot", ["morning", "evening"]).notNull(),
  visitDays: mysqlEnum("visitDays", ["even", "odd", "all"]).default("all").notNull(),
  district: varchar("district", { length: 128 }).notNull(),
  blok: varchar("blok", { length: 64 }).notNull(),
  vhod: varchar("vhod", { length: 32 }).notNull(),
  etaj: varchar("etaj", { length: 16 }),
  apartament: varchar("apartament", { length: 16 }),
  status: mysqlEnum("status", ["active", "cancelled", "expired", "pending_payment"]).default("active").notNull(),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 256 }),
  stripeCustomerId: varchar("stripeCustomerId", { length: 256 }),
  autoRenew: boolean("autoRenew").default(true).notNull(),
  cancelledAt: timestamp("cancelledAt"),
  cancellationNote: text("cancellationNote"),
  currentPeriodEnd: timestamp("currentPeriodEnd"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
    /** Nullable — snapshot of the promo code used at time of subscription, if any */
  promoCodeId: int("promoCodeId"),
  /** Пауза (YYYY-MM-DD, включително) — посещенията не се създават, а за всеки пропуснат ден се дава 1 кредит */
  pausedFrom: varchar("pausedFrom", { length: 10 }),
  pausedUntil: varchar("pausedUntil", { length: 10 }),
  /** До коя дата вече са дадени кредити за пауза (за да няма двойно даване) */
  pauseCreditedThrough: varchar("pauseCreditedThrough", { length: 10 }),
});
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = typeof subscriptions.$inferInsert;

// ─── Subscription Visits ──────────────────────────────────────────────────────
export const subscriptionVisits = mysqlTable("subscription_visits", {
  id: int("id").autoincrement().primaryKey(),
  subscriptionId: int("subscriptionId").notNull(),
  workerId: int("workerId"),
  workerOpenId: varchar("workerOpenId", { length: 64 }),
  visitDate: varchar("visitDate", { length: 10 }).notNull(),
  timeSlot: mysqlEnum("timeSlot", ["morning", "evening"]).notNull(),
  status: mysqlEnum("status", ["pending", "completed"]).default("pending").notNull(),
  /** Extra bags added by client on top of the subscription plan (1 credit = 1 extra bag) */
  extraBags: int("extraBags").default(0).notNull(),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type SubscriptionVisit = typeof subscriptionVisits.$inferSelect;
export type InsertSubscriptionVisit = typeof subscriptionVisits.$inferInsert;

// ─── Worker Subscription Preferences ─────────────────────────────────────────
export const workerSubscriptionPrefs = mysqlTable("worker_subscription_prefs", {
  id: int("id").autoincrement().primaryKey(),
  workerId: int("workerId").notNull().unique(),
  acceptsSubscriptions: boolean("acceptsSubscriptions").default(false).notNull(),
  acceptsNonstandard: boolean("acceptsNonstandard").default(false).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type WorkerSubscriptionPref = typeof workerSubscriptionPrefs.$inferSelect;

export type SubAdmin = typeof subAdmins.$inferSelect;
export type InsertSubAdmin = typeof subAdmins.$inferInsert;

// ─── Request Messages (bidirectional chat thread per request) ─────────────────
export const requestMessages = mysqlTable("request_messages", {
  id: int("id").autoincrement().primaryKey(),
  requestId: int("requestId").notNull(),
  senderRole: mysqlEnum("senderRole", ["client", "worker", "admin"]).notNull(),
  senderName: varchar("senderName", { length: 128 }),
  senderOpenId: varchar("senderOpenId", { length: 64 }),
  message: text("message").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type RequestMessage = typeof requestMessages.$inferSelect;
export type InsertRequestMessage = typeof requestMessages.$inferInsert;

// ─── Web Push Subscriptions (VAPID) ──────────────────────────────────────────
export const pushSubscriptions = mysqlTable("push_subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  ownerKey: varchar("ownerKey", { length: 128 }).notNull(),
  ownerType: mysqlEnum("ownerType", ["user", "worker", "admin"]).notNull(),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PushSubscriptionRow = typeof pushSubscriptions.$inferSelect;
export type InsertPushSubscription = typeof pushSubscriptions.$inferInsert;

// ─── Worker Assignments (Claim система) ──────────────────────────────────────
export const workerAssignments = mysqlTable("worker_assignments", {
  id: int("id").autoincrement().primaryKey(),
  workerId: int("workerId").notNull(),
  workerOpenId: varchar("workerOpenId", { length: 64 }).notNull(),
  district: varchar("district", { length: 128 }).notNull(),
  blok: varchar("blok", { length: 64 }).notNull(),
  vhod: varchar("vhod", { length: 32 }).notNull(),
  claimedAt: timestamp("claimedAt").defaultNow().notNull(),
});
export type WorkerAssignment = typeof workerAssignments.$inferSelect;
export type InsertWorkerAssignment = typeof workerAssignments.$inferInsert;

// ─── Promo Codes / Partners ─────────────────────────────────────
export const partners = mysqlTable("partners", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 256 }).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  activeTokenHash: varchar("activeTokenHash", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Partner = typeof partners.$inferSelect;
export type InsertPartner = typeof partners.$inferInsert;

export const promoCodes = mysqlTable("promo_codes", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  discountPercent: decimal("discountPercent", { precision: 5, scale: 2 }).notNull(),
  /** Nullable — plain marketing codes have no partner and no commission */
  partnerId: int("partnerId"),
  commissionPercent: decimal("commissionPercent", { precision: 5, scale: 2 }),
  maxUses: int("maxUses"),
  usedCount: int("usedCount").default(0).notNull(),
  expiresAt: timestamp("expiresAt"),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PromoCode = typeof promoCodes.$inferSelect;
export type InsertPromoCode = typeof promoCodes.$inferInsert;

export const partnerEarnings = mysqlTable("partner_earnings", {
  id: int("id").autoincrement().primaryKey(),
  partnerId: int("partnerId").notNull(),
  requestId: int("requestId"),
  subscriptionVisitId: int("subscriptionVisitId"),
  grossAmount: decimal("grossAmount", { precision: 10, scale: 2 }).notNull(),
  stripeFee: decimal("stripeFee", { precision: 10, scale: 2 }).notNull(),
  netAmount: decimal("netAmount", { precision: 10, scale: 2 }).notNull(),
  commissionPercentSnapshot: decimal("commissionPercentSnapshot", { precision: 5, scale: 2 }).notNull(),
  commissionAmount: decimal("commissionAmount", { precision: 10, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["pending", "paid", "completed"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PartnerEarning = typeof partnerEarnings.$inferSelect;
export type InsertPartnerEarning = typeof partnerEarnings.$inferInsert;

export const admins = mysqlTable("admins", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 256 }).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  activeTokenHash: varchar("activeTokenHash", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Admin = typeof admins.$inferSelect;
export type InsertAdmin = typeof admins.$inferInsert;

export const requestWorkerAssignments = mysqlTable("request_worker_assignments", {
  id: int("id").autoincrement().primaryKey(),
  requestId: int("requestId").notNull(),
  workerId: int("workerId").notNull(),
  workerOpenId: varchar("workerOpenId", { length: 64 }).notNull(),
  assignedAt: timestamp("assignedAt").defaultNow().notNull(),
});
export type RequestWorkerAssignment = typeof requestWorkerAssignments.$inferSelect;
export type InsertRequestWorkerAssignment = typeof requestWorkerAssignments.$inferInsert;