import { NextRequest, NextResponse } from "next/server";

const requiredFields = ["package", "firstName", "lastName", "postcode", "phone", "email"] as const;

function clean(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function POST(request: NextRequest) {
  const sheetsWebhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  const ghlWebhookUrl = process.env.GHL_WEBHOOK_URL;

  if (!sheetsWebhookUrl) {
    return NextResponse.json({ error: "Lead destination is not configured." }, { status: 503 });
  }

  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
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

  const sheetDelivery = fetch(sheetsWebhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(lead),
    cache: "no-store",
  });

  const ghlDelivery = ghlWebhookUrl
    ? fetch(ghlWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...lead,
          source: "CURRENT January survey landing page",
          pageUrl: lead.sourcePage,
          consent: true,
        }),
        cache: "no-store",
      })
    : Promise.resolve(null);

  const [sheetResult, ghlResult] = await Promise.allSettled([sheetDelivery, ghlDelivery]);

  if (sheetResult.status === "rejected" || !sheetResult.value.ok) {
    console.error("Google Sheets lead delivery failed");
    return NextResponse.json({ error: "Lead delivery failed." }, { status: 502 });
  }

  if (
    ghlResult.status === "rejected" ||
    (ghlResult.status === "fulfilled" && ghlResult.value && !ghlResult.value.ok)
  ) {
    console.error("GHL lead delivery failed");
    return NextResponse.json({ error: "Lead delivery failed." }, { status: 502 });
  }

  return NextResponse.json({ success: true });
}
