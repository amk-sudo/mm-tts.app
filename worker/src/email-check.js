const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com",
  "throwawaymail.com", "yopmail.com", "sharklasers.com", "getnada.com",
  "dispostable.com", "trashmail.com", "fakeinbox.com", "maildrop.cc",
  "temp-mail.org", "mohmal.com", "spam4.me", "mailnesia.com",
]);

const GMAIL = /@(gmail|googlemail)\.com$/i;
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

export function isGmail(email) {
  return GMAIL.test(email);
}

export function isValidFormat(email) {
  return EMAIL.test(email) && email.length <= 254;
}

export function domainOf(email) {
  return email.slice(email.indexOf("@") + 1);
}

export function isDisposable(email) {
  return DISPOSABLE.has(domainOf(email));
}

/**
 * A domain can only receive mail when it publishes MX records (or, as a
 * fallback allowed by RFC 5321, an A record). This proves the *domain* is real;
 * it cannot prove a specific mailbox exists — only a delivered message can.
 */
export async function domainAcceptsMail(domain) {
  const query = async (type) => {
    const response = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`,
      { headers: { accept: "application/dns-json" }, cf: { cacheTtl: 3600 } },
    );
    if (!response.ok) return [];
    const body = await response.json();
    return body.Answer || [];
  };

  try {
    if ((await query("MX")).some((record) => record.type === 15)) return true;
    return (await query("A")).some((record) => record.type === 1);
  } catch {
    return false;
  }
}

export async function checkEmail(raw, { requireGmail = false } = {}) {
  const email = normalizeEmail(raw);
  if (!isValidFormat(email)) return { ok: false, reason: "invalid_format" };
  if (isDisposable(email)) return { ok: false, reason: "disposable_domain" };
  if (requireGmail && !isGmail(email)) return { ok: false, reason: "gmail_required" };
  if (!(await domainAcceptsMail(domainOf(email)))) return { ok: false, reason: "domain_no_mx" };
  return { ok: true, email };
}
