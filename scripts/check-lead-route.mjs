// Checks where /api/lead sends each form. Every fetch is faked: nothing leaves
// this machine. Run: npm run check:lead-route
import assert from "node:assert/strict"
import { POST } from "../app/api/lead/route.ts"
import { sendLead } from "../lib/send-lead.ts"

const VERTBUILD = "https://api.vertbuild.ai/api/leads/webhooks/state-bps/colorado"
const ZAPIER = "https://hooks.zapier.com/hooks/catch/885017/uswjibw/"
const contact = { name: "Mikelle TEST", email: "mikelle.galligan+test@example.com", numberOfBuildings: "2" }
const saved = () => Response.json({ accepted: true, reason: "queued", webhookLeadId: "row-1" })
console.error = () => {}

async function submit(fields, { on = true, token = "t", vertbuild = saved } = {}) {
  process.env.LEAD_FORWARD_TARGET = on ? "vertbuild" : ""
  process.env.AUTOMATION_API_TOKEN = token
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url, token: init.headers["x-automation-token"], body: JSON.parse(init.body) })
    return url === ZAPIER ? Response.json({ status: "success" }) : vertbuild()
  }
  const body = new FormData()
  for (const [k, v] of Object.entries(fields)) body.append(k, v)
  const response = await POST(new Request("http://localhost/api/lead", { method: "POST", body }))
  return { status: response.status, urls: calls.map((c) => c.url), calls }
}

/** The browser side: what a form sends when /api/lead answers with `route`. */
async function submitInBrowser(route) {
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: Object.fromEntries(init.body) })
    return url === ZAPIER ? Response.json({ status: "success" }) : route()
  }
  const body = new FormData()
  for (const [k, v] of Object.entries(contact)) body.append(k, v)
  const response = await sendLead(body)
  return { status: response.status, urls: calls.map((c) => c.url), calls }
}

const checks = {
  "switch off: contact form goes to Zapier only": async () =>
    assert.deepEqual((await submit(contact, { on: false })).urls, [ZAPIER]),
  "switch on, no token: Zapier only": async () =>
    assert.deepEqual((await submit(contact, { token: "" })).urls, [ZAPIER]),
  "switch on: contact form goes to VertBuild only, unchanged, with the token": async () => {
    const r = await submit(contact)
    assert.deepEqual([r.status, r.urls], [200, [VERTBUILD]])
    assert.equal(r.calls[0].token, "t")
    assert.deepEqual(r.calls[0].body, contact)
  },
  "switch on: forms without a building count stay on Zapier, without the token": async () => {
    for (const form_type of ["newsletter_signup", "webinar_signup", "email_capture", "scheduling_assessment"]) {
      const r = await submit({ email: contact.email, form_type })
      assert.deepEqual(r.urls, [ZAPIER], form_type)
      assert.equal(r.calls[0].token, undefined)
    }
  },
  "VertBuild refuses (200, accepted false): Zapier gets the lead": async () =>
    assert.deepEqual(
      (await submit(contact, { vertbuild: () => Response.json({ accepted: false, reason: "disabled" }) })).urls,
      [VERTBUILD, ZAPIER],
    ),
  "VertBuild 401: Zapier gets the lead": async () =>
    assert.deepEqual(
      (await submit(contact, { vertbuild: () => Response.json({ message: "no" }, { status: 401 }) })).urls,
      [VERTBUILD, ZAPIER],
    ),
  "VertBuild fails once (timeout, 503, cut-off answer): one retry, then no Zapier": async () => {
    const failures = [
      () => { throw new Error("timeout") },
      () => new Response("busy", { status: 503 }),
      () => new Response('{"accepted":', { status: 200 }),
    ]
    for (const fail of failures) {
      let n = 0
      const r = await submit(contact, { vertbuild: () => (n++ ? saved() : fail()) })
      assert.deepEqual([r.status, r.urls], [200, [VERTBUILD, VERTBUILD]])
    }
  },
  "VertBuild is down: Zapier gets the lead": async () => {
    const r = await submit(contact, { vertbuild: () => { throw new Error("connection refused") } })
    assert.deepEqual([r.status, r.urls], [200, [VERTBUILD, VERTBUILD, ZAPIER]])
  },
  "browser: /api/lead works or rejects, nothing goes to Zapier directly": async () => {
    for (const status of [200, 400]) {
      const r = await submitInBrowser(() => Response.json({}, { status }))
      assert.deepEqual([r.status, r.urls], [status, ["/api/lead"]])
    }
  },
  "browser: /api/lead is down, missing or failing: the same form goes to Zapier": async () => {
    const failures = [
      () => { throw new TypeError("Failed to fetch") },
      ...[403, 404, 500, 502, 504].map((status) => () => new Response("", { status })),
    ]
    for (const fail of failures) {
      const r = await submitInBrowser(fail)
      assert.deepEqual([r.status, r.urls], [200, ["/api/lead", ZAPIER]])
      assert.deepEqual(r.calls[1].body, contact)
    }
  },
  "no email: rejected, sent nowhere": async () => {
    const r = await submit({ name: "x" })
    assert.deepEqual([r.status, r.urls], [400, []])
  },
}
for (const [name, run] of Object.entries(checks)) {
  await run()
  console.log("ok  ", name)
}
