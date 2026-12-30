// Server-side forwarder for every lead form on the site. The forms used to POST
// the Zapier catch hook from the browser, which left no place to hold a secret;
// VertBuild's endpoint requires x-automation-token.
//
// Each submission goes to ONE place, so the Zap and VertBuild never both create
// a contact, deal or alert for the same lead.

const ZAPIER_HOOK = "https://hooks.zapier.com/hooks/catch/885017/uswjibw/"
// Not VERTBUILD_API_URL: the unsubscribe routes read that name with an old
// Railway fallback, and only api.vertbuild.ai serves this endpoint.
const vertbuildLeadUrl = () =>
  `${process.env.VERTBUILD_LEAD_API_URL || "https://api.vertbuild.ai"}/api/leads/webhooks/state-bps/colorado`

type Lead = Record<string, string>

// Only the contact form sends a building count. Zap 331955426 makes a HubSpot deal
// only when there is one; VertBuild makes one either way, and a new deal can start
// the L0 client email sequence. Sending the other forms (webinar, email capture,
// newsletter, scheduling) to VertBuild could start new client emails, so they stay
// on Zapier until that is approved (vertbuild-monorepo#21351).
const hasBuildingCount = (lead: Lead) => Number(lead.numberOfBuildings) >= 1

// Switch: LEAD_FORWARD_TARGET=vertbuild plus AUTOMATION_API_TOKEN. Anything else
// posts to Zapier, so removing the variable and redeploying is the rollback.
function useVertbuild(lead: Lead): boolean {
  if (process.env.LEAD_FORWARD_TARGET !== "vertbuild") return false
  if (!process.env.AUTOMATION_API_TOKEN) {
    console.error("LEAD_FORWARD_TARGET=vertbuild but AUTOMATION_API_TOKEN is unset; still posting to Zapier")
    return false
  }
  return hasBuildingCount(lead)
}

function post(url: string, lead: Lead, headers: Record<string, string> = {}) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(lead),
    signal: AbortSignal.timeout(6_000),
  })
}

/**
 * True once VertBuild has saved the lead. It answers 200 even when it refuses one
 * (`accepted: false`), so the status alone is not proof. No clear answer (timeout,
 * outage, 5xx) gets one retry, which is safe: VertBuild keeps one row per email a
 * day. If that fails too, the caller uses Zapier. A rare duplicate can be cleaned
 * up; a lost lead cannot.
 */
async function sendToVertbuild(lead: Lead): Promise<boolean> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await post(vertbuildLeadUrl(), lead, {
        "x-automation-token": process.env.AUTOMATION_API_TOKEN as string,
      })
      if (response.status < 500) {
        const result = await response.json()
        if (response.ok && result.accepted === true) return true
        console.error("VertBuild refused the lead, sending it to Zapier:", response.status, result.reason)
        return false
      }
      console.error(`VertBuild attempt ${attempt} failed:`, response.status)
    } catch (error) {
      console.error(`VertBuild attempt ${attempt} gave no answer:`, error)
    }
  }
  return false
}

export async function POST(request: Request) {
  try {
    const lead: Lead = {}
    for (const [key, value] of (await request.formData()).entries()) {
      if (typeof value === "string") lead[key] = value
    }
    if (!lead.email) {
      return Response.json({ error: "email required" }, { status: 400 })
    }

    if (useVertbuild(lead) && (await sendToVertbuild(lead))) {
      return Response.json({ ok: true })
    }

    const response = await post(ZAPIER_HOOK, lead)
    if (!response.ok) {
      console.error("Lead forward to Zapier failed:", response.status)
      return Response.json({ error: "Failed to submit lead" }, { status: 502 })
    }
    return Response.json({ ok: true })
  } catch (error) {
    console.error("Lead forward error:", error)
    return Response.json({ error: "Failed to submit lead" }, { status: 502 })
  }
}
