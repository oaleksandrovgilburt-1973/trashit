import type Stripe from "stripe";
import { sql, eq, and } from "drizzle-orm";
import { getDb, getUserByOpenId } from "./db";
import { transactions, users, requests } from "../drizzle/schema";
import { sendTelegramMessage, TELEGRAM_CHATS } from "./telegram";

/**
 * Обработка на платени Stripe сесии.
 * Вика се И от страницата „Успешно плащане“, И от Stripe webhook-а — каквото дойде първо.
 * Записът в transactions и промяната (кредити / статус на заявка) стават заедно в една DB транзакция,
 * а уникалният индекс на transactions.stripeSessionId гарантира, че едно плащане се зачита само веднъж.
 */

function isDuplicate(err: any): boolean {
  const code = err?.code ?? err?.cause?.code;
  return code === "ER_DUP_ENTRY" || String(err?.message ?? "").includes("Duplicate entry");
}

export type CreditPurchaseResult = {
  processed: boolean;
  alreadyProcessed: boolean;
  creditsAdded: number;
  creditType: "standard" | "recycling";
  userOpenId: string;
};

/** Покупка на пакет кредити */
export async function processCreditPurchase(session: Stripe.Checkout.Session): Promise<CreditPurchaseResult> {
  const meta = session.metadata ?? {};
  const creditType: "standard" | "recycling" = meta.credit_type === "recycling" ? "recycling" : "standard";
  const credits = parseInt(meta.credits ?? "0") || 0;
  const bonus = parseInt(meta.bonus ?? "0") || 0;
  const total = parseInt(meta.total_credits ?? "0") || 0;
  const userOpenId = meta.user_open_id ?? "";
  const pricePaid = (session.amount_total ?? 0) / 100;
  const base: CreditPurchaseResult = { processed: false, alreadyProcessed: false, creditsAdded: total, creditType, userOpenId };

  // Само платени сесии за пакет кредити
  if (session.payment_status !== "paid" || !meta.package_id || !userOpenId || total <= 0) return base;

  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const user = await getUserByOpenId(userOpenId);
  const amt = total.toFixed(2);

  try {
    await db.transaction(async (tx) => {
      await tx.insert(transactions).values({
        userId: user?.id ?? (parseInt(meta.user_id ?? "0") || 0),
        userOpenId,
        type: "purchase",
        creditType,
        amount: credits.toFixed(2),
        bonusAmount: bonus.toFixed(2),
        totalAmount: amt,
        pricePaid: pricePaid.toFixed(2),
        stripeSessionId: session.id,
        purchaseDistrict: user?.addressKvartal ?? undefined,
        purchaseBlok: user?.addressBlok ?? undefined,
        purchaseVhod: user?.addressVhod ?? undefined,
        note: `Покупка на ${total} ${creditType === "standard" ? "стандартни" : "рециклиращи"} кредита`,
      });
      if (creditType === "standard") {
        await tx.update(users).set({ creditsStandard: sql`${users.creditsStandard} + ${amt}` }).where(eq(users.openId, userOpenId));
      } else {
        await tx.update(users).set({ creditsRecycling: sql`${users.creditsRecycling} + ${amt}` }).where(eq(users.openId, userOpenId));
      }
    });
  } catch (err) {
    if (isDuplicate(err)) return { ...base, alreadyProcessed: true };
    throw err;
  }

  if (meta.promo_code_id) {
    const { recordPartnerEarningIfApplicable } = await import("./routers");
    await recordPartnerEarningIfApplicable({
      userOpenId,
      promoCodeId: parseInt(meta.promo_code_id),
      grossAmount: pricePaid,
    });
  }

  sendTelegramMessage(TELEGRAM_CHATS.payments,
    `💳 <b>Покупка на кредити</b>\nПотребител: ${user?.name ?? user?.email ?? userOpenId}\nКредити: ${total} ${creditType === "standard" ? "стандартни" : "рециклиращи"}\nСума: €${pricePaid.toFixed(2)}`
  ).catch(() => {});

  return { ...base, processed: true };
}

export type RequestPaymentResult = {
  processed: boolean;
  alreadyProcessed: boolean;
  requestId: number;
};

/** Плащане на нестандартна/строителна заявка */
export async function processRequestPayment(session: Stripe.Checkout.Session): Promise<RequestPaymentResult> {
  const meta = session.metadata ?? {};
  const requestId = parseInt(meta.request_id ?? "0") || 0;
  const userOpenId = meta.user_open_id ?? "";
  const pricePaid = (session.amount_total ?? 0) / 100;
  const base: RequestPaymentResult = { processed: false, alreadyProcessed: false, requestId };

  if (session.payment_status !== "paid" || meta.payment_type !== "request" || !requestId || !userOpenId) return base;

  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const user = await getUserByOpenId(userOpenId);

  try {
    await db.transaction(async (tx) => {
      await tx.insert(transactions).values({
        userId: user?.id ?? (parseInt(meta.user_id ?? "0") || 0),
        userOpenId,
        type: "purchase",
        creditType: "standard",
        amount: pricePaid.toFixed(2),
        bonusAmount: "0.00",
        totalAmount: pricePaid.toFixed(2),
        pricePaid: pricePaid.toFixed(2),
        stripeSessionId: session.id,
        requestId,
        note: `Плащане за заявка #${requestId}`,
      });
      await tx.update(requests).set({ status: "paid" })
        .where(and(eq(requests.id, requestId), eq(requests.status, "pending_payment")));
    });
  } catch (err) {
    if (isDuplicate(err)) return { ...base, alreadyProcessed: true };
    throw err;
  }

  if (meta.promo_code_id) {
    const { recordPartnerEarningIfApplicable } = await import("./routers");
    await recordPartnerEarningIfApplicable({
      userOpenId,
      promoCodeId: parseInt(meta.promo_code_id),
      grossAmount: pricePaid,
      requestId,
    });
  }

  sendTelegramMessage(TELEGRAM_CHATS.payments,
        `💳 <b>Успешно плащане</b>\nЗаявка: #${requestId}\nПотребител: ${user?.name ?? user?.email ?? userOpenId}\nСума: €${pricePaid.toFixed(2)}`
  ).catch(() => {});

  return { ...base, processed: true };
}