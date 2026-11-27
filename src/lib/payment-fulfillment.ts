import { db } from "@/db";
import { donations, memberships, messages, payments, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { calculateMembershipPeriod, formatGhs } from "./domain";
import { getSiteSettings } from "./settings";
import { sendEmailNotification, sendSmsNotification } from "./notifications";
import { writeAuditLog } from "./audit";

export interface SettlementInput {
  reference: string;
  outcome: "verified" | "failed" | "pending";
  verifiedAmountGhs?: number;
  providerReference?: string;
  providerStatus?: string;
  providerPayload?: Record<string, unknown>;
  verifiedVia: "verify_api" | "webhook" | "sandbox_test";
}

export async function settlePaymentByReference(input: SettlementInput): Promise<{
  kind: "membership_payment" | "donation" | "not_found";
  status: string;
  reference: string;
  amountGhs?: string;
  purpose?: string;
}> {
  const settings = await getSiteSettings();

  // 1. Check membership/beneficiary payments table
  const [paymentRow] = await db
    .select()
    .from(payments)
    .where(eq(payments.reference, input.reference))
    .limit(1);

  if (paymentRow) {
    // Idempotency: if already verified, return current state without re-activating
    if (paymentRow.status === "verified") {
      return {
        kind: "membership_payment",
        status: "verified",
        reference: paymentRow.reference,
        amountGhs: paymentRow.amountGhs,
        purpose: paymentRow.purpose,
      };
    }

    // Verify amount matches expected GHS amount if verified
    const expectedAmount = Number(paymentRow.amountGhs);
    let finalOutcome = input.outcome;
    let finalProviderStatus = input.providerStatus || input.outcome;

    if (
      finalOutcome === "verified" &&
      input.verifiedAmountGhs !== undefined &&
      Math.abs(input.verifiedAmountGhs - expectedAmount) > 0.01
    ) {
      finalOutcome = "failed";
      finalProviderStatus = `amount_mismatch_expected_${expectedAmount}_got_${input.verifiedAmountGhs}`;
    }

    const paidAt = finalOutcome === "verified" ? new Date() : null;

    await db
      .update(payments)
      .set({
        status: finalOutcome,
        providerReference: input.providerReference ?? paymentRow.providerReference,
        providerStatus: finalProviderStatus,
        providerPayload: input.providerPayload ?? paymentRow.providerPayload,
        verifiedVia: input.verifiedVia,
        paidAt,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, paymentRow.id));

    if (finalOutcome === "verified" && paymentRow.membershipId) {
      const [membershipRow] = await db
        .select()
        .from(memberships)
        .where(eq(memberships.id, paymentRow.membershipId))
        .limit(1);

      const isRenewal = paymentRow.purpose.includes("renewal");
      const { startsAt, expiresAt } = calculateMembershipPeriod(
        settings.renewalPolicy,
        settings.commencementDate,
        new Date(),
        membershipRow
          ? {
              status: membershipRow.status,
              startsAt: membershipRow.startsAt,
              expiresAt: membershipRow.expiresAt,
              isRenewal,
            }
          : undefined
      );

      await db
        .update(memberships)
        .set({
          status: "active",
          startsAt,
          expiresAt,
          updatedAt: new Date(),
        })
        .where(eq(memberships.id, paymentRow.membershipId));

      // Notify the payer AND (if affiliate paid for a beneficiary) also notify the beneficiary
      const recipientIds = Array.from(
        new Set(
          [paymentRow.userId, membershipRow?.userId].filter(
            (id): id is number => typeof id === "number"
          )
        )
      );

      for (const recipientId of recipientIds) {
        const [member] = await db
          .select()
          .from(users)
          .where(eq(users.id, recipientId))
          .limit(1);

        if (!member) continue;

        const isBeneficiaryRecipient =
          membershipRow?.userId === recipientId &&
          paymentRow.userId !== null &&
          paymentRow.userId !== recipientId;

        const subject = isBeneficiaryRecipient
          ? "Beneficiary Membership Activated"
          : `Payment Confirmed — ${paymentRow.purpose.replaceAll("_", " ")}`;

        const body = isBeneficiaryRecipient
          ? `Hello ${member.fullName}, your Affiliate-sponsored Beneficiary membership (Ref: ${paymentRow.reference}) is now active from ${startsAt.toLocaleDateString(
              "en-GH"
            )} to ${expiresAt.toLocaleDateString(
              "en-GH"
            )}. Sign in to your Member-Dashboard to request learning-platform access where eligible.`
          : `Thank you, ${member.fullName}. Your payment of ${formatGhs(
              paymentRow.amountGhs
            )} (Reference: ${paymentRow.reference}) has been verified. Membership is active from ${startsAt.toLocaleDateString(
              "en-GH"
            )} to ${expiresAt.toLocaleDateString(
              "en-GH"
            )}. Please note that membership does not guarantee a scholarship place.`;

        const emailRes = await sendEmailNotification({
          userId: member.id,
          to: member.email,
          subject,
          text: body,
          eventType: "membership_payment_verified",
        });

        const smsRes = member.smsConsent
          ? await sendSmsNotification({
              userId: member.id,
              phone: member.phone,
              message: `Nana Bene I Foundation: ${
                isBeneficiaryRecipient ? "Beneficiary membership" : `Payment ${formatGhs(paymentRow.amountGhs)}`
              } confirmed (Ref ${paymentRow.reference}). Active until ${expiresAt.toISOString().slice(0, 10)}.`,
              eventType: "membership_payment_verified",
              hasSmsConsent: member.smsConsent,
            })
          : { status: "skipped_no_consent" as const, detail: "" };

        await db.insert(messages).values({
          threadUserId: member.id,
          senderId: null,
          senderRole: "admin",
          subject,
          body,
          isReadByMember: false,
          isReadByAdmin: true,
          smsRequested: member.smsConsent,
          smsStatus: smsRes.status,
          smsDetail: smsRes.detail || null,
          emailStatus: emailRes.status,
        });
      }
    }

    await writeAuditLog({
      actorId: paymentRow.userId,
      action: `payment_${finalOutcome}`,
      entityType: "payment",
      entityId: paymentRow.reference,
      details: {
        amountGhs: paymentRow.amountGhs,
        purpose: paymentRow.purpose,
        verifiedVia: input.verifiedVia,
        providerStatus: finalProviderStatus,
      },
    });

    return {
      kind: "membership_payment",
      status: finalOutcome,
      reference: paymentRow.reference,
      amountGhs: paymentRow.amountGhs,
      purpose: paymentRow.purpose,
    };
  }

  // 2. Check separate donations table
  const [donationRow] = await db
    .select()
    .from(donations)
    .where(eq(donations.reference, input.reference))
    .limit(1);

  if (donationRow) {
    if (donationRow.status === "verified") {
      return {
        kind: "donation",
        status: "verified",
        reference: donationRow.reference,
        amountGhs: donationRow.amountGhs,
        purpose: "donation",
      };
    }

    const expectedAmount = Number(donationRow.amountGhs);
    let finalOutcome = input.outcome;
    let finalProviderStatus = input.providerStatus || input.outcome;

    if (
      finalOutcome === "verified" &&
      input.verifiedAmountGhs !== undefined &&
      Math.abs(input.verifiedAmountGhs - expectedAmount) > 0.01
    ) {
      finalOutcome = "failed";
      finalProviderStatus = `amount_mismatch_expected_${expectedAmount}_got_${input.verifiedAmountGhs}`;
    }

    await db
      .update(donations)
      .set({
        status: finalOutcome,
        providerReference: input.providerReference ?? donationRow.providerReference,
        providerStatus: finalProviderStatus,
        providerPayload: input.providerPayload ?? donationRow.providerPayload,
        verifiedVia: input.verifiedVia,
        paidAt: finalOutcome === "verified" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(donations.id, donationRow.id));

    if (finalOutcome === "verified") {
      const donorDisplay = donationRow.donorName || "Supporter";
      await sendEmailNotification({
        to: donationRow.donorEmail,
        subject: "Thank you for your donation to Nana Bene I Foundation",
        text: `Dear ${donorDisplay},\n\nThank you for your verified donation of ${formatGhs(
          donationRow.amountGhs
        )} (Reference: ${donationRow.reference}). Your support helps widen access to digital learning, practical training, and opportunity for underserved learners in Ghana.\n\nLearning today. Building tomorrow.\nNana Bene I Foundation`,
        eventType: "donation_verified",
      });
    }

    await writeAuditLog({
      actorEmail: donationRow.donorEmail,
      action: `donation_${finalOutcome}`,
      entityType: "donation",
      entityId: donationRow.reference,
      details: {
        amountGhs: donationRow.amountGhs,
        campaignSlug: donationRow.campaignSlug,
        verifiedVia: input.verifiedVia,
      },
    });

    return {
      kind: "donation",
      status: finalOutcome,
      reference: donationRow.reference,
      amountGhs: donationRow.amountGhs,
      purpose: "donation",
    };
  }

  return { kind: "not_found", status: "not_found", reference: input.reference };
}
