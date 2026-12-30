// The Zap's public catch hook, as the forms used before /api/lead existed.
const ZAPIER_HOOK = "https://hooks.zapier.com/hooks/catch/885017/uswjibw/"

/**
 * Every lead form submits here. /api/lead chooses VertBuild or Zapier. If the
 * route itself fails, the browser posts to Zapier directly, so a broken route
 * cannot lose a lead. A 400 means the lead has no email, so it is not sent on.
 */
export async function sendLead(body: FormData): Promise<Response> {
  try {
    const response = await fetch("/api/lead", { method: "POST", body })
    if (response.ok || response.status === 400) return response
    console.error("/api/lead failed, sending the lead to Zapier:", response.status)
  } catch (error) {
    console.error("/api/lead failed, sending the lead to Zapier:", error)
  }
  return fetch(ZAPIER_HOOK, { method: "POST", body })
}
