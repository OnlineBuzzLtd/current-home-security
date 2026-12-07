"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import BrandLogo from "../components/brand-logo";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

type Answers = {
  postcode: string;
  ownership: string;
  timeframe: string;
  budget: string;
  motivation: string;
  system: string;
};

const initialAnswers: Answers = {
  postcode: "",
  ownership: "",
  timeframe: "",
  budget: "",
  motivation: "",
  system: "",
};

const coveredOutwardCodes = ["SW19", "SW20", "SE21", "SE22", "BR3", "CR8", "CR2", "CR6", "TW9", "TW10"];

function outwardCode(postcode: string) {
  const compact = postcode.toUpperCase().replace(/\s/g, "");
  return /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(compact) ? compact.slice(0, -3) : "";
}

function Choice({
  name,
  value,
  label,
  selected,
  onSelect,
}: {
  name: keyof Answers;
  value: string;
  label: string;
  selected: boolean;
  onSelect: (name: keyof Answers, value: string) => void;
}) {
  return (
    <button
      type="button"
      className={selected ? "survey-choice selected" : "survey-choice"}
      onClick={() => onSelect(name, value)}
      aria-pressed={selected}
    >
      <span>{selected ? "✓" : ""}</span>
      {label}
    </button>
  );
}

export default function JanuarySurveyPage() {
  const [answers, setAnswers] = useState(initialAnswers);
  const [stage, setStage] = useState<"questions" | "qualified" | "not-qualified" | "submitted">("questions");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function select(name: keyof Answers, value: string) {
    setAnswers((current) => ({ ...current, [name]: value }));
    setError("");
  }

  function checkEligibility(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const missing = Object.values(answers).some((value) => !value.trim());
    if (missing) {
      setError("Please answer every question so we can assess the right next step.");
      return;
    }

    const inArea = coveredOutwardCodes.includes(outwardCode(answers.postcode));
    const qualified =
      inArea &&
      answers.ownership === "owner" &&
      answers.timeframe !== "researching" &&
      answers.budget !== "under-1000" &&
      answers.motivation !== "browsing" &&
      answers.system !== "diy";

    if (qualified) {
      setStage("qualified");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (!inArea) setReason("Your postcode is currently outside our complimentary survey area.");
    else if (answers.ownership !== "owner") setReason("The January survey is currently available to property owners.");
    else if (answers.timeframe === "researching" || answers.motivation === "browsing") setReason("The January appointments are reserved for homeowners actively planning an installation.");
    else if (answers.budget === "under-1000") setReason("Our professionally installed systems usually start from £1,000.");
    else setReason("Our January survey is designed for professionally installed alarm systems rather than DIY kits.");

    setStage("not-qualified");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submitLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams(window.location.search);
    const notes = [
      "JANUARY SURVEY APPLICATION",
      `Property: ${form.get("propertyType")}`,
      `Ownership: ${answers.ownership}`,
      `Postcode: ${answers.postcode}`,
      `Installation timeframe: ${answers.timeframe}`,
      `Budget: ${answers.budget}`,
      `Reason for enquiry: ${answers.motivation}`,
      `System required: ${answers.system}`,
      `Areas to protect: ${form.get("areas")}`,
    ].join("\n");

    try {
      const response = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          package: "Complimentary January 2027 home-security survey",
          firstName: form.get("firstName"),
          lastName: form.get("lastName"),
          phone: form.get("phone"),
          email: form.get("email"),
          postcode: answers.postcode,
          surveyAnswers: answers,
          notes,
          website: form.get("website"),
          sourcePage: window.location.origin + window.location.pathname,
          campaign: params.get("utm_campaign") ?? "January survey landing page",
        }),
      });

      if (!response.ok) throw new Error("Lead delivery failed");

      window.gtag?.("event", "conversion", {
        send_to: "AW-16871583749/U7iMCMPwgNocEIXg_-w-",
        value: 1,
        currency: "GBP",
      });
      window.fbq?.("track", "Lead");
      setStage("submitted");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("We couldn’t send your request. Please try again or call 07476 149 725.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="survey-page">
      <style>{`
        .survey-page{min-height:100vh;background:#061120;color:#f7f9fc;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif}
        .survey-header{height:86px;padding:0 clamp(22px,5vw,72px);display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,.12);background:#071426}
        .survey-header .brand{width:190px}.survey-header a:last-child{font-weight:700;color:#cdd8ea;font-size:14px}
        .survey-hero{position:relative;overflow:hidden;padding:90px clamp(22px,5vw,72px) 74px;background:linear-gradient(90deg,rgba(5,15,30,.98),rgba(5,15,30,.91) 52%,rgba(5,15,30,.32)),url('/hero-cobalt-security.png') center right/cover}
        .survey-hero-inner{max-width:760px;position:relative;z-index:2}
        .survey-badge{display:inline-block;background:#f5bd3e;color:#061120;font-weight:900;padding:10px 14px;letter-spacing:.08em;font-size:12px;margin-bottom:24px}
        .survey-hero h1{font-size:clamp(48px,7vw,86px);line-height:.95;letter-spacing:-.05em;margin:0 0 26px}
        .survey-hero p{font-size:clamp(18px,2vw,23px);line-height:1.55;color:#d0d9e7;max-width:700px}
        .survey-points{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}
        .survey-points span{border:1px solid rgba(255,255,255,.22);background:rgba(3,17,35,.7);padding:12px 15px;font-size:13px;font-weight:700}
        .survey-shell{max-width:1180px;margin:0 auto;padding:70px clamp(20px,4vw,48px);display:grid;grid-template-columns:minmax(0,1.15fr) minmax(280px,.65fr);gap:38px;align-items:start}
        .survey-card{background:#0b1d35;border:1px solid rgba(255,255,255,.15);padding:clamp(24px,4vw,48px);box-shadow:0 24px 80px rgba(0,0,0,.28)}
        .survey-card h2{font-size:clamp(32px,4vw,48px);letter-spacing:-.035em;margin-bottom:12px}.survey-card>p{color:#b9c7db;line-height:1.6}
        .survey-progress{color:#65a0ff;text-transform:uppercase;letter-spacing:.16em;font-size:11px;font-weight:800;margin-bottom:18px}
        .survey-question{padding:28px 0;border-top:1px solid rgba(255,255,255,.13)}
        .survey-question legend,.survey-question label{display:block;font-size:18px;font-weight:800;margin-bottom:15px}
        .survey-choice-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
        .survey-choice{display:flex;align-items:center;text-align:left;gap:12px;min-height:58px;padding:13px 15px;border:1px solid rgba(255,255,255,.2);background:#081629;color:#f7f9fc;cursor:pointer;font-weight:650}
        .survey-choice span{width:24px;height:24px;border:1px solid #71839f;display:grid;place-items:center;flex:none}.survey-choice.selected{border-color:#3278ff;background:#0d2a56}.survey-choice.selected span{background:#1765ff;border-color:#4e8cff}
        .survey-input{width:100%;background:#071426;border:1px solid rgba(255,255,255,.22);color:white;padding:16px;border-radius:0;outline:none}.survey-input:focus{border-color:#4e8cff}.survey-textarea{min-height:110px;resize:vertical}
        .survey-submit{width:100%;border:0;background:#1765ff;color:white;font-weight:900;padding:19px 22px;cursor:pointer;font-size:16px}.survey-submit:hover{background:#3278ff}.survey-submit:disabled{opacity:.55}
        .survey-error{color:#ffcf6b!important;margin:18px 0 0!important}
        .survey-aside{position:sticky;top:24px}.survey-aside section{padding:28px;border:1px solid rgba(255,255,255,.14);background:#081629;margin-bottom:18px}
        .survey-aside h3{font-size:20px;margin-bottom:15px}.survey-aside p,.survey-aside li{color:#b9c7db;line-height:1.6;font-size:14px}.survey-aside ul{padding-left:19px;margin-bottom:0}.survey-aside li{margin-bottom:10px}
        .outcome{text-align:center;padding:70px 34px}.outcome-icon{width:70px;height:70px;border-radius:50%;display:grid;place-items:center;background:#1765ff;margin:0 auto 24px;font-size:31px;font-weight:900}.outcome h2{font-size:clamp(34px,5vw,58px)}.outcome-actions{display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:28px}
        .survey-link{display:inline-flex;align-items:center;justify-content:center;padding:16px 22px;border:1px solid rgba(255,255,255,.25);font-weight:800}.survey-link.primary{background:#1765ff;border-color:#1765ff}
        .contact-grid{display:grid;grid-template-columns:1fr 1fr;gap:15px}.contact-grid .wide{grid-column:1/-1}
        .privacy-note{font-size:12px!important;color:#91a2bb!important;margin-top:14px!important}
        @media(max-width:850px){.survey-shell{grid-template-columns:1fr}.survey-aside{position:static}.survey-choice-grid,.contact-grid{grid-template-columns:1fr}.contact-grid .wide{grid-column:auto}.survey-hero{padding-top:70px}.survey-header a:last-child{display:none}}
      `}</style>

      <header className="survey-header">
        <BrandLogo href="/" priority />
        <Link href="/">Return to CURRENT Home Security</Link>
      </header>

      <section className="survey-hero">
        <div className="survey-hero-inner">
          <span className="survey-badge">FINAL 5 JANUARY SURVEY SLOTS</span>
          <h1>Book your complimentary home-security survey.</h1>
          <p>
            Meet a security specialist at your home, ask questions and identify the best positions for your alarm equipment before deciding.
          </p>
          <div className="survey-points">
            <span>No obligation</span>
            <span>Fixed quote</span>
            <span>No hidden costs</span>
            <span>18-month workmanship guarantee</span>
          </div>
        </div>
      </section>

      <div className="survey-shell">
        {stage === "questions" && (
          <form className="survey-card" onSubmit={checkEligibility}>
            <p className="survey-progress">Step 1 of 2 · Check eligibility</p>
            <h2>Is the January survey right for you?</h2>
            <p>Answer six short questions. It takes around one minute.</p>

            <div className="survey-question">
              <label htmlFor="postcode">What is the property postcode?</label>
              <input id="postcode" className="survey-input" value={answers.postcode} onChange={(e) => select("postcode", e.target.value)} placeholder="For example, CR8 2AA" required />
            </div>

            <fieldset className="survey-question">
              <legend>Do you own the property?</legend>
              <div className="survey-choice-grid">
                <Choice name="ownership" value="owner" label="Yes, I own it" selected={answers.ownership === "owner"} onSelect={select} />
                <Choice name="ownership" value="rented" label="No, it is rented" selected={answers.ownership === "rented"} onSelect={select} />
              </div>
            </fieldset>

            <fieldset className="survey-question">
              <legend>When are you hoping to have it installed?</legend>
              <div className="survey-choice-grid">
                <Choice name="timeframe" value="within-month" label="Within a month" selected={answers.timeframe === "within-month"} onSelect={select} />
                <Choice name="timeframe" value="1-3-months" label="Within 1 to 3 months" selected={answers.timeframe === "1-3-months"} onSelect={select} />
                <Choice name="timeframe" value="researching" label="I am just researching" selected={answers.timeframe === "researching"} onSelect={select} />
              </div>
            </fieldset>

            <fieldset className="survey-question">
              <legend>Most installed systems cost £1,000+. What budget do you have in mind?</legend>
              <div className="survey-choice-grid">
                <Choice name="budget" value="under-1000" label="Under £1,000" selected={answers.budget === "under-1000"} onSelect={select} />
                <Choice name="budget" value="1000-2000" label="£1,000 to £2,000" selected={answers.budget === "1000-2000"} onSelect={select} />
                <Choice name="budget" value="2000-plus" label="£2,000+" selected={answers.budget === "2000-plus"} onSelect={select} />
              </div>
            </fieldset>

            <fieldset className="survey-question">
              <legend>What prompted you to look at security now?</legend>
              <div className="survey-choice-grid">
                {[
                  ["break-in", "Recent break-in nearby"],
                  ["moved", "Recently moved in"],
                  ["upgrade", "Upgrading an old system"],
                  ["insurance", "Insurance requirement"],
                  ["browsing", "Just browsing"],
                ].map(([value, label]) => (
                  <Choice key={value} name="motivation" value={value} label={label} selected={answers.motivation === value} onSelect={select} />
                ))}
              </div>
            </fieldset>

            <fieldset className="survey-question">
              <legend>What kind of system are you looking for?</legend>
              <div className="survey-choice-grid">
                <Choice name="system" value="professional" label="Professionally installed alarm" selected={answers.system === "professional"} onSelect={select} />
                <Choice name="system" value="not-sure" label="I am not sure yet" selected={answers.system === "not-sure"} onSelect={select} />
                <Choice name="system" value="diy" label="A DIY kit" selected={answers.system === "diy"} onSelect={select} />
              </div>
            </fieldset>

            {error && <p className="survey-error">{error}</p>}
            <button className="survey-submit" type="submit">Check my eligibility</button>
          </form>
        )}

        {stage === "qualified" && (
          <form className="survey-card" onSubmit={submitLead}>
            <p className="survey-progress">Step 2 of 2 · Request your survey</p>
            <h2>You qualify for a complimentary January survey.</h2>
            <p>Share your contact details and a member of the CURRENT team will contact you to confirm the most suitable appointment.</p>
            <div className="contact-grid">
              <label>First name<input className="survey-input" name="firstName" required /></label>
              <label>Last name<input className="survey-input" name="lastName" required /></label>
              <label>Phone number<input className="survey-input" name="phone" inputMode="tel" required /></label>
              <label>Email address<input className="survey-input" name="email" type="email" required /></label>
              <label className="wide">Property type<input className="survey-input" name="propertyType" placeholder="For example, three-bedroom semi-detached house" required /></label>
              <label className="wide">Which areas do you want to protect?<textarea className="survey-input survey-textarea" name="areas" placeholder="Front door, rear doors, garage, driveway, garden or internal rooms" required /></label>
              <input name="website" tabIndex={-1} autoComplete="off" style={{ display: "none" }} />
            </div>
            {error && <p className="survey-error">{error}</p>}
            <button className="survey-submit" type="submit" disabled={submitting}>{submitting ? "Sending…" : "Request my January survey"}</button>
            <p className="privacy-note">Your details will only be used to assess and arrange your home-security enquiry.</p>
          </form>
        )}

        {stage === "not-qualified" && (
          <section className="survey-card outcome">
            <div className="outcome-icon">i</div>
            <h2>This survey may not be the right fit currently.</h2>
            <p>{reason}</p>
            <p>You can still explore CURRENT’s wider electrical services or speak to the team about a future requirement.</p>
            <div className="outcome-actions">
              <a className="survey-link primary" href="https://currentco.co.uk/">View electrical services</a>
              <a className="survey-link" href="tel:+447476149725">Call 07476 149 725</a>
            </div>
          </section>
        )}

        {stage === "submitted" && (
          <section className="survey-card outcome">
            <div className="outcome-icon">✓</div>
            <h2>Your survey request has been received.</h2>
            <p>A member of the CURRENT team will review your answers and contact you to confirm an available January appointment.</p>
            <div className="outcome-actions">
              <a className="survey-link primary" href="tel:+447476149725">Call CURRENT</a>
              <Link className="survey-link" href="/">Return to the website</Link>
            </div>
          </section>
        )}

        <aside className="survey-aside">
          <section>
            <h3>What happens during the survey?</h3>
            <ul>
              <li>Discuss the areas you want protected.</li>
              <li>Identify sensible alarm sensor positions.</li>
              <li>Explain the Pyronix equipment and app options.</li>
              <li>Answer your installation questions.</li>
              <li>Provide a clear fixed quote with no hidden costs.</li>
            </ul>
          </section>
          <section>
            <h3>No pressure</h3>
            <p>The survey is complimentary and there is no obligation to proceed. If you choose an installation, workmanship is covered for 18 months.</p>
          </section>
        </aside>
      </div>
    </main>
  );
}
