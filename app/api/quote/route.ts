import { NextRequest, NextResponse } from "next/server";

const requiredFields = ["package", "firstName", "lastName", "postcode", "phone", "email"] as const;

function clean(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

const januaryPackage = "Complimentary January 2027 home-security survey";
const coveredAreas = new Set(["SW19", "SW20", "SE21", "SE22", "BR3", "CR8", "CR2", "CR6", "TW9", "TW10"]);

function isQualifiedSurvey(postcode: string, input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const a = input as Record<string, unknown>;
  const compact = postcode.toUpperCase().replace(/\s/g, "");
  return /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(compact) &&
    coveredAreas.has(compact.slice(0, -3)) &&
    a.ownership === "owner" &&
    (a.timeframe === "within-month" || a.timeframe === "1-3-months") &&
    (a.budget === "1000-2000" || a.budget === "2000-plus") &&
    ["break-in", "moved", "upgrade", "insurance"].some((value) => value === a.motivation) &&
    (a.system === "professional" || a.system === "not-sure");
}

function surveyWebhook() {
  const configured = process.env.GHL_JANUARY_SURVEY_WEBHOOK_URL;
  if (!configured) return null;
  try {
    const url = new URL(configured);
    return url.origin === "https://services.leadconnectorhq.com" &&
      /^\/hooks\/[A-Za-z0-9]+\/webhook-trigger\/[0-9a-f-]{36}$/i.test(url.pathname) &&
      !url.search && !url.hash && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const sheetsWebhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;

  if (!sheetsWebhookUrl) {
    return NextResponse.json({ error: "Lead destination is not configured." }, { status: 503 });
  }

  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (clean(body.website, 200)) {
    return NextResponse.json({ success: true });
  }

  const lead = {
    submittedAt: new Date().toISOString(),
    package: clean(body.package, 160),
    firstName: clean(body.firstName, 80),
    lastName: clean(body.lastName, 80),
    postcode: clean(body.postcode, 16),
    phone: clean(body.phone, 40),
    email: clean(body.email, 160),
    notes: clean(body.notes, 2000),
    sourcePage: clean(body.sourcePage, 1000),
    campaign: clean(body.campaign, 200) || "Direct / organic",
  };

  if (requiredFields.some((field) => !lead[field])) {
    return NextResponse.json({ error: "Required lead details are missing." }, { status: 400 });
  }

  const isJanuarySurvey = lead.package === januaryPackage || body.surveyAnswers !== undefined;
  if (isJanuarySurvey && !isQualifiedSurvey(lead.postcode, body.surveyAnswers)) {
    return NextResponse.json({ error: "This application does not meet the January survey criteria." }, { status: 422 });
  }

  try {
    const delivery = await fetch(sheetsWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lead),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!delivery.ok || (await delivery.json()).success !== true) throw new Error();
  } catch {
    console.error("Google Sheets lead delivery failed");
    return NextResponse.json({ error: "Lead delivery failed." }, { status: 502 });
  }

  if (isJanuarySurvey) {
    const url = surveyWebhook();
    if (url) {
      try {
        const delivery = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: lead.firstName,
            lastName: lead.lastName,
            email: lead.email,
            phone: lead.phone,
            postcode: lead.postcode.toUpperCase(),
            notes: lead.notes,
            source: "CURRENT January survey landing page",
          }),
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(5_000),
        });
        if (!delivery.ok) throw new Error();
      } catch {
        // The team can still follow up using the saved sheet entry.
        console.error("January survey CRM delivery failed; lead saved in Google Sheets");
      }
    } else {
      console.warn("January survey CRM not configured; lead saved in Google Sheets");
    }
  }

  return NextResponse.json({ success: true });
}
