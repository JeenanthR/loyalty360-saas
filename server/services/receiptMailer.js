import nodemailer from "nodemailer";

const getTransporter = () =>
  nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS?.replace(/\s+/g, "")
    }
  });

export const sendLoyaltyReceiptEmail = async ({
  to,
  customerName,
  businessName,
  type, // "earn" or "redeem"
  points,
  amountSpent = 0,
  rewardTitle = "",
  newBalance = 0,
  tier = "Bronze"
}) => {
  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS || !to) return;

    const isEarn = type === "earn";
    const subject = isEarn
      ? `+${points} Point${points > 1 ? 's' : ''} Earned (Bill: Rs. ${Number(amountSpent).toLocaleString()}) at ${businessName}!`
      : `Reward Redeemed: ${rewardTitle} at ${businessName}`;

    const receiptId = "L360-" + Math.floor(100000 + Math.random() * 900000);
    const dateStr = new Date().toLocaleString("en-LK", { timeZone: "Asia/Colombo" });

    const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background: #ffffff;">
        <div style="background: #090d16; color: #ffffff; padding: 24px 28px;">
          <div style="font-size: 12px; letter-spacing: 1.5px; color: #34d399; font-weight: 700; text-transform: uppercase;">LOYALTY360 DIGITAL E-RECEIPT</div>
          <h2 style="margin: 6px 0 0; font-size: 22px;">${businessName}</h2>
          <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">Receipt #${receiptId} • ${dateStr}</div>
        </div>

        <div style="padding: 26px 28px; color: #0f172a;">
          <p style="margin: 0 0 16px; font-size: 15px;">Hi <strong>${customerName || "Valued Member"}</strong>,</p>
          <p style="margin: 0 0 20px; font-size: 14px; color: #475569;">
            ${isEarn
              ? `Thank you for shopping with <strong>${businessName}</strong>! Your loyalty wallet has been credited.`
              : `Your reward redemption at <strong>${businessName}</strong> has been confirmed.`}
          </p>

          <div style="background: ${isEarn ? "#ecfdf5" : "#eef2ff"}; border: 1px solid ${isEarn ? "#a7f3d0" : "#c7d2fe"}; border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 20px;">
            <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: ${isEarn ? "#047857" : "#4338ca"};">
              ${isEarn ? "Points Credited" : "Reward Claimed"}
            </div>
            <div style="font-size: 32px; font-weight: 800; color: ${isEarn ? "#059669" : "#4f46e5"}; margin: 4px 0;">
              ${isEarn ? `+${points} PT${points > 1 ? "S" : ""}` : `-${points} PTS`}
            </div>
            ${isEarn ? `<div style="font-size: 15px; font-weight: 700; color: #065f46; margin-top: 4px;">Bill Amount: Rs. ${Number(amountSpent).toLocaleString()} (Rs. 1,000 = 1 PT)</div>` : ""}
            ${!isEarn && rewardTitle ? `<div style="font-size: 14px; font-weight: 700; color: #1e1b4b;">${rewardTitle}</div>` : ""}
          </div>

          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            ${isEarn ? `
            <tr>
              <td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Bill Amount</td>
              <td style="padding: 8px 0; text-align: right; font-weight: 700; border-bottom: 1px solid #f1f5f9;">Rs. ${Number(amountSpent).toLocaleString()}</td>
            </tr>` : ""}
            <tr>
              <td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;">Updated Points Balance</td>
              <td style="padding: 8px 0; text-align: right; font-weight: 800; color: #059669; border-bottom: 1px solid #f1f5f9;">${newBalance} PTS</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #64748b;">Current VIP Tier</td>
              <td style="padding: 8px 0; text-align: right; font-weight: 700;">${tier}</td>
            </tr>
          </table>
        </div>

        <div style="background: #f8fafc; padding: 14px 28px; font-size: 12px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0;">
          Powered by <strong>Loyalty360 Cloud</strong> • Instant Digital Rewards
        </div>
      </div>
    `;

    await getTransporter().sendMail({
      from: `"${businessName} via Loyalty360" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html
    });
    console.log(`E-Receipt email sent to ${to} (${subject})`);
  } catch (err) {
    console.error("E-Receipt email failed:", err.message);
  }
};
