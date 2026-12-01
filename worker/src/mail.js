function verificationHtml(code, minutes) {
  return `<!doctype html>
<html><body style="margin:0;background:#07050f;font-family:Inter,Arial,sans-serif;color:#f5f3ff">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px">
    <p style="letter-spacing:.18em;font-size:11px;color:#a78bfa;text-transform:uppercase">Myanmar TTS App</p>
    <h1 style="font-size:24px;margin:8px 0 16px">Confirm your email</h1>
    <p style="color:#c4b5fd;line-height:1.6">ဒီကုဒ်ကို ${minutes} မိနစ်အတွင်း ထည့်ပါ။ ကုဒ် မတောင်းထားရင် လျစ်လျူရှုလိုက်ပါ။</p>
    <p style="font-size:34px;letter-spacing:.42em;font-weight:700;background:#1b1030;border:1px solid #4c1d95;border-radius:14px;padding:18px 12px;text-align:center;color:#e9d5ff">${code}</p>
    <p style="color:#7c6ba8;font-size:12px">Myanmar TTS App · narration workspace</p>
  </div>
</body></html>`;
}

/**
 * Sends the verification code through Resend when RESEND_API_KEY is set.
 * Without a key the code is only returned to the caller in DEV_MODE, so a
 * misconfigured deployment can never silently "verify" an address.
 */
export async function sendVerificationCode(env, email, code, minutes) {
  if (!env.RESEND_API_KEY) {
    return { delivered: false, reason: "no_mail_provider" };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: env.MAIL_FROM || "Myanmar TTS App <no-reply@example.com>",
      to: [email],
      subject: `${code} is your Myanmar TTS App code`,
      html: verificationHtml(code, minutes),
      text: `Myanmar TTS App verification code: ${code} (valid ${minutes} minutes)`,
    }),
  });

  if (!response.ok) {
    return { delivered: false, reason: `provider_${response.status}` };
  }
  return { delivered: true };
}
