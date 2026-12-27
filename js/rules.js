/* VisaCheck rules data and engine.
 * Every rule here was checked against an official source in November 2026 (dates per destination in `verified`).
 * Rules change often: each result links to the official page so users can confirm.
 */
(function () {
  const S = (str) => new Set(str.trim().split(/\s+/));
  const union = (...sets) => new Set(sets.flatMap((s) => [...s]));

  // ---------- Shared groups ----------
  const EU = S("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE");
  const EEA_CH = union(EU, S("IS LI NO CH"));
  const GCC = S("BH KW OM QA SA AE");

  // Documents a traveller can hold (residence permits and visas), keyed for the UI.
  const DOCS = {
    residence: [
      ["pr:US", "US Green Card (permanent resident)"],
      ["pr:CA", "Canada permanent resident"],
      ["pr:GB", "UK residence (ILR, BRP or eVisa status)"],
      ["pr:EU", "EU / Schengen residence permit"],
      ["pr:JP", "Japan residence card"],
      ["pr:AU", "Australia permanent or temporary visa (resident)"],
      ["pr:NZ", "New Zealand resident visa"],
      ["pr:SG", "Singapore residence (PR or pass)"],
      ["pr:KR", "South Korea residence"],
      ["pr:PA", "Chile, Colombia or Peru permanent residence"],
      ["pr:AE", "UAE residence visa"]
    ],
    visas: [
      ["visa:US", "Valid US visa (e.g. B1/B2)"],
      ["visa:CA", "Canadian visa (now or in last 10 years)"],
      ["visa:GB", "Valid UK visa"],
      ["visa:SCHENGEN", "Valid Schengen visa"],
      ["visa:JP", "Valid Japan visa"],
      ["visa:AU", "Valid Australia visa"],
      ["visa:NZ", "Valid New Zealand visa"],
      ["visa:SG", "Valid Singapore visa"],
      ["visa:KR", "Valid South Korea visa"]
    ]
  };

  // ---------- Status levels (lower rank = easier) ----------
  const STATUS = {
    citizen:  { rank: 0, label: "You're a citizen", tone: "green" },
    resident: { rank: 1, label: "No visa needed with your documents", tone: "green" },
    free:     { rank: 2, label: "No visa needed", tone: "green" },
    voa:      { rank: 3, label: "Visa on arrival", tone: "teal" },
    eta:      { rank: 4, label: "Online travel authorisation needed", tone: "blue" },
    evisa:    { rank: 5, label: "eVisa (apply online)", tone: "blue" },
    visa:     { rank: 6, label: "Visa required", tone: "amber" },
    permit:   { rank: 6, label: "Visa or permit required", tone: "amber" },
    check:    { rank: 8, label: "Check with the embassy", tone: "grey" },
    banned:   { rank: 9, label: "Entry currently restricted", tone: "red" }
  };

  const has = (ctx, ...keys) => keys.some((k) => ctx.docs.has(k));

  // ---------- Reusable checklist items ----------
  const item = (t, d, url) => ({ t, d, url });
  const common = {
    passport: (rule) => item("Valid passport", rule || "Valid for your whole stay, with at least one blank page."),
    photo: (spec) => item("Passport photo", spec || "Recent, plain background, to the destination's photo spec."),
    funds: () => item("Proof of funds", "Recent bank statements (usually last 3 to 6 months) or a sponsor letter."),
    ticket: () => item("Return or onward ticket", "A booking showing you will leave before your permitted stay ends."),
    stay: () => item("Accommodation details", "Hotel booking or the address of the person hosting you."),
    ties: () => item("Proof of ties at home", "Employment letter, study enrolment, property or family ties."),
    business: () => item("Business invitation letter", "From the company you are visiting: purpose, dates, who pays."),
    insurance: (min) => item("Travel medical insurance", min || "Strongly recommended for the whole trip.")
  };

  function visitorChecklist(o = {}) {
    const list = [common.passport(o.passport)];
    if (o.photo !== false) list.push(common.photo(o.photoSpec));
    if (o.form) list.push(o.form);
    list.push(common.funds(), common.ticket(), common.stay(), common.ties());
    if (o.purpose === "business") list.push(common.business());
    list.push(common.insurance(o.insurance));
    if (o.extra) list.push(...o.extra);
    return list;
  }

  function lightChecklist(o = {}) {
    const list = [common.passport(o.passport)];
    if (o.auth) list.push(o.auth);
    list.push(common.ticket(), common.stay(), common.funds());
    if (o.purpose === "business") list.push(common.business());
    if (o.extra) list.push(...o.extra);
    return list;
  }

  // =====================================================================
  // UNITED STATES
  // Re-checked 2026-12-21:
  //  https://travel.state.gov/content/travel/en/us-visas/tourism-visit/visa-waiver-program.html (VWP list, ESTA ineligibility)
  //  https://public-inspection.federalregister.gov/2026-20185.pdf (DHS FY2027 fee notice: ESTA fee $40.62)
  //  https://travel.state.gov/content/travel/en/News/visas-news/suspension-of-visa-issuance-to-foreign-nationals-to-protect-the-security-of-the-united-states.html (Proclamation 10998 lists, updated 2 Feb 2026)
  //  https://www.whitehouse.gov/presidential-actions/2025/12/restricting-and-limiting-the-entry-of-foreign-nationals-to-protect-the-security-of-the-united-states/ (Sec. 3 vs Sec. 5 validity rule)
  //  https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/fees/fees-visa-services.html (MRV $185)
  //  https://www.ice.gov/sevis/i901 (SEVIS F/M $350)
  // =====================================================================
  const US_VWP = S("AD AU AT BE BN CL HR CZ DK EE FI FR DE GR HU IS IE IL IT JP LV LI LT LU MT MC NL NZ NO PL PT QA SM SG SK SI KR ES SE CH TW GB");
  const US_FULL_BAN = S("AF BF MM TD GQ ER HT IR LA LY ML NE CG SL SO SS SD SY YE PS");
  const US_PARTIAL_BAN = S("AO AG BJ BI CI CU DM GA GM MW MR NG SN TZ TG TO VE ZM ZW"); // B, F, M, J and immigrant visas suspended
  // Turkmenistan: only immigrant visas suspended, so visitors follow normal rules.

  const US = {
    id: "US", name: "United States", flag: "🇺🇸", verified: "2026-12-21",
    links: [
      ["Do I need a visa? (travel.state.gov)", "https://travel.state.gov/content/travel/en/us-visas.html"],
      ["Official ESTA application", "https://esta.cbp.dhs.gov/"],
      ["DS-160 visa application", "https://ceac.state.gov/genniv/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "US") return { status: "citizen", summary: "Enter on your US passport." };
      if (has(ctx, "pr:US")) return {
        status: "resident",
        summary: "As a lawful permanent resident you return on your Green Card. No visa or ESTA needed.",
        checklist: [item("Valid Green Card (Form I-551)", "Or a re-entry permit if you were away more than a year."), common.passport()]
      };
      if (nat === "CA") {
        if (p === "study") return usStudy(nat, ctx, true);
        if (p === "work") return usWork(nat, ctx, true);
        return { status: "free", stay: "Usually up to 6 months", summary: "Canadian citizens don't need a visa or ESTA to visit.", checklist: lightChecklist({ purpose: p, passport: "Valid Canadian passport (or NEXUS/EDL for land and sea)." }) };
      }
      if (US_FULL_BAN.has(nat)) return {
        status: "banned",
        summary: "A presidential proclamation (in force since 1 January 2026) suspends entry and new visas for nationals of this country, with limited exceptions.",
        warn: ["Exceptions include green card holders, some visas issued before the ban, and dual nationals travelling on a passport from a country that is not listed."],
        notes: ["If you hold another nationality, check results for that passport."],
        links: [["Presidential proclamations on entry", "https://travel.state.gov/content/travel/en/News/visas-news.html"]]
      };
      if (US_PARTIAL_BAN.has(nat) && ["tourism", "business", "study"].includes(p)) return {
        status: "banned",
        summary: "Visitor (B1/B2), student (F, M) and exchange (J) visas are suspended for this nationality under the proclamation in force since 1 January 2026.",
        warn: ["Visas issued before 1 January 2026 remain valid. Other visas (e.g. work) are not suspended, though for most of these countries they may be issued with shorter validity."],
        notes: ["If you hold another nationality, check results for that passport."],
        links: [["Visa news and proclamations", "https://travel.state.gov/content/travel/en/News/visas-news.html"]]
      };
      if (p === "study") return usStudy(nat, ctx);
      if (p === "work") return usWork(nat, ctx);
      if (US_VWP.has(nat)) return {
        status: "eta",
        stay: "Up to 90 days per visit",
        auth: { name: "ESTA", fee: "US$40.62", time: "Apply at least 72 hours before travel", url: "https://esta.cbp.dhs.gov/" },
        summary: p === "transit" ? "Your passport is in the Visa Waiver Program. You need an approved ESTA even to transit, as the US has no airside transit." : "Your passport is in the Visa Waiver Program. Apply for an ESTA online before you fly.",
        checklist: lightChecklist({ purpose: p, passport: "Electronic passport (chip) from your VWP country.",
          auth: item("Approved ESTA", "US$40.62, valid 2 years or until your passport expires.", "https://esta.cbp.dhs.gov/") }),
        warn: ["You can't use ESTA if you've been to Iran, Iraq, Libya, North Korea, Somalia, Sudan, Syria or Yemen since March 2011 (or Cuba since January 2021), if you're also a Cuban, Iranian, Iraqi, North Korean, Sudanese or Syrian national, or after a US overstay. Apply for a visa instead."],
        notes: ["Use only esta.cbp.dhs.gov. Other sites charge extra."]
      };
      const visaType = p === "transit" ? "C-1 transit visa (or B1/B2)" : "B1/B2 visitor visa";
      return {
        status: "visa",
        stay: "Set by the officer at entry, often up to 6 months",
        auth: { name: visaType, fee: "US$185 application fee", time: "Interview wait times vary by consulate", url: "https://travel.state.gov/content/travel/en/us-visas/tourism-visit/visitor.html" },
        summary: nat === "MX" ? "Mexican citizens need a B1/B2 visa or a Border Crossing Card." : `You need a ${visaType}, with an in-person interview at a US embassy or consulate.`,
        checklist: [
          common.passport("Valid at least 6 months beyond your stay (some countries are exempt from the 6-month rule)."),
          item("DS-160 confirmation page", "Complete the online form first.", "https://ceac.state.gov/genniv/"),
          item("Visa fee receipt", "US$185 MRV fee, paid before booking your interview."),
          common.photo("2x2 inch (51x51 mm), white background, taken in the last 6 months."),
          item("Interview appointment", "Book through your country's official US visa appointment site."),
          common.funds(), common.ties(),
          ...(p === "business" ? [common.business()] : []),
          item("Travel plan", "Dates, purpose, and where you'll stay.")
        ],
        warn: ["A US$250 visa integrity fee was signed into law in 2025 and may be charged when the visa is issued. Check your consulate's fee page."],
        notes: ["Many consulates have long interview waits: apply early."]
      };
    }
  };

  function usStudy(nat, ctx, canadian) {
    return {
      status: canadian ? "permit" : "visa",
      summary: canadian ? "Canadians don't need a visa stamp to study, but do need F-1 student status, granted at the border with your I-20." : "You need an F-1 (academic) or M-1 (vocational) student visa.",
      auth: { name: "F-1 student status", fee: canadian ? "SEVIS fee US$350" : "US$185 visa fee + US$350 SEVIS fee", time: "Apply up to 365 days before your program starts", url: "https://studyinthestates.dhs.gov/" },
      checklist: [
        item("Form I-20", "Issued by your SEVP-certified school after admission."),
        item("SEVIS I-901 fee receipt", "US$350 for F and M students.", "https://www.fmjfee.com/"),
        ...(canadian ? [] : [item("DS-160 and visa interview", "Book an interview at a US consulate.", "https://ceac.state.gov/genniv/")]),
        common.passport("Valid at least 6 months beyond your planned stay."),
        item("Proof you can pay", "Funds covering at least the first year of costs shown on your I-20."),
        item("Admission letter and transcripts", "Plus test scores your school required.")
      ]
    };
  }
  function usWork(nat, ctx, canadian) {
    return {
      status: "permit",
      summary: "Work in the US needs an employer-sponsored visa (e.g. H-1B, L-1, O-1)" + (canadian || nat === "MX" ? ", or TN status under USMCA for listed professions." : "."),
      auth: { name: "Employer petition, then visa", fee: "Varies by category", time: "Months; H-1B uses a yearly lottery", url: "https://travel.state.gov/content/travel/en/us-visas/employment.html" },
      checklist: [
        item("Approved petition (Form I-797)", "Your employer files with USCIS first."),
        ...(canadian ? [item("TN option for Canadians", "Apply at the border with a job offer letter and proof of qualifications.")] : [item("DS-160 and interview", "After the petition is approved.", "https://ceac.state.gov/genniv/")]),
        common.passport(), item("Degree and experience letters", "Matching the role in the petition.")
      ]
    };
  }

  // =====================================================================
  // CANADA
  // Re-checked 2026-12-21:
  //  https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/entry-requirements-country.html (eTA list, modified 2026-12-07)
  //  https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta/eligibility/eta-x.html (expanded eTA, modified 2026-12-02)
  //  https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta/facts.html (validity, US LPR exemption)
  //  https://ircc.canada.ca/english/information/fees/fees.asp (fees, modified 2026-12-16)
  //  https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/provincial-attestation-letter.html (PAL/TAL exemptions)
  // =====================================================================
  const CA_ETA = S("AD AU AT BS BB BE GB BN BG CL HR CY CZ DK EE FI FR DE GR HK HU IS IE IL IT JP LV LI LT LU MT MC NL NZ NO PG PL PT QA KR RO SM SG SK SI SB ES SE CH TW AE VA WS");
  const CA_ETA_X = S("AG AR BR CR ID MY MX MA PA PH KN LC VC SC TH TT UY");

  const CA = {
    id: "CA", name: "Canada", flag: "🇨🇦", verified: "2026-12-21",
    links: [
      ["Find out if you need a visa (IRCC)", "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/entry-requirements-country.html"],
      ["Official eTA application", "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta.html"],
      ["Visitor visa", "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada.html"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "CA") return { status: "citizen", summary: "Travel on your Canadian passport." };
      if (has(ctx, "pr:CA")) return { status: "resident", summary: "Canadian permanent residents need a valid PR card or PR travel document, not a visa or eTA.", checklist: [item("PR card or PR travel document (PRTD)", "Must be valid when you board."), common.passport()] };
      if (p === "study") return caStudy(nat, ctx);
      if (p === "work") return caWork(nat, ctx);
      if (nat === "US") return { status: "free", stay: "Usually up to 6 months", summary: "US citizens don't need a visa or eTA.", checklist: lightChecklist({ purpose: p, passport: "Valid US passport (or NEXUS/EDL for land and sea)." }) };
      if (has(ctx, "pr:US")) return { status: "resident", stay: "Usually up to 6 months", summary: "US green card holders don't need an eTA or visa (any travel mode) since April 2022.", checklist: [common.passport("Valid passport of your nationality."), item("Valid Green Card", "Or other proof of US permanent residence."), common.ticket(), common.funds()] };
      if (has(ctx, "visa:CA")) return { status: "resident", stay: "As granted", summary: "If your Canadian visitor visa is still valid, use it. If it expired, see the result without it.", checklist: [item("Valid Canadian visa in your passport", "Check the expiry date and number of entries.")] };
      const eta = { name: "eTA", fee: "CA$7", time: "Most approved within minutes", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta/apply.html" };
      const etaItem = item("Approved eTA (flying only)", "CA$7, valid up to 5 years or until passport expiry. Not needed by land or sea.", eta.url);
      if (CA_ETA.has(nat)) {
        const note = nat === "RO" ? ["Romanian citizens need an electronic (chip) passport to use the eTA."] : nat === "IL" ? ["Israeli citizens need a national Israeli passport."] : nat === "TW" ? ["Taiwan passport must include your personal ID number."] : [];
        return { status: "eta", stay: "Usually up to 6 months", auth: eta, summary: p === "transit" ? "You need an eTA to transit through a Canadian airport." : "Visa exempt. You need an eTA to fly to Canada.", checklist: lightChecklist({ purpose: p, auth: etaItem }), notes: ["Only apply on canada.ca. Other sites charge more.", ...note] };
      }
      if (CA_ETA_X.has(nat)) {
        if (has(ctx, "visa:US")) return { status: "eta", stay: "Usually up to 6 months", auth: eta, summary: "Your nationality can use an eTA instead of a visa when flying, because you hold a valid US nonimmigrant visa.", checklist: lightChecklist({ purpose: p, auth: etaItem, extra: [item("Valid US nonimmigrant visa", "Must be valid when you apply for the eTA (not needed on the travel date).")] }), warn: ["Only for air travel. By land or sea you still need a visitor visa."] };
        return { ...caVisa(p), notes: ["Your nationality could use a CA$7 eTA instead if you hold a valid US nonimmigrant visa or had a Canadian visa in the last 10 years (air travel only)."] };
      }
      return caVisa(p);
    }
  };
  function caVisa(p) {
    return {
      status: "visa",
      stay: "Usually up to 6 months",
      auth: { name: p === "transit" ? "Transit visa (free)" : "Visitor visa (TRV)", fee: p === "transit" ? "No fee" : "CA$100 + CA$85 biometrics", time: "Check IRCC processing times", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/apply-visitor-visa.html" },
      summary: p === "transit" ? "You need a transit visa, unless you qualify for the Transit Without Visa or China Transit programs (valid US visa, flying to or from the US)." : "You need a visitor visa, applied for online through IRCC.",
      checklist: visitorChecklist({ purpose: p,
        form: item("Online application (IRCC account)", "Includes the visitor visa form and family information.", "https://www.canada.ca/en/immigration-refugees-citizenship/services/application/account.html"),
        extra: [item("Biometrics", "Fingerprints and photo at a Visa Application Centre, CA$85 (valid 10 years).")] })
    };
  }
  function caStudy(nat, ctx) {
    return {
      status: "permit",
      summary: "Programs longer than 6 months need a study permit." + (nat === "US" || has(ctx, "pr:US") ? " US citizens and green card holders can apply at the port of entry." : ""),
      auth: { name: "Study permit", fee: "CA$150 (+ CA$85 biometrics)", time: "Check IRCC processing times", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit.html" },
      checklist: [
        item("Letter of acceptance", "From a Designated Learning Institution (DLI)."),
        item("Provincial or territorial attestation letter (PAL/TAL)", "Required for most applicants. Not needed for master's or PhD programs at a public DLI (since 1 January 2026), K-12, or same-level extensions."),
        item("Proof of funds", "Tuition plus IRCC's current living cost minimum."),
        common.passport(), item("Biometrics", "If your nationality requires them."),
        item("Medical exam", "Only if requested for your country or program.")
      ]
    };
  }
  function caWork(nat, ctx) {
    return {
      status: "permit",
      summary: "You need a work permit: employer-specific (usually with an LMIA or LMIA-exempt offer) or an open permit (e.g. International Experience Canada for eligible youth).",
      auth: { name: "Work permit", fee: "CA$155 (+ biometrics)", time: "Varies by stream", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/work-canada/permit.html" },
      checklist: [
        item("Job offer", "With an LMIA, or an offer of employment number for LMIA-exempt jobs."),
        item("Proof of qualifications", "Degrees, licences, experience letters."),
        common.passport(), item("Biometrics", "If required."),
        item("Police certificate or medical", "Only if requested.")
      ]
    };
  }

  // =====================================================================
  // UNITED KINGDOM
  // Re-checked 2026-12-21:
  //  https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-eta-national-list (ETANL 1.1, updated 10 Dec 2026: 83 entries incl. Panama)
  //  https://www.gov.uk/eta/apply (£20, 2 years, decision usually within a day, up to 3 working days)
  //  https://www.gov.uk/government/publications/visa-regulations-revised-table/home-office-immigration-and-nationality-fees-8-october-2026 (fees)
  //  https://assets.publishing.service.gov.uk/media/6b180d928265074ba5ae2562/Electronic_Travel_Authorisation_Guidance.pdf (v10.0, 1 Dec 2026: airside transit exempt from ETA)
  //  https://www.gov.uk/government/publications/statement-of-changes-to-the-immigration-rules-hc-791-10-december-2026/statement-of-changes-to-the-immigration-rules-hc-791-10-december-2026-accessible (V 4.1A1: no visit visas for Eritrean nationals from 10 Dec 2026)
  // =====================================================================
  const UK_ETA = S("QA BH KW OM AE SA AG AR AU BB BZ BR BN CA CL CR GD GT GY HK IL JP KI MO MY MV MH MU MX FM NZ PW PA PG PY PE KN VC WS SC SG SB KR TW BS TO TV US UY AD AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IT LV LI LT LU MT MC NL NO PL PT RO SM SK SI ES SE CH VA");

  const GB = {
    id: "GB", name: "United Kingdom", flag: "🇬🇧", verified: "2026-12-21",
    links: [
      ["Check if you need a UK visa", "https://www.gov.uk/check-uk-visa"],
      ["Official UK ETA application", "https://www.gov.uk/eta/apply"],
      ["Standard Visitor visa", "https://www.gov.uk/standard-visitor"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "GB") return { status: "citizen", summary: "Travel on your British passport." };
      if (nat === "IE") return { status: "free", summary: "Irish citizens can live, work and study in the UK under the Common Travel Area. No visa or ETA.", checklist: [common.passport("Irish passport or passport card.")] };
      if (has(ctx, "pr:GB")) return { status: "resident", summary: "If you have UK immigration permission (ILR or a current visa/eVisa), you don't need an ETA or a new visa to return.", checklist: [item("Proof of UK status", "eVisa share code / UKVI account linked to your passport."), common.passport()] };
      if (p === "study") return ukStudy();
      if (p === "work") return ukWork();
      if (has(ctx, "visa:GB")) return { status: "resident", summary: "Use your valid UK visa. You don't need an ETA while it is valid.", checklist: [item("Valid UK visa or eVisa", "Check dates and conditions.")] };
      if (UK_ETA.has(nat)) {
        const etaUrl = "https://www.gov.uk/eta/apply";
        return {
          status: "eta", stay: "Up to 6 months per visit",
          auth: { name: "UK ETA", fee: "£20", time: "Usually within 1 day (up to 3 working days)", url: etaUrl },
          summary: p === "transit" ? "You need an ETA if you pass through UK border control. If you stay airside, you currently don't need an ETA." : "Visa free, but you must get an ETA before you travel. Airlines check it at boarding.",
          checklist: lightChecklist({ purpose: p, auth: item("Approved ETA", "£20, valid 2 years or until your passport expires. Use the same passport you applied with.", etaUrl) }),
          notes: ["Every traveller needs their own ETA, including children.", "Use the UK ETA app or gov.uk only."],
          ...(nat === "TW" ? { warn: ["Taiwan passport must include your ID card number."] } : {})
        };
      }
      if (nat === "ER" && (p === "tourism" || p === "business")) return {
        status: "banned",
        summary: "Since 10 December 2026 the UK is not issuing visit visas to Eritrean nationals, except in limited circumstances (Immigration Rules V 4.1A1).",
        notes: ["If you hold another nationality, check results for that passport."],
        links: [["Statement of changes HC 791", "https://www.gov.uk/government/publications/statement-of-changes-to-the-immigration-rules-hc-791-10-december-2026/statement-of-changes-to-the-immigration-rules-hc-791-10-december-2026-accessible"]]
      };
      return {
        status: "visa", stay: "Up to 6 months",
        auth: { name: p === "transit" ? "Transit or Standard Visitor visa" : "Standard Visitor visa", fee: "£135 (6 months)", time: "Usually about 3 weeks", url: "https://www.gov.uk/standard-visitor/apply-standard-visitor-visa" },
        summary: p === "transit" ? "Your nationality may need a Direct Airside Transit Visa even without leaving the airport, unless you hold certain visas (e.g. a valid US, Canada, Australia or New Zealand visa). Check gov.uk." : "You need a Standard Visitor visa before you travel.",
        checklist: visitorChecklist({ purpose: p,
          form: item("Online application", "Apply on gov.uk, then book biometrics at a visa centre.", "https://www.gov.uk/standard-visitor/apply-standard-visitor-visa"),
          extra: [item("Tuberculosis test", "Only if you're staying over 6 months and from a listed country.", "https://www.gov.uk/tb-test-visa")] }),
        ...(p === "transit" ? { links: [["UK transit visa checker", "https://www.gov.uk/transit-visa"]] } : {})
      };
    }
  };
  function ukStudy() {
    return {
      status: "permit",
      summary: "Courses over 6 months need a Student visa. Short courses (up to 6 months) can be done as a visitor.",
      auth: { name: "Student visa", fee: "£558 + Immigration Health Surcharge", time: "Usually about 3 weeks from outside the UK", url: "https://www.gov.uk/student-visa" },
      checklist: [
        item("CAS number", "Confirmation of Acceptance for Studies from a licensed sponsor."),
        item("Proof of funds", "Course fees plus living costs, held for 28 days."),
        item("English language evidence", "As required by your sponsor."),
        item("Immigration Health Surcharge", "Paid during the application.", "https://www.gov.uk/healthcare-immigration-application"),
        item("TB test certificate", "If you're from a listed country.", "https://www.gov.uk/tb-test-visa"),
        common.passport()
      ]
    };
  }
  function ukWork() {
    return {
      status: "permit",
      summary: "Most work needs a sponsored visa, usually the Skilled Worker visa. Youth Mobility and Global Talent are alternatives for some.",
      auth: { name: "Skilled Worker visa", fee: "£819 (up to 3 years) or £1,618 (over 3 years) + Immigration Health Surcharge; lower for Health and Care and Immigration Salary List jobs", time: "Usually about 3 weeks from outside the UK", url: "https://www.gov.uk/skilled-worker-visa" },
      checklist: [
        item("Certificate of Sponsorship", "From a UK employer with a sponsor licence."),
        item("Job meets salary and skill rules", "Check the current thresholds on gov.uk."),
        item("English language evidence", ""),
        item("Immigration Health Surcharge", "Paid during the application."),
        common.passport()
      ]
    };
  }

  // =====================================================================
  // SCHENGEN AREA (one rule set, country-specific portals)
  // =====================================================================
  // Shared rules re-checked 2026-12-21:
  //  https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX%3A02018R1806-20251230 (Annex II, consolidated 30.12.2025: Nauru exempt; Kosovo biometric only)
  //  https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02009R0810-20240628 (Visa Code Annex IV ATV list; Art. 16 fee €90 / €45)
  //  https://home-affairs.ec.europa.eu/policies/schengen/smart-borders/european-travel-information-authorisation-system_en (ETIAS not in operation)
  //  https://www.eulisa.europa.eu/news-and-events/news/entryexit-system-fully-deployed-across-eu (EES)
  const SCHENGEN_STATES = S("AT BE BG HR CZ DK EE FI FR DE GR HU IS IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE CH");
  const SCH_EXEMPT = S("AL AD AG AR AU BS BB BA BR BN CA CL CO CR DM SV MK GE GD GT VA HN IL JP KI MY MH MU MX FM MD MC ME NR NZ NI PW PA PY PE WS SM RS SC SG SB KR KN LC VC TL TO TT TV UA AE US GB UY VE XK HK MO TW");
  const SCH_BIOMETRIC = S("AL BA MK GE MD ME RS UA XK");
  const SCH_ATV = S("AF BD CD ER ET GH IR IQ NG PK SO LK");

  // opts (batch 3 additions): natRule(nat, ctx) returns a full result overriding the default for tourism/business
  // (used for national entry restrictions), natWarn(nat, purpose) returns extra warnings for visit results.
  // opts (batch 20): transitWarn(nat) returns warnings for airside-transit "free" results.
  // opts (batch 21): atvCheck (Set of nationalities returning "check" for transit because official national pages disagree).
  // opts (added in batch 2): verified date, atvExtra (Set of extra national airport-transit-visa
  // nationalities, or null when the national list couldn't be confirmed), atvNotes, reg (arrival registration note).
  function schengen(id, name, flag, portal, longStay, opts = {}) {
    const atvExtra = opts.atvExtra === undefined ? S("") : opts.atvExtra;
    const reg = opts.reg ? [].concat(opts.reg) : []; // batch 4: reg may be an array of notes
    return {
      id, name, flag, schengen: true, verified: opts.verified || "2026-11-20",
      links: [
        [`${name}: official visa site`, portal],
        ["EU short-stay visa rules", "https://home-affairs.ec.europa.eu/policies/schengen/visa-policy_en"],
        ["Entry/Exit System (EES)", "https://travel-europe.europa.eu/ees_en"],
        ["ETIAS (official, not yet live)", "https://travel-europe.europa.eu/etias_en"]
      ],
      evaluate(nat, ctx) {
        const p = ctx.purpose;
        if (nat === id) return { status: "citizen", summary: `Travel on your ${COUNTRY_NAME[id]} passport or ID card.` };
        if (EEA_CH.has(nat)) return { status: "free", summary: "EU/EEA/Swiss free movement: you can visit, study and work without a visa.", checklist: [item("Passport or national ID card", "Valid for your stay."), ...(p === "work" || p === "study" ? [item("Register locally if staying over 3 months", "Rules vary by country and city.")] : [])] };
        if (p === "study" || p === "work") return schLong(name, portal, longStay, p);
        if (has(ctx, "pr:EU")) return { status: "resident", stay: "90 days in any 180", summary: "A residence permit from a Schengen country lets you travel to other Schengen countries for up to 90 days in any 180 without a visa.", checklist: [item("Valid Schengen residence permit", "Permits from Ireland and Cyprus don't count."), common.passport()], warn: ["Not valid for working in another Schengen country."] };
        if (opts.natRule && p !== "transit") { const r = opts.natRule(nat, ctx); if (r) return r; }
        const natWarn = opts.natWarn ? opts.natWarn(nat, p) || [] : [];
        if (has(ctx, "visa:SCHENGEN")) return { status: "resident", stay: "As shown on your visa", summary: "Use your valid Schengen visa. Check its dates, entries and days allowed.", checklist: [item("Valid Schengen visa", "Count your days: 90 in any 180.")] };
        if (SCH_EXEMPT.has(nat)) {
          const warn = SCH_BIOMETRIC.has(nat) ? ["Visa-free travel only applies to biometric passports."] : [];
          if (p !== "transit") warn.push(...natWarn);
          if (nat === "HK") warn.push("Hong Kong SAR passport required.");
          if (nat === "MO") warn.push("Macao SAR passport required.");
          if (nat === "TW") warn.push("Taiwan passport must include your ID card number.");
          return {
            status: "free", stay: "90 days in any 180 (whole Schengen Area)",
            summary: p === "transit" ? "No visa needed to transit." : "No visa needed for short stays. Your fingerprints and photo are recorded at the border under the EU Entry/Exit System (EES).",
            checklist: lightChecklist({ purpose: p, passport: "Issued in the last 10 years and valid 3+ months after you leave the Schengen Area." }),
            warn,
            notes: ["ETIAS is not in operation yet and nothing can be applied for. Ignore sites asking for payment.", "Days spent anywhere in the 29 Schengen countries count towards the 90.", ...(p === "transit" ? [] : reg)]
          };
        }
        if (p === "transit" && opts.noAirport) return { // batch 4: no airport (Liechtenstein), so transit is overland
          status: "visa", stay: "Up to 90 days in any 180",
          auth: { name: "Schengen short-stay visa (Type C)", fee: "€90 (children 6 to 11: €45)", time: "Usually 15 days", url: portal },
          summary: `${name} has no airport, so passing through means crossing the Schengen Area by land. Your nationality needs a Schengen short-stay visa for that.`,
          checklist: [common.passport("Issued in the last 10 years, valid 3+ months after you leave."), item("Onward ticket and visa for final destination", ""), common.photo()],
          notes: reg
        };
        if (p === "transit") {
          const atvExempt = has(ctx, "visa:US", "visa:CA", "visa:JP", "pr:US", "pr:CA", "pr:JP", "pr:EU", ...(opts.atvExemptDocs || [])); // batch 22: atvExemptDocs = extra national exemptions
          const national = atvExtra && atvExtra.has(nat) && !SCH_ATV.has(nat);
          if ((SCH_ATV.has(nat) || national) && !atvExempt) return {
            status: "visa",
            auth: { name: "Airport transit visa (Type A)", fee: "€90", time: "Apply at least 15 days ahead", url: portal },
            summary: (national ? `${name} requires an airport transit visa for your nationality (a national rule on top of the EU list)` : "Your nationality needs an airport transit visa even to change planes") + ", unless you hold a valid US, Canada or Japan visa or residence, or an EU/EEA residence permit.",
            checklist: [common.passport(), item("Onward ticket and visa for final destination", ""), common.photo()],
            notes: ["Some Schengen states add extra nationalities to this list. Check the airport's country.", ...(opts.atvNotes || [])]
          };
          const atvCheck = opts.atvCheck && opts.atvCheck.has(nat) && !SCH_ATV.has(nat); // batch 21: official national pages disagree for this nationality
          if ((atvExtra === null || atvCheck) && !atvExempt) return {
            status: "check",
            summary: atvCheck
              ? `You don't need an airport transit visa under the EU-wide list, but ${name}'s official pages disagree on whether your nationality needs one at its airports. Check with ${name} before you fly. Leaving the airport needs a short-stay visa.`
              : `You don't need an airport transit visa under the EU-wide list, but we couldn't confirm ${name}'s own extra airport transit visa list on an official page. Check before you fly. Leaving the airport needs a short-stay visa.`,
            checklist: [common.passport(), item("Onward boarding pass", "Stay in the international transit area.")],
            links: [["EU airport transit visa lists (Annex 7B)", "https://home-affairs.ec.europa.eu/policies/schengen/visa-policy_en"], [`${name}: official visa site`, portal]]
          };
          const tWarn = opts.transitWarn ? opts.transitWarn(nat) || [] : []; // batch 20: conditional national transit rules (France/Russia)
          return { status: "free", summary: "You can change planes airside without a Schengen visa. Leaving the airport needs a short-stay visa.", checklist: [common.passport(), item("Onward boarding pass", "Stay in the international transit area.")], ...(tWarn.length ? { warn: tWarn } : {}), notes: ["Some Schengen states require airport transit visas for extra nationalities. Check the transit country's site."] };
        }
        return {
          status: "visa", stay: "Up to 90 days in any 180",
          auth: { name: "Schengen short-stay visa (Type C)", fee: "€90 (children 6 to 11: €45)", time: "Usually 15 days; apply up to 6 months before", url: portal },
          summary: `You need a Schengen visa. Apply to ${name} if it's your main destination (longest stay) or first entry if stays are equal.`,
          ...(natWarn.length ? { warn: natWarn } : {}),
          checklist: visitorChecklist({ purpose: p,
            passport: "Issued in the last 10 years, valid 3+ months after you leave, with 2 blank pages.",
            form: item("Schengen visa application form", "Signed. Many countries use an online form.", portal),
            insurance: "Mandatory: at least €30,000 medical cover valid in all Schengen countries.",
            extra: [item("Biometrics appointment", "Fingerprints at the consulate or visa centre (reused for 5 years)."), item("Day-by-day itinerary", "Especially if visiting several countries.")] }),
          notes: ["One Schengen visa covers all 29 Schengen countries.", ...reg]
        };
      }
    };
  }
  function schLong(name, portal, longStay, p) {
    if (longStay && typeof longStay === "object") longStay = longStay[p]; // batch 3: separate study/work pages
    return {
      status: "permit",
      summary: `${p === "study" ? "Study" : "Work"} longer than 90 days needs a national long-stay (Type D) visa or residence permit from ${name}.`,
      auth: { name: "National long-stay visa (D)", fee: "Varies by country (often around €75 to €100)", time: "Several weeks", url: longStay || portal },
      checklist: p === "study" ? [
        item("University admission letter", ""), item("Proof of funds", "Some countries require a blocked account or set monthly amount."),
        item("Health insurance", "Valid in that country."), item("Accommodation", ""), common.passport(), common.photo()
      ] : [
        item("Employment contract or job offer", ""), item("Work permit approval", "Some countries need employer approval first."),
        item("Qualifications", "Recognition of degrees may be needed."), item("Health insurance", ""), common.passport(), common.photo()
      ]
    };
  }

  // France national ATV list, checked 2026-12-21: Arrêté du 10 mai 2010, Annexe D (in force since 10 April 2026)
  //  https://www.legifrance.gouv.fr/loda/id/JORFTEXT000022235577/ and https://france-visas.gouv.fr/visa-de-transit-aeroportuaire
  //  Russia left out of the set: it applies only when arriving from certain airports (see note).
  const FR = schengen("FR", "France", "🇫🇷", "https://france-visas.gouv.fr/", undefined, {
    verified: "2026-12-21",
    atvExtra: S("AO BO CM CF CG CI CU DO GN HT ML MR NP PH SN SL SD SS SY TD TG TR UZ"),
    atvNotes: [
      "France's national list applies to ordinary passports only (Guinea: ordinary and service passports). Filipino seafarers with an ILO seafarer's ID are exempt.",
      "Also exempt: holders of a valid visa for an EU/EEA country, or a residence permit from the UK, Monaco, Andorra or San Marino.",
      "Applies only when changing planes at an airport in metropolitan France."
    ],
    transitWarn: (nat) => (nat === "RU" ? ["France requires an airport transit visa from Russian ordinary passport holders arriving from an airport in Armenia, Azerbaijan, Georgia, Ukraine, Belarus, Moldova, Turkey or Egypt."] : [])
  });
  // Germany national ATV list, checked 2026-12-21: §26(2) AufenthV, Anlage C (India removed June 2026)
  //  https://www.gesetze-im-internet.de/aufenthv/anlage_c.html
  const DE = schengen("DE", "Germany", "🇩🇪", "https://www.auswaertiges-amt.de/en/visa-service", "https://www.make-it-in-germany.com/en/visa-residence", {
    verified: "2026-12-21",
    atvExtra: S("JO CU LB ML SD SS SY TR"),
    atvNotes: [
      "Jordanian nationals are exempt if they hold a valid visa for Australia, Israel or New Zealand and are flying there, or are returning to Jordan from a permitted stay there, with the onward flight leaving the same airport within 12 hours.",
      "Turkish holders of service, ministerial or other official-duty passports are exempt."
    ]
  });
  // Italy national ATV list, checked 2026-12-22 (EU common list + Senegal, Syria, Tajikistan, Uzbekistan):
  //  https://www.esteri.it/en/servizi-opportunita/ingressosoggiornoinitalia/visto_ingresso/paesi_soggetti_visto_transito_aeroportuale/
  const IT = schengen("IT", "Italy", "🇮🇹", "https://vistoperitalia.esteri.it/", undefined, {
    verified: "2026-12-22",
    atvExtra: S("SN SY TJ UZ"),
    atvNotes: ["Italy also exempts holders of a visa for a non-Schengen EU country, Canada, Japan or the USA when flying to or returning from that country, and family members of EU citizens."]
  });
  // Spain national ATV list, checked 2026-12-22:
  //  https://exteriores.gob.es/Consulados/washington/en/ServiciosConsulares/Paginas/Consular/Visado-de-transito-aeroportuario.aspx
  //  https://exteriores.gob.es/Embajadas/nuevadelhi/en/ServiciosConsulares/Paginas/Consular/Visado-de-transito-aeroportuario.aspx
  //  India removed from 4 Mar 2026: https://exteriores.gob.es/Embajadas/nuevadelhi/es/Comunicacion/Noticias/Paginas/Articulos/19022026_NOT.aspx
  //  Russia is on the Washington list but not the New Delhi list -> "check".
  const ES = schengen("ES", "Spain", "🇪🇸", "https://www.exteriores.gob.es/en/ServiciosAlCiudadano/Paginas/Visados-Schengen.aspx", undefined, {
    verified: "2026-12-22",
    atvExtra: S("BF CM CF CG CI TD CU DJ EG GM GN GW HT KE LR ML MR NP PS SN SL SD SY TJ TG TR UZ YE"),
    atvCheck: S("RU"),
    atvNotes: [
      "Spain's national list does not apply to holders of service or special passports. Haiti: ordinary passports issued from 1 September 2021.",
      "Spain also exempts residence cards from Andorra, San Marino and the Dutch Caribbean, and family members of EU/EEA citizens."
    ]
  });
  // Netherlands, Portugal, Greece checked 2026-12-22: no official page states a national ATV list
  //  (netherlandsworldwide.nl uses a questionnaire; gov.pt and mfa.gr list none) -> transit "check".
  //  https://www.netherlandsworldwide.nl/visa-the-netherlands/airport-transit-visa
  //  https://www.gov.pt/servicos/pedir-um-visto-schengen-para-escala-aeroportuaria
  //  https://www.mfa.gr/en/services/visas-for-foreigners-traveling-to-greece/countries-requiring-or-not-requiring-a-visa/
  const NL = schengen("NL", "Netherlands", "🇳🇱", "https://www.netherlandsworldwide.nl/visa-the-netherlands", "https://ind.nl/en",
    { verified: "2026-12-22", atvExtra: null });
  const PT = schengen("PT", "Portugal", "🇵🇹", "https://vistos.mne.gov.pt/en/", undefined,
    { verified: "2026-12-22", atvExtra: null });
  const GR = schengen("GR", "Greece", "🇬🇷", "https://www.mfa.gr/en/services/visas-for-foreigners-traveling-to-greece/", undefined,
    { verified: "2026-12-22", atvExtra: null });
  // Switzerland re-checked 2026-12-23 (batch 22).
  //  National ATV list (EU list + Syria, Türkiye, Cuba) and exemptions: SEM Anhang CH-1 Liste 2, section 2.1.2/2.1.3
  //   https://www.sem.admin.ch/dam/de/sd-web/7NZ28Ysdu5a2/sem-anh01-liste2.pdf
  //  Fee €90 / €45 and ETIAS not live: https://www.sem.admin.ch/sem/de/home/themen/einreise/faq.html
  //  Stays over 90 days: https://www.sem.admin.ch/de/aufenthalt-ueber-90-tage
  const CH = schengen("CH", "Switzerland", "🇨🇭", "https://www.sem.admin.ch/sem/en/home/themen/einreise.html", "https://www.sem.admin.ch/de/aufenthalt-ueber-90-tage", {
    verified: "2026-12-23",
    atvExtra: S("SY TR CU"),
    atvExemptDocs: ["pr:GB"],
    atvNotes: ["Switzerland also exempts residence permits from Ireland, Cyprus, Andorra, San Marino and the UK, and family members of EU/EFTA citizens. A UK visa alone does not exempt you."]
  });

  // ---------- Batch 2 Schengen states (checked 2026-11-22) ----------
  // Shared EU rules re-confirmed 2026-11-22:
  //  https://home-affairs.ec.europa.eu/policies/schengen/smart-borders/european-travel-information-authorisation-system_en (ETIAS not in operation)
  //  https://www.eulisa.europa.eu/news-and-events/news/entryexit-system-fully-deployed-across-eu (EES fully deployed 10 Apr 2026)
  //  https://home-affairs.ec.europa.eu/policies/schengen/visa-policy/applying-schengen-visa_en (fee €90)
  //  https://eur-lex.europa.eu/eli/reg_impl/2026/496/oj/eng (Georgia: only diplomatic/service passports suspended)
  // National airport transit visa (ATV) lists: atvExtra = null where the national list couldn't be confirmed officially.
  const B2 = "2026-11-22";

  // Austria: https://www.oesterreich.gv.at/en/themen/menschen_aus_anderen_staaten/visum_fuer_oesterreich/Seite.3550020
  //  https://www.migration.gv.at/en/types-of-immigration/ ; registration: https://www.oesterreich.gv.at/themen/bauen_und_wohnen/umzug/2/1/Seite.180657.html
  //  National ATV list not readable (bmeia.gv.at / bmi.gv.at blocked) -> transit "check".
  //  Re-checked 2026-12-26: registration within 3 days (oesterreich.gv.at Seite.180657, updated 12.01.2026). ATV page still blocked (robots).
  const AT = schengen("AT", "Austria", "🇦🇹", "https://www.bmeia.gv.at/en/travel-stay/entrance-and-residence-in-austria/visa", "https://www.migration.gv.at/en/types-of-immigration/",
    { verified: "2026-12-26", atvExtra: null, reg: "Austria: hotels register you. If you stay in a private home, registration with the local registration office (Meldebehörde) is due within 3 days." });
  // Belgium: https://dofi.ibz.be/en/themes/entry/border-control/visa ; registration: https://indonesia.diplomatie.belgium.be/en/travel-belgium/visa-belgium/obligation-register-belgium
  //  National ATV extras not confirmed (dofi.ibz.be captcha) -> transit "check".
  //  Re-checked 2026-12-26: registration within 3 working days, hotels exempt (indonesia.diplomatie.belgium.be, updated 27 Jul 2023).
  //  Embassy ATV pages (unitedstates./unitedkingdom.diplomatie.belgium.be) list no national additions and refer to the EC list -> still "check".
  const BE = schengen("BE", "Belgium", "🇧🇪", "https://dofi.ibz.be/en/themes/entry/border-control/visa", "https://dofi.ibz.be/en/themes/third-country-nationals/short-stay",
    { verified: "2026-12-26", atvExtra: null, reg: "Belgium: if you don't stay in a hotel, register with the local municipality within 3 working days of arrival." });
  // Czechia: https://mzv.gov.cz/jnp/en/information_for_aliens/short_stay_visa/airport_visa.htm (ATV list, page dated 22.11.2022)
  //  https://mzv.gov.cz/jnp/en/information_for_aliens/long_stay_visa/index.html ; registration: https://mzv.gov.cz/riyadh/en/visas_and_consular_information/visas/reporting_duty_of_foreigners.html
  //  Re-checked 2026-12-26: airport_visa.html (updated 22.11.2022) still lists the same 30 nationalities; registration within
  //  3 working days unless in commercial accommodation (mzv.gov.cz riyadh/sydney pages). The Yerevan embassy page differs (no DZ, CU, RU;
  //  adds KG, TM): the central MFA page is kept as the source.
  const CZ = schengen("CZ", "Czechia", "🇨🇿", "https://mzv.gov.cz/jnp/en/information_for_aliens/short_stay_visa/x90_180_rule/index.html", "https://mzv.gov.cz/jnp/en/information_for_aliens/long_stay_visa/index.html",
    { verified: "2026-12-26", atvExtra: S("DZ AM TD CU EG IN LB LY ML MR NE PS RU SS SD SY TR YE"),
      atvNotes: ["For Russian citizens the Czech requirement applies only on flights from certain airports (e.g. in Armenia, Azerbaijan, Georgia, Türkiye, Egypt)."],
      reg: "Czechia: if you don't stay in a hotel or hostel, report to the foreign police within 3 working days of arrival." });
  // Poland: https://www.gov.pl/web/diplomacy/visas (ATV list: common list + AM, EG, CU) ; https://www.gov.pl/web/udsc-en/visas
  //  registration: https://www.gov.pl/web/gov/zamelduj-sie-na-pobyt-staly-dla-cudzoziemcow-en
  //  Re-check 2026-12-27 (partial, `verified` not bumped): ATV list confirmed as common list + AM, EG, CU on
  //   https://www.gov.pl/web/unitedkingdom/visas---general-information and https://www.gov.pl/web/egypt/a-type-airport-transit-visa (no page dates).
  //   Registration page and gov.pl/web/diplomacy/visas could not be fetched this run.
  const PL = schengen("PL", "Poland", "🇵🇱", "https://www.gov.pl/web/diplomacy/visas", "https://www.gov.pl/web/udsc-en/visas",
    { verified: B2, atvExtra: S("AM EG CU"), reg: "Poland: stays over 30 days must be registered at the municipal office by the 4th day after arrival." });
  // Hungary: https://konzinfo.mfa.gov.hu/en/short-term-stay (ATV: common list only) ; https://oif.gov.hu/factsheets/residence-permit-for-the-purpose-of-employment
  //  registration: https://oif.gov.hu/factsheets/information-notice-for-persons-entitled-to-a-visa-free-stay
  const HU = schengen("HU", "Hungary", "🇭🇺", "https://konzinfo.mfa.gov.hu/en/short-term-stay", "https://oif.gov.hu/factsheets/residence-permit-for-the-purpose-of-employment",
    { verified: B2, reg: "Hungary: stays over 30 days need your accommodation reported to the immigration authority (Enter Hungary)." });
  // Croatia: https://mvep.gov.hr/services-for-citizens/consular-information-22802/visas-22807/issuance-procedure/applying-for-a-schengen-visa-for-croatia/262010
  //  https://mup.gov.hr/aliens-281621/stay-and-work/temporary-stay-of-third-country-nationals/281661 ; registration: https://mvep.gov.hr/page/161369
  //  National ATV list not confirmed -> transit "check".
  //  Re-check 2026-12-27 (partial, `verified` not bumped): mvep.gov.hr 262010 and mup.gov.hr 281623 still say visa A is required
  //   for nationals listed in Annex IV of the Visa Code; no national list found. Registration page (mup.gov.hr 281661) could not be fetched.
  const HR = schengen("HR", "Croatia", "🇭🇷", "https://mvep.gov.hr/services-for-citizens/consular-information-22802/visas-22807/issuance-procedure/applying-for-a-schengen-visa-for-croatia/262010", "https://mup.gov.hr/aliens-281621/stay-and-work/temporary-stay-of-third-country-nationals/281661",
    { verified: B2, atvExtra: null, reg: "Croatia: your stay must be registered with the police within 2 days of arrival. Hotels and rentals do this for you." });
  // Denmark: https://nyidanmark.dk/en-GB/You-want-to-apply/Short-stay-visa
  //  ATV: https://nyidanmark.dk/-/media/Files/US/Visum/Diverse-filer/Overview-of-travel-documents-visa-requirements-and-border-crossing-points130426.pdf (common list + SY, 13 Apr 2026)
  const DK = schengen("DK", "Denmark", "🇩🇰", "https://nyidanmark.dk/en-GB/You-want-to-apply/Short-stay-visa", "https://www.nyidanmark.dk/en-GB/You-want-to-apply/Work/Fast-track",
    { verified: B2, atvExtra: S("SY") });
  // Sweden: https://migrationsverket.se/en/you-want-to-apply/visiting-sweden/visiting-sweden-for-up-to-90-days-entry-visa.html
  //  https://www.migrationsverket.se/en/you-want-to-apply/work/employee-or-self-employed.html ; national ATV list not confirmed -> transit "check".
  const SE = schengen("SE", "Sweden", "🇸🇪", "https://migrationsverket.se/en/you-want-to-apply/visiting-sweden/visiting-sweden-for-up-to-90-days-entry-visa.html", "https://www.migrationsverket.se/en/you-want-to-apply/work/employee-or-self-employed.html",
    { verified: B2, atvExtra: null });
  // Norway: https://www.udi.no/en/want-to-apply/visit-and-holiday/ ; https://www.udi.no/en/want-to-apply/work-immigration/skilled-workers/
  //  ATV: https://www.udi.no/en/word-definitions/airport-transit-visa/ (common list + SY, TR)
  const NO = schengen("NO", "Norway", "🇳🇴", "https://www.udi.no/en/want-to-apply/visit-and-holiday/", "https://www.udi.no/en/want-to-apply/work-immigration/skilled-workers/",
    { verified: B2, atvExtra: S("SY TR") });

  // ---------- Batch 3 Schengen states (checked 2026-11-23) ----------
  // Shared EU rules as in batch 2. Romania: full Schengen member since 1 Jan 2025
  //  https://www.consilium.europa.eu/en/press/press-releases/2024/12/12/schengen-council-decides-to-lift-land-border-controls-with-bulgaria-and-romania/
  const B3 = "2026-11-23";
  const RU_NONBIO = "Russian passports without a chip (non-biometric) are not accepted for entry.";

  // Finland: https://um.fi/visa-to-visit-finland (ATV: common list only, also AIP Finland GEN 1.3 2.1.6, 27 Nov 2025:
  //  https://www.ais.fi/eaip/006-2025_2025_11_27/eAIP/EF-GEN%201.3-en-GB.html) ; https://migri.fi/en/studies ; https://migri.fi/en/work-based-residence-permits
  const FI = schengen("FI", "Finland", "🇫🇮", "https://um.fi/visa-to-visit-finland",
    { study: "https://migri.fi/en/studies", work: "https://migri.fi/en/work-based-residence-permits" },
    { verified: B3 });
  // Iceland: https://island.is/en/get-a-visa ; ATV (common list only): https://island.is/en/do-you-need-a-visa/airport-transit-visa
  //  https://island.is/en/residence-permit-students/requirements ; https://island.is/en/permit-based-on-work/rights
  const IS = schengen("IS", "Iceland", "🇮🇸", "https://island.is/en/get-a-visa",
    { study: "https://island.is/en/residence-permit-students/requirements", work: "https://island.is/en/permit-based-on-work/rights" },
    { verified: B3 });
  // Malta: https://identita.gov.mt/central-visa-unit-sec-page-schengen-visa/ (modified 3 Sep 2025) ; https://www.identita.gov.mt/single-permit/
  //  https://identita.gov.mt/central-visa-unit-student-visa-courses-exceeding-90-days/ ; national ATV list not found officially -> transit "check".
  const MT = schengen("MT", "Malta", "🇲🇹", "https://identita.gov.mt/central-visa-unit-sec-page-schengen-visa/",
    { study: "https://identita.gov.mt/central-visa-unit-student-visa-courses-exceeding-90-days/", work: "https://www.identita.gov.mt/single-permit/" },
    { verified: B3, atvExtra: null });
  // Luxembourg: https://guichet.public.lu/en/citoyens/immigration/moins-3-mois/ressortissant-tiers/entree-visa.html
  //  https://guichet.public.lu/en/citoyens/immigration/plus-3-mois/ressortissant-tiers/demarches-communes/entree-visa.html
  //  ATV national list (common list + AO GN GW NP SD SY SS): https://ankara.mae.lu/en/service_citoyens/visa-types.html (updated 08.10.2025)
  //  registration: https://guichet.public.lu/en/citoyens/immigration/moins-3-mois/ressortissant-tiers/sejour.html
  const LU = schengen("LU", "Luxembourg", "🇱🇺", "https://guichet.public.lu/en/citoyens/immigration/moins-3-mois/ressortissant-tiers/entree-visa.html", "https://guichet.public.lu/en/citoyens/immigration/plus-3-mois/ressortissant-tiers/demarches-communes/entree-visa.html",
    { verified: B3, atvExtra: S("AO GN GW NP SD SY SS"), reg: "Luxembourg: declare your arrival at the local commune within 3 days. Filling in the hotel registration form counts as your declaration." });
  // Slovenia: https://www.gov.si/en/topics/entry-and-residence/ ; ATV common list only: https://www.gov.si/en/representations/embassy-addis-ababa/visa-information/
  //  https://infotujci.si/en/third-country-nationals/temporary-residence-permit/ ; registration: https://infotujci.si/en/third-country-nationals/temporary-residence-permit/registration-of-residence
  const SI = schengen("SI", "Slovenia", "🇸🇮", "https://www.gov.si/en/topics/entry-and-residence/", "https://infotujci.si/en/third-country-nationals/temporary-residence-permit/",
    { verified: B3, reg: "Slovenia: register with the nearest police station within 3 days of entry. Hotels and other accommodation providers do this for you." });
  // Slovakia: https://www.mzv.sk/sk/web/washington-en/services/schengen-visa ; https://www.mzv.sk/web/rim-en/services/residence
  //  registration: Act 404/2011 s.111(2)(a), s.113 https://static.slov-lex.sk/pdf/SK/ZZ/2011/404/ZZ_2011_404_20260715.pdf
  //  National ATV list not confirmed -> transit "check".
  const SK = schengen("SK", "Slovakia", "🇸🇰", "https://www.mzv.sk/sk/web/washington-en/services/schengen-visa", "https://www.mzv.sk/web/rim-en/services/residence",
    { verified: B3, atvExtra: null, reg: "Slovakia: report your stay to the foreign police within 3 working days of entry, unless your hotel or other accommodation provider reports it for you." });
  // Estonia: https://www.vm.ee/en/consular-visa-and-travel-information/visa-information/application-schengen-visa
  //  ATV common list only: https://eaip.eans.ee/2026-05-14/html/eAIP/EE-GEN-1.3-en-GB.html ; https://www.politsei.ee/en/instructions/applying-for-a-residence-permit
  //  Russian citizens: Government Order No. 247 (current version from 25 Jan 2026) https://www.riigiteataja.ee/public-api/api/v1/en/akt/529012026002/blob-html
  const EE = schengen("EE", "Estonia", "🇪🇪", "https://www.vm.ee/en/consular-visa-and-travel-information/visa-information/application-schengen-visa", "https://www.politsei.ee/en/instructions/applying-for-a-residence-permit",
    { verified: B3,
      natRule: (nat) => nat === "RU" ? { status: "banned",
        summary: "Russian citizens holding a Schengen short-stay visa (from any country) are not allowed to enter Estonia across the external border, apart from listed exceptions.",
        checklist: [common.passport()],
        notes: ["Exceptions include close family of Estonian citizens or residents, people with EU free-movement rights, diplomats, transport crew, humanitarian cases, and holders of an Estonian visa for registered work or study."],
        links: [["Visas for Russian citizens (kriis.ee)", "https://www.kriis.ee/en/travelling-crossing-state-border/travelling-estonia/visas-russian-citizens"]] } : null });
  // Latvia: https://pmlp.gov.lv/en/visas-and-invitations ; https://www.pmlp.gov.lv/en/residence-permit
  //  ATV common list only: https://www.pmlp.gov.lv/en/airport-transit
  //  Entry declaration (from 1 Sep 2025): https://www.mfa.gov.lv/en/article/procedures-entry-latvia-1-september-2025 , https://eta.gov.lv
  //  Russian citizens: https://www.mfa.gov.lv/en/entry-latvia-citizens-russian-federation-and-frequently-asked-questions (updated 20.11.2026)
  //  https://mfa.gov.lv/en/questions-and-answers-non-recognition-russian-federation-non-biometric-passports-republic-latvia
  const LV_DECL_EXEMPT = union(EEA_CH, S("AD BR MC SM VA US CA GB TR AL ME MK AU CL CO CR IL JP KR MX NZ"));
  const LV = schengen("LV", "Latvia", "🇱🇻", "https://pmlp.gov.lv/en/visas-and-invitations", "https://www.pmlp.gov.lv/en/residence-permit",
    { verified: B3,
      natRule: (nat) => nat === "RU" ? { status: "banned",
        summary: "Russian citizens can't enter Latvia for tourism or business visits, or to transit to another EU country, even with a Schengen visa.",
        checklist: [common.passport()],
        warn: [RU_NONBIO],
        notes: ["Exceptions include holders of an EU/EEA/Swiss residence permit or a Schengen D visa, family members of Latvian, EU, EEA or Swiss citizens, humanitarian cases, transport crew and diplomats."],
        links: [["Entry for Russian citizens (MFA Latvia)", "https://www.mfa.gov.lv/en/entry-latvia-citizens-russian-federation-and-frequently-asked-questions"]] } : null,
      natWarn: (nat) => LV_DECL_EXEMPT.has(nat) ? [] : ["Latvia: unless your nationality is on the exempt list, submit an entry declaration at eta.gov.lv at least 48 hours before you arrive. It isn't a visa."] });
  // Lithuania: https://cn.mfa.lt/en/travel-and-residence/coming-to-lithuania/visas/90 ; https://migracija.lrv.lt/en/activities/residence-permits-of-the-republic-of-lithuania/
  //  National ATV list not confirmed -> transit "check".
  //  Russian citizens: https://ru.mfa.lt/en/travel-and-residence/coming-to-lithuania/entry-of-foreigners-into-lithuania/133
  //  Belarus visa applications: https://keliauk.urm.lt/en/incoming/baltarusija ; RU non-biometric passports:
  //  https://www.urm.lt/en/news/928/from-1-june-lithuania-will-no-longer-recognize-non-biometric-passports-issued-by-russia:44207
  const LT = schengen("LT", "Lithuania", "🇱🇹", "https://cn.mfa.lt/en/travel-and-residence/coming-to-lithuania/visas/90", "https://migracija.lrv.lt/en/activities/residence-permits-of-the-republic-of-lithuania/",
    { verified: B3, atvExtra: null,
      natRule: (nat) => nat === "RU" ? { status: "banned",
        summary: "Russian citizens with a Schengen visa are admitted to Lithuania only in listed categories. Tourist and business visits don't qualify.",
        checklist: [common.passport()],
        warn: [RU_NONBIO],
        notes: ["Admitted categories include holders of an EU/EEA/Swiss residence permit or a Schengen D visa, family members of Lithuanian, EU, EEA or Swiss citizens, transport crew, diplomats, humanitarian cases and Kaliningrad rail transit."],
        links: [["Entry of foreigners into Lithuania (MFA)", "https://ru.mfa.lt/en/travel-and-residence/coming-to-lithuania/entry-of-foreigners-into-lithuania/133"]] } : null,
      natWarn: (nat) => nat === "BY" ? ["Since 3 May 2023 Lithuanian embassies don't accept visa applications from Belarusian citizens, except close family of Lithuanian or EU citizens, holders of a Lithuanian-origin certificate, and urgent humanitarian cases."] : [] });
  // Romania: https://eviza.mae.ro/ (official MFA eVisa portal) ; https://eviza.mae.ro/ShortStayVisa (ATV list: common + EG IN LB MA NP SY TJ TN UZ YE;
  //  IGI-endorsed invitation list) ; https://igi.mai.gov.ro/en/studies/ ; https://igi.mai.gov.ro/en/single-permit/
  const RO_INVITE = S("AF DZ AO BD BI CM CF TD KM CI KP CD DJ EG ER GA GN GW HT IN ID IR IQ JO KG LB LR LY ML MR MA NG PK RU SO LK SD SS SY TN UZ YE PS");
  const RO = schengen("RO", "Romania", "🇷🇴", "https://eviza.mae.ro/",
    { study: "https://igi.mai.gov.ro/en/studies/", work: "https://igi.mai.gov.ro/en/single-permit/" },
    { verified: B3, atvExtra: S("EG IN LB MA NP SY TJ TN UZ YE"),
      natWarn: (nat) => [
        ...(RO_INVITE.has(nat) ? ["Romania: to apply for a visa your nationality needs an invitation approved by the General Inspectorate for Immigration (IGI)."] : []),
        ...(S("AF MG PK YE").has(nat) ? ["Romania: polio vaccination is mandatory for travellers coming from Afghanistan, Madagascar, Pakistan or Yemen."] : [])
      ] });

  // ---------- Batch 4 Schengen states (checked 2026-11-25) ----------
  const B4 = "2026-11-25";
  // Bulgaria: https://mfa.bg/en/services-travel/consular-services/travel-bulgaria/visa-bulgaria (PDFs updated 02-07-2026; fee €90,
  //  €35 for AM AZ BY under facilitation agreements) ; D visa: https://www.mfa.bg/upload/716/VISA_TYPE_D.pdf
  //  Work: https://www.az.government.bg/pages/razresheniya-za-rabota-na-chuzhdenci/
  //  ATV: Ordinance on visas, Annex 1 = EU common list only (last amended DV 27/2019):
  //   https://mfa.bg/upload/47438/Наредба за условията и реда за издаване на визи и определяне на визовия режим.pdf
  //  Registration: Law on Foreigners Art. 18 (address card) https://www.mfa.bg/upload/138160/Закон за чужденците в Република България.pdf ;
  //   host registers a guest's address within 48 hours (Ordinance, invitation-declaration annexes 3 to 6).
  const BG = schengen("BG", "Bulgaria", "🇧🇬", "https://mfa.bg/en/services-travel/consular-services/travel-bulgaria/visa-bulgaria",
    { study: "https://www.mfa.bg/upload/716/VISA_TYPE_D.pdf", work: "https://www.az.government.bg/pages/razresheniya-za-rabota-na-chuzhdenci/" },
    { verified: B4,
      reg: "Bulgaria: write your address on the address card at entry. If you stay with a private host instead of a hotel, the host must register your address within 48 hours.",
      natWarn: (nat) => S("AM AZ BY").has(nat) ? ["Bulgaria: the short-stay visa fee for your nationality is €35 under an EU visa facilitation agreement."] : [] });
  // Liechtenstein: https://llv.li/en/national-administration/migration-and-passport-office/visa (visas issued by Swiss representations,
  //  or Austria, Hungary or Lithuania in some places) ; no airport: https://www.regierung.li/files/attachments/20251125-broschuere-begegnung-mit-einem-kleinstaat-639080401433496309.pdf
  //  Work: https://www.llv.li/en/national-administration/migration-and-passport-office/residence-in-liechtenstein-for-employment-purposes/authorization-procedure
  //  Study: https://www.llv.li/en/national-administration/migration-and-passport-office/residence-in-liechtenstein-without-employment/short-stay-permit-for-study-education-l-
  const LI = schengen("LI", "Liechtenstein", "🇱🇮", "https://llv.li/en/national-administration/migration-and-passport-office/visa",
    { study: "https://www.llv.li/en/national-administration/migration-and-passport-office/residence-in-liechtenstein-without-employment/short-stay-permit-for-study-education-l-",
      work: "https://www.llv.li/en/national-administration/migration-and-passport-office/residence-in-liechtenstein-for-employment-purposes/authorization-procedure" },
    { verified: B4, noAirport: true,
      reg: ["Liechtenstein: visa applications go to the Swiss embassy or consulate for where you live (in some countries Austria, Hungary or Lithuania instead).", "Liechtenstein has no airport. Most visitors fly into Zurich and continue by road or rail."] });

  // =====================================================================
  // AUSTRALIA
  // =====================================================================
  const AU_ETA = S("US CA JP SG MY KR BN HK TW AD AT BE DK FI FR DE GR IS IE IT LI LU MT MC NO PT SM ES SE CH NL VA GB");
  const AU_EVISITOR = S("BG HR CY CZ EE HU LV LT PL RO SK SI AD AT BE DK FI FR DE GR IS IE IT LI LU MT MC NO PT SM ES SE CH NL VA GB");
  // Re-checked 2026-12-23 (batch 22):
  //  ETA passports: IMMI 18/084 https://www.legislation.gov.au/F2018L01110/2022-02-20/2022-02-20/text/original/pdf
  //  eVisitor passports: LIN 23/064 https://www.legislation.gov.au/F2023L01264/asmade/2023-09-18/text/original/epub/OEBPS/document_1/document_1.html
  //  Transit without visa (8 hours, airside): https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/transit-771/travellers-eligible-to-transit-without-visa
  //  Student visa charge A$2,500 from 1 Jul 2026: https://www.legislation.gov.au/F2026L00874/asmade/2026-06-30/es/original/pdf
  //  A$1,500 onshore charge from 28 Nov 2026: https://www.legislation.gov.au/F2026L01607/asmade/2026-11-27/es/original/pdf
  //  The ETA app service fee amount could not be read on an official page, so no amount is shown.
  const AU_TWOV = S("AD AR AT BE BN BG CA CL HR CY CZ DK EE FM FJ FI FR DE GR HU IS ID IE IT JP KI LV LI LT LU MY MT MH MX MC NR NL NZ NO OM PW PG PH PL PT QA RO WS SM SG SK SI SB ZA KR ES SE CH TH TO TV AE GB US UY VU VA HK TW");

  const AU = {
    id: "AU", name: "Australia", flag: "🇦🇺", verified: "2026-12-23",
    links: [
      ["Visa Finder (Home Affairs)", "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-finder"],
      ["ETA (subclass 601)", "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/electronic-travel-authority-601"],
      ["eVisitor (subclass 651)", "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/evisitor-651"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "AU") return { status: "citizen", summary: "Travel on your Australian passport." };
      if (nat === "NZ") return { status: "free", summary: "New Zealand citizens get a Special Category visa on arrival and can live, study and work in Australia.", checklist: [common.passport("Valid New Zealand passport.")] };
      if (has(ctx, "pr:AU")) return { status: "resident", summary: "If you hold a current Australian visa with travel rights, you can return on it.", checklist: [item("Valid visa with travel facility", "Check in VEVO."), common.passport()] };
      if (p === "study") return { status: "permit", summary: "Courses over 3 months need a Student visa (subclass 500).",
        auth: { name: "Student visa (500)", fee: "A$2,500 base charge (plus A$1,500 if you apply from inside Australia, some exemptions)", time: "Varies", url: "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500" },
        checklist: [item("Confirmation of Enrolment (CoE)", "From a CRICOS-registered provider."), item("Overseas Student Health Cover (OSHC)", "For your whole stay."), item("Genuine Student statement", "Why this course and why Australia."), item("English test results", "If required."), item("Proof of funds", "To Home Affairs' current minimum."), common.passport()] };
      if (p === "work") return { status: "permit", summary: "Work needs a work visa: employer sponsored (Skills in Demand, subclass 482) or a Working Holiday visa (417/462) if eligible.",
        auth: { name: "Work visa", fee: "Varies by visa", time: "Varies", url: "https://immi.homeaffairs.gov.au/visas/working-in-australia" },
        checklist: [item("Sponsoring employer nomination", "For employer-sponsored visas."), item("Skills assessment", "If your occupation needs one."), item("English test", ""), item("Health and character checks", ""), common.passport()] };
      if (p === "transit") {
        if (AU_TWOV.has(nat)) return { status: "free", summary: "You can transit without a visa if you arrive by air, stay in the airport transit lounge and fly on to another country within 8 hours. Collecting bags, leaving the airport or a longer stay needs a visa.", checklist: [common.passport(), item("Confirmed onward flight", "Departing within 8 hours of arrival."), item("Documents for your next country", "")] };
        return { status: "visa", auth: { name: "Transit visa (subclass 771)", fee: "See Home Affairs pricing", time: "Apply well ahead", url: "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/transit-771" }, stay: "Up to 72 hours", summary: "Your nationality can't transit without a visa, so you need a Transit visa (subclass 771), even to change planes.", checklist: [common.passport(), item("Onward ticket and visa for next country", "")] };
      }
      const etaUrl = "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/electronic-travel-authority-601";
      const evUrl = "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/evisitor-651";
      if (AU_EVISITOR.has(nat)) return {
        status: "eta", stay: "Up to 3 months per visit, within 12 months",
        auth: { name: AU_ETA.has(nat) ? "eVisitor (free) or ETA" : "eVisitor (subclass 651)", fee: AU_ETA.has(nat) ? "eVisitor free; ETA has an app service fee" : "Free", time: "Often within days", url: evUrl },
        summary: AU_ETA.has(nat) ? "You can apply for a free eVisitor online or an ETA in the Australian ETA app." : "Apply for a free eVisitor online before you travel.",
        checklist: lightChecklist({ purpose: p, auth: item("Approved eVisitor or ETA", "Linked to your passport. eVisitor via ImmiAccount.", evUrl) })
      };
      if (AU_ETA.has(nat)) return {
        status: "eta", stay: "Up to 3 months per visit, within 12 months",
        auth: { name: "ETA (subclass 601)", fee: "Service fee shown in the app", time: "Often within hours", url: etaUrl },
        summary: "Apply for an ETA in the official Australian ETA app before you travel.",
        checklist: lightChecklist({ purpose: p, auth: item("Approved ETA", "Apply only in the Australian ETA app (needs a live face photo).", etaUrl) })
      };
      return {
        status: "visa", stay: "Usually 3, 6 or 12 months",
        auth: { name: "Visitor visa (subclass 600)", fee: "See Home Affairs pricing", time: "Varies; apply early", url: "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600" },
        summary: "You need a Visitor visa (subclass 600), applied for online through ImmiAccount.",
        checklist: visitorChecklist({ purpose: p, photo: false, form: item("ImmiAccount online application", "", "https://online.immi.gov.au/"), extra: [item("Biometrics", "If requested for your nationality.")] })
      };
    }
  };

  // =====================================================================
  // JAPAN
  // =====================================================================
  const JP_EXEMPT = {
    BN: 30, ID: 15, MY: 90, KR: 90, SG: 90, TH: 15, HK: 90, MO: 90, TW: 90, CA: 90, US: 90,
    AR: 90, BS: 90, BB: 90, BR: 90, CL: 90, CR: 90, DO: 90, SV: 90, GT: 90, HN: 90, MX: 90, PA: 90, PY: 90, PE: 90, SR: 90, UY: 90,
    AU: 90, NZ: 90, IL: 90, QA: 30, TR: 90, AE: 90, LS: 90, MU: 90, TN: 90,
    AD: 90, AT: 90, BE: 90, BG: 90, HR: 90, CY: 90, CZ: 90, DK: 90, EE: 90, FI: 90, FR: 90, DE: 90, GR: 90, HU: 90, IS: 90, IE: 90, IT: 90,
    LV: 90, LI: 90, LT: 90, LU: 90, MT: 90, MC: 90, ME: 90, NL: 90, MK: 90, NO: 90, PL: 90, PT: 90, RO: 90, SM: 90, RS: 90, SK: 90, SI: 90, ES: 90, SE: 90, CH: 90, GB: 90
  };
  const JP_NOTES = {
    ID: "ePassport holders must register with a Japanese mission in Indonesia first.",
    QA: "ePassport holders must register with a Japanese mission first.",
    TH: "ePassport holders only.", BR: "ePassport holders only.", PA: "ePassport holders only.", PY: "ePassport holders only.", PE: "ePassport holders only.",
    AE: "ePassport holders only.", ME: "ePassport holders only.", RS: "ePassport holders only.",
    MY: "ICAO ePassport holders only. Others should get a visa.", MO: "Macao SAR passport only.",
    UY: "New passports issued after 16 April 2025 (no place of birth on the data page) are not accepted for the exemption.",
    TW: "Passport must include your personal ID number.", HK: "HKSAR or BN(O) passport with Hong Kong right of abode.",
    BB: "Machine-readable passport required.", TR: "Machine-readable passport required.", LS: "Machine-readable passport required."
  };
  // Re-checked 2026-12-23 (batch 22) against MOFA's exemption table (74 countries/regions, notes 1 to 11):
  //  https://www.mofa.go.jp/mofaj/toko/visa/tanki/novisa.html (note 8: Mexico also allowed up to 6 months)
  //  JAPAN eVISA: https://www.mofa.go.jp/j_info/visit/visa/visaonline.html ; JESTA not before a cabinet-order date: https://www.moj.go.jp/isa/01_00643.html
  const JP_SIX_MONTH = S("AT DE IE LI MX CH GB");

  const JP = {
    id: "JP", name: "Japan", flag: "🇯🇵", verified: "2026-12-23",
    links: [
      ["Visa exemption list (MOFA)", "https://www.mofa.go.jp/j_info/visit/visa/short/novisa.html"],
      ["JAPAN eVISA", "https://www.evisa.mofa.go.jp/"],
      ["Visa guide (MOFA)", "https://www.mofa.go.jp/j_info/visit/visa/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "JP") return { status: "citizen", summary: "Travel on your Japanese passport." };
      if (has(ctx, "pr:JP")) return { status: "resident", summary: "Residence card holders return with their card and a re-entry permit (or special re-entry permit, within 1 year).", checklist: [item("Residence card", ""), common.passport()] };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: `${p === "study" ? "Study" : "Work"} needs a Certificate of Eligibility (COE), usually applied for by your school or employer in Japan, then a visa.`,
        auth: { name: `${p === "study" ? "Student" : "Work"} visa via COE`, fee: "Varies by nationality", time: "COE often 1 to 3 months", url: "https://www.mofa.go.jp/j_info/visit/visa/long/index.html" },
        checklist: [item("Certificate of Eligibility", "From Immigration Services Agency, via your sponsor."), item("Visa application form and photo", ""), common.passport(), item(p === "study" ? "Admission letter" : "Employment contract", "")]
      };
      if (p === "transit") return { status: JP_EXEMPT[nat] ? "free" : "check", summary: JP_EXEMPT[nat] ? "No visa needed." : "Airside transit usually needs no visa. To leave the airport you may need a visa or a shore pass. Check with your airline.", checklist: [common.passport(), item("Onward ticket", "")] };
      if (JP_EXEMPT[nat]) {
        const days = JP_SIX_MONTH.has(nat) ? "90 days (extendable to 6 months in Japan)" : `${JP_EXEMPT[nat]} days`;
        return {
          status: "free", stay: days,
          summary: "No visa needed for tourism, visiting or business meetings. Paid work is not allowed.",
          checklist: lightChecklist({ purpose: p, extra: [item("Visit Japan Web (optional)", "Fill in immigration and customs details online to speed up arrival.", "https://www.vjw.digital.go.jp/")] }),
          warn: JP_NOTES[nat] ? [JP_NOTES[nat]] : []
        };
      }
      return {
        status: "visa", stay: "Usually 15, 30 or 90 days",
        auth: { name: "Short-term stay visa", fee: "Varies by nationality", time: "About 5 working days after submission", url: "https://www.mofa.go.jp/j_info/visit/visa/short/novisa.html" },
        summary: "You need a short-term visa. If you live in a country covered by JAPAN eVISA, you can apply online for tourism.",
        checklist: visitorChecklist({ purpose: p, form: item("Visa application form", "Or apply through JAPAN eVISA if eligible.", "https://www.evisa.mofa.go.jp/"), extra: [item("Itinerary in Japan", "Daily schedule with hotel details.")] }),
        notes: ["Requirements differ by nationality and where you live. Check your local Japanese embassy page."]
      };
    }
  };

  // =====================================================================
  // UNITED ARAB EMIRATES
  // =====================================================================
  const AE_90 = S("AL AR AM AU AT AZ BS BB BY BE BA BR BG CA CL CN CO CR HR CY CZ DK EC SV EE FJ FI FR GE DE GR HN HU IS IL IT JP KI XK LV LI LT LU MK MV MT MD ME NR NL NZ NO PY PE PL PT GY RO RU VC SM RS SC SG SK SI SB KR ES SE CH GB US UY");
  const AE_30 = S("AD BN HK KZ MO MY MU MC MN IE UA UZ VA");
  const AE_CONDITIONAL = S("IN ID KE PH ZA TH VN");
  const AE_QUAL = ["US", "EU", "GB", "SG", "JP", "KR", "AU", "NZ", "CA"]; // residence permits
  const AE_QUAL_VISA = ["US", "SCHENGEN", "GB"]; // batch 22: a US, EU or UK visa also qualifies (ICP service page)
  // Re-checked 2026-12-23 (batch 22):
  //  Visa on arrival: https://icp.gov.ae/en/services-details/?serviceid=68e3532c5ae59b0011738404
  //   and https://www.mofa.gov.ae/en/mediahub/news/2026/6/25/uae-grants-visa-on-arrival (14 days AED 100 extendable once; 60 days AED 250)
  //  Exemptions: https://www.mofa.gov.ae/en/visa-exemptions-for-non-citizen (Mexico now "Visa Free"; page shows no day counts)
  //  Moldova, North Macedonia, Macao and Barbados read as "Visa Required" or unclear there, against our earlier lists -> "check".
  //  Tourist visa routes: https://u.ae/en/information-and-services/visa-and-emirates-id/residence-visas/tourist-visa
  const AE_CONFLICT = S("MD MK MO BB");

  const AE = {
    id: "AE", name: "United Arab Emirates", flag: "🇦🇪", verified: "2026-12-23",
    links: [
      ["ICP smart services (visas)", "https://smartservices.icp.gov.ae/"],
      ["GDRFA Dubai", "https://gdrfad.gov.ae/en"],
      ["UAE visa exemptions (MOFA)", "https://www.mofa.gov.ae/en/visa-exemptions-for-non-citizens"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from arrival.";
      if (nat === "AE") return { status: "citizen", summary: "Travel on your UAE passport or Emirates ID." };
      if (GCC.has(nat)) return { status: "free", summary: "GCC citizens enter with a passport or national ID card. No visa.", checklist: [item("Passport or GCC national ID", "")] };
      if (has(ctx, "pr:AE")) return { status: "resident", summary: "Return on your UAE residence visa and Emirates ID.", checklist: [item("Valid Emirates ID / residence visa", ""), common.passport(passport)] };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: `${p === "work" ? "Your employer" : "Your university"} must sponsor an entry permit, then a residence visa after arrival (medical test and Emirates ID).`,
        auth: { name: `${p === "work" ? "Employment" : "Student"} residence visa`, fee: "Paid by sponsor or set by ICP/GDRFA", time: "A few weeks", url: "https://u.ae/en/information-and-services/visa-and-emirates-id" },
        checklist: [item(p === "work" ? "Signed job offer / MoHRE contract" : "University admission letter", ""), item("Attested degree (for many jobs)", ""), item("Medical fitness test", "After arrival."), item("Emirates ID biometrics", ""), common.passport(passport), common.photo()]
      };
      if (AE_CONFLICT.has(nat)) return { status: "check", summary: "Official UAE sources disagree on whether your nationality needs a visa in advance. Check the MOFA exemption list or with your airline before you fly.", checklist: [common.passport(passport)], links: [["UAE visa exemptions (MOFA)", "https://www.mofa.gov.ae/en/visa-exemptions-for-non-citizen"]] };
      if (AE_90.has(nat)) return { status: "free", stay: "90 days within 180", summary: "No visa needed in advance. Your entry is stamped on arrival.", checklist: lightChecklist({ purpose: p, passport }) };
      if (AE_30.has(nat)) return { status: "free", stay: "30 days (extension usually possible)", summary: "No visa needed in advance. Your entry is stamped on arrival.", checklist: lightChecklist({ purpose: p, passport }) };
      if (AE_CONDITIONAL.has(nat)) {
        const qualifying = AE_QUAL.some((c) => has(ctx, `pr:${c}`)) || AE_QUAL_VISA.some((c) => has(ctx, `visa:${c}`));
        if (qualifying) return {
          status: "voa", stay: "14 days (extendable once) or 60 days (not extendable)",
          auth: { name: "Visa on arrival (conditional)", fee: "14 days: AED 100 plus service fee; 60 days: AED 250", time: "On arrival", url: "https://icp.gov.ae/en/services-details/?serviceid=68e3532c5ae59b0011738404" },
          summary: "You can get a visa on arrival because you hold a valid US, EU or UK visa or residence permit, or a residence permit from Canada, Australia, NZ, Japan, Singapore or South Korea.",
          checklist: lightChecklist({ purpose: p, passport, extra: [item("Qualifying visa / residence permit", "Valid at least 6 months from arrival.")] }),
          warn: ["A visa from Canada, Australia, NZ, Japan, Singapore or South Korea is not enough: it must be a residence permit."]
        };
      }
      if (nat === "MX") return { status: "free", stay: "As stamped on arrival", summary: "No visa needed in advance. Your entry is stamped on arrival.", checklist: lightChecklist({ purpose: p, passport }), notes: ["MOFA lists Mexico as visa free but doesn't state the number of days."] };
      if (p === "transit") return { status: "free", summary: "Airside transit at UAE airports needs no visa. Leaving the airport needs a visa (a 48 or 96 hour transit visa may be available through your airline).", checklist: [common.passport(passport), item("Onward ticket", "")] };
      return {
        status: "evisa", stay: "30 or 60 days (single or multiple entry)",
        auth: { name: "UAE tourist visa (online)", fee: "Varies by duration", time: "Usually a few working days", url: "https://smartservices.icp.gov.ae/" },
        summary: "You need a visa before travel. Apply online via ICP/GDRFA, or through a UAE airline (Emirates, Etihad, flydubai, Air Arabia) or a licensed hotel or agent.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("Online visa application", "Via ICP, GDRFA or your airline.", "https://smartservices.icp.gov.ae/") })
      };
    }
  };

  // =====================================================================
  // MEXICO
  // =====================================================================
  // Re-checked 2026-12-23 (batch 22):
  //  Exempt list: Embassy in Canada, updated 9 Dec 2024 (adds BS HK MO JM TT MH FM PW; Jamaica moved from required):
  //   https://embamex.sre.gob.mx/canada/index.php/en/sconeng/11352-visitorsnovisarequired
  //  Peru visa required since 2024: https://consulmex.sre.gob.mx/milan/es/comunicados/191-visas-peru
  //  Venezuela visa required: https://embamex.sre.gob.mx/venezuela/visas ; Bolivia exempt: https://embamex.sre.gob.mx/bolivia/index.php/visas
  //  Brazil electronic authorization (air only): https://embamex.sre.gob.mx/brasil/index.php/avisos/444-REQUISITOS%20PARA%20CIDAD%C3%83OS%20BRASILEIROS
  //  Visa/residence substitution: https://www.inm.gob.mx/gobmx/word/index.php/paises-requieren-visa-para-mexico/
  //  Expired US documents don't count: https://consulmex.sre.gob.mx/washington/index.php/servicios-para-extranjeros-visas?id=156
  const MX_EXEMPT = S("AD AR AU AT BS BB BE BZ BO BG CA CL CO CR HR CY CZ DK EE FI FR DE GR HK HU IS IE IL IT JM JP LV LI LT LU MO MY MT MH FM MC NL NZ NO PW PA PY PL PT RO SM SG SK SI KR ES SE CH TT GB US UY");
  const MX_REQUIRED = S("IN CN PK NG PH VN BD BR EC VE PE CU HT EG IR ID LK NP GH KE AF IQ SY YE SO ET");
  const MX_PR = ["US", "CA", "JP", "GB", "EU", "PA"];
  const MX_VISA = ["US", "CA", "JP", "GB", "SCHENGEN"];

  const MX = {
    id: "MX", name: "Mexico", flag: "🇲🇽", verified: "2026-12-23",
    links: [
      ["Countries that need a visa (INM)", "https://www.inm.gob.mx/gobmx/word/index.php/paises-requieren-visa-para-mexico/"],
      ["Countries that don't need a visa (INM)", "https://www.inm.gob.mx/gobmx/word/index.php/paises-no-requieren-visa-para-mexico/"],
      ["Mexican consulates (SRE)", "https://consulmex.sre.gob.mx/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "MX") return { status: "citizen", summary: "Travel on your Mexican passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "work" ? "Paid work needs a visa with work permission: your employer first gets INM authorization, then you apply at a Mexican consulate." : "Courses over 180 days need a temporary resident student visa from a Mexican consulate. Shorter courses can be done as a visitor.",
        auth: { name: p === "work" ? "Temporary resident visa (work)" : "Temporary resident student visa", fee: "Set by the consulate", time: "Book a consulate appointment", url: "https://consulmex.sre.gob.mx/" },
        checklist: [item(p === "work" ? "INM authorization number (from employer)" : "Acceptance letter from a Mexican institution", ""), item("Consulate appointment", "Via the SRE citas system."), common.passport(), common.photo(), item("Visa application form", "")]
      };
      if (MX_EXEMPT.has(nat)) return { status: "free", stay: "Up to 180 days (officer decides)", summary: "No visa needed for tourism, business or transit.", checklist: lightChecklist({ purpose: p, extra: [item("Proof of purpose if asked", "Hotel and return bookings, itinerary, means of support.")] }) };
      const pr = MX_PR.find((c) => has(ctx, `pr:${c}`));
      const visa = MX_VISA.find((c) => has(ctx, `visa:${c}`));
      if (pr || visa) return {
        status: "resident", stay: "Up to 180 days (officer decides)",
        summary: pr ? "No Mexican visa needed: you hold permanent residence from a country Mexico accepts (US, Canada, Japan, UK, Schengen, or Chile/Colombia/Peru)." : "No Mexican visa needed: you hold a valid US, Canada, Japan, UK or Schengen visa.",
        checklist: lightChecklist({ purpose: p, extra: [item(pr ? "Permanent resident card" : "The valid visa in your passport", "Must be valid for your whole stay in Mexico.")] }),
        warn: visa ? ["Many consulates say the visa should be multiple-entry. Expired visas and temporary residence cards don't count."] : ["Temporary residence permits don't qualify. It must be permanent residence (Schengen states, not every EU country)."]
      };
      if (MX_REQUIRED.has(nat)) return {
        status: "visa", stay: "Up to 180 days",
        auth: { name: "Mexican visitor visa", fee: "Set by the consulate", time: "Book via the SRE citas system", url: "https://citas.sre.gob.mx/" },
        summary: "You need a Mexican visitor visa, unless you hold a valid US, Canada, Japan, UK or Schengen visa, or permanent residence from those countries (or Chile, Colombia, Peru). Add them above if you do.",
        checklist: visitorChecklist({ purpose: p, form: item("Visa application form and appointment", "", "https://citas.sre.gob.mx/") }),
        ...(nat === "BR" ? { notes: ["Brazilians flying in can instead get a free online Electronic Authorization (valid 30 days from issue). Arrivals by land or sea need a visa."] } : {})
      };
      return { status: "check", summary: "We couldn't confirm your nationality on Mexico's current list. Check the official INM lists below. A valid US, Canada, Japan, UK or Schengen visa or permanent residence would let you enter without a Mexican visa.", checklist: [common.passport()] };
    }
  };

  // =====================================================================
  // BAHRAIN
  // Sources (checked 2026-11-21, re-checked 2026-12-24):
  //  https://www.bahrain.com/en/visa (GCC citizens need no visa)
  //  https://www.npra.gov.bh/en/services/port-services/ (68 nationalities get a visa on arrival; list not readable)
  //  https://www.bahrain.bh/wps/portal/en/BNP/ServicesCatalogue/GSX-UI-PServiceDetails?psID=1871 (2-week eVisa, 9 + 4 BD)
  //  https://www.npra.gov.bh/en/services/visas-residence-permit/visa-services/e-visa/multiple-visa/visit-visa-uk-three-months-multiple-entry/
  //  https://www.npra.gov.bh/en/services/visas-residence-permit/visa-services/e-visa/evisa1/visit-visa-gcc-resident-two-weeks-single-entry-/
  //  https://www.npra.gov.bh/en/services/visas-residence-permit/visa-services/e-visa/multiple-visa/visit-visa-gcc-resident-three-months-multiple-entry/ (BD 5 + 12)
  //  https://www.bahrain.bh/wps/portal/en/BNP/ServicesCatalogue/GSX-UI-PServiceDetails?psID=1869 (UK/IE eVisa: 3 to 5 working days, bank statement)
  //  https://www.pmo.gov.bh/en/article/hrh-the-crown-prince-and-prime-minister-issues-edict-79-of-2025 (LMRA fees rise yearly from 1 Jan 2026)
  // GCC-resident eVisa is for residents of any GCC state (NPRA: "GCC residents").
  // The official per-country eVisa and visa-on-arrival lists (evisa.gov.bh) still could not be read (2026-12-24), so other nationalities return "check".
  // =====================================================================
  const BH_EVISA = "https://www.evisa.gov.bh/";
  const BH = {
    id: "BH", name: "Bahrain", flag: "🇧🇭", verified: "2026-12-24",
    links: [
      ["Bahrain eVisa (official)", BH_EVISA],
      ["eVisa eligible countries", "https://evisa.gov.bh/list-of-online-visa-country.html"],
      ["Visa on arrival countries", "https://www.evisa.gov.bh/list-of-onarrival-visa-country.html"],
      ["NPRA visa services", "https://www.npra.gov.bh/en/services/visas-residence-permit/visa-services/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid more than 6 months.";
      if (nat === "BH") return { status: "citizen", summary: "Travel on your Bahraini passport or ID card." };
      if (GCC.has(nat)) return { status: "free", summary: "GCC citizens don't need a visa for Bahrain.", checklist: [item("Passport or GCC national ID", "")] };
      if (p === "study") return {
        status: "permit", summary: "A guarantor in Bahrain applies for your student visa while you are outside Bahrain, then you get a student residence permit. Students may not work.",
        auth: { name: "Student visa", fee: "BD 5 + 5 + 30", time: "About 3 working days", url: "https://www.npra.gov.bh/en/services/visas-residence-permit/visa-services/student-visa/" },
        checklist: [item("Admission letter from a Bahrain institution", ""), item("Guarantor in Bahrain", "Files the application for you."), common.passport(passport), common.photo()]
      };
      if (p === "work") return {
        status: "permit", summary: "Your employer applies to the Labour Market Regulatory Authority (LMRA) for a work permit before you travel.",
        auth: { name: "LMRA work permit", fee: "Set by LMRA, rising each year from 2026 under Edict 79/2025 (usually paid by employer)", time: "About 3 working days", url: "https://lmra.gov.bh/en/page/show/106" },
        checklist: [item("Employment contract", ""), item("Medical examination", ""), common.passport(passport), common.photo()]
      };
      if (p !== "transit" && (nat === "GB" || nat === "IE")) return {
        status: "evisa", stay: "3 months, multiple entry (extendable)",
        auth: { name: "eVisa, 3-month multiple entry", fee: "BD 5 application + BD 20 issue", time: "1 to 5 working days", url: BH_EVISA },
        summary: "UK and Irish citizens can get a 3-month multiple-entry eVisa online. Many nationalities can also get a visa on arrival: check the official list.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "Use it within 3 months of issue.", BH_EVISA), extra: [item("Bank statement", "Last 3 months, in English.")] })
      };
      if (p !== "transit" && [...GCC].some((g) => has(ctx, "pr:" + g))) return {
        status: "evisa", stay: "2 weeks (single) or 3 months (multiple)",
        auth: { name: "GCC resident eVisa", fee: "BD 5 + 5 (2 weeks) or BD 5 + 12 (3 months)", time: "Usually 1 working day", url: BH_EVISA },
        summary: "As a GCC resident you can apply online for a GCC-resident eVisa from outside Bahrain.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("GCC residence permit", "With a return visa valid at least 3 months."), extra: [item("Approved eVisa", "Use it within 3 months of issue.", BH_EVISA)] })
      };
      return {
        status: "check",
        summary: p === "transit" ? "We couldn't confirm Bahrain's transit rules on an official page. Ask your airline or check the NPRA site." : "Most nationalities can apply for a 2-week eVisa online (BD 13, 3 to 5 working days), and about 68 can get a visa on arrival. We couldn't read the official country lists, so check yours on evisa.gov.bh.",
        checklist: [common.passport(passport), common.ticket(), common.stay(), item("Bank statement", "Last 3 months, in English (required for the 2-week eVisa).")],
        links: [["Check your nationality (evisa.gov.bh)", "https://evisa.gov.bh/list-of-online-visa-country.html"]]
      };
    }
  };

  // =====================================================================
  // INDIA
  // Sources (checked 2026-11-21, re-checked 2026-12-24; e-Tourist PDF still dated 8 Sep 2026, list unchanged):
  //  https://boi.gov.in/boi/contents/travelling-to-india/foreigners/visa-free-regime-visa-on-arrival (Nepal, Bhutan, Maldives)
  //  https://indianvisaonline.gov.in/visa/visa-on-arrival.html (JP, KR, AE visa on arrival)
  //  https://indianvisaonline.gov.in/evisa/images/Etourist_fee_final.pdf (e-Tourist countries, fee schedule 8 Sep 2026)
  //  https://indianvisaonline.gov.in/evisa/images/eTV_revised_fee_final.pdf (e-Business/e-Medical: e-Tourist list + Bangladesh)
  //  https://indianvisaonline.gov.in/visa/visa-provision.html (transit, student, employment visas; FRRO registration)
  //  https://boi.gov.in/boi/contents/travelling-to-india/general-guidelines (e-Arrival card)
  //  https://www.mha.gov.in/files/documents/AnnexIGeneralpolicy20082020.pdf (Nepal/Bhutan: passport needed if arriving from China, Hong Kong, Macau, Pakistan or Maldives)
  //  MHA Annex III para 21 (2-month gap: AF, CN, IQ, SD, Pakistan origin, stateless)
  //  https://indianvisaonline.gov.in/evisa/tvoa.html (Pakistan-origin applicants not eligible for e-Visa)
  // =====================================================================
  const IN_ETOURIST = S(`AL AD AO AG AR AM AU AT AZ BS BH BB BY BE BZ BJ BO BA BW BR BN BG BI KH CM CA CV KM CL CO CR CI HR CU CY CZ DK DJ DM DO TL EC SV GQ ER EE FJ FI FR GA GM GE DE GH GR GD GT GN GY HT HN HU IS ID IE IL IT JM JP JO KZ KE KI KW KG LA LV LS LR LI LT LU MK MG MW MY ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NL NZ NI NE NO OM PW PS PA PG PY PE PH PL PT QA KR RO RU RW KN LC VC WS SM SA SN RS SC SL SG SK SI SB ZA ES LK SR SZ SE CH TW TJ TZ TH TG TO TT TV UG UA AE GB US UY UZ VU VA VE VN ZM ZW`);
  const IN_EBUSINESS = union(IN_ETOURIST, S("BD"));
  const IN_VOA = S("JP KR AE");
  const IN_EVISA = "https://indianvisaonline.gov.in/evisa/tvoa.html";
  const IN_ARRIVAL = item("e-Arrival Card", "Submit online within 72 hours before arrival (not a visa).", "https://indianvisaonline.gov.in/earrival/");

  const IN = {
    id: "IN", name: "India", flag: "🇮🇳", verified: "2026-12-24",
    links: [
      ["Indian e-Visa (official)", IN_EVISA],
      ["Bureau of Immigration", "https://boi.gov.in/"],
      ["Regular visa application", "https://indianvisaonline.gov.in/visa/index.html"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "IN") return { status: "citizen", summary: "Travel on your Indian passport." };
      if (nat === "NP" || nat === "BT") return {
        status: "free", summary: "No visa needed when entering India from Nepal or Bhutan. Arriving from China, Hong Kong, Macau, Pakistan or the Maldives needs a passport and visa.",
        checklist: [item("Passport or approved photo ID proving nationality", "A passport is needed if you arrive from a country other than Nepal or Bhutan.")]
      };
      if (p === "study") return { status: "permit", summary: "You need a Student visa (S). Visas over 180 days need FRRO registration within 14 days of arrival.",
        auth: { name: "Student visa (S)", fee: "Varies by nationality", time: "Apply well ahead", url: "https://indianvisaonline.gov.in/visa/index.html" },
        checklist: [item("Admission letter", "From a recognised Indian institution."), item("Proof of funds", ""), common.passport(), common.photo(), item("FRRO registration", "Within 14 days, online.", "https://indianfrro.gov.in/")] };
      if (p === "work") return { status: "permit", summary: "You need an Employment visa (E). Visas over 180 days need FRRO registration within 14 days of arrival.",
        auth: { name: "Employment visa (E)", fee: "Varies by nationality", time: "Apply well ahead", url: "https://indianvisaonline.gov.in/visa/index.html" },
        checklist: [item("Employment contract", "With the Indian company."), item("Company registration documents", ""), common.passport(), common.photo(), item("FRRO registration", "Within 14 days, online.", "https://indianfrro.gov.in/")] };
      if (nat === "MV" && p !== "transit") return { status: "free", stay: "Up to 90 days in 6 months", summary: "Maldivian citizens can visit India for tourism, business or medical treatment without a visa.", checklist: lightChecklist({ purpose: p, extra: [IN_ARRIVAL] }) };
      if (nat === "PK") return { status: "visa", summary: "Pakistani nationals need a regular visa from an Indian mission and can't use the e-Visa. Arrival by air only at Delhi, Mumbai or Chennai.", auth: { name: "Regular visa", fee: "Set by the mission", time: "Varies", url: "https://indianvisaonline.gov.in/visa/index.html" }, checklist: [common.passport(), common.photo(), IN_ARRIVAL] };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm visa-free airside transit on an official page. To leave the airport you need a Transit visa (valid 15 days) or another visa.", auth: { name: "Transit visa (TR)", fee: "Varies", time: "Apply ahead", url: "https://indianvisaonline.gov.in/visa/visa-provision.html" }, checklist: [common.passport(), item("Onward ticket", "")] };
      const list = p === "business" ? IN_EBUSINESS : IN_ETOURIST;
      if (IN_VOA.has(nat) && nat !== "AE") return {
        status: "voa", stay: "Up to 60 days, double entry",
        auth: { name: "Visa on arrival", fee: "Rs 2,000", time: "On arrival at Delhi, Mumbai, Chennai, Kolkata, Bengaluru or Hyderabad", url: "https://indianvisaonline.gov.in/visa/visa-on-arrival.html" },
        summary: "You can get a visa on arrival at six major airports, or apply for an e-Visa beforehand.",
        checklist: lightChecklist({ purpose: p, passport: "Valid at least 6 months.", extra: [item("Visa on arrival form (Annexure I)", "Completed, with a disembarkation card."), IN_ARRIVAL] }),
        warn: ["Not available if you, a parent or a grandparent was born in or lived permanently in Pakistan."]
      };
      if (list.has(nat)) return {
        status: "evisa", stay: p === "business" ? "As shown on the e-Business visa" : "Per visa (30 days, 1 year or 5 years); max 180 days a year",
        auth: { name: p === "business" ? "e-Business visa" : "e-Tourist visa", fee: p === "business" ? "Usually US$120 (free to US$415 by nationality) + 3% bank charge" : "Free to US$25 for 30 days (varies by nationality and season) + 3% bank charge", time: "Apply online before travel", url: IN_EVISA },
        summary: `Apply for an ${p === "business" ? "e-Business" : "e-Tourist"} visa online before you travel.` + (nat === "AE" ? " UAE nationals who held an Indian visa before can also get a visa on arrival." : ""),
        checklist: lightChecklist({ purpose: p, auth: item("Approved e-Visa (ETA)", "Print it and carry it.", IN_EVISA), extra: [common.photo("Digital photo to the e-Visa spec."), IN_ARRIVAL] }),
        notes: ["e-Tourist visas can't be extended or converted.", "Only use indianvisaonline.gov.in. Other sites charge extra."],
        warn: ["Not available if you, a parent or a grandparent was born in or lived permanently in Pakistan: apply for a regular visa instead."]
      };
      return {
        status: "visa",
        auth: { name: "Regular visa", fee: "Set by the mission", time: "Varies", url: "https://indianvisaonline.gov.in/visa/index.html" },
        summary: nat === "BD" && p === "tourism" ? "Bangladeshi citizens need a regular tourist visa (e-Visa is only for business and medical)." : "You need a regular visa, applied for online and submitted to an Indian mission or its visa centre.",
        checklist: visitorChecklist({ purpose: p, form: item("Online visa application", "", "https://indianvisaonline.gov.in/visa/index.html"), extra: [IN_ARRIVAL] }),
        ...(["AF", "CN", "IQ", "SD"].includes(nat) ? { warn: ["A 2-month gap is required between tourist visits for your nationality (also for Pakistan-origin and stateless applicants)."] } : {})
      };
    }
  };

  // =====================================================================
  // THAILAND
  // Sources (checked 2026-11-21, re-checked 2026-12-24):
  //  https://www.mfa.go.th/en/content/pb-summary-03092026-en (new scheme from 15 Sep 2026: 60 countries 30 days, 2 on 15 days, 3 VOA)
  //  https://www.tatnews.org/2026/09/thailand-introduces-new-30-day-and-15-day-visa-exemption-rules-from-15-september/ (country names)
  //  https://image.mfa.go.th/mfa/0/zE6021nSnu/0303/Bilat_Ordinary.pdf (bilateral agreements)
  //  https://london.thaiembassy.org/en/page/exemp-visa (conditions, visa on arrival)
  //  https://london.thaiembassy.org/en/content/thailand-digital-arrival-card-tdac-required-from-1 (TDAC)
  //  https://doha.thaiembassy.org/en/publicservice/tourist-visa-exemption-visa-on-arrival (updated 16 Sep 2026: lists, VOA, land/sea limit, funds)
  //  https://image.mfa.go.th/mfa/0/TkZZJfspCP/Visa_Exemption_Scheme/PR-eng.pdf (60 / 2 / 3 countries)
  //  https://mfa.go.th/en/content/thcn280124 (China: 30 days, max 90 in 180)
  //  https://moscow.thaiembassy.org/en/content/101305-announcement-no-1-2562-visa-exemption-for-holders-of-russian-passports (Russia: 30 days)
  //  https://washingtondc.thaiembassy.org/en/page/transit-visa (airside under 12 hours: no visa; page from 2023)
  // =====================================================================
  const TH_30 = S("AU AT BH BE BG BT BN CA HR CY CZ DK EE FJ FI FR GE DE GR HU IS ID IN IE IL IT JP JO KW KG LV LI LT LU MT MY MV NL NZ NO OM PH PL PT QA RO SA SG SK SI ZA ES SE CH TW TR UA AE GB US");
  const TH_BILAT = { AR: "90 days", BR: "90 days", CL: "90 days", KR: "90 days", PE: "90 days", CN: "30 days (max 90 in 180)", RU: "30 days", KH: "14 days", MM: "14 days (international airports only)" };
  const TH_BILAT_UNSURE = S("HK KZ LA MO MN TL VN");
  const TH_LAND_EXEMPT = S("MY BN ID SG");
  const TH_15 = S("SC MU");
  const TH_VOA = S("AZ BY RS");
  const TH_EVISA = "https://www.thaievisa.go.th/";
  const TH_TDAC = item("Thailand Digital Arrival Card (TDAC)", "Required for all foreign arrivals. Submit within 3 days before you arrive.", "https://tdac.immigration.go.th/");

  const TH = {
    id: "TH", name: "Thailand", flag: "🇹🇭", verified: "2026-12-24",
    links: [
      ["Thai e-Visa (official)", TH_EVISA],
      ["Visa exemption scheme (MFA)", "https://www.mfa.go.th/en/content/pb-summary-03092026-en"],
      ["Thailand Digital Arrival Card", "https://tdac.immigration.go.th/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      if (nat === "TH") return { status: "citizen", summary: "Travel on your Thai passport." };
      if (p === "study" || p === "work") return {
        status: "permit", summary: p === "study" ? "Study needs a Non-Immigrant education visa, applied for on the Thai e-Visa site through the embassy for where you live." : "Work needs a Non-Immigrant business visa plus a work permit from the Ministry of Labour, arranged with your employer.",
        auth: { name: p === "study" ? "Non-Immigrant visa (education)" : "Non-Immigrant visa (business) + work permit", fee: "Set by the embassy", time: "5 to 10 working days or more", url: TH_EVISA },
        checklist: [item(p === "study" ? "Acceptance letter from a Thai institution" : "Employer documents and job offer", ""), common.passport(passport), common.photo(), TH_TDAC]
      };
      const exemptStay = TH_30.has(nat) ? "30 days" : TH_15.has(nat) ? "15 days" : TH_BILAT[nat];
      if (exemptStay || TH_BILAT_UNSURE.has(nat)) return {
        status: "free", stay: exemptStay || "Set by bilateral agreement: confirm with the Thai embassy",
        summary: p === "business" ? "Visa exemption is for tourism. For business, check whether you need a Non-Immigrant visa." : "No visa needed for tourism. Fill in the digital arrival card before you go.",
        checklist: lightChecklist({ purpose: p, passport, extra: [TH_TDAC, item("Funds if asked", "Officers may ask for 20,000 THB per person or 40,000 THB per family.")] }),
        warn: [...(TH_BILAT_UNSURE.has(nat) ? ["We couldn't confirm the length of stay for your nationality from an official source."] : []), ...((TH_30.has(nat) || TH_15.has(nat)) && !TH_LAND_EXEMPT.has(nat) ? ["Visa-exempt entries over land or sea borders are limited to 2 per calendar year."] : [])],
        notes: TH_30.has(nat) ? ["You can apply for an extension at Thai Immigration before your stay ends. The officer decides."] : []
      };
      if (TH_VOA.has(nat)) return {
        status: "voa", stay: "15 days",
        auth: { name: "Visa on arrival", fee: "2,000 THB (cash)", time: "On arrival", url: "https://london.thaiembassy.org/en/page/exemp-visa" },
        summary: "You can get a 15-day tourist visa on arrival.",
        checklist: lightChecklist({ purpose: p, passport: "Valid at least 6 months, with 2 blank pages.", extra: [common.photo(), item("Funds", "10,000 THB per person or 20,000 THB per family."), item("Onward ticket", "Fully paid, used within 30 days of entry."), TH_TDAC] })
      };
      if (p === "transit") return { status: "check", summary: "A Thai embassy page (2023) says passengers staying airside under 12 hours don't need a visa, but we couldn't confirm it on a current page. To enter Thailand in transit you need a Transit visa (TS, 800 THB).", auth: { name: "Transit visa (TS)", fee: "800 THB", time: "Apply on the e-Visa site", url: TH_EVISA }, checklist: [common.passport(passport), item("Onward ticket", "")] };
      return {
        status: "evisa", stay: "Usually up to 60 days (tourist visa)",
        auth: { name: "Tourist visa (Thai e-Visa)", fee: "Set by the embassy for where you live", time: "5 to 10 working days, sometimes longer", url: TH_EVISA },
        summary: "You need a visa before you travel. Apply online on the official Thai e-Visa site, through the embassy covering where you live.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("Online e-Visa application", "", TH_EVISA), extra: [TH_TDAC] })
      };
    }
  };

  // =====================================================================
  // IRELAND (not Schengen)
  // Sources (checked 2026-11-21, re-checked 2026-12-24):
  //  https://assets.ireland.ie/documents/List_of_Visa_Required_Non_Visa_Required_Nationalities_-_May_2025.pdf
  //  https://www.gov.ie/en/department-of-justice/press-releases/minister-ocallaghan-announces-new-visa-requirements (SZ, LS, NR)
  //  https://www.irishimmigration.ie/at-the-border/transit-including-transfer-visa-advice/ (transit list; NI, KN, LC added June 2026)
  //  https://www.irishimmigration.ie/?p=18751 (Short-Stay Visa Waiver Programme)
  //  https://www.irishimmigration.ie/british-irish-visa-scheme/
  //  https://api.ireland.ie/en/greatbritain/london/services/visas/latest-visa-updates/ (fees)
  //  https://www.irishimmigration.ie/wp-content/uploads/2026/10/Irish-Short-Stay-Visa-Waiver-Programme-October-2026.pdf (waiver list incl. CO, PE; runs to 31 Dec 2026; BIVS only for residents of CN/IN)
  //  https://www.irishimmigration.ie/preclearance-and-entry-visas-fees/ (€60 / €100 / €25; 16 fee-exempt nationalities)
  //  https://www.irishimmigration.ie/wp-content/uploads/2026/02/Policy-Statement-TrustEd-Ireland-and-Immigration-Requirements.pdf (ILEP being replaced by TrustEd Ireland)
  //  https://www.gov.ie/en/department-of-justice-home-affairs-and-migration/press-releases/minister-colm-brophy-announces-removal-of-appeals-for-certain-short-stay-visa-refusals/ (no appeals from 1 Jun 2026)
  // =====================================================================
  const IE_FREE = S("AD AG AR AU BS BB BZ BR BN CA CL CR SV FJ GD GT GY HK IL JP KI KR MO MY MV MX MC NZ PA PY WS SM SC SG SB TW TO TV UA AE US UY VA");
  const IE_WAIVER = S("BA XK ME MK RS TR CO PE BH KW OM QA SA IN ID KZ CN PH TH UZ VN");
  const IE_FEE_EXEMPT = S("BA CI EC ID JM XK KG ME MA MK PE RS LK TN UG ZM");
  const IE_TRANSIT = S("AF AL BO BW CU CD DM ER SZ ET GE GH HN IR IQ LB LS MD NR NI NG KN LC SO ZA LK TT VU ZW");
  const IE_AVATS = "https://www.visas.inis.gov.ie/avats/OnlineHome.aspx";

  const IE = {
    id: "IE", name: "Ireland", flag: "🇮🇪", verified: "2026-12-24",
    links: [
      ["Irish Immigration Service", "https://www.irishimmigration.ie/"],
      ["Online visa application (AVATS)", IE_AVATS],
      ["Short-Stay Visa Waiver Programme", "https://www.irishimmigration.ie/?p=18751"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "IE") return { status: "citizen", summary: "Travel on your Irish passport or passport card." };
      if (nat === "GB") return { status: "free", summary: "British citizens can live, work and study in Ireland under the Common Travel Area.", checklist: [item("Passport or photo ID", "Airlines usually ask for photo ID.")] };
      if (EEA_CH.has(nat)) return { status: "free", summary: "EU/EEA/Swiss citizens can visit, study and work in Ireland without a visa.", checklist: [item("Passport or national ID card", "")] };
      if (p === "study") return { status: "permit", summary: "Courses over 3 months must be on the Interim List of Eligible Programmes (ILEP) or with a TrustEd Ireland authorised provider. You get Stamp 2 permission and register for an IRP card." + (IE_FREE.has(nat) ? " Your nationality doesn't need a visa first." : " You need a study visa first."),
        auth: { name: IE_FREE.has(nat) ? "Stamp 2 (on arrival)" : "Study visa, then Stamp 2", fee: "IRP registration up to €300", time: "Apply for the visa about 3 months ahead", url: "https://www.irishimmigration.ie/coming-to-study-in-ireland/planning-to-study-in-ireland/" },
        checklist: [item("Letter of acceptance (ILEP course)", ""), item("Proof of fees paid and funds", ""), item("Private medical insurance", ""), common.passport(), item("IRP registration", "Within 90 days of arrival.")] };
      if (p === "work") return { status: "permit", summary: "You need an employment permit (e.g. Critical Skills or General) before you start work, then a visa if your nationality needs one.",
        auth: { name: "Employment permit", fee: "Varies by permit", time: "Check DETE processing dates", url: "https://enterprise.gov.ie/en/what-we-do/workplace-and-skills/employment-permits/permit-types/" },
        checklist: [item("Job offer from an Irish employer", ""), item("Employment permit", "From the Department of Enterprise."), common.passport(), item("IRP registration", "If staying over 90 days.")] };
      if (p === "transit") {
        if (IE_TRANSIT.has(nat)) return { status: "visa", auth: { name: "Transit visa", fee: "€25", time: "Apply ahead on AVATS", url: IE_AVATS }, summary: "Your nationality needs an Irish transit visa even to change planes.", checklist: [common.passport(), item("Onward ticket and visa for your destination", "")], warn: ["At Dublin a transit visa only works if both flights use Terminal 2 on the same day between 04:00 and 20:00."] };
        return { status: "free", summary: "No transit visa needed to change planes airside. Leaving the airport follows the normal visitor rules.", checklist: [common.passport(), item("Onward boarding pass", "")] };
      }
      if (IE_FREE.has(nat)) return { status: "free", stay: "Set by the immigration officer at entry", summary: "No visa needed. An immigration officer decides your permission to stay at the border.", checklist: lightChecklist({ purpose: p }), notes: ["Ireland is not in Schengen: Schengen visas and permits don't count."] };
      if (IE_WAIVER.has(nat) && has(ctx, "visa:GB")) return {
        status: "resident", stay: "Up to 90 days, or until your UK permission ends",
        summary: "Under the Short-Stay Visa Waiver Programme you can visit Ireland on your UK short-stay visa, after first entering the UK on it." + (nat === "IN" || nat === "CN" ? " If you live in India or China, a UK visa endorsed BIVS also works under the British Irish Visa Scheme." : ""),
        checklist: lightChecklist({ purpose: p, extra: [item("Valid UK short-stay (C) visa", "UK long-stay visas and BRPs don't qualify."), item("Evidence you entered the UK first", "")] }),
        warn: ["The waiver programme is set to end on 31 December 2026. Confirm on irishimmigration.ie that it has been extended before you book."]
      };
      return {
        status: "visa", stay: "Up to 90 days",
        auth: { name: "Short stay 'C' visa", fee: IE_FEE_EXEMPT.has(nat) ? "No fee for your nationality" : "€60 single / €100 multiple", time: "Apply up to 3 months ahead", url: IE_AVATS },
        summary: "You need an Irish visa. Apply online on AVATS, then send your documents to the visa office or embassy." + (IE_WAIVER.has(nat) ? " If you hold a UK short-stay visa, add it above: you may not need an Irish visa." : ""),
        checklist: visitorChecklist({ purpose: p, form: item("AVATS online application", "", IE_AVATS) }),
        notes: ["A Schengen visa or a UK residence permit does not let you enter Ireland.", "Short-stay visa refusals can no longer be appealed (since 1 June 2026). You would need to reapply."]
      };
    }
  };

  // =====================================================================
  // NEW ZEALAND
  // Sources (checked 2026-11-21, re-checked 2026-12-24):
  //  https://www.immigration.govt.nz/visit/what-you-need-to-visit-new-zealand/visa-waiver-countries-and-territories/
  //  https://www.immigration.govt.nz/visas/new-zealand-electronic-travel-authority-nzeta/
  //  https://www.immigration.govt.nz/visit/what-you-need-to-visit-new-zealand/nzeta-application-guide-for-citizens-of-china (NZD 17/23, IVL NZD 100)
  //  https://www.immigration.govt.nz/opsmanual/34911.htm (transit visa waiver list)
  //  https://www.immigration.govt.nz/visas/transit-visa/
  //  https://www.immigration.govt.nz/visit/transiting-through-new-zealand/transit-visa-waiver-countries-and-territories/ (26 entries incl. Vanuatu and Bermuda; BM not in countries.js)
  //  https://www.immigration.govt.nz/visit/what-you-need-to-visit-new-zealand/chinese-and-pacific-island-visitors-travelling-from-australia/ (still valid "until further notice", Oct 2026)
  //  https://www.immigration.govt.nz/assets/inz/documents/forms-and-guides/Fees-Guide-INZ-1028.pdf (transit visa NZD 235, Pacific NZD 195; Pacific citizens exempt from IVL)
  //  https://www.travellerdeclaration.govt.nz/ (everyone, NZ citizens included; from 24 hours before)
  // =====================================================================
  const NZ_WAIVER = S("AD AR AT BH BE BR BN BG CA CL HR CY CZ DK EE FI FR DE GR HK HU IS IE IL IT JP KR LV LI LT LU MO MY MT MU MX MC NL NO OM PL PT QA RO SM SA SC SG SK SI ES SE CH TW AE US UY VA GB");
  const NZ_TRANSIT_WAIVER = S("BS BO CO CR EC FM FJ ID KI NR PW PA PG PY CN PE PH MH WS SB TH TO TV VU VE");
  const NZ_PIF = S("FJ KI MH FM NR PW PG WS SB TO TV VU");
  const NZ_ETA = "https://nzeta.immigration.govt.nz/";
  const NZ_TD = item("NZ Traveller Declaration", "Submit online from 24 hours before your journey.", "https://www.travellerdeclaration.govt.nz/");

  const NZ = {
    id: "NZ", name: "New Zealand", flag: "🇳🇿", verified: "2026-12-24",
    links: [
      ["Visa waiver countries", "https://www.immigration.govt.nz/visit/what-you-need-to-visit-new-zealand/visa-waiver-countries-and-territories/"],
      ["Official NZeTA application", NZ_ETA],
      ["Visiting New Zealand", "https://www.immigration.govt.nz/visit/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 3 months after you plan to leave.";
      const eta = { name: "NZeTA + visitor levy", fee: "NZD 17 (app) or 23 (web) + NZD 100 IVL", time: "Allow 72 hours", url: NZ_ETA };
      const etaItem = (levy) => item("Approved NZeTA", levy === false ? "Valid 2 years. You don't pay the visitor levy." : "Valid 2 years. The NZD 100 International Visitor Levy is paid with it.", NZ_ETA);
      if (nat === "NZ") return { status: "citizen", summary: "Travel on your New Zealand passport.", checklist: [NZ_TD] };
      if (nat === "AU") return { status: "free", summary: "Australian citizens don't need a visa or NZeTA, and can live, study and work in New Zealand.", checklist: [common.passport("Valid Australian passport."), NZ_TD] };
      if (has(ctx, "pr:NZ")) return { status: "resident", summary: "Return on your New Zealand resident visa.", checklist: [item("Resident visa with travel conditions", ""), common.passport()] };
      if (p === "study") return { status: "permit", summary: "Courses longer than 3 months need a Fee Paying Student Visa.", auth: { name: "Fee Paying Student Visa", fee: "See INZ fees", time: "Varies", url: "https://immigration.govt.nz/visas/fee-paying-student-visa" }, checklist: [item("Offer of place", "From an approved education provider."), item("Proof of funds and fees", ""), item("Health and character checks", "If required."), common.passport(passport)] };
      if (p === "work") return { status: "permit", summary: "Work needs a work visa, most often the Accredited Employer Work Visa. Working holiday visas exist for eligible countries.", auth: { name: "Accredited Employer Work Visa", fee: "See INZ fees", time: "Varies", url: "https://www.immigration.govt.nz/visas/accredited-employer-work-visa/" }, checklist: [item("Job offer from an accredited employer", ""), item("Qualifications and experience", ""), item("Health and character checks", ""), common.passport(passport)] };
      if (p === "transit") {
        if (NZ_WAIVER.has(nat) || NZ_TRANSIT_WAIVER.has(nat) || has(ctx, "pr:AU")) return { status: "eta", auth: { name: "NZeTA (transit)", fee: "NZD 17 or 23 (no levy for Auckland transit)", time: "Allow 72 hours", url: NZ_ETA }, summary: "You need an NZeTA to transit. Transit is only possible at Auckland Airport, airside, for under 24 hours.", checklist: [common.passport(passport), etaItem(false), item("Onward ticket", "Within 24 hours.")] };
        return { status: "visa", auth: { name: "Transit visa", fee: NZ_PIF.has(nat) ? "NZD 195" : "NZD 235", time: "Most decided within 3 days", url: "https://www.immigration.govt.nz/visas/transit-visa/" }, summary: "You need a Transit visa, unless you are travelling to or from Australia on a valid Australian visa (then an NZeTA is enough).", checklist: [common.passport(passport), item("Onward ticket", "Within 24 hours, via Auckland.")] };
      }
      if (nat === "KW") return { status: "visa", auth: { name: "Visitor visa", fee: "See INZ fees", time: "Varies", url: "https://www.immigration.govt.nz/visit/" }, summary: "Visa waiver travel for Kuwaiti citizens is suspended. You need a visitor visa.", checklist: visitorChecklist({ purpose: p, passport }) };
      if (NZ_WAIVER.has(nat)) return {
        status: "eta", stay: nat === "GB" ? "Up to 6 months" : "Up to 3 months (max 6 months in 12)",
        auth: eta, summary: "Visa free, but you need an NZeTA before you travel.",
        checklist: lightChecklist({ purpose: p, passport, auth: etaItem(), extra: [NZ_TD] }),
        notes: ["Only use the official NZeTA app or nzeta.immigration.govt.nz."]
      };
      if (has(ctx, "pr:AU")) return { status: "eta", stay: "Up to 3 months", auth: { ...eta, name: "NZeTA (no levy)" }, summary: "As an Australian permanent resident you can use an NZeTA instead of a visa, and you don't pay the visitor levy.", checklist: lightChecklist({ purpose: p, passport, auth: etaItem(false), extra: [NZ_TD] }) };
      if ((nat === "CN" || NZ_PIF.has(nat)) && has(ctx, "visa:AU")) return { status: "eta", stay: "Up to 3 months", auth: NZ_PIF.has(nat) ? { ...eta, name: "NZeTA (no levy)", fee: "NZD 17 (app) or 23 (web)" } : eta, summary: "You can use an NZeTA if you travel directly from Australia on an eligible Australian visa." + (NZ_PIF.has(nat) ? " Pacific citizens don't pay the visitor levy." : ""), checklist: lightChecklist({ purpose: p, passport, auth: etaItem(NZ_PIF.has(nat) ? false : undefined), extra: [NZ_TD] }), warn: ["Only transiting through Australia does not qualify."] };
      return {
        status: "visa", stay: "Up to 9 months",
        auth: { name: "Visitor visa", fee: "See INZ fees", time: "Varies; apply early", url: "https://www.immigration.govt.nz/visit/" },
        summary: "You need a visitor visa, applied for online with Immigration New Zealand.",
        checklist: visitorChecklist({ purpose: p, passport, photo: false, extra: [NZ_TD] })
      };
    }
  };

  // =====================================================================
  // TÜRKIYE
  // Sources (checked 2026-11-21, re-checked 2026-12-25):
  //  https://www.mfa.gov.tr/visa-information-for-foreigners.en.mfa (per-country table, ordinary passports)
  //  https://mfa.gov.tr/general-information-about-turkish-visas.en.mfa (passport validity, work/study)
  //  https://mfa.gov.tr/frequently-asked-questions.en.mfa (airside transit)
  //  e-Visa portal: https://www.evisa.gov.tr/ (fees could not be read)
  // 2026-12-25: MFA table says Montenegro ordinary passports need a visa as of 7 Dec 2026
  //  (Presidential Decision 12026, Official Gazette 27 Nov 2026), so ME moved out of TR_90.
  // =====================================================================
  const TR_90 = S("AL AD AR AU AT AZ BH BE BZ BO BA BR BG CA CL CN CO HR CZ DK EC SV EE FI FR GE DE GR GT HN HK HU IS IR IE IL IT JP JO KZ XK KW KG LV LB LI LT LU MY MT MD MC MA NL NZ NI MK NO OM PA PY PE PL PT QA RO SM SA RS SC SG SK SI KR ES SE CH TT TN UA AE GB UY US UZ VA VE");
  const TR_SHORT = { RU: "60 days", BY: "30 days (max 90 a year)", BN: "30 days", CR: "30 days", ID: "30 days (90 in 180)", MO: "30 days", MN: "30 days", TH: "30 days" };
  const TR_EVISA = { AG: "3 months", BS: "3 months", BB: "3 months", DO: "3 months", GD: "3 months", JM: "3 months", LC: "3 months", VC: "3 months", MV: "3 months", MU: "1 month", FJ: "1 month", MX: "30 days", VN: "30 days", TL: "30 days", SR: "30 days", AM: "As shown on the e-Visa", NA: "As shown on the e-Visa", CY: "As shown on the e-Visa" };
  const TR_COND = S("AF BD BT CV GQ IN NP PK PS SN LK SB VU YE");
  const TR_AGE = { DZ: "under 15 or over 50", IQ: "under 15 or over 50", LY: "under 16 or over 45", EG: "under 15 or over 45 (e-Visa)" };
  const TR_EV = "https://www.evisa.gov.tr/";

  const TR = {
    id: "TR", name: "Türkiye", flag: "🇹🇷", verified: "2026-12-25",
    links: [
      ["Visa information for foreigners (MFA)", "https://www.mfa.gov.tr/visa-information-for-foreigners.en.mfa"],
      ["Official e-Visa application", TR_EV],
      ["General visa information (MFA)", "https://mfa.gov.tr/general-information-about-turkish-visas.en.mfa"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 60 days beyond your stay (6 months advised).";
      if (nat === "TR") return { status: "citizen", summary: "Travel on your Turkish passport or ID card." };
      if (p === "study" || p === "work") return {
        status: "permit", summary: p === "work" ? "Apply for a work visa at a Turkish mission. Your employer applies to the Ministry of Labour for your work permit." : "You need a student visa from a Turkish mission, then a student residence permit after arrival.",
        auth: { name: p === "work" ? "Work visa + work permit" : "Student visa", fee: "Set by the mission", time: "Work permits: about 30 days", url: "https://mfa.gov.tr/general-information-about-turkish-visas.en.mfa" },
        checklist: [item(p === "work" ? "Employer letter / contract" : "Admission letter", ""), item("Health insurance", "Required for all visa applicants."), common.passport(passport), common.photo(), item("Residence permit", "For stays over 90 days, from the migration directorate.")]
      };
      if (p === "transit") return { status: "free", summary: "No visa needed if you stay in the airport transit area. Leaving the airport needs a visa or visa exemption.", checklist: [common.passport(passport), item("Onward boarding pass", "")] };
      if (TR_90.has(nat) || TR_SHORT[nat]) return {
        status: "free", stay: TR_SHORT[nat] || "90 days in any 180",
        summary: "No visa needed for short visits.",
        checklist: lightChecklist({ purpose: p, passport }),
        warn: nat === "GB" ? ["Only full British citizen passports. BN(O) and other British passports need a visa."] : nat === "HK" ? ["HKSAR passport only."] : []
      };
      if (TR_AGE[nat]) return { status: "check", summary: `Visa-free entry depends on your age: only travellers ${TR_AGE[nat]} are exempt. Others need a visa, or a conditional e-Visa if they hold a valid Schengen, US, UK or Irish visa or residence permit.`, checklist: [common.passport(passport)] };
      if (TR_EVISA[nat]) return {
        status: "evisa", stay: TR_EVISA[nat],
        auth: { name: "Türkiye e-Visa", fee: "Shown on evisa.gov.tr", time: "Apply before travel", url: TR_EV },
        summary: "Apply for an e-Visa online for tourism or business.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved e-Visa", "Print or save it.", TR_EV) }),
        notes: ["Only use evisa.gov.tr."]
      };
      if (nat === "ME") return { ...trVisa(p, passport), warn: ["Since 7 December 2026 Montenegrin ordinary passport holders need a visa for Türkiye. Official passports stay exempt."] };
      if (TR_COND.has(nat)) {
        if (has(ctx, "visa:US", "visa:GB", "visa:SCHENGEN", "pr:US", "pr:GB", "pr:EU")) return {
          status: "evisa", stay: "Up to 30 days, single entry",
          auth: { name: "Conditional e-Visa", fee: "Shown on evisa.gov.tr", time: "Apply before travel", url: TR_EV },
          summary: "You can get a conditional e-Visa because you hold a valid Schengen, US, UK or Irish visa or residence permit.",
          checklist: lightChecklist({ purpose: p, passport, auth: item("Approved e-Visa", "", TR_EV), extra: [item("Your valid supporting visa or residence permit", "")] }),
          warn: ["Extra conditions apply (e.g. hotel booking and funds). Check evisa.gov.tr."]
        };
        return { ...trVisa(p, passport), notes: ["With a valid Schengen, US, UK or Irish visa or residence permit you could use a conditional e-Visa instead."] };
      }
      if (nat === "PH" || nat === "TW") return { status: "check", summary: "Your nationality is listed for an e-Visa, but we couldn't confirm whether it needs a supporting Schengen, US, UK or Irish visa. Check evisa.gov.tr.", checklist: [common.passport(passport)], links: [["Türkiye e-Visa", TR_EV]] };
      return trVisa(p, passport);
    }
  };
  function trVisa(p, passport) {
    return {
      status: "visa", stay: "As shown on the visa",
      auth: { name: "Visa from a Turkish mission", fee: "Set by the mission", time: "Apply at least 1 month ahead", url: "https://www.mfa.gov.tr/visa-information-for-foreigners.en.mfa" },
      summary: "You need a visa from a Turkish embassy or consulate before you travel.",
      checklist: visitorChecklist({ purpose: p, passport, form: item("Visa pre-application", "Online, then submit at the mission.", "https://www.visa.gov.tr/"), insurance: "Health insurance is required for visa applicants." })
    };
  }

  // =====================================================================
  // SINGAPORE
  // Sources (checked 2026-11-21, re-checked 2026-12-25):
  //  https://www.ica.gov.sg/information-and-e-services/entry-and-departure/entering-singapore/visa-guidelines (visa list unchanged)
  //  https://www.ica.gov.sg/enter-transit-depart/entering-singapore/visa_requirements (visa-required travel documents)
  //  https://www.ica.gov.sg/enter-transit-depart/entering-singapore/visa_requirements/prc-travel-document (e-Visa S$30, 3 working days)
  //  https://www.ica.gov.sg/enter-depart/entry_requirements/visa-free-transit-facility (VFTF, 96 hours)
  //  https://www.ica.gov.sg/enter-transit-depart/entering-singapore/sg-arrival-card
  //  https://www.mom.gov.sg/passes-and-permits
  // =====================================================================
  const SG_VISA = S("AF DZ AM AZ BD BY KP EG GE IN IR IQ JO KZ XK KG LB LY ML MD MA NG PK RU SO SS SD SY TJ TN TM UA UZ YE PS");
  const SG_VFTF_A = S("AM AZ BY KZ KG MD RU TJ UZ GE TM UA");
  const SG_SGAC = item("SG Arrival Card", "Free. Submit within 3 days before arrival.", "https://www.ica.gov.sg/enter-transit-depart/entering-singapore/sg-arrival-card");

  const SG = {
    id: "SG", name: "Singapore", flag: "🇸🇬", verified: "2026-12-25",
    links: [
      ["Visa requirements (ICA)", "https://www.ica.gov.sg/enter-transit-depart/entering-singapore/visa_requirements"],
      ["SG Arrival Card", "https://www.ica.gov.sg/enter-transit-depart/entering-singapore/sg-arrival-card"],
      ["Work passes (MOM)", "https://www.mom.gov.sg/passes-and-permits"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      if (nat === "SG") return { status: "citizen", summary: "Travel on your Singapore passport." };
      if (has(ctx, "pr:SG")) return { status: "resident", summary: "Return on your Singapore PR or pass.", checklist: [item("Re-Entry Permit or valid pass", ""), common.passport(), SG_SGAC] };
      if (p === "study") return { status: "permit", summary: "Full-time study needs a Student's Pass from ICA, applied for after your school accepts you.", auth: { name: "Student's Pass", fee: "See ICA", time: "Apply through your school", url: "https://www.ica.gov.sg/reside/STP" }, checklist: [item("Acceptance from your school", ""), common.passport(passport), common.photo()] };
      if (p === "work") return { status: "permit", summary: "Your employer applies to the Ministry of Manpower: usually an Employment Pass (from S$5,600 a month, plus COMPASS) or an S Pass (from S$3,300).", auth: { name: "Employment Pass or S Pass", fee: "See MOM", time: "Employer applies", url: "https://www.mom.gov.sg/passes-and-permits" }, checklist: [item("Job offer from a Singapore employer", ""), item("Qualifications", ""), common.passport(passport)] };
      const vftf = p === "transit" && (SG_VFTF_A.has(nat) || (nat === "IN" && has(ctx, "visa:AU", "visa:CA", "visa:JP", "visa:NZ", "visa:GB", "visa:US", "pr:AU", "pr:CA", "pr:JP", "pr:NZ", "pr:GB", "pr:US")));
      if (vftf) return { status: "free", stay: "Up to 96 hours", summary: "You can use the Visa Free Transit Facility for up to 96 hours when travelling to or from a third country.", checklist: [common.passport(passport), item("Onward ticket", "Leaving within 96 hours."), ...(nat === "IN" ? [item("Valid visa or long-term pass", "From Australia, Canada, Germany, Japan, New Zealand, Switzerland, the UK or the US, valid at least 1 month.")] : []), SG_SGAC] };
      if (!SG_VISA.has(nat)) return { status: "free", stay: "Set by the officer at entry (shown on your e-Pass)", summary: p === "transit" ? "No visa needed." : "No visa needed. Submit the free SG Arrival Card before you arrive.", checklist: lightChecklist({ purpose: p, passport, extra: [SG_SGAC] }) };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm airside transit rules for visa-required nationalities. Check with ICA or your airline.", checklist: [common.passport(passport)] };
      return {
        status: "visa", stay: "Set by the officer at entry",
        auth: { name: "Singapore visa (e-Visa)", fee: "S$30", time: "Usually up to 3 working days", url: "https://eservices.ica.gov.sg/esvclandingpage/save" },
        summary: "You need a visa. A local contact in Singapore applies for you online, or you apply through a Singapore mission or its authorised agent. Apply within 30 days before you travel.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("Form 14A", "With a photo taken in the last 3 months."), extra: [SG_SGAC] }),
        ...(nat === "IN" ? { notes: ["Transiting? With a US, UK, Canada, Australia, NZ, Japan, Germany or Switzerland visa you may use the 96-hour Visa Free Transit Facility."] } : {})
      };
    }
  };

  // =====================================================================
  // SOUTH KOREA
  // Sources (checked 2026-11-21):
  //  https://overseas.mofa.go.kr/om-en/wpge/m_11051/contents.do (visa waiver agreements and unilateral visa-free list)
  //  https://www.mofa.go.kr/ca-en/wpge/m_5236/contents.do (Canada 6 months; third-country transit visa-free entry)
  //  https://overseas.mofa.go.kr/ie-en/brd/m_23773/view.do?seq=761699 (K-ETA fee, validity)
  //  https://overseas.mofa.go.kr/us-en/brd/m_4500/view.do?seq=761106 (K-ETA exemption extended to 31 Dec 2026)
  //  https://www.moj.go.kr/bbs/immigration_eng/229/592278/artclView.do (e-Arrival card)
  //  https://www.mofa.go.kr/ca-en/brd/m_5231/view.do?seq=761822 (2026-11-24: K-ETA exemption extended to 31 Dec 2027, same countries)
  // Re-check 2026-12-25 was partial (stay lists not re-read).
  // Re-checked 2026-12-26: https://overseas.mofa.go.kr/nz-auckland-en/wpge/m_2638/contents.do (MOFA visa-free tables; undated stored copy)
  //  matches KR_90 / KR_30 / KR_STAY for ordinary passports (Canada 6 months, Portugal 60, Lesotho 60, Tunisia 30).
  //  That page also lists Yemen 30 days in the visa-free table; not added (unconfirmed for ordinary passports, owner to review).
  //  Russia and Kazakhstan ordinary-passport stays are not on that page; kept as before.
  // =====================================================================
  const KR_90 = S("MY NZ SG TH AG BS BB BR CL CO DM CR DO SV GD GT HT JM MX NI PA PE KN LC VC SR TT VE UY AT BE CZ FR DE GR HU LI LT LV LU MT NL PL SK ES CH DK EE FI IS NO SE BG IE RO TR GB IL LR MA IT HK JP MO TW EC US HR RS SI AU");
  const KR_STAY = { CA: "Up to 6 months", PT: "60 days", RU: "60 days per visit (90 in 180)", LS: "60 days", TN: "30 days", KZ: "Confirm with the embassy (30 or 90 days)" };
  const KR_30 = S("BN AR GY HN PY AL AD BA CY MC ME SM VA FJ KI MH FM NR PW WS SB TO TV BH EG KW MU OM QA SA SC ZA SZ AE");
  const KR_ETA_EXEMPT = S("AU AT BE CA DK FI FR DE HK IT JP MO NL NZ NO PL SG ES SE TW GB US");
  const KR_TRANSIT_EXCLUDED = S("SY SD IR CU XK PS AF IQ NG GH YE GM SN BD KG PK SO UZ NP CM LK MM EG");
  const KR_ETA = "https://www.k-eta.go.kr/";

  const KR = {
    id: "KR", name: "South Korea", flag: "🇰🇷", verified: "2026-12-26",
    links: [
      ["Official K-ETA", KR_ETA],
      ["Korea Visa Portal", "https://www.visa.go.kr/"],
      ["e-Arrival card", "https://www.e-arrivalcard.go.kr/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "KR") return { status: "citizen", summary: "Travel on your Korean passport." };
      if (has(ctx, "pr:KR")) return { status: "resident", summary: "Return on your Korean residence card (ARC).", checklist: [item("Residence card", "Valid, with re-entry rights."), common.passport()] };
      if (p === "study") return { status: "permit", summary: "Degree study needs a D-2 student visa (language courses: D-4). Stays over 90 days need an Alien Registration Card.", auth: { name: "D-2 student visa", fee: "Varies by nationality (US$30 to 130 single entry)", time: "Apply at a Korean mission", url: "https://www.visa.go.kr/" }, checklist: [item("Certificate of Admission", "From your Korean university."), item("Proof of funds", ""), common.passport("Valid more than 6 months."), common.photo()] };
      if (p === "work") return { status: "permit", summary: "Work needs a work visa sponsored by your employer, such as E-7 (professionals) or E-2 (language teachers, with a Visa Issuance Confirmation Number).", auth: { name: "Work visa (E-7, E-2 etc.)", fee: "Varies by nationality", time: "Employer usually starts the process", url: "https://www.visa.go.kr/" }, checklist: [item("Employment contract", ""), item("Visa Issuance Confirmation Number", "If your employer obtains one."), item("Degree certificates", ""), common.passport("Valid more than 6 months."), common.photo()] };
      if (has(ctx, "visa:KR")) return { status: "resident", summary: "Use your valid Korean visa.", checklist: [item("Valid Korean visa", "")] };
      const stay = KR_STAY[nat] || (KR_90.has(nat) ? "90 days" : KR_30.has(nat) ? "30 days" : null);
      if (stay) {
        if (KR_ETA_EXEMPT.has(nat)) return {
          status: "free", stay, summary: "No visa needed, and your nationality is temporarily exempt from K-ETA. Fill in the e-Arrival card before you land.",
          checklist: lightChecklist({ purpose: p, extra: [item("e-Arrival card", "Up to 3 days before arrival.", "https://www.e-arrivalcard.go.kr/")] }),
          warn: ["The K-ETA exemption runs until 31 December 2027. Trips from 2028 may need a K-ETA: check k-eta.go.kr."],
          notes: ["You can still apply for a K-ETA (KRW 10,000) to skip the arrival card."]
        };
        return {
          status: "eta", stay,
          auth: { name: "K-ETA", fee: "KRW 10,000", time: "Usually within 72 hours", url: KR_ETA },
          summary: p === "transit" ? "Transfer passengers staying airside don't need a K-ETA. To enter Korea you need one." : "Visa free, but you need a K-ETA before boarding.",
          checklist: lightChecklist({ purpose: p, auth: item("Approved K-ETA", "Valid 3 years. Children 17 and under and adults 65+ are exempt.", KR_ETA) }),
          notes: ["Only use k-eta.go.kr or the official app. Unofficial sites charge far more."]
        };
      }
      if (p === "transit") {
        const third = !KR_TRANSIT_EXCLUDED.has(nat) && has(ctx, "visa:US", "visa:CA", "visa:AU", "visa:NZ", "visa:SCHENGEN", "pr:US", "pr:CA", "pr:AU", "pr:NZ", "pr:EU");
        if (third) return { status: "free", stay: "Up to 30 days", summary: "You can enter Korea visa-free for up to 30 days when travelling to or from the country that issued your US, Canada, Australia, NZ or European visa or residence.", checklist: [common.passport(), item("Onward ticket", "Leaving within 30 days."), item("Your valid visa or residence permit", "European visas must be stickers in the passport.")], warn: ["Round trips from your home country via Korea don't qualify."] };
        return { status: "check", summary: "Airside transfer usually needs no visa, but we couldn't confirm it for your nationality. Leaving the airport needs a visa.", checklist: [common.passport()] };
      }
      return {
        status: "visa",
        auth: { name: "Short-term visit visa (C-3)", fee: "Varies by nationality", time: "Apply at a Korean mission or visa centre", url: "https://www.visa.go.kr/" },
        summary: "You need a visa before you travel." + (!KR_TRANSIT_EXCLUDED.has(nat) ? " If you're travelling via Korea to or from the US, Canada, Australia, NZ or Europe with a visa from there, you may enter for 30 days without one." : ""),
        checklist: visitorChecklist({ purpose: p, passport: "Valid more than 6 months.", form: item("Visa application form", "", "https://www.visa.go.kr/") })
      };
    }
  };

  // =====================================================================
  // CHINA (mainland)
  // Sources (checked 2026-11-21, re-checked 2026-12-25):
  //  https://is.china-embassy.gov.cn/eng/lsfw/fwxx/202612/t20261204_12073576.htm (49 countries incl. Russia, extended to 31 Dec 2028)
  //  https://english.www.gov.cn/news/202612/01/content_WS6b0e995bc6d00ca5f9a0eaf2.html (announced 1 Dec 2026)
  //  https://en.nia.gov.cn/n147418/n147463/c183412/content.html (240-hour list, 57 countries, unchanged)
  //  Brunei is not in the 49-country notice; the US embassy FAQ (Feb 2026) gives Brunei "no expire date".
  //  https://en.nia.gov.cn/n147418/n147463/c183390/content.html (unilateral 30-day visa-free list)
  //  https://www.fmprc.gov.cn/eng/xw/fyrbt/fyrbt/202602/t20260215_11860467.html (policy until 31 Dec 2026)
  //  https://cs.mfa.gov.cn/lh/lhqz_149493/list/202607/t20260713_11981384.html (mutual visa exemption agreements)
  //  https://en.nia.gov.cn/n147418/n147463/c183412/content.html (240-hour visa-free transit, 24-hour direct transit)
  //  https://chicago.china-consulate.gov.cn/eng/zytz_0/202512/t20251204_11767048.htm (online arrival card)
  //  https://en.nia.gov.cn/n147423/n147478/n147715/c158241/content.html (accommodation registration)
  // =====================================================================
  const CN_UNILATERAL = S("AD AT BE BG HR CY DK EE FI FR DE GR HU IS IE IT LV LI LU MT MC ME NL MK NO PL PT RO SK SI ES SE CH GB AU NZ BH JP KW OM KR SA AR BR CA CL PE UY RU");
  const CN_MUTUAL = S("AL AG AM AZ BS BB BY BA DM FJ GE GD KZ MY MV MU QA SM RS SC SG SB SR TH TO AE UZ WS");
  const CN_240 = S("AL AT BY BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LT LU MT MC ME NL MK NO PL PT RO RU RS SK SI ES SE CH UA GB US CA AR BR CL MX AU NZ BN ID JP KG QA SG KR AE VN");
  const CN_ARRIVAL = item("Online arrival card", "Fill in online, in the NIA 12367 app, or on paper at the border.", "https://s.nia.gov.cn/ArrivalCardFillingPC/");
  const CN_REG = item("Accommodation registration", "Hotels do it for you. Elsewhere, register at the local police station within 24 hours.");

  const CN = {
    id: "CN", name: "China", flag: "🇨🇳", verified: "2026-12-25",
    links: [
      ["Visa-free policies (NIA)", "https://en.nia.gov.cn/n147418/n147463/c183390/content.html"],
      ["240-hour visa-free transit (NIA)", "https://en.nia.gov.cn/n147418/n147463/c183412/content.html"],
      ["China Online Visa Application", "http://consular.mfa.gov.cn/VISA/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid more than 6 months, with blank visa pages.";
      if (nat === "CN") return { status: "citizen", summary: "Travel on your Chinese passport." };
      if (nat === "HK" || nat === "MO" || nat === "TW") return { status: "check", summary: "Residents of Hong Kong, Macao and Taiwan travel to the mainland on special permits, not visas. We haven't verified these rules yet.", checklist: [] };
      if (p === "study" || p === "work") return {
        status: "permit", summary: p === "study" ? "Study over 180 days needs an X1 visa (up to 180 days: X2), with a JW201/JW202 form and admission letter." : "Work needs a Z visa, with a Notice of Work Permit arranged by your employer.",
        auth: { name: p === "study" ? "X1 / X2 student visa" : "Z work visa", fee: "Set by the consulate", time: "Apply through the online system, then visit the consulate", url: "http://consular.mfa.gov.cn/VISA/" },
        checklist: [item(p === "study" ? "JW201 or JW202 form + admission letter" : "Notice of Work Permit", ""), common.passport(passport), common.photo(), CN_ARRIVAL]
      };
      if (p === "transit" && CN_240.has(nat)) return { status: "free", stay: "Up to 240 hours (10 days)", summary: "You can use 240-hour visa-free transit when travelling to a third country through an eligible port.", checklist: [common.passport(passport), item("Confirmed onward ticket to a third country", "Within 240 hours."), CN_ARRIVAL, CN_REG], warn: ["Stay within the permitted provinces. Visa-free transit can't be used for work, study or journalism."] };
      if (p === "transit") return { status: "free", summary: "You can transit without a visa for up to 24 hours if you stay in the airport's restricted area. Leaving the airport needs a visa.", checklist: [common.passport(passport), item("Confirmed onward ticket", "Within 24 hours.")] };
      if (nat === "EC") return { status: "check", summary: "Ecuador has a mutual visa exemption agreement, but the official list carries a caveat for it. Check with the Chinese embassy.", checklist: [common.passport(passport)] };
      if (CN_UNILATERAL.has(nat) || CN_MUTUAL.has(nat) || nat === "BN") return {
        status: "free", stay: "Up to 30 days",
        summary: "No visa needed for tourism, business, visiting family or friends, or exchanges.",
        checklist: lightChecklist({ purpose: p, passport, extra: [CN_ARRIVAL, CN_REG] }),
        warn: CN_UNILATERAL.has(nat) ? ["This visa-free policy runs until 31 December 2028."] : []
      };
      return {
        status: "visa",
        auth: { name: p === "business" ? "M business visa" : "L tourist visa", fee: "Set by the consulate", time: "About 4 working days after submission", url: "http://consular.mfa.gov.cn/VISA/" },
        summary: "You need a visa. Fill in the form on the China Online Visa Application system, then submit your passport in person at the consulate or visa centre." + (CN_240.has(nat) ? " If you're passing through to a third country, 240-hour visa-free transit may apply." : ""),
        checklist: visitorChecklist({ purpose: p, passport, form: item("Online visa application (COVA)", "", "http://consular.mfa.gov.cn/VISA/"), extra: [CN_ARRIVAL, CN_REG] }),
        notes: ["China has no eVisa: the online system only replaces the paper form."]
      };
    }
  };

  // =====================================================================
  // SAUDI ARABIA
  // Sources (checked 2026-11-21, re-checked 2026-12-25):
  //  https://visa.visitsaudi.com/ (72 eligible countries; added MX, BA, RS, MK; GY and XK also listed)
  //  https://mt.gov.sa/en/tourist-visa (Package Visa pilot: JO, EG, IN, BD, ID, MX, PK via approved agencies)
  //  https://visa.visitsaudi.com (eVisa eligible countries)
  //  https://cdn.mt.gov.sa/mtportal/mt-fe-production/content/policies-regulations/documents/tourism-regulations/Tourist-Visa-Regulations-En-V012.pdf
  //  https://my.gov.sa/en/content/tourism (visa on arrival; US/UK/Schengen visa holders; transit visa)
  //  https://www.spa.gov.sa/en/65dafa3c62v (US/UK permanent residents, EU residents)
  //  https://www.mofa.gov.sa/en/eservices (work and study visas)
  // GCC citizen entry could not be confirmed on an official page, so GCC citizens return "check".
  // =====================================================================
  const SA_EVISA_LIST = S("MX GY XK BA RS MK BS BB CA GD PA KN US AL AD AT BE BG HR CY CZ DK EE FI FR GE DE GR NL HU IS IE IT LV LI LT LU MT MC ME NO PL PT RO RU SM SK SI ES SE CH UA GB AZ BN CN HK MO JP KZ KG MY MV SG KR TJ TH TR UZ MU SC ZA AU NZ");
  const SA_EV = "https://visa.visitsaudi.com/";
  const SA_PACKAGE = S("JO EG IN BD ID PK");

  const SA = {
    id: "SA", name: "Saudi Arabia", flag: "🇸🇦", verified: "2026-12-25",
    links: [
      ["Saudi tourist eVisa (official)", SA_EV],
      ["Visas and tourism (my.gov.sa)", "https://my.gov.sa/en/content/tourism"],
      ["MOFA e-services", "https://www.mofa.gov.sa/en/eservices"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      if (nat === "SA") return { status: "citizen", summary: "Travel on your Saudi passport or ID." };
      if (GCC.has(nat)) return { status: "check", summary: "GCC citizens normally travel to Saudi Arabia without a visa, but we couldn't confirm the current rule on an official page.", checklist: [item("Passport or GCC national ID", "")] };
      if (p === "study" || p === "work") return {
        status: "permit", summary: p === "work" ? "Your Saudi employer requests a work visa through MOFA, then you apply through a Saudi mission (Enjaz)." : "Your Saudi school or university requests a study visa through MOFA. The tourist eVisa can't be used for study.",
        auth: { name: p === "work" ? "Work visa" : "Study visa", fee: "Varies", time: "Employer or school starts the process", url: "https://www.mofa.gov.sa/en/eservices" },
        checklist: [item(p === "work" ? "Employment contract and visa authorisation" : "Admission and visa request from your school", ""), item("Medical examination", "If required."), common.passport(passport), common.photo()]
      };
      const eligibleBy = SA_EVISA_LIST.has(nat) ? "nat" : has(ctx, "pr:US", "pr:GB", "pr:EU") ? "pr" : has(ctx, "visa:US", "visa:GB", "visa:SCHENGEN") ? "visa" : has(ctx, "pr:AE") ? "gcc" : null;
      if (eligibleBy) return {
        status: "evisa", stay: "Up to 90 days (1-year multiple-entry visa)",
        auth: { name: "Tourist eVisa", fee: "SAR 300 + mandatory medical insurance", time: "Apply online before travel", url: SA_EV },
        summary: (eligibleBy === "nat" ? "Your nationality can get a tourist eVisa online, or the same visa on arrival." : eligibleBy === "pr" ? "As a US/UK permanent resident or EU resident you can apply for the tourist eVisa." : eligibleBy === "visa" ? "Because you hold a valid US, UK or Schengen visa, you can get the tourist visa online or on arrival." : "GCC residents can apply for the tourist eVisa, subject to conditions.") + (p === "transit" ? " A transit visa through MOFA is also available." : ""),
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "Includes mandatory medical insurance.", SA_EV), extra: eligibleBy === "visa" ? [item("Your US, UK or Schengen visa", "Tourist or business, valid, and used at least once to enter that country.")] : [] }),
        warn: [...(eligibleBy === "gcc" ? ["We couldn't confirm the minimum residence validity or excluded occupations for GCC residents. Check before applying."] : []), "Tourist visas don't allow work or Hajj, or Umrah in Hajj season."],
        notes: ["Umrah is allowed on the tourist eVisa outside Hajj season (book through Nusuk)."]
      };
      if (p === "transit") return { status: "visa", auth: { name: "Transit visa", fee: "Varies", time: "Issued within 48 to 96 hours", url: "https://my.gov.sa/en/content/tourism" }, summary: "Leaving the airport needs a transit visa, applied for online through MOFA (Enjaz).", checklist: [common.passport(passport), item("Onward ticket", "")] };
      return {
        status: "visa",
        auth: { name: "Visit visa (MOFA)", fee: "Varies", time: "Varies", url: "https://www.mofa.gov.sa/en/eservices" },
        summary: "Your nationality isn't on the tourist eVisa list. You need a visit visa through a Saudi mission (Enjaz), unless you hold a US, UK or Schengen visa or US/UK/EU residence (add it above).",
        checklist: visitorChecklist({ purpose: p, passport, insurance: "Mandatory medical insurance." }),
        ...(SA_PACKAGE.has(nat) && p === "tourism" ? { notes: ["Your nationality can also get a tourist visa as part of a travel package booked through an approved agency (Package Visa pilot). See mt.gov.sa/en/tourist-visa."] } : {})
      };
    }
  };

  // =====================================================================
  // BRAZIL
  // Sources (checked 2026-11-22):
  //  https://cop30.br/pt-br/servicos-da-cop30/visto/2025-04_quadrogeral-regime-de-vistos_pt.pdf/@@download/file (MRE QGRV, 8 Apr 2025)
  //  https://www2.camara.leg.br/legin/fed/decret/2026/decreto-12864-2-marco-2026-798769-publicacaooriginal-178286-pe.html (Brazil-EU: 90/180 from 1 Mar 2026, not IE)
  //  https://concordia.itamaraty.gov.br/acordo/13219?TipoAcordo=BL&amp=&tipoPesquisa=2 (China: 30 days, 11 May to 31 Dec 2026)
  //  https://agenciagov.ebc.com.br/noticias/202504/brasil-comeca-a-exigir-visto-para-cidadaos-dos-eua-canada-e-australia (US/CA/AU eVisa, US$80.90)
  //  https://planalto.gov.br/ccivil_03/_ato2015-2018/2017/decreto/d9199.htm (90 days, extendable to 180 per year; airside transit)
  //  https://www.gov.br/saude/pt-br/vacinacao/viajantes (no vaccination proof required to enter)
  // Re-check 2026-12-26 (partial, `verified` not bumped: the QGRV page and PDF on gov.br are behind a captcha / robots block):
  //  https://www.gov.br/turismo/pt-br/assuntos/noticias/extensao-da-isencao-reciproca-de-vistos-entre-brasil-e-china-nota-conjunta-mtur-mre
  //   (MTur/MRE joint note 1 Dec 2026: China exemption, up to 30 days, extended to 31 Dec 2028)
  //  https://concordia.itamaraty.gov.br/acordo/13297 and https://concordia.itamaraty.gov.br/ApiConcordia/Documento/download/34882
  //   (Brazil-Japan exchange of notes 24 Jul 2026, DOU 29 Jul 2026: 90 consecutive days, ICAO IC (chip) ordinary passports only,
  //   30 Sep 2026 to 29 Sep 2029; non-IC passports need a visa; no paid work)
  // Nationalities on neither list return "check".
  // =====================================================================
  const BR_ID = S("AR BO CL CO EC PY PE UY VE"); // may enter with national ID card
  const BR_90_180 = union(S("AL DM GE ME MK SC CH UA"), new Set([...EU].filter((c) => c !== "IE"))); // EU deal excludes Ireland
  const BR_90 = S("ZA AD AG AM BS BB BY BZ BA BW QA KR CR SV AE FJ PH GD GT GY HN HK IS IL JM LI MO MY MA MX MD MC MN NA NI NO NZ PA GB RU SM LC KN VC RS SR TH TT TN TR VA AR BO CL CO EC PY PE UY IE");
  const BR_60 = S("DO VE");
  const BR_30 = S("KZ ID SG CN");
  const BR_EVISA = S("US CA AU");
  const BR_VISA = S("AF AO SA DZ AZ BH BD BJ BN BF BI BT CV KH CM TD KM CG CD KP CI CU DJ EG ER ET GA GM GH GN GW GQ HT YE IN IR IQ JO KI KW LA LS LB LR LY MG MW MV ML MH MU MR FM MZ MM NR NP NE NG OM PW PS PG PK KE KG CF RW SB WS ST SN SL SY SO LK SZ SD SS TJ TZ TL TG TO TM TV UG UZ VU VN ZM ZW XK TW");
  const BR_EV_URL = "https://brazil.vfsevisa.com/";
  const BR_FORM = "https://formulario-mre.serpro.gov.br";

  const BR = {
    id: "BR", name: "Brazil", flag: "🇧🇷", verified: "2026-11-22",
    links: [
      ["Visa regime table (MRE)", "https://www.gov.br/mre/pt-br/assuntos/portal-consular/vistos"],
      ["Brazil eVisa (official, US/CA/AU)", BR_EV_URL],
      ["Get a visa to travel to Brazil (gov.br)", "https://www.gov.br/pt-br/servicos/obter-visto-para-viajar-ao-brasil"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay.";
      if (nat === "BR") return { status: "citizen", summary: "Travel on your Brazilian passport or ID." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a temporary visa for study (VITEM IV) from a Brazilian consulate. After arrival you register with the Federal Police." : "Paid work needs a temporary work visa (VITEM V), normally after your employer gets authorisation. Visitors may not do paid work.",
        auth: { name: p === "study" ? "VITEM IV (study)" : "VITEM V (work)", fee: "Set by the consulate", time: "Apply through the consulate for where you live", url: BR_FORM },
        checklist: [item(p === "study" ? "Enrolment or acceptance letter from a Brazilian institution" : "Employment contract and work authorisation", ""), item("Online visa application form", "", BR_FORM), common.passport(passport), common.photo(), item("Register with the Federal Police after arrival", "")]
      };
      if (p === "transit") return {
        status: "free",
        summary: "No visa needed to change planes if you stay in the international transit area. Leaving the airport needs whatever visa your nationality needs to visit.",
        checklist: [common.passport(passport), item("Onward boarding pass", "Stay airside.")],
        ...(BR_VISA.has(nat) || BR_EVISA.has(nat) ? { warn: ["Since August 2024, travellers who need a visa and arrive in transit without one are not admitted to Brazil and must continue their journey."] } : {})
      };
      const freeStay = BR_90_180.has(nat) ? "Up to 90 days in any 180" : BR_90.has(nat) ? "Up to 90 days (extendable to 180 a year)" : BR_60.has(nat) ? "Up to 60 days" : BR_30.has(nat) ? "Up to 30 days" : null;
      if (freeStay) return {
        status: "free", stay: freeStay,
        summary: (nat === "CN" ? "No visa needed for up to 30 days (not extendable) under a temporary arrangement, now extended to 31 December 2028." : "No visa needed for tourism or business visits.") + (BR_ID.has(nat) ? " You can enter with your national ID card instead of a passport." : ""),
        checklist: lightChecklist({ purpose: p, passport: BR_ID.has(nat) ? "Passport or national ID card, valid for your stay." : passport }),
        ...(nat === "CN" ? { warn: ["The visa exemption for Chinese citizens runs until 31 December 2028."] } : {}),
        notes: ["Visitors may not do paid work.", "Yellow fever vaccination is recommended for some regions but not required to enter."]
      };
      if (nat === "JP") return {
        status: "free", stay: "Up to 90 consecutive days",
        summary: "No visa needed for visits of up to 90 consecutive days with a chip (ICAO e-passport) ordinary passport, under the Brazil-Japan exemption valid 30 September 2026 to 29 September 2029.",
        checklist: lightChecklist({ purpose: p, passport: "Ordinary Japanese e-passport (with chip), valid for your stay." }),
        warn: ["Japanese passports without a chip still need a visa in advance."],
        notes: ["Visitors may not do paid work."]
      };
      if (BR_EVISA.has(nat)) return {
        status: "evisa", stay: "Up to 90 days per visit",
        auth: { name: "Brazil eVisa (visitor)", fee: "US$80.90", time: "Apply online before travel", url: BR_EV_URL },
        summary: "Since 10 April 2025 your nationality needs a visitor visa. Apply online for the eVisa before you travel (air, land or sea).",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "US$80.90. Print or save it to show at check-in and the border.", BR_EV_URL), extra: [common.photo("Digital photo for the online form.")] }),
        notes: ["Only use the official eVisa site linked here. Other sites charge extra."]
      };
      if (BR_VISA.has(nat)) return {
        status: "visa", stay: "Up to 90 days",
        auth: { name: "Visitor visa (VIVIS)", fee: "Set by the consulate", time: "Apply through the consulate for where you live", url: BR_FORM },
        summary: "You need a visitor visa (VIVIS) from a Brazilian consulate before you travel. Holding a US, UK or Schengen visa or residence doesn't change this.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("Online visa application form", "Then submit it to the consulate.", BR_FORM) })
      };
      return { status: "check", summary: "We couldn't confirm your nationality on Brazil's official visa table. Check with the Brazilian consulate.", checklist: [common.passport(passport)], links: [["Visa regime table (MRE)", "https://www.gov.br/mre/pt-br/assuntos/portal-consular/vistos"]] };
    }
  };

  // =====================================================================
  // VIETNAM
  // Sources (checked 2026-11-25):
  //  https://new.mofa.gov.vn/tin-chi-tiet/chi-tiet/viet-nam-39-s-visa-exemption-list-57163-596.html (MOFA exemption table, 30/06/2025)
  //  https://en.baochinhphu.vn/viet-nam-waives-visas-for-citizens-of-24-countries-from-mid-august-111250815144715035.htm
  //   (Res. 44/NQ-CP to 14 Mar 2028; Res. 229/NQ-CP 15 Aug 2025 to 14 Aug 2028)
  //  https://en.baochinhphu.vn/understanding-viet-nams-e-visa-111250218154519057.htm (eVisa for all nationalities, US$25/US$50, up to 90 days)
  //  https://vbpl.moj.gov.vn/TW/Lists/vbpqTA/Attachments/11017/47.2014.QH13.doc (Law 47/2014: Art. 20 passport 6 months, Art. 25 airside transit,
  //   Art. 33 accommodation declares guests)
  //  https://en.baochinhphu.vn/fresh-regulations-on-work-permit-issuance-to-foreign-workers-111250808104813884.htm (Decree 219/2025)
  // CL and PA appear in the MOFA table but the passport-type column couldn't be read, so they return "check".
  // Myanmar's stay length (30 in the MOFA table, 14 elsewhere) is unconfirmed.
  // =====================================================================
  const VN_45 = S("DE FR IT ES GB RU JP KR DK SE NO FI BE BG HR CZ HU LU NL PL RO SK SI CH");
  const VN_STAY = { SG: "30 days", ID: "30 days", MY: "30 days", TH: "30 days", KH: "30 days", LA: "30 days", KG: "30 days", MN: "30 days",
    BY: "30 days (max 90 days a calendar year)", KZ: "30 days (max 90 in any 180)", PH: "21 days", BN: "14 days" };
  const VN_EV = "https://evisa.gov.vn/";

  const VN = {
    id: "VN", name: "Vietnam", flag: "🇻🇳", verified: "2026-11-25",
    links: [
      ["Vietnam eVisa (official)", VN_EV],
      ["Visa exemption list (MOFA)", "https://new.mofa.gov.vn/tin-chi-tiet/chi-tiet/viet-nam-39-s-visa-exemption-list-57163-596.html"],
      ["Law on entry and exit of foreigners", "https://vbpl.moj.gov.vn/TW/Lists/vbpqTA/Attachments/11017/47.2014.QH13.doc"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with a blank page.";
      if (nat === "VN") return { status: "citizen", summary: "Travel on your Vietnamese passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a DH visa, applied for with the help of your Vietnamese school or university." : "Work needs an LĐ visa and a work permit (or exemption certificate) from the provincial People's Committee, arranged by your employer.",
        auth: { name: p === "study" ? "DH visa (study)" : "LĐ visa + work permit", fee: "Varies", time: "Work permits: about 10 working days", url: p === "study" ? VN_EV : "https://en.baochinhphu.vn/fresh-regulations-on-work-permit-issuance-to-foreign-workers-111250808104813884.htm" },
        checklist: [item(p === "study" ? "Admission letter from a Vietnamese institution" : "Employment contract and work permit", ""), common.passport(passport), common.photo()]
      };
      if (p === "transit") return { status: "free", summary: "No visa needed if you stay in the international transit area of the airport. Leaving the airport needs a visa or visa exemption.", checklist: [common.passport(passport), item("Onward boarding pass", "Stay airside.")] };
      const stay = VN_45.has(nat) ? "45 days" : VN_STAY[nat] || (nat === "MM" ? "Visa-free; we couldn't confirm whether 14 or 30 days" : null);
      if (stay) return {
        status: "free", stay,
        summary: "No visa needed for this stay. For a longer stay, apply for an eVisa (up to 90 days) instead.",
        checklist: lightChecklist({ purpose: p, passport }),
        ...(nat === "GB" ? { warn: ["British National (Overseas) passports are not covered. BN(O) holders need an eVisa."] } : {}),
        notes: [...(VN_45.has(nat) ? ["This exemption is set by government resolution and runs until at least March 2028. Check before booking trips after that."] : []), "Your hotel or host declares your stay to the local police."]
      };
      if (nat === "CL" || nat === "PA") return {
        status: "check",
        summary: "Vietnam lists a visa exemption for your nationality, but we couldn't confirm that it covers ordinary passports. If it doesn't, the eVisa (up to 90 days) is open to all nationalities.",
        checklist: [common.passport(passport)],
        links: [["Visa exemption list (MOFA)", "https://new.mofa.gov.vn/tin-chi-tiet/chi-tiet/viet-nam-39-s-visa-exemption-list-57163-596.html"], ["Vietnam eVisa (official)", VN_EV]]
      };
      return {
        status: "evisa", stay: "Up to 90 days, single or multiple entry",
        auth: { name: "Vietnam eVisa", fee: "US$25 single entry, US$50 multiple entry", time: "Apply online before travel", url: VN_EV },
        summary: "Apply online for an eVisa before you travel. It's open to all nationalities.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "Print it or keep it on your phone.", VN_EV), extra: [common.photo("Digital photo and passport scan for the online form.")] }),
        notes: ["Enter and leave through a port listed on your eVisa (13 airports and many land and sea crossings are allowed).", "Phu Quoc island: all nationalities can stay up to 30 days without a visa if they arrive there directly.", "Only use evisa.gov.vn. Other sites charge extra."]
      };
    }
  };

  // =====================================================================
  // INDONESIA
  // Sources (checked 2026-11-25):
  //  https://www.imigrasi.go.id/wna/daftar-negara-voa-bvk-calling-visa/daftar-negara-bebas (visa-free and visa-on-arrival lists)
  //  https://imigrasi.go.id/wna/daftar-visa-indonesia/A1 (visa-free: 30 days, not extendable)
  //  https://peraturan.bpk.go.id/Download/416328/Permen_Nomor10_Tahun2026.pdf (Permen Imipas 10/2026: TR BR PE KZ MO BY)
  //  https://www.imigrasi.go.id/wna/daftar-visa-indonesia/b1 (VOA/e-VOA Rp500,000, 30 days + 30)
  //  https://imigrasi.go.id/wna/daftar-visa-indonesia/E23 ; https://imigrasi.go.id/wna/daftar-visa-indonesia/E30A
  //  https://allindonesia.imigrasi.go.id ; https://lovebali.baliprov.go.id/faq (Bali levy Rp150,000)
  // The calling-visa list (AF IL KP LR NG SO) is labelled ambiguously, so those return "check".
  // =====================================================================
  const ID_FREE = S("BN MY TH VN PH KH SG MM LA TL SR CO HK TR BR PE KZ MO BY");
  const ID_VOA = S(`ZA AL US AD SA AR AM AU AT AZ BH NL BY BE BR BN BA BG CZ CL DK EC EE PH FI GT HK HU IN GB IE IT IS JP DE KH CA KZ KE CO KR HR KW LA LV LI LT LU MV MY MT MA MU MX EG MC MN MZ MM NO OM PS PG FR PE PL PT QA RO RU RW NZ RS SC SG CY SK SI ES SR SE CH TW TZ TH TL CN TN TR AE UZ UA VA VE VN JO GR`);
  const ID_CALLING = S("AF IL KP LR NG SO");
  const ID_EV = "https://evisa.imigrasi.go.id/";
  const ID_ARRIVAL = item("All Indonesia arrival card", "Combined immigration, customs and health declaration. Submit up to 3 days before arrival.", "https://allindonesia.imigrasi.go.id");

  const ID = {
    id: "ID", name: "Indonesia", flag: "🇮🇩", verified: "2026-11-25",
    links: [
      ["Indonesia eVisa and e-VOA (official)", ID_EV],
      ["Visa-free and VOA country lists", "https://www.imigrasi.go.id/wna/daftar-negara-voa-bvk-calling-visa/daftar-negara-bebas"],
      ["All Indonesia arrival card", "https://allindonesia.imigrasi.go.id"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const notes = ["Visiting Bali? Pay the Rp150,000 tourist levy online (lovebali.baliprov.go.id)."];
      if (nat === "ID") return { status: "citizen", summary: "Travel on your Indonesian passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a student visa (E30 series) sponsored by your school or university, which leads to a temporary stay permit (ITAS)." : "Work needs an E23 work visa sponsored by your employer, after Ministry of Manpower approval. It leads to a temporary stay permit (ITAS/KITAS).",
        auth: { name: p === "study" ? "Student visa (E30)" : "Work visa (E23)", fee: p === "study" ? "From Rp6,000,000 (1 year)" : "Rp5,250,000 (180 days) to Rp9,500,000 (2 years)", time: "Sponsor applies online", url: p === "study" ? "https://imigrasi.go.id/wna/daftar-visa-indonesia/E30A" : "https://imigrasi.go.id/wna/daftar-visa-indonesia/E23" },
        checklist: [item(p === "study" ? "Sponsor letter from your school" : "Sponsor and work approval from your employer", ""), common.passport(passport), common.photo(), ID_ARRIVAL]
      };
      if (ID_CALLING.has(nat)) return {
        status: "check",
        summary: "Your nationality appears on Indonesia's calling-visa list, which means extra approval is needed before a visa is issued. We couldn't confirm the exact process. Ask the Indonesian embassy.",
        checklist: [common.passport(passport)],
        links: [["Calling visa list (Imigrasi)", "https://www.imigrasi.go.id/wna/daftar-negara-voa-bvk-calling-visa/daftar-negara-bebas"]]
      };
      if (p === "transit" && !ID_FREE.has(nat) && !ID_VOA.has(nat)) return { status: "check", summary: "We couldn't confirm airside transit rules on an official page. Leaving the airport needs a visa.", checklist: [common.passport(passport), item("Onward ticket", "")] };
      if (ID_FREE.has(nat)) return {
        status: "free", stay: "30 days (can't be extended)",
        summary: "No visa needed for up to 30 days. If you might stay longer, get a visa on arrival or e-VOA instead.",
        checklist: lightChecklist({ purpose: p, passport, extra: [ID_ARRIVAL] }), notes
      };
      if (ID_VOA.has(nat)) return {
        status: "voa", stay: "30 days, extendable once by 30",
        auth: { name: "Visa on arrival (B1) or e-VOA", fee: "Rp500,000", time: "On arrival, or online before you fly", url: ID_EV },
        summary: "Get a visa on arrival, or apply for the same visa online (e-VOA) before you fly to skip the queue.",
        checklist: lightChecklist({ purpose: p, passport, extra: [ID_ARRIVAL] }),
        notes: [...notes, "Only use evisa.imigrasi.go.id. Other sites charge extra."]
      };
      return {
        status: "evisa", stay: "Up to 60 days (extendable to 180)",
        auth: { name: "Tourist visa (C1)", fee: "Rp1,500,000", time: "Apply online before travel", url: ID_EV },
        summary: "Your nationality can't get a visa on arrival. Apply online for a single-entry visit visa before you travel.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "", ID_EV), extra: [common.funds(), ID_ARRIVAL] }),
        notes
      };
    }
  };

  // =====================================================================
  // MALAYSIA
  // Sources (checked 2026-11-25):
  //  https://www.imi.gov.my/index.php/en/main-services/visa/visa-requirement-by-country/ (visa-required list, ASEAN rule, visa-with-reference)
  //  https://www.kln.gov.my/web/ind_new-delhi/ (India: 30-day exemption to 31 Dec 2026; VOA for Indians via SG/TH/ID/BN)
  //  https://english.www.gov.cn/news/202507/17/content_WS6878d7d3c6d0868f4e8f40b0.html (China-Malaysia mutual exemption from 17 Jul 2025)
  //  https://www.imi.gov.my/index.php/en/main-services/student-pass/ ; https://esd.imi.gov.my/
  //  MDAC: https://imigresen-online.imi.gov.my/mdac/main
  // The official 90/30/14-day visa-free lists could not be read, so nationalities not listed below return "check".
  // =====================================================================
  const MY_ASEAN = S("BN KH ID LA PH SG TH VN");
  const MY_VISA = S("AF AO BD BT BF BI CM CF CO CD CG DJ GQ ER ET GH GW CI LR ML ME MZ NP NG NE PK RW RS LK");
  const MY_EV = "https://malaysiavisa.imi.gov.my/";
  const MY_MDAC = item("Malaysia Digital Arrival Card (MDAC)", "Submit online within 3 days before you arrive.", "https://imigresen-online.imi.gov.my/mdac/main");

  const MY = {
    id: "MY", name: "Malaysia", flag: "🇲🇾", verified: "2026-11-25",
    links: [
      ["Visa requirement by country (Immigration)", "https://www.imi.gov.my/index.php/en/main-services/visa/visa-requirement-by-country/"],
      ["Malaysia eVISA (official)", MY_EV],
      ["Malaysia Digital Arrival Card", "https://imigresen-online.imi.gov.my/mdac/main"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      if (nat === "MY") return { status: "citizen", summary: "Travel on your Malaysian passport." };
      if (p === "study") return {
        status: "permit", summary: "Higher-education students apply through EMGS for a Student Pass. You get an approval letter (eVAL) before travel, plus a single-entry visa if your nationality needs one.",
        auth: { name: "Student Pass", fee: "RM60 (plus EMGS fees)", time: "Apply through EMGS before travel", url: "https://www.imi.gov.my/index.php/en/main-services/student-pass/" },
        checklist: [item("Offer letter from a Malaysian institution", ""), common.passport("Valid at least 18 months."), item("Health insurance", "12 months."), item("Medical check", "Within 7 days of arrival."), common.photo()],
        notes: ["Students may work part-time up to 20 hours a week during holidays, under conditions."]
      };
      if (p === "work") return {
        status: "permit", summary: "Your employer applies for an Employment Pass through the Immigration Department's Expatriate Services Division (ESD).",
        auth: { name: "Employment Pass", fee: "Varies", time: "Employer applies", url: "https://esd.imi.gov.my/" },
        checklist: [item("Employment contract", ""), item("Employer approval from ESD", ""), common.passport(passport), common.photo()]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm Malaysia's airside transit rules on an official page. Ask your airline. Leaving the airport needs whatever your nationality needs to visit.", checklist: [common.passport(passport), item("Onward ticket", "")] };
      if (nat === "IN") return {
        status: "free", stay: "Up to 30 days",
        summary: "Indian citizens can visit Malaysia without a visa for up to 30 days (tourism, business or transit) until 31 December 2026.",
        checklist: lightChecklist({ purpose: p, passport, extra: [MY_MDAC] }),
        warn: ["This exemption ends on 31 December 2026 unless extended. For trips from 2027, check imi.gov.my before booking."],
        notes: ["Indians arriving from Singapore, Thailand, Indonesia or Brunei with a valid visa for that country can also get a 15-day visa on arrival (RM200)."]
      };
      if (nat === "CN") return {
        status: "free", stay: "Up to 30 days per visit (max 90 in any 180)",
        summary: "Chinese citizens with ordinary passports can visit Malaysia without a visa under the mutual exemption in force since 17 July 2025.",
        checklist: lightChecklist({ purpose: p, passport, extra: [MY_MDAC] })
      };
      if (MY_ASEAN.has(nat)) return {
        status: "free", stay: "Under 1 month",
        summary: "ASEAN citizens don't need a visa for visits of less than a month.",
        checklist: lightChecklist({ purpose: p, passport, extra: nat === "SG" ? [] : [MY_MDAC] }),
        notes: nat === "SG" ? ["Singapore citizens don't need to fill in the MDAC."] : []
      };
      if (MY_VISA.has(nat)) return {
        status: "visa",
        auth: { name: "Visit visa (eVISA or Malaysian mission)", fee: "Shown when you apply", time: "Apply before travel", url: MY_EV },
        summary: "Your nationality needs a visa. Apply online through the official eVISA portal or at a Malaysian embassy.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("eVISA application", "", MY_EV), extra: [MY_MDAC] }),
        ...(S("AO BF BI CM CF CD CG DJ GQ ER ET GH GW CI LR ML MZ NG NE RW").has(nat) ? { warn: ["Your nationality may only enter Malaysia by air."] } : {})
      };
      return {
        status: "check",
        summary: nat === "IL" || nat === "KP" ? "Travel to Malaysia is restricted for your nationality. Check with a Malaysian embassy." : "Many nationalities can visit Malaysia without a visa for 14, 30 or 90 days, but we couldn't read the official country list. Check yours on imi.gov.my.",
        checklist: [common.passport(passport), MY_MDAC],
        links: [["Visa requirement by country (Immigration)", "https://www.imi.gov.my/index.php/en/main-services/visa/visa-requirement-by-country/"]]
      };
    }
  };

  // =====================================================================
  // PHILIPPINES
  // Sources (checked 2026-11-25):
  //  https://dfa.gov.ph/list-of-countries-for-21-day-visa (30-day list; BR IL 59 days; HK MO 14 days)
  //  https://dfa.gov.ph/dfa-news/dfa-releasesupdate/36660 (India: 14 days, or 30 days with US/JP/AU/CA/Schengen/SG/UK visa or residence, from 8 Jun 2025)
  //  https://abudhabipe.dfa.gov.ph/AJACS-Chinese (Chinese holders of US/JP/AU/CA/Schengen visas: 7 + 14 days)
  //  https://evisa.gov.ph/ ; https://etravel.gov.ph/
  //  https://ottawape.dfa.gov.ph/ (9(f) student visa) ; https://vancouverpcg.dfa.gov.ph/ (9(g) work visa + DOLE AEP)
  // China's 14-day visa-free entry (from 16 Jan 2026) couldn't be confirmed on a DFA page, so CN without AJACS visas returns "check".
  // =====================================================================
  const PH_30 = S(`AD AO AG AR AU AT BS BH BB BE BZ BJ BT BO BW BN BG BF BI KH CM CA CV CF TD CL CO KM CG CR CI HR CY CZ CD DK DJ DM DO EC SV GQ ER EE ET FJ FI FR GA GM DE GH GR GD GT GN GW GY HT HN HU IS ID IE IT JM JP KZ KE KI KW KG LA LV LS LR LI LT LU MG MW MY MV ML MT MH MR MU MX FM MC MN MA MZ MM NA NP NL NZ NI NE NO OM PW PA PG PY PE PL PT QA KR RO RU RW KN LC VC WS SM ST SA SN SC SG SK SI SB ZA ES SR SZ SE CH TJ TH TG TT TN TR TM TV UG AE GB TZ US UY UZ VU VA VE VN ZM ZW`);
  const PH_STAY = { BR: "59 days", IL: "59 days", HK: "14 days (HKSAR passport)", MO: "14 days (Macao SAR passport)" };
  const PH_EV = "https://evisa.gov.ph/";
  const PH_ETRAVEL = item("eTravel registration", "Free. Register within 72 hours before arrival.", "https://etravel.gov.ph/");

  const PH = {
    id: "PH", name: "Philippines", flag: "🇵🇭", verified: "2026-11-25",
    links: [
      ["Visa-free countries (DFA)", "https://dfa.gov.ph/list-of-countries-for-21-day-visa"],
      ["Philippine eVisa (official)", PH_EV],
      ["eTravel arrival registration", "https://etravel.gov.ph/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your stay.";
      if (nat === "PH") return { status: "citizen", summary: "Travel on your Philippine passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a 9(f) student visa. Your school files with CHED and the Bureau of Immigration, then the embassy issues the visa." : "Work needs a 9(g) visa. First your employer gets you an Alien Employment Permit (AEP) from DOLE, then files with the Bureau of Immigration.",
        auth: { name: p === "study" ? "9(f) student visa" : "9(g) work visa + DOLE AEP", fee: "Set by the embassy", time: "Several weeks", url: p === "study" ? "https://ottawape.dfa.gov.ph/" : "https://vancouverpcg.dfa.gov.ph/" },
        checklist: [item(p === "study" ? "Admission letter and CHED endorsement" : "AEP from DOLE and employment contract", ""), common.passport(passport), common.photo(), PH_ETRAVEL],
        notes: p === "work" ? ["Register for an ACR I-Card within 7 days of arrival."] : []
      };
      const stay = PH_30.has(nat) ? "30 days" : PH_STAY[nat];
      if (stay) return {
        status: "free", stay,
        summary: p === "transit" ? "No visa needed." : "No visa needed for tourism or business visits.",
        checklist: lightChecklist({ purpose: p, passport, extra: [PH_ETRAVEL] }),
        notes: ["Stays can be extended at the Bureau of Immigration."]
      };
      const ajacs = has(ctx, "visa:US", "visa:JP", "visa:AU", "visa:CA", "visa:SCHENGEN");
      const inDocs = has(ctx, "visa:US", "visa:JP", "visa:AU", "visa:CA", "visa:SCHENGEN", "visa:SG", "visa:GB", "pr:US", "pr:JP", "pr:AU", "pr:CA", "pr:EU", "pr:SG", "pr:GB");
      if (nat === "IN" && p === "tourism") return {
        status: inDocs ? "resident" : "free", stay: inDocs ? "30 days (can't be extended)" : "14 days (can't be extended)",
        summary: inDocs ? "With your US, Japan, Australia, Canada, Schengen, Singapore or UK visa or residence, you can visit for tourism for 30 days without a visa." : "Indian citizens can visit for tourism for 14 days without a visa. With a valid US, Japan, Australia, Canada, Schengen, Singapore or UK visa or residence it's 30 days.",
        checklist: lightChecklist({ purpose: p, passport, extra: [...(inDocs ? [item("Your valid visa or residence permit", "From the US, Japan, Australia, Canada, Schengen, Singapore or UK.")] : []), PH_ETRAVEL] }),
        notes: ["For longer stays or business, apply for an eVisa instead."]
      };
      if (nat === "CN" && ajacs && p !== "transit") return {
        status: "resident", stay: "7 days, extendable by 14 (21 max)",
        summary: "With a valid US, Japan, Australia, Canada or Schengen visa you can visit without a Philippine visa.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Your valid US, Japan, Australia, Canada or Schengen visa", ""), PH_ETRAVEL] })
      };
      if (nat === "CN") return {
        status: "check",
        summary: "A 14-day visa-free entry for Chinese citizens (Manila and Cebu airports, from 16 January 2026) has been reported, but we couldn't confirm it on a DFA page. Otherwise you need a visa or eVisa.",
        checklist: [common.passport(passport), PH_ETRAVEL],
        links: [["Philippine eVisa (official)", PH_EV]]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm visa-free airside transit for your nationality. Ask your airline or the Philippine embassy.", checklist: [common.passport(passport), item("Onward ticket", "")] };
      return {
        status: "visa",
        auth: { name: "Temporary visitor visa (9(a))", fee: "Shown when you apply", time: "eVisa: 7 to 12 working days (single entry)", url: PH_EV },
        summary: "You need a visa. Apply online through the official eVisa portal, or at a Philippine embassy if eVisa isn't open to your nationality.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("eVisa application", "", PH_EV), extra: [PH_ETRAVEL] })
      };
    }
  };

  // =====================================================================
  // EGYPT
  // Sources (checked 2026-11-25):
  //  https://visa2egypt.gov.eg/eVisa/FAQ (official eVisa: 78 nationalities, US$30 single / US$65 multiple)
  //  https://egyptconsulate.co.uk/visas/ (visa on arrival list; Sinai resort stamp, updated 4 Aug 2024)
  //  https://egyptembassy.net/consular-services/visas-travel/visa-requirements/ (security approval list; QR visa from 1 Sep 2026)
  //  https://www.gov.uk/foreign-travel-advice/egypt/entry-requirements (UK FCDO, 18 Nov 2026: VOA US$30 cash)
  // Nationalities on neither list (including some Arab states that may be visa-free) return "check".
  // The 96-hour transit scheme ended its stated term in April 2026, so transit returns "check".
  // =====================================================================
  const EG_VOA = union(EU, S("GB US AU GE JP CA NZ NO MK KR"));
  const EG_EVISA = S("AL AR AM AU AT AZ BH BY BE BO BA BR BG CA CL CN TW CO HR CY CZ DK EC EE FI FR GE DE GR HU IS IN IQ IE IT JP KR KW LV LT LU MK MY MT MX MD MC ME NL NZ NO OM PY PE PL PT QA XK RO RU SM SA RS SG SK SI ZA ES SE CH UA AE GB US UY VA VE VN");
  const EG_SECURITY = S("AF ET IR IL ML NE PS SD SY");
  const EG_EV = "https://visa2egypt.gov.eg/";

  const EG = {
    id: "EG", name: "Egypt", flag: "🇪🇬", verified: "2026-11-25",
    links: [
      ["Egypt eVisa (official)", EG_EV],
      ["Visa requirements (Embassy in Washington)", "https://egyptembassy.net/consular-services/visas-travel/visa-requirements/"],
      ["Visas (Consulate in London)", "https://egyptconsulate.co.uk/visas/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from arrival, with a blank page.";
      if (nat === "EG") return { status: "citizen", summary: "Travel on your Egyptian passport or ID." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Enter on a visa, then get a study residence permit inside Egypt from the Passports, Emigration and Nationality Administration." : "Your employer gets a work permit from the Ministry of Labour (security clearance and HIV test needed), then you get a residence permit inside Egypt.",
        auth: { name: p === "study" ? "Study residence permit" : "Work permit + residence permit", fee: "Varies", time: "Several weeks", url: "https://egyptembassy.net/consular-services/visas-travel/visa-requirements/" },
        checklist: [item(p === "study" ? "Enrolment letter from an Egyptian institution" : "Employment contract and Ministry of Labour approval", ""), common.passport(passport), common.photo()]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm Egypt's current transit rules on an official page. Ask your airline.", checklist: [common.passport(passport), item("Onward ticket", "")] };
      if (EG_SECURITY.has(nat)) return {
        status: "visa",
        auth: { name: "Visa with security approval", fee: "Set by the embassy", time: "6 to 8 weeks, sometimes 3 months", url: "https://egyptembassy.net/consular-services/visas-travel/visa-requirements/" },
        summary: "Your nationality needs a visa from an Egyptian embassy with prior security approval. Visa on arrival isn't available.",
        checklist: visitorChecklist({ purpose: p, passport })
      };
      const voa = EG_VOA.has(nat), ev = EG_EVISA.has(nat);
      if (voa || ev) return {
        status: voa ? "voa" : "evisa", stay: "Usually 30 days",
        auth: voa ? { name: "Visa on arrival (or eVisa)", fee: "US$30 cash at the airport, or US$30 eVisa online", time: "On arrival", url: EG_EV } : { name: "Egypt eVisa", fee: "US$30 single entry, US$65 multiple entry", time: "Apply at least 7 days before travel", url: EG_EV },
        summary: voa ? "You can buy a visa on arrival at the airport, or apply for the eVisa online beforehand." : "Apply online for an eVisa at least 7 days before you travel.",
        checklist: lightChecklist({ purpose: p, passport, ...(voa ? {} : { auth: item("Approved eVisa", "Print it.", EG_EV) }) }),
        notes: [...((voa && (EU.has(nat) || nat === "GB" || nat === "US")) ? ["Staying only in Sharm El Sheikh, Dahab, Nuweiba or Taba? You can get a free entry stamp for up to 15 days instead."] : []), "Only use visa2egypt.gov.eg. Other sites charge extra."]
      };
      return {
        status: "check",
        summary: nat === "BD" ? "Bangladeshi citizens must get a visa from an Egyptian embassy before travel. We couldn't confirm the process on an official page." : "Your nationality isn't on Egypt's eVisa or visa-on-arrival lists. Some nationalities are visa-free and others need an embassy visa. Ask the Egyptian embassy.",
        checklist: [common.passport(passport)],
        links: [["Visa requirements (Embassy in Washington)", "https://egyptembassy.net/consular-services/visas-travel/visa-requirements/"]]
      };
    }
  };

  // =====================================================================
  // MOROCCO
  // Sources (checked 2026-11-25):
  //  https://diplomatie.ma/en/launch-electronic-visa-evisa (eVisa: 30 days, 24h/72h processing) ; https://www.acces-maroc.ma (portal)
  //  https://www.gov.uk/foreign-travel-advice/morocco/entry-requirements (UK FCDO, 12 Nov 2026: British citizens visa-free 90 days)
  //  Law 02-03 (entry and stay of foreigners): https://adala.justice.gov.ma/api/uploads/2024/04/30/Entrée et au séjour des étrangers au Maroc-1714463632505.pdf
  // consulat.ma and diplomatie.ma visa-exempt lists blocked automated access, so every nationality except GB returns "check".
  // =====================================================================
  const MA_EV = "https://www.acces-maroc.ma/";
  const MA = {
    id: "MA", name: "Morocco", flag: "🇲🇦", verified: "2026-11-25",
    links: [
      ["Visa-exempt countries (consulat.ma)", "https://www.consulat.ma/en/list-countries-whose-citizens-are-exempted-entry-visa-morocco"],
      ["Morocco eVisa (official)", MA_EV],
      ["Visa types (consulat.ma)", "https://consulat.ma/fr/types-de-visas-octroyes"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "MA") return { status: "citizen", summary: "Travel on your Moroccan passport or ID." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: (p === "study" ? "Study" : "Work") + " longer than 90 days needs a residence card (carte d'immatriculation), applied for in Morocco. " + (p === "work" ? "Your employment contract must first be approved by the Ministry of Labour. " : "") + "If your nationality needs a visa, get one from a Moroccan consulate first.",
        auth: { name: "Carte d'immatriculation (residence card)", fee: "Varies", time: "Apply after arrival", url: "https://consulat.ma/fr/types-de-visas-octroyes" },
        checklist: [item(p === "study" ? "Enrolment certificate from a Moroccan institution" : "Approved employment contract", ""), common.passport(), common.photo()]
      };
      if (nat === "GB" && p !== "transit") return {
        status: "free", stay: "Up to 90 days",
        summary: "British citizens don't need a visa for tourist visits of up to 90 days.",
        checklist: lightChecklist({ purpose: p, passport: "Valid at least 3 months from arrival." }),
        notes: ["Staying longer than 90 days needs an extension from the police."]
      };
      return {
        status: "check",
        summary: p === "transit" ? "We couldn't confirm Morocco's transit rules on an official page. Ask your airline." : "We couldn't read Morocco's official visa-exempt list. If your nationality needs a visa and you live in, or hold a valid visa for, the EU/Schengen, US, UK, Canada, Australia, Japan or similar, you may qualify for the eVisa (30 days, acces-maroc.ma).",
        checklist: [common.passport()],
        links: [["Visa-exempt countries (consulat.ma)", "https://www.consulat.ma/en/list-countries-whose-citizens-are-exempted-entry-visa-morocco"], ["Morocco eVisa eligibility (official)", MA_EV]]
      };
    }
  };

  // =====================================================================
  // SOUTH AFRICA
  // Sources (checked 2026-11-25):
  //  https://www.dha.gov.za/index.php/immigration-services/exempt-countries (DHA exempt list, issued 09 Dec 2025)
  //  https://www.gov.za/services/temporary-residence/visa (no visas at ports of entry)
  //  https://www.gov.za/news/speeches/minister-leon-schreiber-launch-south-africa%E2%80%99s-electronic-travel-authorisation-12-aug (ETA, 12 Aug 2026)
  //  https://www.gov.za/sites/default/files/gcis_document/202608/55209rg12036gon7834.pdf (Gazette 55209: ETA R500, visitor visa R425, work R1,520)
  //  https://dirco.gov.za/canberra/transit-visa/ (airside transit at 4 airports; PK BD need transit visa, 23 Dec 2025)
  //  https://dirco.gov.za/canberra/visitors-visa/ (passport 30 days after departure, 3 blank pages) ; https://dirco.gov.za/canberra/yellow-fever/
  //  https://dirco.gov.za/canberra/critical-skills-work-visa/ ; https://dirco.gov.za/canberra/work-permit/
  // British overseas territories on the DHA list are left out (their citizens travel on British passports).
  // =====================================================================
  const ZA_90 = S("AD AO AR AU AT BE BW BR BG CA CL HR CZ DK EC EE FI FR DE GH GR HU IS IE IL IT JM JP KE LV LS LI LT LU MG MY MT MU MC NA NL NZ NO PA PY PT QA RO RU VC SM ST SA SC SG SK SI ES SE CH TZ TT TN AE GB US UY VE ZM ZW");
  const ZA_PA = S("AO GH KE MG NA SC TZ ZM"); // 90 days per calendar year
  const ZA_30 = S("AG BS BB BZ BJ BO CV CR CY GA GY HK JO SZ MO MW MV MZ PE PL KR TH TR");
  const ZA_ETA_PILOT = S("CN IN ID MX");
  const ZA_ETA = "https://eta.dha.gov.za/";
  const ZA_PASSPORT = "Valid at least 30 days after you leave, with 3 blank pages.";

  const ZA = {
    id: "ZA", name: "South Africa", flag: "🇿🇦", verified: "2026-11-25",
    links: [
      ["Visa-exempt countries (Home Affairs)", "https://www.dha.gov.za/index.php/immigration-services/exempt-countries"],
      ["Electronic Travel Authorisation (official)", ZA_ETA],
      ["Visas (gov.za)", "https://www.gov.za/services/temporary-residence/visa"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const yf = "Yellow fever certificate needed if you are arriving from, or spent over 12 hours in transit in, a yellow fever risk country.";
      if (nat === "ZA") return { status: "citizen", summary: "Travel on your South African passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a study visa from a South African mission or VFS centre before you travel." : "Work needs a critical skills work visa or a general work visa, applied for before you travel.",
        auth: { name: p === "study" ? "Study visa" : "Critical skills or general work visa", fee: p === "study" ? "R425" : "R1,520", time: "Several weeks", url: p === "study" ? "https://dirco.gov.za/canberra/visitors-visa/" : "https://dirco.gov.za/canberra/critical-skills-work-visa/" },
        checklist: [item(p === "study" ? "Letter of acceptance from a South African institution" : "Job offer and skills evidence", ""), common.passport(ZA_PASSPORT), common.photo(), item("Police clearance and medical report", "Usually required for long stays.")],
        notes: [yf]
      };
      if (p === "transit") {
        if (nat === "PK" || nat === "BD") return { status: "visa", auth: { name: "Transit visa (form DHA-84)", fee: "R425", time: "Apply before travel", url: "https://dirco.gov.za/canberra/transit-visa/" }, summary: "Your nationality needs a transit visa even to change planes.", checklist: [common.passport(ZA_PASSPORT), item("Onward ticket and visa for final destination", "")] };
        return { status: "free", summary: "No transit visa needed to change planes at OR Tambo, Cape Town, King Shaka or Lanseria. Transit over land needs a visa if your nationality needs one to visit.", checklist: [common.passport(ZA_PASSPORT), item("Onward boarding pass", "Stay airside.")] };
      }
      const stay = ZA_90.has(nat) ? (ZA_PA.has(nat) ? (nat === "AO" ? "30 days per visit, 90 days a year" : "90 days a year") : "Up to 90 days") : ZA_30.has(nat) ? "Up to 30 days" : null;
      if (stay) return {
        status: "free", stay,
        summary: "No visa needed for tourism or business visits.",
        checklist: lightChecklist({ purpose: p, passport: ZA_PASSPORT, extra: [item("Children: birth certificate", "Plus a parental consent letter if travelling with one parent.")] }),
        notes: [yf, "You can also use the optional ETA (eta.dha.gov.za) to speed up arrival."]
      };
      return {
        status: "visa",
        auth: ZA_ETA_PILOT.has(nat) ? { name: "Visitor visa via ETA", fee: "R500 ETA + R425 visa", time: "Usually within 24 hours", url: ZA_ETA } : { name: "Visitor visa", fee: "R425", time: "Apply before travel (no visas on arrival)", url: "https://dirco.gov.za/canberra/visitors-visa/" },
        summary: ZA_ETA_PILOT.has(nat) ? "You need a visa. You can apply online through the Electronic Travel Authorisation (ETA) for arrival at OR Tambo, Cape Town, King Shaka or Lanseria." : "You need a visitor visa from a South African mission or VFS centre before you travel. Visas aren't issued on arrival.",
        checklist: visitorChecklist({ purpose: p, passport: ZA_PASSPORT, ...(ZA_ETA_PILOT.has(nat) ? { form: item("ETA application", "", ZA_ETA) } : {}), extra: [item("Proof of funds", "About R3,000 per person per month.")] }),
        notes: [yf]
      };
    }
  };

  // =====================================================================
  // QATAR
  // Sources (checked 2026-11-25):
  //  https://visitqatar.com/intl-en/plan-your-trip/visas (Qatar Tourism: 102 visa-free nationalities, Hayya tourist eVisa QAR 100 for all
  //   non-GCC nationalities, Qatar-Oman joint tourist visa list, 96-hour transit visa)
  //  https://hayya.qa (GCC citizens need no visa) ; https://hukoomi.gov.qa/en/services/apply-for-issuing-work-approvals
  // The per-country visa-free lists (MOI) couldn't be read, so we point to the eVisa route that is open to everyone.
  // =====================================================================
  const QA_JOINT = S("AD AU AT BE BN CA CY DK FI FR DE GR HK HU IS IE IT JP LI LU MY MC ME NL NZ NO PL PT SM SG KR ES SE CH GB US VA");
  const QA_HAYYA = "https://hayya.qa/";

  const QA = {
    id: "QA", name: "Qatar", flag: "🇶🇦", verified: "2026-11-25",
    links: [
      ["Hayya eVisa (official)", QA_HAYYA],
      ["Visas (Visit Qatar)", "https://visitqatar.com/intl-en/plan-your-trip/visas"],
      ["Work approvals (Hukoomi)", "https://hukoomi.gov.qa/en/services/apply-for-issuing-work-approvals"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      if (nat === "QA") return { status: "citizen", summary: "Travel on your Qatari passport or ID." };
      if (GCC.has(nat)) return { status: "free", summary: "GCC citizens don't need a visa for Qatar.", checklist: [item("Passport or GCC national ID", "")] };
      if (p === "work") return {
        status: "permit", summary: "Your employer gets a work visa approval for you. After arrival you get a residence permit (QID) from the Ministry of Interior.",
        auth: { name: "Work visa + residence permit (QID)", fee: "Usually paid by employer", time: "Employer applies", url: "https://hukoomi.gov.qa/en/services/apply-for-issuing-work-approvals" },
        checklist: [item("Employment contract", ""), item("Medical examination and fingerprints", "Done in Qatar after arrival."), common.passport(passport), common.photo()]
      };
      if (p === "study") return { status: "check", summary: "Your Qatari university or school sponsors your student residence permit. We couldn't confirm the process on an official page.", checklist: [common.passport(passport)], links: [["Hukoomi (Qatar government portal)", "https://hukoomi.gov.qa/en/"]] };
      if (p === "transit") return { status: "check", summary: "Changing planes at Hamad International usually needs no visa, but we couldn't confirm this on an official page. Qatar Airways passengers with a 6+ hour layover can get a transit visa for up to 96 hours.", checklist: [common.passport(passport), item("Onward ticket", "")], links: [["Visas (Visit Qatar)", "https://visitqatar.com/intl-en/plan-your-trip/visas"]] };
      if (QA_JOINT.has(nat)) return {
        status: "free", stay: "30 days (Qatar-Oman joint tourist visa, extendable by 30)",
        summary: "No need to apply in advance: your nationality gets entry on arrival, including the Qatar-Oman joint tourist visa that covers both countries.",
        checklist: lightChecklist({ purpose: p, passport })
      };
      return {
        status: "evisa", stay: "As shown on your eVisa",
        auth: { name: "Hayya tourist eVisa (A1)", fee: "QAR 100", time: "Apply online before travel", url: QA_HAYYA },
        summary: "The Hayya tourist eVisa is open to all nationalities. Your nationality may also be among the 102 that can enter visa-free on arrival: check hayya.qa before applying.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved Hayya eVisa", "", QA_HAYYA) }),
        notes: ["Holders of residence or visas from some countries (e.g. GCC residents) may have extra options on hayya.qa."]
      };
    }
  };

  // =====================================================================
  // ISRAEL
  // Sources (checked 2026-11-26):
  //  https://new.embassies.gov.il/usa/en/node/7328 and /node/6875 (ETA-IL mandatory for visa-exempt nationals from 1 Jan 2025, NIS 25,
  //   up to 72 hours, valid 2 years, 90 days per visit; not needed when holding a valid visa)
  //  https://new.embassies.gov.il/india/en/node/7005 (Indian and Sri Lankan passports are not part of ETA-IL)
  //  https://embassies.gov.il/vienna/NewsAndEvents/Documents/2022_Foreign_Visa_to_Israel.pdf (Israel tourist visa table, 07.04.2022)
  //  https://www.gov.uk/foreign-travel-advice/israel/entry-requirements (FCDO, 18 Nov 2026: passport 90 days after arrival, entry card)
  //  https://new.embassies.gov.il/england/en/node/4924 (A/2 student visa)
  // The live gov.il list (dynamiccollectors/ashrotzarim) couldn't be read, so the exempt list is the 2022 table. TH is unclear in it.
  // =====================================================================
  const IL_EXEMPT = S("AL AD AR AU AT BS BB BY BE BZ BW BR BG CA CF CL CO CR HR CY CZ DK DM DO EC SV EE FJ FI FR GE DE GR GD GT HT HN HK HU IS IE IT JM JP KR LV LS LI LT LU MO MK MW MT MU MX FM MC MN ME NR NL NZ NO PW PA PG PY PE PH PL PT RO RU SM RS SG SK SI SB ZA ES KN LC VC SR SZ SE CH TW TO TT UA AE GB US UY VU MD");
  const IL_MFA = S("AF DZ EG ID IR IQ JO KP KW LB LY MY MR OM PK QA SA SO SD SY TN YE"); // visa + Foreign Ministry approval (2022 table)
  const IL_ETA = "https://new.embassies.gov.il/usa/en/node/7328";
  const IL_PASSPORT = "Valid at least 90 days after you arrive (UK FCDO).";

  const IL = {
    id: "IL", name: "Israel", flag: "🇮🇱", verified: "2026-11-26",
    links: [
      ["ETA-IL information (Israeli embassy)", IL_ETA],
      ["Visa requirements by country (gov.il)", "https://www.gov.il/en/departments/dynamiccollectors/ashrotzarim"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "IL") return { status: "citizen", summary: "Enter on your Israeli passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs an A/2 student visa from an Israeli embassy or consulate before you travel." : "Work needs a B/1 work visa. Your Israeli employer must first get a permit for you. We couldn't confirm the details on an official page.",
        auth: { name: p === "study" ? "A/2 student visa" : "B/1 work visa", fee: p === "study" ? "About GBP 44 (London mission)" : "Varies", time: "Apply before travel", url: p === "study" ? "https://new.embassies.gov.il/england/en/node/4924" : "https://www.gov.il/en/departments/dynamiccollectors/ashrotzarim" },
        checklist: [item(p === "study" ? "Acceptance letter from an Israeli institution" : "Approved work permit from your employer", ""), common.passport("Valid for the whole period of the visa."), common.photo()]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm Israel's airside transit rules on an official page. Ask your airline.", checklist: [common.passport(IL_PASSPORT)], links: [["Visa requirements by country (gov.il)", "https://www.gov.il/en/departments/dynamiccollectors/ashrotzarim"]] };
      if (nat === "TH") return { status: "check", summary: "We couldn't confirm whether Thai passports are visa-exempt. Ask the Israeli embassy.", checklist: [common.passport(IL_PASSPORT)], links: [["Visa requirements by country (gov.il)", "https://www.gov.il/en/departments/dynamiccollectors/ashrotzarim"]] };
      if (IL_EXEMPT.has(nat)) return {
        status: "eta", stay: "Up to 90 days",
        auth: { name: "ETA-IL", fee: "NIS 25", time: "Response within 72 hours", url: IL_ETA },
        summary: "No visa needed, but you must get an approved ETA-IL online before you fly.",
        checklist: lightChecklist({ purpose: p, passport: IL_PASSPORT + (nat === "MD" ? " Moldovans need a biometric passport." : ""), auth: item("Approved ETA-IL", "Valid up to 2 years. Apply only on the official site ending in gov.il.", IL_ETA) }),
        notes: ["You get an entry card instead of a passport stamp. Keep it until you leave."]
      };
      return {
        status: "visa",
        auth: { name: "B/2 tourist visa", fee: "Varies", time: "Apply at an Israeli embassy", url: "https://www.gov.il/en/departments/dynamiccollectors/ashrotzarim" },
        summary: (nat === "IN" || nat === "LK") ? "Your passport isn't part of the ETA-IL scheme. You need a visa from an Israeli embassy or consulate before you travel." : "You need a visa from an Israeli embassy or consulate before you travel.",
        checklist: visitorChecklist({ purpose: p, passport: IL_PASSPORT }),
        warn: IL_MFA.has(nat) ? ["Your nationality's visa also needs approval from Israel's Foreign Ministry, which can take longer."] : undefined,
        notes: ["The visa-exempt list we use dates from 2022. Confirm on gov.il before you travel."]
      };
    }
  };

  // =====================================================================
  // ARGENTINA
  // Sources (checked 2026-11-26):
  //  https://argentina.travel/en/news/argentina-visa-who-needs-to-apply-for-tourism-travel-what-are-the-requirements-and-how-to-apply
  //   (national tourism board: exempt and visa-required lists, 90 days extendable once)
  //  https://www.argentina.gob.ar/servicio/obtener-visa-de-turista-para-ingresar-la-argentina (consular tourist visa US$150)
  //  https://www.boletinoficial.gob.ar/detalleAviso/primera/328606/20250721 (Res. 316/2025: CN 30 days, DO 90 days with US visa)
  //  https://www.boletinoficial.gob.ar/detalleAviso/primera/330397/20250827 (Res. 353/2025: IN 90 days with US visa)
  //  https://eeeuu.cancilleria.gob.ar/en/node/84594 (AVE for holders of US visas, updated 01/06/2026)
  //  https://www.argentina.gob.ar/servicio/obtener-una-residencia-temporaria-como-estudiante ; https://www.argentina.gob.ar/migraciones/cuadro-tasas-migratorias
  //  https://www.gov.uk/foreign-travel-advice/argentina/entry-requirements (FCDO, 7 May 2026)
  // UY, CU and ST are unclear on the lists, so they return "check". Transit rules couldn't be confirmed.
  // =====================================================================
  const AR_EXEMPT = S("DE AD AM AU AT BB BY BO BA BR BG CA CL VA CO KR CR HR DK DM EC SV AE SK SI ES US EE FI FJ FR GE GD GR GT GY HN HK HU IE IS IL IT JM JP KZ LV LI LT LU MO MK MY MT MX MC MN ME NI NO NZ NL PA PY PE PL PT QA GB CZ RO RU KN SM VC LC RS SG ZA SE CH SR TH TT TR UA VE CY");
  const AR_US_VISA = { IN: "Up to 90 days", DO: "Up to 90 days", CN: "Up to 30 days" };
  const AR_VISA = "https://www.argentina.gob.ar/servicio/obtener-visa-de-turista-para-ingresar-la-argentina";
  const AR_AVE = "https://www.migraciones.gov.ar/ave/index.htm";

  const AR = {
    id: "AR", name: "Argentina", flag: "🇦🇷", verified: "2026-11-26",
    links: [
      ["Who needs a visa (Argentina.travel)", "https://argentina.travel/en/news/argentina-visa-who-needs-to-apply-for-tourism-travel-what-are-the-requirements-and-how-to-apply"],
      ["Tourist visa (argentina.gob.ar)", AR_VISA],
      ["AVE electronic travel authorisation", AR_AVE]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "AR") return { status: "citizen", summary: "Enter on your Argentine passport or DNI." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study longer than a short visit needs temporary residence as a student, applied for online through RADEX with Migraciones." : "Work needs temporary residence or an entry permit (permiso de ingreso) sponsored by your employer through Migraciones.",
        auth: { name: p === "study" ? "Residencia temporaria (estudiante)" : "Residencia temporaria / permiso de ingreso", fee: "ARS 100,000 (non-MERCOSUR) or ARS 50,000 (MERCOSUR)", time: "Several weeks", url: p === "study" ? "https://www.argentina.gob.ar/servicio/obtener-una-residencia-temporaria-como-estudiante" : "https://www.argentina.gob.ar/migraciones/cuadro-tasas-migratorias" },
        checklist: [item(p === "study" ? "Proof of enrolment" : "Job offer or contract", ""), item("Criminal record certificate", "Apostilled and translated into Spanish."), common.passport(), common.photo()]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm Argentina's transit rules on an official page. Ask your airline.", checklist: [common.passport()], links: [["Who needs a visa (Argentina.travel)", "https://argentina.travel/en/news/argentina-visa-who-needs-to-apply-for-tourism-travel-what-are-the-requirements-and-how-to-apply"]] };
      if (["UY", "CU", "ST"].includes(nat)) return { status: "check", summary: "Your nationality isn't clearly listed on the official visa lists. Ask the Argentine consulate.", checklist: [common.passport()], links: [["Tourist visa (argentina.gob.ar)", AR_VISA]] };
      if (AR_EXEMPT.has(nat)) return {
        status: "free", stay: "Up to 90 days (extendable once)",
        summary: "No visa needed for tourism or business visits.",
        checklist: lightChecklist({ purpose: p, passport: "Valid for your whole stay." }),
        notes: ["Passports are no longer stamped on arrival."]
      };
      if (AR_US_VISA[nat] && has(ctx, "visa:US") && (p === "tourism" || (nat === "CN" && p === "business"))) return {
        status: "resident", stay: AR_US_VISA[nat],
        summary: "With a valid US visa of a similar category you don't need an Argentine visa or the AVE.",
        checklist: lightChecklist({ purpose: p, extra: [item("Valid US visa", "Must be valid when you arrive.")] })
      };
      return {
        status: "visa",
        auth: { name: "Tourist visa", fee: "US$150", time: "Consular interview required", url: AR_VISA },
        summary: "You need a tourist visa from an Argentine consulate." + (nat === "CN" ? " Chinese citizens follow a separate bilateral process." : ""),
        checklist: visitorChecklist({ purpose: p, passport: "Valid at least 6 months, with one blank page.", photoSpec: "Two 4x4 cm photos." }),
        notes: ["If you hold a valid US visa (B1/B2 and some others) or an ESTA, you may qualify for the online AVE instead. Check the AVE nationality list."]
      };
    }
  };

  // =====================================================================
  // COLOMBIA
  // Sources (checked 2026-11-26):
  //  https://cancilleria.gov.co/normograma/compilacion/docs/resolucion_minrelaciones_5488_2022.htm (Res. 5488/2022, consolidated:
  //   Art. 3A visa-free list, Art. 3C US/Schengen visa or residence rule, Art. 4 Pacific Alliance PR, Art. 8 airport transit visa list)
  //  https://cancilleria.gov.co/normograma/compilacion/docs/resolucion_minrelaciones_12189_2026.htm (Res. 12189/2026, in force 04-09-2026: current Art. 3A)
  //  https://apps.migracioncolombia.gov.co/pre-registro/ (Check-MIG)
  //  https://www.gov.uk/foreign-travel-advice/colombia/entry-requirements (FCDO, 23 Nov 2026: 90 days, extendable to 180 a year)
  // Visa fees and processing times couldn't be read on cancilleria.gov.co.
  // =====================================================================
  const CO_FREE = S("AL DE AD AG AR AU AT AZ BS BB BE BZ BO BA BR BN BG BT CA CZ CL CY KR CR HR DK DM EC SV AE SK SI ES US EE FJ PH FI FR GE GD GR GT GY HN HU ID IE IS MH SB IL IT JM JP KZ LV LI LT LU MK MT MA MX FM MD MC ME NO NZ NL OM PW PA PG PY PE PL PT QA GB DO RO RU KN WS SM LC VA VC RS SG SE CH SR TT TR UA UY VE");
  const CO_3C = S("KH IN NI MM CN TH TW VN"); // visa-free with US/Schengen residence, or a US/Schengen visa valid 180+ days on entry
  const CO_ATV = S("AF AO BD BF CM CI EG ET ER GM GH HT IN IR KE LB ML NP NG PK SL SY SO LK SD TJ UZ");
  const CO_VISA = "https://www.cancilleria.gov.co/en/tt_ss/4-apply-colombian-visa";
  const CO_MIG = "https://apps.migracioncolombia.gov.co/pre-registro/";

  const CO = {
    id: "CO", name: "Colombia", flag: "🇨🇴", verified: "2026-11-26",
    links: [
      ["Visa exemptions (Res. 5488/2022)", "https://cancilleria.gov.co/normograma/compilacion/docs/resolucion_minrelaciones_5488_2022.htm"],
      ["Colombian visas (Cancillería)", CO_VISA],
      ["Check-MIG pre-registration", CO_MIG]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const mig = item("Check-MIG form", "Free. Fill in between 72 hours and 1 hour before your flight.", CO_MIG);
      if (nat === "CO") return { status: "citizen", summary: "Enter on your Colombian passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: (p === "study" ? "Study" : "Work") + " needs a Migrant (M) or Visitor (V) visa from Cancillería, applied for online before you travel. Visas over 90 days must be registered with Migración Colombia within 15 days of arrival.",
        auth: { name: p === "study" ? "Visitor visa (study) or Migrant visa" : "Migrant visa (M) for work", fee: "Varies", time: "Apply online", url: CO_VISA },
        checklist: [item(p === "study" ? "Enrolment letter from a Colombian institution" : "Employment contract", ""), common.passport(), common.photo()]
      };
      const pa = has(ctx, "pr:PA");
      const c3 = CO_3C.has(nat) && has(ctx, "pr:US", "pr:EU", "visa:US", "visa:SCHENGEN");
      if (p === "transit") {
        if (CO_ATV.has(nat) && !c3 && !pa) return {
          status: "visa",
          auth: { name: "Airport transit visa", fee: "Varies", time: "Apply online before travel", url: CO_VISA },
          summary: "Your nationality needs an airport transit visa even to change planes in Colombia (up to 24 hours, same airport).",
          checklist: [common.passport(), item("Onward ticket", "")]
        };
        return { status: "free", summary: "No transit visa needed to change planes. To leave the airport you need to meet the normal entry rules.", checklist: [common.passport(), item("Onward ticket", "")] };
      }
      if (CO_FREE.has(nat)) return {
        status: "free", stay: "Up to 90 days (max 180 days a year)",
        summary: "No visa needed for tourism or business visits without paid work.",
        checklist: lightChecklist({ purpose: p, passport: "Valid on entry (6 months beyond departure recommended).", extra: [mig] }),
        notes: ["San Andrés and Providencia need a separate tourist card.", "Yellow fever vaccination may be needed if arriving from a risk country or visiting some national parks."]
      };
      if (c3 || pa) return {
        status: "resident", stay: "Up to 90 days",
        summary: c3 ? "You don't need a Colombian visa because you hold US or Schengen residence, or a US or Schengen visa valid at least 180 more days." : "You don't need a Colombian visa as a permanent resident of a Pacific Alliance country (Chile, Mexico or Peru).",
        checklist: lightChecklist({ purpose: p, extra: [item(c3 ? "US or Schengen visa or residence permit" : "Permanent residence card", c3 ? "A visa must be valid at least 180 days on the day you arrive." : ""), mig] })
      };
      return {
        status: "visa",
        auth: { name: "Visitor visa (V)", fee: "Varies", time: "Apply online before travel", url: CO_VISA },
        summary: "You need a Colombian visa before you travel. Apply online through Cancillería." + (CO_3C.has(nat) ? " A US or Schengen visa valid 180+ days, or US/Schengen residence, would let you enter without one." : ""),
        checklist: visitorChecklist({ purpose: p, extra: [mig] })
      };
    }
  };

  // =====================================================================
  // PERU
  // Sources (checked 2026-11-26):
  //  RREE visa table of 16-07-2026 (PE_TABLE below) could not be fetched (blocked)
  //  https://busquedas.elperuano.pe/dispositivo/NL/1423003-3 (DS 069-2016-RE: CN visa-free with US/CA/UK/AU/Schengen visa (6 months) or PR, 180 days)
  //  https://busquedas.elperuano.pe/dispositivo/NL/1493143-11 (India: same conditions, 06-03-2017)
  //  https://elperuano.pe/normaselperuano/2016/07/24/1408499-13.html (DS 061-2016-RE: PR of CO, CL or MX visa-free, 180 days)
  //  https://busquedas.elperuano.pe/dispositivo/NL/2278394-1 (DS 012-2024-RE: Mexico, 183 days a year)
  //  https://www.gov.uk/foreign-travel-advice/peru/entry-requirements (FCDO, 26 Nov 2026: 90 in 180, max 183 in 365, passport 6 months)
  // The full official country table couldn't be read, so other nationalities return "check".
  // =====================================================================
  const PE_TABLE = "https://cdn.www.gob.pe/uploads/document/file/3284513/2315744-exoneracion-de-visas-pas-ordinario-16-07-2026-v2.pdf";
  const PE_PASSPORT = "Valid at least 6 months from arrival.";
  const PE = {
    id: "PE", name: "Peru", flag: "🇵🇪", verified: "2026-11-26",
    links: [
      ["Visa requirements by country (RREE)", PE_TABLE],
      ["Tourist visa (gob.pe)", "https://www.gob.pe/en/36240-apply-for-a-tourist-visa-to-enter-peru"],
      ["Visas by migratory status (gob.pe)", "https://www.gob.pe/12830-solicitud-de-visa-temporal-segun-calidad-migratoria"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "PE") return { status: "citizen", summary: "Enter on your Peruvian passport or DNI." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: (p === "study" ? "Study" : "Work") + " needs a temporary or resident migratory status (calidad migratoria) from Migraciones" + (p === "work" ? " as a temporary or resident worker." : " for training (formación)."),
        auth: { name: p === "study" ? "Calidad migratoria de formación" : "Calidad migratoria trabajador", fee: "Varies", time: "Apply before or after arrival", url: p === "study" ? "https://www.gob.pe/12918-solicitud-de-visa-temporal-segun-calidad-migratoria-solicitar-calidad-migratoria-temporal-por-formacion" : "https://www.gob.pe/12917-solicitud-de-visa-temporal-segun-calidad-migratoria-solicitar-calidad-migratoria-para-trabajador-temporal" },
        checklist: [item(p === "study" ? "Enrolment letter from a Peruvian institution" : "Employment contract", ""), common.passport(PE_PASSPORT), common.photo()]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm Peru's transit rules on an official page. Transit passengers at Lima pay the TUUA airport fee.", checklist: [common.passport(PE_PASSPORT)], links: [["Visa requirements by country (RREE)", PE_TABLE]] };
      if (nat === "GB") return { status: "free", stay: "Up to 90 days in 180 (max 183 days a year)", summary: "British citizens don't need a visa for tourist visits.", checklist: lightChecklist({ purpose: p, passport: PE_PASSPORT }), notes: ["Your entry is recorded electronically (virtual TAM). Keep your boarding pass."] };
      if (nat === "MX") return { status: "free", stay: "Up to 183 days a year", summary: "Mexican citizens don't need a visa for tourism (DS 012-2024-RE).", checklist: lightChecklist({ purpose: p, passport: PE_PASSPORT }) };
      if ((nat === "CN" || nat === "IN") && (p === "tourism" || p === "business") && has(ctx, "visa:US", "visa:CA", "visa:GB", "visa:AU", "visa:SCHENGEN", "pr:US", "pr:CA", "pr:GB", "pr:AU", "pr:EU")) return {
        status: "resident", stay: "Up to 180 days in 6 months",
        summary: "You don't need a Peruvian visa because you hold a US, Canadian, UK, Australian or Schengen visa (valid 6+ months) or permanent residence there.",
        checklist: lightChecklist({ purpose: p, passport: PE_PASSPORT, extra: [item("Qualifying visa or residence card", "A visa must be valid at least 6 months.")] })
      };
      if (has(ctx, "pr:PA") && p === "tourism") return {
        status: "resident", stay: "Up to 180 days in 6 months",
        summary: "As a permanent resident of Colombia, Chile or Mexico you don't need a Peruvian tourist visa (DS 061-2016-RE).",
        checklist: lightChecklist({ purpose: p, passport: PE_PASSPORT, extra: [item("Permanent residence card", "")] })
      };
      return {
        status: "check",
        summary: (nat === "CN" || nat === "IN") ? "You need a visa, unless you hold a US, Canadian, UK, Australian or Schengen visa (valid 6+ months) or residence there." : "We couldn't read Peru's official visa table for your nationality. Many nationalities are visa-free for up to 90 or 183 days. Check the RREE table.",
        checklist: [common.passport(PE_PASSPORT)],
        links: [["Visa requirements by country (RREE)", PE_TABLE], ["Tourist visa (gob.pe)", "https://www.gob.pe/en/36240-apply-for-a-tourist-visa-to-enter-peru"]]
      };
    }
  };

  // =====================================================================
  // CHILE
  // Sources (checked 2026-11-26):
  //  https://www.consulado.gob.cl/cuadro-de-visas-y-aranceles-de-chile (fee table PDF cuadro_de_visas_corregido060326.pdf, DS 296/2021:
  //   visa required list, fees, footnotes on US/Canada visa exemptions for CN, IN, DO)
  //  https://www.chile.gob.cl/blog/visas ; https://www.consulado.gob.cl/informacion-sobre-visas-para-ingresar-a-chile (Permiso de Permanencia Transitoria, 90 days)
  //  https://tramites.minrel.gov.cl/ (online visa applications)
  //  https://www.gov.uk/foreign-travel-advice/chile/entry-requirements (FCDO, 25 Nov 2026)
  // DM SC PW WS TV FM showed "visa required" in a garbled extraction, so they return "check". Transit couldn't be confirmed.
  // =====================================================================
  const CL_VISA = S("AF AO SA DZ AM AZ BH BD BY BJ BT BW BN BF BI CV KH CM TD CN CD CG KP CI CU DJ EG ER SZ ET PH GA GM GH GN GW GQ HT IN IQ IR KM MH SB JO KZ KE KG KI XK KW LA LS LB LR LY MG MW MV ML MA MR MZ MM NA NR NP NE NG OM PK PS PG CF DO RW ST SN SL SY SO LK SD SS TZ TJ TL TG TN TM UG UZ VU VE YE ZM ZW");
  const CL_UNCLEAR = S("DM SC PW WS TV FM");
  const CL_FEE = { IN: "US$42 (single) / US$76 (multiple)", NG: "US$200", CU: "US$15", PK: "US$122" };
  const CL_STAY = { BZ: "Up to 30 days", MO: "Up to 30 days", SR: "Up to 60 days (single entry)" };
  const CL_APPLY = "https://tramites.minrel.gov.cl/";

  const CL = {
    id: "CL", name: "Chile", flag: "🇨🇱", verified: "2026-11-26",
    links: [
      ["Visa and fee table (consulado.gob.cl)", "https://www.consulado.gob.cl/cuadro-de-visas-y-aranceles-de-chile"],
      ["Apply for a visa (Minrel)", CL_APPLY],
      ["Servicio Nacional de Migraciones", "https://serviciomigraciones.cl/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "CL") return { status: "citizen", summary: "Enter on your Chilean passport or ID." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: "Study or work beyond a short visit needs temporary residence from the Servicio Nacional de Migraciones. Visitors can't do paid work.",
        auth: { name: "Temporary residence (residencia temporal)", fee: "Varies", time: "Apply online", url: "https://tramites.serviciomigraciones.cl/" },
        checklist: [item(p === "study" ? "Enrolment letter from a Chilean institution" : "Employment contract", ""), common.passport(), common.photo()],
        notes: ["Working Holiday agreements exist with some countries: consulado.gob.cl/servicios/acuerdos-working-holiday."]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm Chile's transit rules on an official page. Ask your airline.", checklist: [common.passport()], links: [["Information on visas (consulado.gob.cl)", "https://www.consulado.gob.cl/informacion-sobre-visas-para-ingresar-a-chile"]] };
      if (CL_UNCLEAR.has(nat)) return { status: "check", summary: "We couldn't read Chile's official table clearly for your nationality. Check the consulate's visa table.", checklist: [common.passport()], links: [["Visa and fee table (consulado.gob.cl)", "https://www.consulado.gob.cl/cuadro-de-visas-y-aranceles-de-chile"]] };
      const tc = item("Tourist card (tarjeta de turismo)", "Given on arrival. Keep it until you leave.");
      if (!CL_VISA.has(nat)) return {
        status: "free", stay: CL_STAY[nat] || "Up to 90 days",
        summary: "No visa needed for tourism or business visits.",
        checklist: lightChecklist({ purpose: p, passport: "Valid beyond your departure date.", extra: [tc] }),
        notes: ["Easter Island (Rapa Nui) has its own entry form."]
      };
      const cnOk = nat === "CN" && has(ctx, "visa:US", "visa:CA", "pr:US");
      const inOk = (nat === "IN" || nat === "DO") && has(ctx, "visa:US", "pr:US");
      if (cnOk || inOk) return {
        status: "resident", stay: "Up to 90 days",
        summary: "You don't need a Chilean visa because you hold a " + (nat === "CN" ? "US or Canadian" : "US") + " visa or a US Green Card, valid at least 6 more months.",
        checklist: lightChecklist({ purpose: p, extra: [item("Qualifying visa or Green Card", "Valid at least 6 months. Transit (C) visas don't count."), tc] })
      };
      return {
        status: "visa",
        auth: { name: "Tourist visa (permanencia transitoria)", fee: CL_FEE[nat] || "Varies by nationality", time: "Apply online, then consulate", url: CL_APPLY },
        summary: "You need a visa before you travel. Apply online through Minrel's consular system.",
        checklist: visitorChecklist({ purpose: p }),
        notes: nat === "CN" ? ["A US or Canadian visa (not C or transit) or a US Green Card valid 6+ months exempts you."] : (nat === "DO") ? ["A US visa (not C) or Green Card valid 6+ months exempts you."] : undefined
      };
    }
  };

  // =====================================================================
  // COSTA RICA
  // Sources (checked 2026-11-26):
  //  https://uned.ac.cr/planificacion/dic/images/internacionalizacion/DIRECTRICES_GENERALES_DE_VISAS_DE_INGRESO_Y_PERMANENCIA_PARA_NO_RESIDENTES_DG-55-03-2023.pdf
  //   (DGME directive DG-55-03-2023: groups 1 to 4, US/Canada and EU/UK residence exemption, airport transit visa list)
  //  https://oaice.ucr.ac.cr/sites/default/files/2025-11/06.%20Informaci%C3%B3n%20de%20visas%20de%20ingreso%20y%20permanencia%20para%20no%20residentes%20en%20Costa%20Rica_1.pdf
  //   (UCR summary of directive AJ-484-11-2025: group 1 now 180 days, group 2 30 days)
  //  https://www.gov.uk/foreign-travel-advice/costa-rica/entry-requirements (FCDO, 25 Nov 2026: UK up to 180 days, yellow fever)
  // The November 2025 directive itself couldn't be read (migracion.go.cr blocked). MR and PK reportedly moved to group 4: "check".
  // =====================================================================
  const CR_G1 = S("DE AD AR AU AT BS BB BE BR BG CA HR CL CY DK AE SK SI ES QA US EE FI FR HU IE IS IL IT JP LV LI LT LU MT MX ME NO NZ NL PA PY PL PT MC SM PE RS ZA GB CZ KR GR RO VA SG SE CH TT UA UY");
  const CR_G2 = S("AG BZ BO DM SV BN RU PH FJ GD GT GY HN MH SB KI MY MV MU FM NR PW TO WS KN VC LC ST SC SR TW TV TR VU");
  const CR_G4 = S("AF AZ BD CU ER ET HT KZ KG IR IQ JM MM PS SY KP SO LK TJ TM UZ");
  const CR_ATV = S("AZ CM CU HT IN KZ KG NI TJ TM UZ VE");
  const CR_VISAS = "https://migracion.go.cr/visas/";

  const CR = {
    id: "CR", name: "Costa Rica", flag: "🇨🇷", verified: "2026-11-26",
    links: [
      ["Visas (Migración Costa Rica)", CR_VISAS],
      ["Visa directive DG-55-03-2023", "https://uned.ac.cr/planificacion/dic/images/internacionalizacion/DIRECTRICES_GENERALES_DE_VISAS_DE_INGRESO_Y_PERMANENCIA_PARA_NO_RESIDENTES_DG-55-03-2023.pdf"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const yf = "Yellow fever certificate needed if arriving from a country with transmission risk.";
      if (nat === "CR") return { status: "citizen", summary: "Enter on your Costa Rican passport." };
      if (p === "study" || p === "work") return {
        status: "check",
        summary: "Study or work needs a residence or special category from the Dirección General de Migración y Extranjería. We couldn't confirm the names and fees on an official page.",
        checklist: [common.passport()],
        links: [["Migración Costa Rica", "https://migracion.go.cr/"]]
      };
      if (nat === "MR" || nat === "PK") return { status: "check", summary: "Your nationality's visa group may have changed in the November 2025 directive. Ask the Costa Rican consulate.", checklist: [common.passport()], links: [["Visas (Migración Costa Rica)", CR_VISAS]] };
      const usca = has(ctx, "pr:US", "pr:CA", "visa:US", "visa:CA");
      const eu = has(ctx, "pr:EU", "pr:GB");
      if (p === "transit") {
        if (CR_ATV.has(nat) && !usca && !eu) return { status: "visa", auth: { name: "Airport transit visa", fee: "Varies", time: "Apply at a consulate", url: CR_VISAS }, summary: "Your nationality needs a transit visa even to change planes in Costa Rica.", checklist: [common.passport(), item("Onward ticket and visa for final destination", "")] };
        return { status: "free", summary: "No transit visa needed to change planes. To leave the airport you must meet the normal entry rules.", checklist: [common.passport(), item("Onward ticket", "")] };
      }
      const entry = [item("Proof of funds", "At least US$100 per month of stay."), common.ticket()];
      if (CR_G1.has(nat)) return {
        status: "free", stay: "Up to 180 days (officer decides)",
        summary: "No visa needed. The officer decides how many days you get, up to 180.",
        checklist: [common.passport("Valid at least 1 day beyond your stay."), ...entry, common.stay()],
        notes: [yf, "Overstaying costs US$100 per month and can lead to an entry ban."]
      };
      if (CR_G2.has(nat)) return {
        status: "free", stay: "Up to 30 days (extendable to 90)",
        summary: "No visa needed for stays of up to 30 days.",
        checklist: [common.passport("Valid at least 90 days from arrival."), ...entry, common.stay()],
        notes: [yf]
      };
      if (usca || eu) return {
        status: "resident", stay: "Up to 30 days",
        summary: "You don't need a Costa Rican visa because you hold " + (usca ? "a multiple-entry US or Canadian visa, or residence there," : "EU, Schengen or UK residence") + " valid at least 90 days from arrival.",
        checklist: [common.passport("Valid at least 6 months from arrival."), item(usca ? "Multiple-entry US or Canadian visa or residence" : "Residence permit allowing multiple entries", "Valid at least 90 days from arrival. US C1/C2/C3 transit visas don't count."), ...entry],
        warn: ["The November 2025 directive reportedly relaxed these validity rules. We couldn't read it, so we show the stricter 2023 rule."],
        notes: [yf]
      };
      return {
        status: "visa",
        auth: { name: CR_G4.has(nat) ? "Restricted visa (visa restringida)" : "Consular visa", fee: "Varies", time: CR_G4.has(nat) ? "Approved by the Restricted Visa Commission" : "Apply at a consulate", url: CR_VISAS },
        summary: CR_G4.has(nat) ? "Your nationality needs a restricted visa, approved in advance by Costa Rica's Restricted Visa Commission." : "You need a visa from a Costa Rican consulate before you travel.",
        checklist: visitorChecklist({ purpose: p, passport: "Valid at least 6 months from arrival." }),
        notes: [yf, "Holders of a US or Canadian multiple-entry visa, or EU/UK residence, may be exempt."]
      };
    }
  };

  // =====================================================================
  // DOMINICAN REPUBLIC
  // Sources (checked 2026-11-26):
  //  https://servicios360.mirex.gob.do/visas/ (MIREX, 13 Apr 2026: visa types; Decree 691-07 exemption for US/Canada/UK/Schengen visa or PR)
  //  https://www.godominicanrepublic.com/travel/entry-requirements and /travel/faqs (Ministry of Tourism: examples of visa-free
  //   nationalities, eTicket, yellow fever rules)
  //  https://migracion.gob.do/en/dgm-announces-extension-simplifying-entry-for-tourists-starting-december-1st/ (DGM, passport rule to 31 Dec 2026)
  //  https://www.gov.uk/foreign-travel-advice/dominican-republic/entry-requirements (FCDO, 12 Nov 2026: 30 days, extendable to 120)
  // The full visa-exempt list (MIREX interactive checker) couldn't be read, so only nationalities named by the government are "free".
  // =====================================================================
  const DO_FREE = union(EU, S("US CA GB RU UA KZ MX JP IL"));
  const DO_ET = "https://eticket.migracion.gob.do/";
  const DO_CHECKER = "https://consultas.mirex.gob.do/servicios/visas/consulta-de-requisitos-para-extranjeros-ingresar-a-la-republica-dominicana";

  const DO = {
    id: "DO", name: "Dominican Republic", flag: "🇩🇴", verified: "2026-11-26",
    links: [
      ["Visa requirements checker (MIREX)", DO_CHECKER],
      ["eTicket entry form (official)", DO_ET],
      ["Visa types (MIREX)", "https://servicios360.mirex.gob.do/visas/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay until 31 Dec 2026 for US, Canada, UK, EU, AR, BR, CL, CO and EC citizens and holders of their visas; otherwise at least 6 months.";
      const et = item("eTicket (entry and exit form)", "Free and mandatory for flights. Complete before check-in.", DO_ET);
      const yf = "Yellow fever certificate needed if arriving from Venezuela or some Brazilian states.";
      if (nat === "DO") return { status: "citizen", summary: "Enter on your Dominican passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a student visa (E) from a Dominican consulate." : "Work needs a business visa with labour purposes (NM1). Your job offer must be registered with the Ministry of Labour, and you register with Migración within 30 days of arrival.",
        auth: { name: p === "study" ? "Student visa (E)" : "Business visa with labour purposes (NM1)", fee: "See consular fees", time: "10 to 20 business days", url: "https://servicios360.mirex.gob.do/visas/" },
        checklist: [item(p === "study" ? "Admission letter" : "Job offer registered with the Ministry of Labour", ""), item("Police and medical certificates", ""), common.passport("Valid at least 6 months."), common.photo()]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm the Dominican Republic's transit rules on an official page. Ask your airline.", checklist: [common.passport()], links: [["Visa requirements checker (MIREX)", DO_CHECKER]] };
      if (DO_FREE.has(nat)) return {
        status: "free", stay: "30 days (longer stays pay a fee on departure)",
        summary: "No visa needed for tourism. The tourist card is included in most air fares.",
        checklist: lightChecklist({ purpose: p, passport, extra: [et] }),
        notes: [yf]
      };
      if (p === "tourism" && has(ctx, "pr:US", "pr:CA", "pr:GB", "pr:EU", "visa:US", "visa:CA", "visa:GB", "visa:SCHENGEN")) return {
        status: "resident",
        summary: "You don't need a Dominican visa for tourism because you hold permanent residence or a valid multiple-entry visa from the US, Canada, the UK or a Schengen country (Decree 691-07).",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Multiple-entry visa or residence card", "Must be valid."), et] }),
        notes: [yf]
      };
      return {
        status: "check",
        summary: "We couldn't confirm your nationality on the official visa list. Use MIREX's checker or ask a Dominican consulate. A US, Canada, UK or Schengen multiple-entry visa or residence lets you visit without a visa.",
        checklist: [common.passport(passport), et],
        links: [["Visa requirements checker (MIREX)", DO_CHECKER]]
      };
    }
  };

  // =====================================================================
  // JAMAICA
  // Sources (checked 2026-11-26):
  //  https://embwashington.mfaft.gov.jm/pdf/Country-Listing-March-3-2025.pdf (PICA/MFAFT country listing, updated 13 Mar 2025)
  //  https://www.embwashington.mfaft.gov.jm/visitor_to_jamaica (passport 6 months, 72-hour transit, processing 10 to 15 business days)
  //  https://jca.gov.jm/individual/passenger/ and https://jis.gov.jm/major-uptick-in-use-of-online-c5-form/ (C5 form, enterjamaica.gov.jm)
  //  https://www.mlss.gov.jm/departments/work-permit/ ; https://missions.mfaft.gov.jm/congenmiami/?p=33827 (students)
  //  https://www.gov.uk/foreign-travel-advice/jamaica/entry-requirements (FCDO, 6 May 2026: yellow fever)
  // WS, AE, SV and GT read inconsistently in the PDF, so they return "check".
  // =====================================================================
  const JM_COMMON = S("AG AU BS BD BB BZ BN BW CA CY DM FJ GM GH GD GY IN KE KI LS MW MY MT MU MZ NA NR NZ PG KN LC VC SC SL SG SB ZA SZ TO TT TV UG GB TZ VU ZM SR");
  const JM_90 = S("BE BR CL DK FI DE IS IE IL IT KR LI LU MX NL NO RU SM ES SE CH TR");
  const JM_30 = S("AR AT CN HK MO CO CR CZ EC FR GR HU JP MC PA PL PT SK UA UY VE");
  const JM_COND_VISA = S("AL BY BA BG HR KZ MK MD ME RO RS HN"); // US/CA/UK/Schengen visa + vaccination proof
  const JM_COND_VAX = S("EE LV LT SI");
  const JM_COND_YF = S("BO PY PE");
  const JM_POE = S("AD AM AZ GE KG TJ TM UZ XK PS TW");
  const JM_UNCLEAR = S("WS AE SV GT");
  const JM_C5 = "https://enterjamaica.gov.jm/";
  const JM_LIST = "https://embwashington.mfaft.gov.jm/pdf/Country-Listing-March-3-2025.pdf";

  const JM = {
    id: "JM", name: "Jamaica", flag: "🇯🇲", verified: "2026-11-26",
    links: [
      ["Visa requirements by country (MFAFT)", JM_LIST],
      ["C5 immigration and customs form", JM_C5],
      ["Visiting Jamaica (Embassy Washington)", "https://www.embwashington.mfaft.gov.jm/visitor_to_jamaica"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with 2 blank pages.";
      const c5 = item("C5 form", "Free and mandatory. Fill it in at enterjamaica.gov.jm. Don't pay look-alike sites.", JM_C5);
      const yf = "Yellow fever certificate needed if arriving from a country with transmission risk.";
      if (nat === "JM") return { status: "citizen", summary: "Enter on your Jamaican passport." };
      if (p === "work") return {
        status: "permit",
        summary: "Your employer applies for a work permit from the Ministry of Labour and Social Security. Commonwealth citizens need one too. Non-Commonwealth citizens also need a work visa.",
        auth: { name: "Work permit", fee: "Paid after approval", time: "Employer applies", url: "https://www.mlss.gov.jm/departments/work-permit/" },
        checklist: [item("Job offer", ""), common.passport(passport), common.photo()]
      };
      if (p === "transit") {
        if (nat === "CU") return { status: "visa", summary: "Cuban passport holders need a visa even to transit Jamaica.", auth: { name: "Transit visa", fee: "US$35", time: "10 to 15 business days", url: "https://www.embwashington.mfaft.gov.jm/visitor_to_jamaica" }, checklist: [common.passport(passport), item("Confirmed onward ticket", "")] };
        return { status: "free", summary: "No transit visa needed for stays of up to 72 hours with a confirmed onward ticket.", checklist: [common.passport(passport), item("Confirmed onward ticket", "")] };
      }
      if (JM_UNCLEAR.has(nat)) return { status: "check", summary: "The official country list isn't clear for your nationality. Ask the Jamaican embassy.", checklist: [common.passport(passport), c5], links: [["Visa requirements by country (MFAFT)", JM_LIST]] };
      const study = p === "study" ? [item("Acceptance letter and funds for one year", "Students over 16 register as aliens with PICA after arrival.")] : [];
      const free = (stay, extra, cond) => ({
        status: "free", stay,
        summary: (cond || "No visa needed.") + (p === "study" ? " Students also need an acceptance letter and must register with PICA." : " The immigration officer decides your length of stay."),
        checklist: lightChecklist({ purpose: p, passport, extra: [...(extra || []), ...study, c5] }),
        notes: [yf]
      });
      if (JM_COMMON.has(nat)) return free(nat === "ZA" ? "Up to 90 days" : nat === "GB" ? "Usually up to 90 days" : "Officer decides");
      if (nat === "US") return free("Up to 6 months");
      if (nat === "DO") return free("Up to 180 days");
      if (JM_90.has(nat)) return free("Up to 90 days");
      if (JM_30.has(nat) && !(nat === "CN" && p !== "tourism")) return free("Up to 30 days", [], nat === "CN" ? "No visa needed for tourism of up to 30 days." : undefined);
      const shortTrip = p === "tourism";
      if (shortTrip && JM_COND_VAX.has(nat)) return free("Up to 30 days", [item("Proof of measles, rubella and polio vaccination", "")], "No visa needed for tourism of up to 30 days.");
      if (shortTrip && JM_COND_YF.has(nat)) return free("Up to 30 days", [item("Yellow fever vaccination certificate", "")], "No visa needed for tourism of up to 30 days.");
      if (shortTrip && JM_COND_VISA.has(nat) && has(ctx, "visa:US", "visa:CA", "visa:GB", "visa:SCHENGEN")) return {
        status: "resident", stay: "Up to 30 days",
        summary: "You don't need a visa for tourism of up to 30 days because you hold a US, Canadian, UK or Schengen visa.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Valid US, Canadian, UK or Schengen visa", ""), item("Proof of measles, rubella and polio vaccination", ""), c5] })
      };
      if (nat === "HT" && p === "business" && has(ctx, "visa:US", "visa:CA", "visa:GB", "visa:SCHENGEN")) return {
        status: "resident", summary: "Bona fide Haitian business travellers with a valid US, Canadian, UK or Schengen visa don't need a Jamaican visa.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Valid US, Canadian, UK or Schengen visa", ""), c5] })
      };
      if (JM_POE.has(nat) && p !== "study") return {
        status: "voa",
        summary: "Your visa is issued on arrival in Jamaica." + (["XK", "PS", "TW"].includes(nat) ? " You also need an Affidavit of Identity." : ""),
        checklist: lightChecklist({ purpose: p, passport, extra: [...(["XK", "PS", "TW"].includes(nat) ? [item("Affidavit of Identity", "", "https://www.embwashington.mfaft.gov.jm/pdf/affidavit_of_identity.pdf")] : []), c5] }),
        notes: [yf]
      };
      const fee = { NG: "US$20", PK: "US$80", PH: "US$25", CU: "US$35", VN: "US$40", EG: "US$25", CM: "US$20", HT: "US$18", CN: "US$60" }[nat];
      return {
        status: "visa",
        auth: { name: "Visa (apply before arrival)", fee: fee ? fee + " + US$15 consular fee" : "Varies by nationality", time: "10 to 15 business days (apply 3 to 6 weeks ahead)", url: "https://www.embwashington.mfaft.gov.jm/visitor_to_jamaica" },
        summary: "You need a visa from a Jamaican embassy or consulate before you travel.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [...study, c5] }),
        notes: [yf]
      };
    }
  };

  // =====================================================================
  // CUBA
  // Sources (checked 2026-11-26):
  //  https://www.gov.uk/foreign-travel-advice/cuba/entry-requirements (FCDO, 26 Nov 2026: tourist card / e-Visa before travel,
  //   D'Viajeros within 72 hours, passport 6 months after arrival and 3 months after departure)
  //  https://travel.gc.ca/destinations/cuba (Government of Canada, 5 Oct 2026: e-Visa, 90 days extendable, medical insurance)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Cuba.html (OFAC rules for US citizens)
  //  https://cubaminrex.cu/sites/default/files/2019-08/Visa%20Waiver%20Agreements%202018.pdf (MINREX visa-waiver list, 2018: too old to rely on)
  // No Cuban government site could be read, so only GB and CA (confirmed by their governments) get a full answer.
  // =====================================================================
  const CU_DV = "https://dviajeros.mitrans.gob.cu/";
  const CU = {
    id: "CU", name: "Cuba", flag: "🇨🇺", verified: "2026-11-26",
    links: [
      ["D'Viajeros arrival form (official)", CU_DV],
      ["Cuban consulates (MINREX)", "https://misiones.cubaminrex.cu/"],
      ["Cuba entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/cuba/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after arrival.";
      const dv = item("D'Viajeros form", "Free. Complete within 72 hours before arrival and show the QR code.", CU_DV);
      const ins = item("Travel medical insurance", "Mandatory. Bring proof; otherwise you may have to buy Cuban insurance on arrival.");
      if (nat === "CU") return { status: "citizen", summary: "Enter on your Cuban passport." };
      if (nat === "US" && p !== "transit") return {
        status: "check",
        summary: "US law (OFAC) doesn't allow tourism in Cuba. Travel must fit one of 12 authorised categories. You also need a Cuban visa or tourist card, D'Viajeros and non-US medical insurance (usually in the ticket from the US).",
        checklist: [common.passport("Valid at least 6 months, with 2 blank pages."), dv, ins],
        links: [["Cuba travel (travel.state.gov)", "https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Cuba.html"]]
      };
      if ((nat === "GB" || nat === "CA") && (p === "tourism")) return {
        status: "evisa", stay: "Up to 90 days (extendable in Cuba)",
        auth: { name: "Tourist card (e-Visa)", fee: "Varies by seller", time: "Get it before you travel", url: "https://tramites.consular.cu/" },
        summary: "You need a tourist card (now usually an e-Visa) before you travel. Get it from the Cuban embassy, your tour operator or airline, or the official e-Visa portal." + (nat === "CA" ? " It's usually included in packages and direct flights from Canada." : ""),
        checklist: lightChecklist({ purpose: p, passport: nat === "GB" ? passport + " Also valid 3 months after you leave." : passport, auth: item("Tourist card / e-Visa code", "A 10-character code you enter on D'Viajeros."), extra: [dv, ins] }),
        notes: ["Yellow fever certificate needed if arriving from a risk country."]
      };
      return {
        status: "check",
        summary: p === "tourism" ? "Most visitors need a tourist card (e-Visa) before travel, and some nationalities need a consular visa. We couldn't read Cuba's official list. Ask a Cuban consulate." : "We couldn't confirm Cuba's rules for this purpose on an official page. Ask a Cuban consulate.",
        checklist: [common.passport(passport), dv, ins],
        links: [["Cuban consulates (MINREX)", "https://misiones.cubaminrex.cu/"]]
      };
    }
  };

  // =====================================================================
  // KENYA
  // Sources (checked 2026-11-26):
  //  https://www.etakenya.go.ke/general-information (exempt nationalities: EAC 180 days, 90-day and 60-day lists; transit)
  //  https://www.etakenya.go.ke/faqs (eTA from US$30, about 3 working days, apply 2 weeks ahead)
  //  https://berlin.mfa.go.ke/news/mandatory-inbound-travel-health-insurance-for-travellers-to-kenya (from 5 Oct 2026, up to US$44)
  //  https://immigration.go.ke/students-pass/ (US$100 a year) ; https://fns.immigration.go.ke/infopack/permits/classD/ (Class D, KES 20,000)
  //  https://www.gov.uk/foreign-travel-advice/kenya/entry-requirements (FCDO, 6 Nov 2026)
  // =====================================================================
  const KE_EAC = S("BI CD RW SS TZ UG");
  const KE_90 = S("BB BZ BW BN CY DM ER SZ ET FJ GM GH GD GY JM KI LS MY MV MW MU MZ NA NR PG KM WS SM SL SG SB ZA KN LC VC BS TO TT CG TV VU ZM ZW");
  const KE_60 = S("DZ AO BJ BF CV CM CF TD CI DJ EG GQ GA GN GW LR MG ML MR MA NE NG ST SN SC SD TG TN");
  const KE_ETA = "https://www.etakenya.go.ke/";

  const KE = {
    id: "KE", name: "Kenya", flag: "🇰🇪", verified: "2026-11-26",
    links: [
      ["Kenya eTA (official)", KE_ETA],
      ["Who is exempt (eTA Kenya)", "https://www.etakenya.go.ke/general-information"],
      ["Department of Immigration Services", "https://immigration.go.ke/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with 2 blank pages.";
      const ins = item("Kenyan travel health insurance", "Mandatory since 5 Oct 2026: buy the government policy (up to US$44) at etakenya.go.ke. Foreign policies aren't accepted.", KE_ETA);
      const yf = "Yellow fever certificate needed if arriving from a risk country.";
      if (nat === "KE") return { status: "citizen", summary: "Enter on your Kenyan passport or ID." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a Student's Pass from the Department of Immigration Services." : "Work needs a work permit (Class D for employment), applied for online through eFNS.",
        auth: { name: p === "study" ? "Student's Pass" : "Work Permit Class D", fee: p === "study" ? (KE_EAC.has(nat) ? "Free for EAC citizens" : "US$100 a year") : "KES 20,000 processing + issue fee", time: "Apply before travel", url: p === "study" ? "https://immigration.go.ke/students-pass/" : "https://fns.immigration.go.ke/infopack/permits/classD/" },
        checklist: [item(p === "study" ? "Letter from a Kenyan institution" : "Job offer and contract", ""), item("Police clearance", ""), common.passport(passport), common.photo()]
      };
      if (p === "transit") return { status: "free", summary: "No eTA needed if you stay on the plane or transfer without leaving the airport.", checklist: [common.passport(passport), item("Onward boarding pass", "Stay airside.")] };
      if (KE_EAC.has(nat)) return { status: "free", stay: "Up to 180 days", summary: "East African Community citizens don't need a visa or eTA.", checklist: lightChecklist({ purpose: p, passport }), notes: [yf] };
      const stay = KE_90.has(nat) ? "Up to 90 days" : KE_60.has(nat) ? "Up to 60 days" : null;
      if (stay) return { status: "free", stay, summary: "No visa or eTA needed, but you must buy Kenya's mandatory travel health insurance.", checklist: lightChecklist({ purpose: p, passport, extra: [ins] }), notes: [yf] };
      return {
        status: "eta", stay: "As shown on your eTA",
        auth: { name: "Electronic Travel Authorisation (eTA)", fee: "From US$30", time: "About 3 working days (apply 2 weeks ahead)", url: KE_ETA },
        summary: "You need an eTA, applied for online before you travel. There are no visas on arrival.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eTA", "Needs a selfie, itinerary and accommodation booking.", KE_ETA), extra: [ins] }),
        notes: [yf]
      };
    }
  };

  // =====================================================================
  // TANZANIA
  // Sources (checked 2026-11-27):
  //  https://visa.immigration.go.tz/guidelines (eVisa portal: who is exempt, VOA special-permission list, fees, referral processing)
  //  https://www.my.tzembassy.go.tz/services/category/visa-information (exempt list and referral list)
  //  https://www.sa.tzembassy.go.tz/uploads/forms/List_of_Countries_with_VISA_Eligibility.pdf (shorter lists that disagree in places)
  //  https://www.us.tzembassy.go.tz/services/type-of-visa (US citizens: US$100 multiple entry)
  //  https://eservices.immigration.go.tz/online/web/permit/guidelines (residence permits A/B/C, version 2024.3)
  //  https://www.gov.uk/foreign-travel-advice/tanzania/entry-requirements (FCDO, 30 Oct 2026: VOA, 6 months passport, mandatory insurance)
  //  https://www.norway.no/en/tanzania/norway-tanzania/news-events/mandatory-travel-insurance/ (NIC insurance US$44 from 1 Oct 2026)
  // Exempt list = embassy list entries that also fit the eVisa portal's rule (EAC, SADC except Comoros, Commonwealth except
  // GB CA NG IN PK AU NZ). Entries the sources disagree on return "check".
  // =====================================================================
  const TZ_FREE = S("AG BS BB BZ BN BW BI CY DM GM GH GD GY JM KE KI LS MW MY MG MT MU MZ NA NR PG RW WS SC SG SZ SB KN LC VC ZA SS TT TO TV VU UG ZM ZW");
  const TZ_REFERRAL = S("AF AZ BD TD DJ ER GQ KZ KG LB ML MR NE PS SN SO LK SL TJ TM UZ NG PK IQ SY YE IR");
  const TZ_UNCLEAR = S("RO HK MO CD AO CM AU MA");
  const TZ_EV = "https://visa.immigration.go.tz/";

  const TZ = {
    id: "TZ", name: "Tanzania", flag: "🇹🇿", verified: "2026-11-27",
    links: [
      ["Tanzania eVisa (official)", TZ_EV],
      ["eVisa guidelines and fees", "https://visa.immigration.go.tz/guidelines"],
      ["Immigration Department", "https://www.immigration.go.tz/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after arrival, with a blank page.";
      const ins = item("Tanzanian inbound travel insurance", "Mandatory since 1 Oct 2026: US$44 (mainland, NIC) or the Zanzibar (ZIC) policy, bought on arrival or online. EAC and SADC residents are exempt.");
      const yf = "Yellow fever certificate needed if arriving from a risk country.";
      if (nat === "TZ") return { status: "citizen", summary: "Enter on your Tanzanian passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a Student Pass from the Immigration Department, applied for online." : "Work needs a work permit from the Labour Commissioner, then a Class B residence permit from Immigration.",
        auth: { name: p === "study" ? "Student Pass" : "Residence Permit Class B", fee: p === "study" ? "Around US$200 (EAC citizens free)" : "B-1 US$2,000", time: "Apply before travel", url: p === "study" ? "https://eservices.immigration.go.tz/online/web/pass/apply" : "https://eservices.immigration.go.tz/online/web/permit/guidelines" },
        checklist: [item(p === "study" ? "Admission letter from a Tanzanian institution" : "Approved work permit and contract", ""), common.passport(passport), common.photo()]
      };
      if (TZ_UNCLEAR.has(nat)) return {
        status: "check",
        summary: "Tanzania's official lists disagree on your nationality, so we can't say whether you need a visa. Ask a Tanzanian embassy, or apply for an eVisa to be safe.",
        checklist: [common.passport(passport), ins],
        links: [["eVisa guidelines (official)", "https://visa.immigration.go.tz/guidelines"]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "Leaving the airport needs a transit visa (US$30, up to 7 days, with an onward ticket)" + (TZ_FREE.has(nat) ? ", unless you're visa-exempt" : "") + ". We couldn't confirm the rule for staying airside.",
        checklist: [common.passport(passport), item("Onward ticket", "And a visa for your next country.")]
      };
      if (TZ_FREE.has(nat)) return { status: "free", stay: "Up to 90 days", summary: "No visa needed, but you must buy Tanzania's mandatory travel insurance.", checklist: lightChecklist({ purpose: p, passport, extra: [ins] }), notes: [yf] };
      if (TZ_REFERRAL.has(nat)) return {
        status: "visa",
        auth: { name: "Referral visa (approved in Dar es Salaam)", fee: "From US$50", time: "No fixed time: apply at least 2 months ahead", url: TZ_EV },
        summary: "Your nationality is on Tanzania's referral list: the visa needs approval from the Commissioner General. Apply online at least 2 months ahead and don't book flights until it's approved. No visa on arrival.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [ins] }),
        notes: [yf]
      };
      const fee = p === "business" ? "US$250" : nat === "US" ? "US$100 (US citizens get a multiple-entry visa)" : "US$50 single entry";
      return {
        status: "evisa", stay: "Up to 90 days",
        auth: { name: p === "business" ? "Business visa" : "Ordinary visa", fee, time: "Up to 10 days", url: TZ_EV },
        summary: "Apply online for an eVisa before you travel. A single-entry visa is also sold on arrival at main entry points, but applying ahead is recommended.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "Print the grant notice.", TZ_EV), extra: [ins] }),
        notes: [yf, "Multiple-entry visas are not issued on arrival."]
      };
    }
  };

  // =====================================================================
  // SRI LANKA
  // Sources (checked 2026-11-27):
  //  https://www.immigration.gov.lk/content/files/visa/Free%20Tourist%20Visas%20for%20Nationals%20of%2040%20Selected%20Countries.pdf (24 May 2026)
  //  https://documents.gov.lk/view/egz/2026/5/2490-02_E.pdf (Gazette 2490/02: free ETA for 40 countries, 25.05.2026 to 24.11.2026)
  //  https://www.eta.gov.lk/slvisa/ and https://eta.gov.lk/etaslvisa/etaNavServ (ETA rules, sponsor route for CM NG CI GH AF, TW XK SY)
  //  https://www.immigration.gov.lk/pages_e.php?id=45 (fees) ; https://www.eta.gov.lk/slvisa/images/Chart%2001.pdf (fee chart)
  //  https://www.immigration.gov.lk/pages_e.php?id=14 (visa categories, passport) ; https://www.immigration.gov.lk/pages_e.php?id=18 (residence visas)
  //  https://www.gov.uk/foreign-travel-advice/sri-lanka/entry-requirements (FCDO, 21 Sep 2026: transit under 24 hours)
  // The free-ETA scheme's gazetted end date (24 Nov 2026) has passed; eta.gov.lk still shows it as free. No extension gazette found.
  // =====================================================================
  const LK_FREE40 = S("AU AT BH BY BE CA CN CZ DK FI FR DE IN ID IR IL IT JP KZ KW MY NP NL NZ NO OM PK PL QA RU SA KR ES SE CH TH TR AE GB US");
  const LK_RECIP = S("MV SC SG");
  const LK_SPONSOR = S("CM NG CI GH AF TW XK SY");
  const LK_SAARC = S("BD BT");
  const LK_ETA = "https://www.eta.gov.lk/slvisa/";

  const LK = {
    id: "LK", name: "Sri Lanka", flag: "🇱🇰", verified: "2026-11-27",
    links: [
      ["Sri Lanka ETA (official)", LK_ETA],
      ["Visa fees (Department of Immigration)", "https://www.immigration.gov.lk/pages_e.php?id=45"],
      ["Department of Immigration and Emigration", "https://www.immigration.gov.lk/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from arrival.";
      if (nat === "LK") return { status: "citizen", summary: "Enter on your Sri Lankan passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a Residence Visa (education), recommended by the Ministry of Higher Education (university) or your embassy (other courses)." : "Work needs a Residence Visa (employment), recommended by the BOI or the relevant ministry.",
        auth: { name: "Residence Visa", fee: "US$200 a year", time: "Apply at the Battaramulla head office", url: "https://www.immigration.gov.lk/pages_e.php?id=18" },
        checklist: [item(p === "study" ? "Admission letter and recommendation" : "Job offer and recommendation letter", ""), item("Health Protection Plan", "Required for residence visas."), common.passport(passport), common.photo()]
      };
      if (p === "transit") return { status: "free", summary: "No visa needed if your connecting flight leaves within 24 hours. For longer transits a free 48-hour transit visa is available.", checklist: [common.passport(passport), item("Onward boarding pass", "")] };
      if (LK_SPONSOR.has(nat)) return {
        status: "visa",
        summary: "You can't get an ETA online on your own. A Sri Lankan sponsor must apply for you at the Department of Immigration head office in Battaramulla.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Sponsor letter and affidavit", "From your Sri Lankan sponsor."), item("Police clearance", "From your home country.")] }),
        links: [["ETA rules (official)", "https://eta.gov.lk/etaslvisa/etaNavServ"]]
      };
      const free = LK_FREE40.has(nat) || LK_RECIP.has(nat);
      const paid = p === "business" ? (LK_SAARC.has(nat) ? "US$30" : "US$55") : (LK_SAARC.has(nat) ? "US$20" : "US$50");
      return {
        status: "eta", stay: nat === "MV" ? "Up to 90 days" : "30 days, double entry",
        auth: { name: "Electronic Travel Authorisation (ETA)", fee: free && p !== "business" ? "Free under the 2026 scheme (otherwise " + paid + ")" : paid, time: "Apply before travel", url: LK_ETA },
        summary: "Apply online for an ETA before you travel." + (free && p !== "business" ? " Your nationality is on Sri Lanka's free-ETA list." : ""),
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved ETA", "Apply only at eta.gov.lk.", LK_ETA) }),
        ...(free && p !== "business" ? { warn: ["The free-ETA scheme was gazetted to end on 24 Nov 2026. The ETA site still shows it as free, but check the fee on eta.gov.lk before you apply."] } : {}),
        notes: ["Yellow fever certificate needed if arriving from a risk country.", "Children under 12 get a free ETA."]
      };
    }
  };

  // =====================================================================
  // MALDIVES
  // Sources (checked 2026-11-27):
  //  https://www.immigration.gov.mv/visa/tourist-visa (free 30-day tourist visa on arrival for all; Israeli passports refused since 15 Apr 2025;
  //   passport 1 month, booking, funds, IMUGA declaration)
  //  https://2026.mdvmission.gov.mv/uk/articles/visa-and-passport-information-17 (02 Jul 2026: extension to 90 days)
  //  https://www.immigration.gov.mv/visa/work-visa (Xpat portal, 06/09/2026) ; https://www.immigration.gov.mv/visa/business (business eVisa)
  //  https://www.gov.uk/foreign-travel-advice/maldives/entry-requirements (FCDO, 12 Aug 2026)
  // =====================================================================
  const MV_IMUGA = "https://imuga.immigration.gov.mv";

  const MV = {
    id: "MV", name: "Maldives", flag: "🇲🇻", verified: "2026-11-27",
    links: [
      ["IMUGA traveller declaration (official)", MV_IMUGA],
      ["Tourist visa (Maldives Immigration)", "https://www.immigration.gov.mv/visa/tourist-visa"],
      ["Maldives Immigration", "https://www.immigration.gov.mv/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Machine-readable, valid at least 1 month. Passports with hand-extended validity are refused.";
      const imuga = item("IMUGA traveller declaration", "Free and mandatory for everyone, children included. Submit within 96 hours before arrival.", MV_IMUGA);
      if (nat === "MV") return { status: "citizen", summary: "Enter on your Maldivian passport." };
      if (nat === "IL") return { status: "banned", summary: "The Maldives has refused entry on Israeli passports since 15 April 2025." };
      if (p === "transit") return { status: "free", summary: "No visa needed if you transfer without passing immigration.", checklist: [common.passport(passport), item("Onward boarding pass", "")] };
      if (p === "work") return {
        status: "permit",
        summary: "Your employer gets a work quota and Work Permit Entry Pass. Within 15 days of arrival they apply for your Work Visa on the Xpat portal.",
        auth: { name: "Work Visa (via employer)", fee: "Employer pays permit fees", time: "Arranged by your employer", url: "https://www.immigration.gov.mv/visa/work-visa" },
        checklist: [item("Work Permit Entry Pass", "Issued to your employer before you travel."), common.passport(passport), imuga]
      };
      if (p === "study") return { status: "check", summary: "We couldn't find an official page for student visas. Ask Maldives Immigration or your school.", checklist: [common.passport(passport)], links: [["Maldives Immigration", "https://www.immigration.gov.mv/"]] };
      if (p === "business") return {
        status: "evisa", stay: "Up to 90 days in 12 months",
        auth: { name: "Business Visa", fee: "Not published", time: "Apply before arrival", url: "https://business.egov.mv" },
        summary: "Business visits need a Business Visa. A locally registered company invites you and applies on the business portal; it's issued as an eVisa.",
        checklist: [common.passport(passport), common.business(), common.ticket(), imuga]
      };
      return {
        status: "voa", stay: "30 days (extendable up to 90 days in total)",
        auth: { name: "Tourist visa on arrival", fee: "Free", time: "On arrival", url: "https://www.immigration.gov.mv/visa/tourist-visa" },
        summary: "Every nationality gets a free 30-day tourist visa on arrival, if you meet the conditions. You must file the IMUGA declaration first.",
        checklist: [common.passport(passport), imuga, common.ticket(), item("Confirmed accommodation", "A prepaid booking at a registered resort, hotel or guesthouse."), common.funds()],
        notes: ["Tourists may not work or do business.", "Yellow fever certificate needed if arriving from or transiting a risk country.", "A Green Tax (US$6 to US$12 a night) is added to your accommodation bill."]
      };
    }
  };

  // =====================================================================
  // NEPAL
  // Sources (checked 2026-11-27):
  //  https://www.immigration.gov.np/en/post/visa-fee-and-documents-1 (DoI, 2026-01-02: fees, gratis visas for SAARC/CN, transit, study and work visas)
  //  https://ntb.gov.np/plan-your-trip/before-you-come/tourist-visa (Nepal Tourism Board: VOA exclusions, online form)
  //  https://in.nepalembassy.gov.np/pages/Visa-1/ ; https://ca.nepalembassy.gov.np/pages/visa-4/ ; https://cn.nepalembassy.gov.np/pages/visa/
  //  https://www.indembkathmandu.gov.in/consular-services-2 (Indian citizens: passport or Voter ID)
  //  https://www.gov.uk/foreign-travel-advice/nepal/entry-requirements (FCDO, 1 Oct 2026: 6 months passport)
  // =====================================================================
  const NP_NO_VOA = S("NG GH ZW SZ CM SO LR ET IQ IR PS AF SY");
  const NP_SAARC = S("BD BT MV PK LK");
  const NP_FORM = "https://nepaliport.immigration.gov.np/";

  const NP = {
    id: "NP", name: "Nepal", flag: "🇳🇵", verified: "2026-11-27",
    links: [
      ["Online arrival visa form (official)", NP_FORM],
      ["Visa fees (Department of Immigration)", "https://www.immigration.gov.np/en/post/visa-fee-and-documents-1"],
      ["Tourist visa (Nepal Tourism Board)", "https://ntb.gov.np/plan-your-trip/before-you-come/tourist-visa"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid more than 6 months, with a blank visa page.";
      if (nat === "NP") return { status: "citizen", summary: "Enter on your Nepali passport." };
      if (nat === "IN") return {
        status: "free", stay: "No set limit",
        summary: "Indian citizens don't need a visa. Carry an Indian passport or Election Commission Voter ID (Aadhaar and PAN are not accepted).",
        checklist: [item("Indian passport or Voter ID", "Needed for everyone over 10.")]
      };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a Study Visa from the Department of Immigration, with a Ministry of Education recommendation." : "Work needs a Labour Permit from the Department of Labour, then a Working (Non-Tourist) Visa.",
        auth: { name: p === "study" ? "Study Visa" : "Working (Non-Tourist) Visa", fee: p === "study" ? "From US$30 a month" : "US$30 to US$75 a month", time: "Apply through your sponsor", url: "https://www.immigration.gov.np/en/post/visa-fee-and-documents-1" },
        checklist: [item(p === "study" ? "University admission and recommendation letter" : "Labour Permit, contract and recommendation letter", ""), common.passport(passport), common.photo()]
      };
      if (NP_NO_VOA.has(nat)) return {
        status: "visa",
        summary: "Your nationality can't get a visa on arrival. Apply at a Nepali embassy or consulate before you travel.",
        checklist: visitorChecklist({ purpose: p, passport }),
        links: [["Tourist visa (Nepal Tourism Board)", "https://ntb.gov.np/plan-your-trip/before-you-come/tourist-visa"]]
      };
      if (p === "transit") return {
        status: "voa", stay: "Up to 24 hours",
        auth: { name: "Transit visa", fee: "US$5", time: "On arrival", url: "https://www.immigration.gov.np/en/post/visa-fee-and-documents-1" },
        summary: "A transit visa (US$5, up to 24 hours) is available on arrival if you leave the airport.",
        checklist: [common.passport(passport), item("Onward ticket", "")]
      };
      if (p === "business") return {
        status: "check",
        summary: "We couldn't confirm which visa covers short business visits. Nepal's Business Visa is for investors. Ask a Nepali embassy.",
        checklist: [common.passport(passport)],
        links: [["Visa fees (Department of Immigration)", "https://www.immigration.gov.np/en/post/visa-fee-and-documents-1"]]
      };
      const gratis = nat === "CN" ? "Free (up to 150 days a year)" : NP_SAARC.has(nat) ? "Free for 30 days on your first visit this year" : null;
      return {
        status: "voa", stay: nat === "CN" ? "Up to 150 days a year" : "15, 30 or 90 days (max 150 days a year)",
        auth: { name: "Tourist visa on arrival", fee: gratis || "US$30 (15 days), US$50 (30 days), US$125 (90 days)", time: "On arrival", url: NP_FORM },
        summary: "Get a tourist visa on arrival, or from a Nepali embassy before you travel. Fill in the online form up to 15 days ahead to save time.",
        checklist: [common.passport(passport), item("Online visa form receipt", "Fill in within 15 days before arrival and print the receipt.", NP_FORM), item("Visa fee in cash", gratis ? "Not needed: your visa is free." : "Carry US dollars. Cards don't always work."), common.photo(), common.ticket(), common.stay()],
        notes: ["Extensions cost US$3 a day (minimum 15 days).", "Travel insurance covering rescue is strongly recommended for trekking."]
      };
    }
  };

  // =====================================================================
  // CAMBODIA
  // Sources (checked 2026-11-27):
  //  https://www.gov.uk/foreign-travel-advice/cambodia/entry-requirements (FCDO, 25 Nov 2026: eVisa or VOA, 30 days; e-Arrival; 6 months passport)
  //  https://travel.gc.ca/destinations/cambodia (Government of Canada, 14 Oct 2026) ; https://www.smartraveller.gov.au/destinations/asia/cambodia
  //  https://www.embassyofcambodiadc.org/uploads/9/8/1/8/98182996/recdc_tourist_visa_application_form2024.pdf (Royal Embassy DC: Type T US$30)
  //  https://data.mef.gov.kh/datasets/pd_68198e4cdbc953000126f59d (MEF open data: VN 30 days, TH 14 days)
  // evisa.gov.kh and MFAIC pages could not be read, so only nationalities confirmed by their own governments get a full answer.
  // =====================================================================
  const KH_EV = "https://www.evisa.gov.kh/";
  const KH_ARR = item("Cambodia e-Arrival card", "Free and mandatory for air arrivals. Submit within 7 days before arrival.", "https://arrival.gov.kh");

  const KH = {
    id: "KH", name: "Cambodia", flag: "🇰🇭", verified: "2026-11-27",
    links: [
      ["Cambodia eVisa (official)", KH_EV],
      ["e-Arrival card (official)", "https://arrival.gov.kh"],
      ["Cambodia entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/cambodia/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from arrival, undamaged, with a blank page.";
      if (nat === "KH") return { status: "citizen", summary: "Enter on your Cambodian passport." };
      if (p === "work") return {
        status: "permit",
        summary: "Work needs an ordinary (E) visa and a work permit from the Ministry of Labour and Vocational Training.",
        auth: { name: "E visa + work permit", fee: "Varies", time: "Apply through your employer", url: "https://www.gov.uk/foreign-travel-advice/cambodia/entry-requirements" },
        checklist: [item("Job offer and work permit", ""), common.passport(passport), common.photo()],
        notes: ["Foreign residents must be registered in the Foreigners Presence in Cambodia System (FPCS)."]
      };
      if ((nat === "VN" || nat === "TH") && (p === "tourism" || p === "business")) return {
        status: "free", stay: nat === "VN" ? "30 days" : "14 days",
        summary: "No visa needed for this stay.",
        checklist: lightChecklist({ purpose: p, passport, extra: [KH_ARR] }),
        notes: ["Land borders with Thailand are currently closed."]
      };
      if (["US", "GB", "CA", "AU"].includes(nat) && (p === "tourism" || p === "business")) return {
        status: "evisa", stay: "30 days (extendable once)",
        auth: { name: p === "business" ? "Business visa (E)" : "Tourist visa (T)", fee: "About US$30 plus a processing fee", time: "Apply at least 4 days ahead", url: KH_EV },
        summary: "You need a visa. Apply online for an eVisa, or get a visa on arrival at international airports and main land crossings.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("eVisa or visa-on-arrival fee", "Bring US dollars and a passport photo if getting it on arrival."), extra: [KH_ARR] }),
        notes: ["Only use evisa.gov.kh. Other sites charge extra.", "Land borders with Thailand are currently closed."]
      };
      return {
        status: "check",
        summary: "Most visitors can get an eVisa or a visa on arrival, but we couldn't read Cambodia's official list of eligible and exempt nationalities. Check on the eVisa site or ask a Cambodian embassy.",
        checklist: [common.passport(passport), KH_ARR],
        links: [["Cambodia eVisa (official)", KH_EV]]
      };
    }
  };

  // =====================================================================
  // TAIWAN
  // Sources (checked 2026-11-27):
  //  https://www.boca.gov.tw/cp-149-4486-7785a-2.html (BOCA visa-exempt list, 2026-07-17: 90/30/14 days, conditions, birthplace exclusions)
  //  https://www.boca.gov.tw/cp-181-8051-69fbd-2.html (eVisa eligibility, 2026-08-18) ; https://www.boca.gov.tw/fp-181-4492-0447f-2.html (fees)
  //  https://niaspeedy.immigration.gov.tw/nia_southeast/doMessage?language=1 (Travel Authorization Certificate for IN ID LA MM VN)
  //  https://www.immigration.gov.tw/5475/5478/141457/142068/398041/ (Taiwan Arrival Card, within 3 days before arrival)
  //  https://www.boca.gov.tw/cp-159-249-4162c-2.html (designated countries incl. NG, 2026-10-15) ; https://www.boca.gov.tw/lp-166-2.html (resident visas)
  //  https://www.immigration.gov.tw/media/55249/immigration-reference-guide-for-civil-carriers.pdf (PRC, HK, MO entry permits)
  // =====================================================================
  const TW_90 = S("AL AD AU AT BE BG CA CL HR CY CZ DK EE SZ FI FR DE GR GT VA HU IS IE IL IT JP XK KR LV LT LI LU MT MH MC NL NZ MK NO PW PY PL PT RO SM SK SI ES SE CH TV GB US HN");
  const TW_30 = S("BZ MY KN LC VC SG DO");
  const TW_14 = S("OM TH BN PH");
  const TW_EVISA = S("RU TR BH BA DM EC HT KW MU ME PA PE QA SA AE");
  const TW_EVISA_COND = S("CO AM KZ UZ");
  const TW_TAC = S("IN ID LA MM VN");
  const TW_EV = "https://visawebapp.boca.gov.tw";
  const TW_TWAC = item("Taiwan Arrival Card", "Free and mandatory. Submit online within 3 days before arrival.", "https://twac.immigration.gov.tw");

  const TW = {
    id: "TW", name: "Taiwan", flag: "🇹🇼", verified: "2026-11-27",
    links: [
      ["Visa-exempt entry (BOCA)", "https://www.boca.gov.tw/cp-149-4486-7785a-2.html"],
      ["Taiwan eVisa (official)", TW_EV],
      ["Taiwan Arrival Card", "https://twac.immigration.gov.tw"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = nat === "US" || nat === "JP" ? "Valid for your whole stay." : "Valid at least 6 months from arrival.";
      if (nat === "TW") return { status: "citizen", summary: "Enter on your Taiwan passport." };
      if (nat === "CN" || nat === "HK" || nat === "MO") return {
        status: "permit",
        summary: nat === "CN" ? "Mainland Chinese residents can't use visas or visa exemption. You need an Entry & Exit Permit from Taiwan's National Immigration Agency." : "You need an Entry Permit, Online Entry Permit or Temporary Entry Permit from Taiwan's National Immigration Agency. Your passport must be valid at least 3 months.",
        auth: { name: "Entry & Exit Permit", fee: "Varies", time: "Apply before travel", url: "https://www.immigration.gov.tw/" },
        checklist: [common.passport(nat === "CN" ? "Valid more than 6 months." : "Valid at least 3 months."), common.ticket(), TW_TWAC]
      };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Full-time study needs a resident visa for foreign students, applied for at a Taiwan mission with your admission letter." : "Work needs a work permit (usually arranged by your employer) and a resident visa. The Employment Gold Card combines both for qualified professionals.",
        auth: { name: p === "study" ? "Resident visa (student)" : "Work permit + resident visa", fee: "Varies", time: "Apply before travel", url: p === "study" ? "https://www.boca.gov.tw/cp-166-283-c4da3-2.html" : "https://goldcard.nat.gov.tw/en/about/" },
        checklist: [item(p === "study" ? "Admission letter from a Taiwan institution" : "Work permit or Gold Card", ""), common.passport(passport), common.photo()]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't find official rules for visa-free transit. Ask your airline or a Taiwan mission.", checklist: [common.passport(passport)], links: [["Bureau of Consular Affairs", "https://www.boca.gov.tw/"]] };
      const stay = TW_90.has(nat) ? (nat === "CA" || nat === "GB" ? "90 days (extendable to 180)" : "90 days") : TW_30.has(nat) ? "30 days" : TW_14.has(nat) ? "14 days" : null;
      if (stay) return {
        status: "free", stay,
        summary: "No visa needed for this stay. You must file the Taiwan Arrival Card online before you land.",
        checklist: lightChecklist({ purpose: p, passport, extra: [TW_TWAC] }),
        ...(["BZ", "SZ", "KN", "LC", "TV", "HN"].includes(nat) ? { warn: ["Visa exemption doesn't apply if your passport shows your birthplace as " + (nat === "HN" ? "China." : "Afghanistan, Iran, Iraq, Libya, Nigeria, China, Syria or Yemen.")] } : {}),
        ...(nat === "GB" ? { warn: ["Only British citizen passports qualify."] } : {}),
        notes: ["Visa-exempt stays can't be extended" + (nat === "CA" || nat === "GB" ? " beyond 180 days." : "."), ...(["TH", "BN", "PH"].includes(nat) ? ["This exemption is a trial until 31 Jul 2027. Bring a hotel booking, a contact in Taiwan and proof of funds."] : [])]
      };
      if (TW_TAC.has(nat)) {
        const ok = nat === "VN" ? has(ctx, "visa:US", "pr:US", "visa:CA", "pr:CA", "visa:GB", "pr:GB", "visa:SCHENGEN", "pr:EU", "visa:AU", "pr:AU", "visa:NZ", "pr:NZ")
          : has(ctx, "visa:US", "pr:US", "visa:CA", "pr:CA", "visa:GB", "pr:GB", "visa:SCHENGEN", "pr:EU", "visa:AU", "pr:AU", "visa:NZ", "pr:NZ", "visa:JP", "pr:JP", "visa:KR", "pr:KR");
        if (ok && (p === "tourism" || p === "business")) return {
          status: "eta", stay: "14 days per entry (valid 90 days)",
          auth: { name: "Travel Authorization Certificate", fee: "Free", time: "Online, before travel", url: "https://niaspeedy.immigration.gov.tw/nia_southeast/doMessage?language=1" },
          summary: "Your visa or residence from another country lets you apply online for a Travel Authorization Certificate instead of a visa.",
          checklist: lightChecklist({ purpose: p, passport, auth: item("Printed Travel Authorization Certificate", "Carry it with the qualifying visa or residence card."), extra: [TW_TWAC] }),
          notes: ["Visas or residence that expired less than 10 years ago also count. Work permits don't.", "Japan or Korea visa holders must show they actually entered Japan or Korea."]
        };
      }
      if (TW_EVISA.has(nat) || (TW_EVISA_COND.has(nat) && has(ctx, "visa:US", "pr:US", "visa:SCHENGEN", "pr:EU"))) return {
        status: "evisa", stay: "Up to 30 days",
        auth: { name: "Taiwan eVisa", fee: S("BA CO HT MU ME PA PE TR").has(nat) ? "Free" : "NT$1,646", time: "Apply online before travel", url: TW_EV },
        summary: "Apply online for a Taiwan eVisa before you travel.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Printed eVisa", "", TW_EV), extra: [TW_TWAC] })
      };
      return {
        status: "visa",
        summary: "You need a visitor visa from a Taiwan mission (Taipei Economic and Cultural Office) before you travel." + (nat === "NG" ? " Nigeria is a designated country: expect an interview and a sponsor guarantee." : "") + (TW_TAC.has(nat) ? " If you hold a qualifying visa or residence from the US, Canada, UK, Schengen, Australia, NZ, Japan or Korea, add it to use the online Travel Authorization instead." : ""),
        checklist: visitorChecklist({ purpose: p, passport, extra: [TW_TWAC] }),
        links: [["Bureau of Consular Affairs", "https://www.boca.gov.tw/"]]
      };
    }
  };

  // =====================================================================
  // HONG KONG SAR
  // Sources (checked 2026-11-27):
  //  https://www.immd.gov.hk/eng/services/visas/visit-visa-entry-permit.html (ImmD visa requirements, updated Aug 2026: 180/90/30/14/7 days,
  //   visa nationals, airside transit visa lists)
  //  https://www.immd.gov.hk/eng/services/visas/pre-arrival_registration_for_indian_nationals.html (Indian PAR, 05-11-2026)
  //  https://www.immd.gov.hk/eng/services/visas/visit_transit.html (visit/transit visa, about 4 weeks) ; fee table 08-04-2026
  //  https://www.immd.gov.hk/eng/services/visas/overseas-chinese-entry-arrangement.html (mainland EEP, PRC passport transit, Taiwan residents)
  //  https://www.immd.gov.hk/eng/services/visas/GEP.html ; https://www.immd.gov.hk/eng/services/visas/TTPS.html ; https://www.immd.gov.hk/eng/services/visas/study.html
  //  https://www.gov.uk/foreign-travel-advice/hong-kong/entry-requirements (FCDO, 1 Apr 2026)
  // =====================================================================
  const HK_90 = S("AD AG AR AU AT BS BB BE BZ BW BR BN BG CA CL CO HR CY CZ DK DM EC EG EE FJ FI FR DE GR GD GY HU IS IE IL IT JM JP KE KI KR LV LI LT LU MW MY MV MT MU MX MC NA NR NL NZ NO PG PL PT RO SM SA SC SG SK SI ES SE CH TZ TO TT TR TV UY US VU VE ZM ZW");
  const HK_30 = S("AM BH BY BO CV CR DO SV GE GT HN ID JO KW MA NI OM PA PY PE QA WS SB ZA TH TN UG AE");
  const HK_14 = S("AL DZ BJ BT BA BF TD KM DJ GQ GA GN HT KZ LS MG ML MH MR FM MN ME MZ NE MK PW PH RU ST RS SR UA VA");
  const HK_VISA_AIRSIDE = S("AF CF CD CI ER SZ GM GW IR IQ KP LR LY NG SL SO SS SD SY YE AO BD BI CM CG ET GH RW LK TG PK");
  const HK_VISA = union(HK_VISA_AIRSIDE, S("AZ KH KG LA MD MM NP TJ TM UZ VN CU LB PS SN"));
  const HK_VISA_URL = "https://www.immd.gov.hk/eng/services/visas/visit_transit.html";

  const HK = {
    id: "HK", name: "Hong Kong SAR", flag: "🇭🇰", verified: "2026-11-27",
    links: [
      ["Visa requirements (Immigration Department)", "https://www.immd.gov.hk/eng/services/visas/visit-visa-entry-permit.html"],
      ["Apply for a visit visa (official)", HK_VISA_URL],
      ["Immigration Department", "https://www.immd.gov.hk/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay" + (nat === "GB" ? ", and at least 1 month after you leave." : ".");
      if (nat === "HK") return { status: "citizen", summary: "Enter with your Hong Kong permanent identity card." };
      if (nat === "MO") return { status: "check", summary: "We couldn't confirm the rules for Macao residents on an official page. Ask the Immigration Department.", checklist: [common.passport(passport)], links: [["Immigration Department", "https://www.immd.gov.hk/"]] };
      if (p === "study" || p === "work") {
        const barred = p === "work" ? S("AF CU KP") : S("AF CU LA KP NP VN");
        if (nat === "CN") return { status: "permit", summary: p === "work" ? "Mainland residents work in Hong Kong under the Admission Scheme for Mainland Talents and Professionals (ASMTP), or the Top Talent Pass Scheme." : "Mainland students need an entry permit for study, sponsored by their Hong Kong institution.", checklist: [item("Sponsor or employer in Hong Kong", "")], auth: { name: p === "work" ? "ASMTP or TTPS" : "Study entry permit", fee: "HK$600 application fee", time: "About 4 to 6 weeks", url: p === "work" ? "https://www.immd.gov.hk/eng/services/visas/TTPS.html" : "https://www.immd.gov.hk/eng/services/visas/study.html" } };
        if (barred.has(nat)) return { status: "check", summary: "Your nationality is excluded from Hong Kong's usual " + (p === "work" ? "work" : "study") + " schemes. Ask the Immigration Department.", checklist: [common.passport(passport)], links: [["Immigration Department", "https://www.immd.gov.hk/"]] };
        return {
          status: "permit",
          summary: p === "study" ? "Study needs a study visa, sponsored by your Hong Kong school or university." : "Work needs an employment visa under the General Employment Policy (job offer needed), or the Top Talent Pass Scheme (no job offer needed).",
          auth: { name: p === "study" ? "Study visa" : "GEP employment visa or Top Talent Pass", fee: "HK$600 application + HK$600 or HK$1,300 issue fee", time: p === "study" ? "About 6 weeks" : "About 4 weeks", url: p === "study" ? "https://www.immd.gov.hk/eng/services/visas/study.html" : "https://www.immd.gov.hk/eng/services/visas/GEP.html" },
          checklist: [item(p === "study" ? "Admission letter and sponsor (form ID 995B)" : "Job offer, degree certificate and employer forms", ""), common.passport(passport), common.photo()]
        };
      }
      if (nat === "CN") {
        if (p === "transit") return { status: "free", stay: "7 days", summary: "PRC passport holders in transit get up to 7 days, with a confirmed onward booking and entry documents for your destination.", checklist: [common.passport(passport), common.ticket()] };
        return {
          status: "permit",
          summary: "Mainland residents need an Exit-Entry Permit for Travelling to and from Hong Kong and Macao, with an endorsement (individual visit, group tour, business or visiting relatives) from your Public Security Bureau.",
          auth: { name: "Exit-Entry Permit + endorsement", fee: "Varies", time: "Apply in the mainland", url: "https://www.immd.gov.hk/eng/services/visas/overseas-chinese-entry-arrangement.html" },
          checklist: [item("Exit-Entry Permit with a valid endorsement", "")]
        };
      }
      if (nat === "TW") return {
        status: "eta", stay: "30 days",
        auth: { name: "Online pre-arrival registration (or Mainland Travel Permit for Taiwan Residents)", fee: "Free", time: "Online, before travel", url: "https://www.immd.gov.hk/eng/services/visas/overseas-chinese-entry-arrangement.html" },
        summary: "Taiwan residents can register online for free before travel, or enter on a Mainland Travel Permit for Taiwan Residents.",
        checklist: [common.passport(passport), common.ticket()]
      };
      if (p === "transit") {
        if (HK_VISA_AIRSIDE.has(nat)) return { status: "visa", summary: "Your nationality needs a Hong Kong visa even to transit airside.", auth: { name: "Transit visa", fee: "HK$170", time: "About 4 weeks", url: HK_VISA_URL }, checklist: visitorChecklist({ purpose: p }) };
        return { status: "free", summary: "No visa needed if you transfer airside without passing immigration.", checklist: [common.passport(passport), item("Onward boarding pass", "")] };
      }
      if (HK_VISA.has(nat)) return {
        status: "visa",
        auth: { name: "Visit visa (e-Visa)", fee: "HK$330 (paid after approval)", time: "About 4 weeks", url: HK_VISA_URL },
        summary: "You need a visit visa from the Hong Kong Immigration Department. Apply online with forms ID 1003A and 1003B (sponsor). Chinese embassies don't handle these.",
        checklist: visitorChecklist({ purpose: p, extra: [item("Local sponsor (form ID 1003B)", "A Hong Kong resident or company.")] })
      };
      if (nat === "IN") return {
        status: "eta", stay: "14 days per visit (registration valid 6 months)",
        auth: { name: "Pre-arrival Registration (PAR)", fee: "Free", time: "Result shown instantly", url: "https://www.gov.hk/en/apps/immdes2indianparreg.htm" },
        summary: "Register online for free before you travel. If your registration fails, you'll need a visit visa (about 4 weeks).",
        checklist: lightChecklist({ purpose: p, passport: "Valid at least 6 months.", auth: item("PAR result slip", "Print it or keep it on your phone.") })
      };
      const stay = nat === "GB" ? "180 days" : HK_90.has(nat) ? "90 days" : HK_30.has(nat) ? "30 days" : HK_14.has(nat) ? "14 days" : "7 days";
      return {
        status: "free", stay,
        summary: "No visa needed for this visit. Visitors may not work or study.",
        checklist: [common.passport(passport), common.ticket(), common.funds()],
        ...(nat === "GB" ? { warn: ["180 days applies to British citizen passports. BN(O) passports are no longer accepted for immigration clearance."] } : {}),
        ...(nat === "US" ? { notes: ["US diplomatic passports need a visa."] } : {}),
        ...(nat === "AL" || nat === "RS" ? { warn: ["Only biometric passports qualify."] } : {})
      };
    }
  };

  // =====================================================================
  // MACAO SAR
  // Sources (checked 2026-11-27):
  //  https://www.gov.mo/en/services/ps-1474/ps-1474b/ ("Immigration Clearance of Non-residents of Macao", 2026-11-20: visa-exempt stays,
  //   visa on arrival fees, advance-visa list BD NP NG PK LK VN, mainland EEP, passport 90 days beyond stay)
  //  https://www.gov.mo/en/services/ps-1474/faqs (no arrival card; mainland endorsement rules)
  //  https://www.gov.mo/en/services/ps-1479/ (student authorisation) ; https://www.gov.mo/en/services/ps-1477/ (non-resident worker card)
  // The 30-day group is every exempt nationality not given a longer stay (the page's general "up to 30 days" row).
  // =====================================================================
  const MO_180 = S("GB");
  const MO_90 = union(EEA_CH, S("CY IL LB NZ AL AD BA BR CV DM EG GD JP MA KR MK ML MU MX MD MN ME AM RS TZ UY MC"));
  const MO_30 = S("AR AU BH BY CA CL EC FJ IN ID KI KW MY NA OM PH QA RU WS SM SA SC SG ZA TH TR AE US");
  const MO_14 = S("BN KZ");
  const MO_ADVANCE = S("BD NP NG PK LK VN");
  const MO_URL = "https://www.gov.mo/en/services/ps-1474/ps-1474b/";

  const MO = {
    id: "MO", name: "Macao SAR", flag: "🇲🇴", verified: "2026-11-27",
    links: [
      ["Entry rules for non-residents (gov.mo)", MO_URL],
      ["Immigration FAQs (gov.mo)", "https://www.gov.mo/en/services/ps-1474/faqs"],
      ["Public Security Police", "https://www.fsm.gov.mo/psp/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 90 days beyond your stay.";
      if (nat === "MO") return { status: "citizen", summary: "Enter with your Macao resident identity card." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a Special Authorization to Stay for Non-resident Students, after admission to a Macao higher-education institution." : "Work needs a Non-resident Worker's Identification Card, after your employer gets an employment authorisation.",
        auth: { name: p === "study" ? "Special Authorization to Stay (student)" : "Non-resident Worker's Card", fee: "Not published", time: "Apply through your school or employer", url: p === "study" ? "https://www.gov.mo/en/services/ps-1479/" : "https://www.gov.mo/en/services/ps-1477/" },
        checklist: [item(p === "study" ? "Admission letter from a Macao institution" : "Employer's employment authorisation", ""), common.passport(passport)]
      };
      if (nat === "CN") {
        if (p === "transit") return { status: "free", stay: "7 days", summary: "PRC passport holders in transit get up to 7 days, with an onward ticket and a visa for your destination.", checklist: [common.passport(passport), common.ticket()] };
        return {
          status: "permit", stay: "As shown on your endorsement (up to 90 days)",
          summary: "Mainland residents need an Exit-Entry Permit for Travelling to and from Hong Kong and Macao, with a valid Macao endorsement.",
          auth: { name: "Exit-Entry Permit + Macao endorsement", fee: "Varies", time: "Apply in the mainland", url: MO_URL },
          checklist: [item("Exit-Entry Permit with a Macao endorsement", "")]
        };
      }
      if (nat === "HK") return { status: "free", stay: "Up to 1 year", summary: "Hong Kong permanent residents enter with their permanent identity card or re-entry permit.", checklist: [item("HK permanent identity card or re-entry permit", "")] };
      if (nat === "TW") return { status: "check", summary: "We couldn't confirm the rules for Taiwan residents on an official page. Ask the Public Security Police.", checklist: [common.passport(passport)], links: [["Public Security Police", "https://www.fsm.gov.mo/psp/"]] };
      const stay = MO_180.has(nat) ? "6 months" : MO_90.has(nat) ? (S("CY IL LB NZ").has(nat) ? "3 months" : "90 days") : MO_30.has(nat) ? "30 days" : MO_14.has(nat) ? "14 days" : null;
      if (stay) return {
        status: "free", stay,
        summary: p === "transit" ? "No visa needed." : "No visa needed for this visit. You don't need an arrival card.",
        checklist: [common.passport(passport), common.ticket()],
        ...(nat === "US" ? { notes: ["US diplomatic passports aren't covered."] } : {})
      };
      if (MO_ADVANCE.has(nat)) return {
        status: "visa",
        summary: "You must get a Macao visa in advance from a Chinese embassy or consulate. There's no visa on arrival for your nationality.",
        checklist: visitorChecklist({ purpose: p, passport }),
        links: [["Entry rules for non-residents (gov.mo)", MO_URL]]
      };
      if (p === "transit") return { status: "check", summary: "Airport transit is usually exempt from visas, with exceptions we couldn't confirm. Ask your airline.", checklist: [common.passport(passport)], links: [["Entry rules for non-residents (gov.mo)", MO_URL]] };
      return {
        status: "voa", stay: "Up to 30 days",
        auth: { name: "Authorization to Enter and Stay (visa on arrival)", fee: "MOP200 single, MOP300 multiple (children under 12 half price)", time: "At the checkpoint visa room", url: MO_URL },
        summary: "Get a visa on arrival at the checkpoint visa room.",
        checklist: [common.passport(passport), item("Visa fee", "MOP200 (single) or MOP300 (multiple entry)."), common.ticket(), common.funds()]
      };
    }
  };

  // =====================================================================
  // JORDAN
  // Sources (checked 2026-11-27):
  //  https://moi.gov.jo/EN/Pages/Restricted_and_Non_Restricted_Countries_Nationalities (Ministry of Interior restricted list)
  //  https://moi.gov.jo/AR/Pages/%D8%A7%D9%84%D9%8A%D8%A9_%D8%AF%D8%AE%D9%88%D9%84_%D8%A7%D9%84%D9%85%D9%85%D9%84%D9%83%D8%A9 (US/Schengen visa holders need no prior approval, 09/11/2025)
  //  https://moi.gov.jo/En/Pages/E_Applications_for_Visa_and_Residence_Permits (eVisa portal, 09/11/2025) ; https://moi.gov.jo/EN/Modules/FAQ
  //  https://jordanpass.jo/Contents/FAQs.aspx (Ministry of Tourism: VOA JOD 40, Jordan Pass waiver after 2+ nights, fee-exempt nationalities)
  //  https://psd.gov.jo/media/lncmdl3i/servcies.pdf (Public Security Directorate: stays, registration, residency fees)
  //  https://travel.gc.ca/destinations/jordan (Government of Canada, 28 Oct 2026: no VOA at King Hussein Bridge, police registration)
  //  http://jordanembassy.org.uk/consulate/visas/ (Yemeni, Iraqi, Libyan UK residents)
  // Arab nationalities not on the restricted list have separate border rules we couldn't confirm, so they return "check".
  // =====================================================================
  const JO_RESTRICTED = S("AF IR PG PK LK PH KH LA MN MM NP IQ YE BD ET ER CF AO UG BW BJ BF BI TD TZ TG DJ CD ZM CI SN SL SO GA GM GH GN GQ GW CM CG LR ML MG KM MR MZ NA NE NG SD BZ CU");
  const JO_ARAB = S("BH KW OM QA SA AE DZ EG LB LY MA PS SY TN");
  const JO_FEE_FREE = S("ZA MY HK JP VA TR");
  const JO_EV = "https://eservices.moi.gov.jo/MOI_EVISA/faces/Pages/Runnables/login.jsf";

  const JO = {
    id: "JO", name: "Jordan", flag: "🇯🇴", verified: "2026-11-27",
    links: [
      ["Jordan eVisa (Ministry of Interior)", JO_EV],
      ["Restricted nationalities (MOI)", "https://moi.gov.jo/EN/Pages/Restricted_and_Non_Restricted_Countries_Nationalities"],
      ["Jordan Pass (Ministry of Tourism)", "https://www.jordanpass.jo/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const reg = "Staying more than 14 days? Register at a police station within 13 days of arrival.";
      if (nat === "JO") return { status: "citizen", summary: "Enter on your Jordanian passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a study visa and then a student residency, with confirmation from your institution." : "Work needs a work permit from the Ministry of Labour, then a work visa and labour residency.",
        auth: { name: p === "study" ? "Study visa + residency" : "Work permit + labour residency", fee: p === "study" ? "Student residency free" : "Residency JOD 30", time: "About 2 weeks for the visa", url: JO_EV },
        checklist: [item(p === "study" ? "Confirmation of study" : "Ministry of Labour work permit", ""), common.passport(passport), common.photo()]
      };
      if (p === "transit") return { status: "check", summary: "A transit visa (JOD 3) needs a Ministry of Interior letter. We couldn't confirm the rules for staying airside. Ask your airline.", checklist: [common.passport(passport)], links: [["Jordan eVisa (Ministry of Interior)", JO_EV]] };
      const ukRes = (nat === "YE" || nat === "IQ" || nat === "LY") && has(ctx, "pr:GB");
      const gccIraqi = nat === "IQ" && has(ctx, "pr:AE");
      if (ukRes || gccIraqi || (JO_RESTRICTED.has(nat) && has(ctx, "visa:US", "visa:SCHENGEN"))) return {
        status: "voa", stay: "1 month (extendable)",
        auth: { name: "Visa on arrival", fee: "JOD 40", time: "On arrival", url: "https://jordanpass.jo/Contents/FAQs.aspx" },
        summary: ukRes ? "With a UK residence permit valid more than 6 months, you need no prior approval and can get a visa at the border." : gccIraqi ? "Iraqis with a Gulf residence permit valid 6+ months get a visa at the border, with a return ticket." : "Your valid US or Schengen visa means you don't need prior approval. You can get a visa on arrival.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item(ukRes ? "UK residence permit" : gccIraqi ? "Gulf residence permit" : "Valid US or Schengen visa", "Valid at least 6 months.")] }),
        notes: [reg, "No visa on arrival at the King Hussein (Allenby) Bridge."]
      };
      if (JO_RESTRICTED.has(nat)) return {
        status: "visa",
        auth: { name: "Visa with prior approval (eVisa)", fee: "JOD 2 service fee + visa fee", time: "About 2 weeks", url: JO_EV },
        summary: "Your nationality is restricted: you need Ministry of Interior approval before travel. Apply through the eVisa portal, usually with a sponsor in Jordan.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Sponsor in Jordan", "A financial guarantee of JOD 1,000 per person may be needed.")] }),
        notes: [reg]
      };
      if (JO_ARAB.has(nat)) return {
        status: "check",
        summary: "Arab nationals have separate entry rules at Jordan's borders that we couldn't confirm. Ask a Jordanian embassy.",
        checklist: [common.passport(passport)],
        links: [["Jordan eVisa (Ministry of Interior)", JO_EV]]
      };
      const feeFree = JO_FEE_FREE.has(nat);
      return {
        status: "voa", stay: "1 month (extendable)",
        auth: { name: "Visa on arrival", fee: feeFree ? "Free for your nationality" : "JOD 40 (free with a Jordan Pass and a stay of 2+ nights)", time: "On arrival, or apply online in advance", url: "https://jordanpass.jo/Contents/FAQs.aspx" },
        summary: "Get a visa on arrival at Queen Alia airport and most land borders, or apply online in advance." + (feeFree ? "" : " Buy the Jordan Pass before you arrive and the visa fee is waived if you stay at least 2 nights."),
        checklist: lightChecklist({ purpose: p, passport, ...(feeFree ? {} : { auth: item("Jordan Pass or JOD 40", "Buy the Jordan Pass online before arrival.", "https://www.jordanpass.jo/") }) }),
        notes: [reg, "No visa on arrival at the King Hussein (Allenby) Bridge."]
      };
    }
  };

  // =====================================================================
  // OMAN
  // Sources (checked 2026-11-27):
  //  https://www.fm.gov.om/en/visitors/entry-visas/ (Ministry of Foreign Affairs, 22 Sep 2026: 14-day visa-free groups 1 and 2, conditions)
  //  https://evisa.rop.gov.om/Evisa-home-theme/faq_pages/faq_en.html (Royal Oman Police eVisa FAQ: types, apply 4 days ahead)
  //  https://gov.om/en/w/get-sponsored-tourist-visa (OMR 5/10 days, OMR 20/30 days) ; https://gov.om/en/w/get-airport-transit-visa (OMR 5, 72 hours)
  //  https://gov.om/en/w/get-a-work-visa (OMR 20) ; https://www.rop.gov.om/english/Visas.aspx?VisaName=StudentVisa
  // The standard unsponsored eVisa's eligibility and fee couldn't be read (JavaScript site), so nationalities not on the
  // visa-free lists return "check" with the official eligibility tool.
  // "French Guinea" on the group 1 list is ambiguous and is left out.
  // =====================================================================
  const OM_G1 = S("AL AD AR AM AU AT BY BE BO BA BR BN BG CA CL CN HK MO CO HR CY CZ DK EC EE FI FR GE DE GR HU IS ID IR IE IT JP KZ LV LB LI LT LU MK MY MT MU MD MC NL NZ NO PY PH PL PT RO RU SM RS SC SG SK SI ZA KR ES SR SE CH TH TR UA GB US UY UZ VA VE");
  const OM_G2 = S("DZ AZ BT CR CU EG SV GT HN IN JO KG LA MV MR MX MA NI PA PE TJ TN TM VN");
  const OM_EV = "https://evisa.rop.gov.om/en/home";

  const OM = {
    id: "OM", name: "Oman", flag: "🇴🇲", verified: "2026-11-27",
    links: [
      ["Oman eVisa (Royal Oman Police)", OM_EV],
      ["Entry visas (Ministry of Foreign Affairs)", "https://www.fm.gov.om/en/visitors/entry-visas/"],
      ["Check your eVisa eligibility", "https://evisa.rop.gov.om/visa-eligibility"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const conds = [common.ticket(), item("Confirmed hotel booking", ""), item("Health insurance", "Required for visa-free entry."), common.funds()];
      if (nat === "OM") return { status: "citizen", summary: "Enter on your Omani passport." };
      if (GCC.has(nat)) return { status: "free", summary: "GCC citizens don't need a visa.", checklist: [item("GCC passport or national ID card", "")] };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a Student Visa sponsored by a licensed Omani institution." : "Work needs a Work Visa sponsored by your employer, after a Ministry of Labour permit.",
        auth: { name: p === "study" ? "Student Visa" : "Work Visa", fee: p === "study" ? "30 (as listed by ROP)" : "OMR 20", time: "Applied for by your sponsor", url: p === "study" ? "https://www.rop.gov.om/english/Visas.aspx?VisaName=StudentVisa" : "https://gov.om/en/w/get-a-work-visa" },
        checklist: [item(p === "study" ? "Admission from an Omani institution" : "Employer sponsorship and labour permit", ""), common.passport(passport), ...(S("IN PK BD PH ID LK EG SD ET SY NP").has(nat) ? [item("Medical certificate", "Required for your nationality.")] : [])]
      };
      const g2ok = OM_G2.has(nat) && has(ctx, "visa:US", "visa:CA", "visa:AU", "visa:GB", "visa:SCHENGEN", "visa:JP", "pr:AE");
      if (p === "transit" && !(OM_G1.has(nat) || g2ok)) return {
        status: "check",
        summary: "An airport transit visa (OMR 5, up to 72 hours) exists, but only airlines can apply for it. We couldn't confirm the rules for staying airside. Ask your airline.",
        checklist: [common.passport(passport)],
        links: [["Airport transit visa (gov.om)", "https://gov.om/en/w/get-airport-transit-visa"]]
      };
      if (OM_G1.has(nat) || g2ok) return {
        status: g2ok ? "resident" : "free", stay: "14 days (can't be extended)",
        summary: (g2ok ? "Your visa or Gulf residence lets you enter Oman visa-free." : "No visa needed for up to 14 days.") + " For a longer stay, get a tourist eVisa instead.",
        checklist: [common.passport(passport), ...(g2ok ? [item("Your qualifying visa or residence card", "Must be valid on arrival.")] : []), ...conds],
        notes: ["Spouses and children travelling with you get the same treatment."]
      };
      return {
        status: "check",
        summary: OM_G2.has(nat) ? "You can enter visa-free for 14 days only with a valid US, Canada, Australia, UK, Schengen or Japan visa, or Gulf residence. Otherwise you need an eVisa: check your eligibility with the Royal Oman Police." : "You need a visa. We couldn't read Oman's eVisa eligibility list for your nationality. Use the official eligibility checker or ask an Omani embassy.",
        checklist: [common.passport(passport)],
        links: [["Check your eVisa eligibility", "https://evisa.rop.gov.om/visa-eligibility"], ["Sponsored tourist visa via a tour company (gov.om)", "https://gov.om/en/w/get-sponsored-tourist-visa"]]
      };
    }
  };

  // =====================================================================
  // KUWAIT
  // Sources (checked 2026-11-28):
  //  https://washington.mofa.gov.kw/en/evisa-application/ (Kuwait Embassy Washington: 52 nationalities, visa on arrival or eVisa)
  //  https://washington.mofa.gov.kw/en/frequently-asked-questions/ (no transit visas; others need a visa and a contact in Kuwait)
  //  https://www.gov.uk/foreign-travel-advice/kuwait/entry-requirements (FCDO, 18 Nov 2026: 6-month passport, place-of-birth exclusions)
  //  https://travel.gc.ca/destinations/kuwait (Government of Canada, 21 Aug 2026: work visas need a criminal record check)
  //  https://e.gov.kw/sites/kgoenglish/Pages/Services/MOI/GovernmentSectorResidenceArticle17.aspx (residence permits)
  // kuwaitvisa.moi.gov.kw is JavaScript-only, so fees and stay lengths couldn't be read. The US isn't on the embassy's
  // list, the GCC-resident visa (reported Aug 2025) wasn't found on an official page, and Israeli passport entry isn't
  // confirmed: all return "check".
  // =====================================================================
  const KW_VOA = S("AD AU AT BE BT BN BG KH CA HR CY CZ DK EE FI FR GE DE GB GR NL HK HU IS IE IT JP LA LV LI LT LU MY MT MC NZ NO PL PT RO SM RS SG SK SI KR ES SE CH TR UA VA");
  const KW_EV = "https://kuwaitvisa.moi.gov.kw";

  const KW = {
    id: "KW", name: "Kuwait", flag: "🇰🇼", verified: "2026-11-28",
    links: [
      ["Kuwait eVisa (Ministry of Interior)", KW_EV],
      ["Visa on arrival / eVisa nationalities (Kuwait Embassy, Washington)", "https://washington.mofa.gov.kw/en/evisa-application/"],
      ["Visa FAQ (Kuwait Embassy, Washington)", "https://washington.mofa.gov.kw/en/frequently-asked-questions/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from arrival.";
      if (nat === "KW") return { status: "citizen", summary: "Enter on your Kuwaiti passport or civil ID." };
      if (GCC.has(nat)) return { status: "free", summary: "GCC citizens don't need a visa for Kuwait.", checklist: [item("GCC passport or national ID card", "")] };
      if (p === "work") return {
        status: "permit",
        summary: "Work needs a work entry visa arranged by your employer, then a work residence permit (Article 18 private sector, Article 17 government).",
        auth: { name: "Work entry visa + residence", fee: "Residence fee set by the Ministry of Interior", time: "Your employer applies", url: "https://e.gov.kw/sites/kgoenglish/Pages/Services/MOI/GovernmentSectorResidenceArticle17.aspx" },
        checklist: [item("Employer sponsorship", ""), item("Authenticated criminal record check", "Usually issued no more than 3 months before arrival."), item("Medical certificate", ""), common.passport("Valid at least 2 years for a residence visa.")]
      };
      if (p === "study") return { status: "check", summary: "We couldn't find Kuwait's student visa rules on an official page. Ask your institution or a Kuwaiti embassy.", checklist: [common.passport(passport)], links: [["Kuwait eVisa (Ministry of Interior)", KW_EV]] };
      if (p === "transit") return { status: "check", summary: "Kuwait doesn't issue transit visas: if you leave the airport you need a visit visa. We couldn't confirm the rules for staying airside. Ask your airline.", checklist: [common.passport(passport)], links: [["Visa FAQ (Kuwait Embassy, Washington)", "https://washington.mofa.gov.kw/en/frequently-asked-questions/"]] };
      if (nat === "IL") return { status: "check", summary: "Kuwait has no relations with Israel. We couldn't confirm the entry rules on an official page.", checklist: [common.passport(passport)] };
      if (KW_VOA.has(nat)) return {
        status: "voa",
        auth: { name: "Visa on arrival or eVisa", fee: "Not shown on an official page we could read", time: "On arrival, or apply online before travel", url: KW_EV },
        summary: "Get a visa on arrival at Kuwait airport, or apply for an eVisa before you travel.",
        checklist: lightChecklist({ purpose: p, passport }),
        ...(nat === "GB" ? { warn: ["British citizens born in Afghanistan, Iran, Iraq, Lebanon, Pakistan, Sudan, Syria or Yemen can't use visa on arrival. Apply at a Kuwaiti embassy."] } : {}),
        notes: ["Passports with an Israeli stamp may be refused."]
      };
      if (nat === "US") return { status: "check", summary: "The US isn't on the Kuwait embassy's list of visa-on-arrival nationalities, though it's widely reported as eligible. Check the Ministry of Interior eVisa site.", checklist: [common.passport(passport)], links: [["Kuwait eVisa (Ministry of Interior)", KW_EV]] };
      if (has(ctx, "pr:AE")) return { status: "check", summary: "A visa on arrival for GCC residents was reported in 2025, but we couldn't confirm it on an official page. Check the Ministry of Interior eVisa site.", checklist: [common.passport(passport), item("GCC residence permit", "Reported to need at least 6 months' validity.")], links: [["Kuwait eVisa (Ministry of Interior)", KW_EV]] };
      return {
        status: "visa",
        auth: { name: "Visit visa", fee: "Not shown on an official page we could read", time: "Varies", url: KW_EV },
        summary: "You need a visa before you travel, sponsored by a contact in Kuwait (family, company or hotel).",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Sponsor or contact in Kuwait", "They apply for or support your visa.")] })
      };
    }
  };

  // =====================================================================
  // GEORGIA
  // Sources (checked 2026-11-28):
  //  https://matsne.gov.ge/en/document/view/2867361 (Government Ordinance 255 of 2015, visa-free list, amended to No. 80 of 24 Feb 2026)
  //  https://matsne.gov.ge/ka/document/view/3556338 (Jordan added) ; https://matsne.gov.ge/ka/document/view/5916029 (China: 30 days, tourism)
  //  https://matsne.gov.ge/ka/document/view/6463219 and /6793257 (Ukraine)
  //  https://matsne.gov.ge/en/document/view/2867377 (Ordinance 256: 90/180 days with a visa or residence permit of listed countries)
  //  https://matsne.gov.ge/ka/document/view/6478000 (Ordinance 122, from 16 May 2025: Gulf document rule for 17 nationalities)
  //  https://www.evisa.gov.ge/GeoVisa/en/Home/FAQ (eVisa: US$20 + 2%, at least 5 working days)
  //  https://slovenia.mfa.gov.ge/en/samogzauro_dazgveva and https://matsne.gov.ge/ka/document/view/6728816 (mandatory insurance from 1 Jan 2026)
  //  https://norway.mfa.gov.ge/en/news/929284-new-rules-for-the-employed-self-employed-aliens-with-no-permit-for-permanent-residence-in-georgia-sh (right to work from 1 Mar 2026)
  //  https://mfa.gov.ge/pfiles/files/Study%20Visa-%20D3.pdf (D3 study visa) ; https://sda.gov.ge/en/products/migration-residence-permits/
  //  https://www.gov.uk/foreign-travel-advice/georgia/entry-requirements (FCDO, 12 Nov 2026)
  // The eVisa eligibility list couldn't be read, so other nationalities return "check". Peru (agreement in force date
  // unconfirmed) and transit for visa nationals also return "check". Territories on the list aren't in countries.js.
  // =====================================================================
  const GE_1Y = S("AD AE AG AL AM AR AT AU AZ BA BB BE BG BH BN BR BS BW BY BZ CA CH CO CR CY CZ DE DK DO EC EE ES FI FR GB GR HN HR HU IE IL IS IT JP JO KG KR KW KZ LB LI LT LU LV MC MD ME MT MU MX MY NL NO NZ OM PA PL PT QA RO RS RU SA SC SE SG SI SK SM SV TH TJ TM TR UA US UZ VA VC ZA");
  const GE_GULF_RULE = S("AF BD GH ET ER YE CM CI CD MA NG PK SO SY SD TZ UG");
  const GE_EV = "https://www.evisa.gov.ge/GeoVisa/en/VisaApp";

  const GE = {
    id: "GE", name: "Georgia", flag: "🇬🇪", verified: "2026-11-28",
    links: [
      ["Georgia eVisa portal", GE_EV],
      ["Visa-free list (Ordinance 255, matsne.gov.ge)", "https://matsne.gov.ge/en/document/view/2867361"],
      ["Entry with a foreign visa or residence permit (Ordinance 256)", "https://matsne.gov.ge/en/document/view/2867377"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const ins = item("Health and accident insurance", "Mandatory for tourists since 1 Jan 2026: at least 30,000 GEL cover for the whole stay.");
      if (nat === "GE") return { status: "citizen", summary: "Enter on your Georgian passport or ID card." };
      if (p === "work") return {
        status: "permit",
        summary: "Since 1 March 2026 every foreigner without permanent residence needs a right to work (work activity permit) before working, including remote and self-employed work. Then get a work visa or residence permit.",
        auth: { name: "Right to work + work residence permit", fee: "Residence permit from 300 GEL", time: "Apply online", url: "https://labourmigration.moh.gov.ge" },
        checklist: [item("Right to work from the State Employment Support Agency", "Tied to your employer and job."), common.passport()]
      };
      if (p === "study") return {
        status: "permit",
        summary: "Study needs a D3 study visa (or a study residence permit), after admission and a Ministry of Education acceptance order.",
        auth: { name: "D3 study visa", fee: "US$20", time: "Varies", url: "https://mfa.gov.ge/pfiles/files/Study%20Visa-%20D3.pdf" },
        checklist: [item("University admission and Ministry of Education order", ""), common.insurance(), common.funds(), common.stay(), common.passport()]
      };
      if (GE_1Y.has(nat)) return {
        status: "free", stay: "1 year",
        summary: nat === "UA" ? "No visa needed. Ukrainians can stay 1 year (extended stays apply for some who entered before 25 Feb 2025)." : "No visa needed for stays up to 1 year.",
        checklist: [common.passport(EU.has(nat) || nat === "CH" || nat === "LI" ? "Passport or national ID card, valid for your stay." : "Valid for your whole stay."), ...(p === "transit" ? [] : [ins])]
      };
      if (nat === "CN") return {
        status: "free", stay: "30 days",
        summary: p === "transit" ? "No visa needed." : "No visa needed for tourism stays of up to 30 days.",
        checklist: [common.passport("Valid for your whole stay."), ...(p === "transit" ? [] : [ins])]
      };
      const docOk = has(ctx, "pr:US", "pr:CA", "pr:GB", "pr:EU", "pr:JP", "pr:AU", "pr:NZ", "pr:KR", "pr:AE",
        "visa:US", "visa:CA", "visa:GB", "visa:SCHENGEN", "visa:JP", "visa:AU", "visa:NZ", "visa:KR");
      if (docOk) {
        const onlyGulf = has(ctx, "pr:AE") && !has(ctx, "pr:US", "pr:CA", "pr:GB", "pr:EU", "pr:JP", "pr:AU", "pr:NZ", "pr:KR", "visa:US", "visa:CA", "visa:GB", "visa:SCHENGEN", "visa:JP", "visa:AU", "visa:NZ", "visa:KR");
        return {
          status: "resident", stay: "90 days in any 180",
          summary: "Your valid visa or residence permit from a listed country lets you visit Georgia without a visa.",
          checklist: [common.passport("Valid for your whole stay."), item("Your visa or residence permit", "Must be valid on the day you enter."), ...(p === "transit" ? [] : [ins])],
          ...(onlyGulf && GE_GULF_RULE.has(nat) ? { warn: ["For your nationality, a Gulf visa or residence permit must be multiple-entry and valid at least 1 year on the day you enter."] } : {})
        };
      }
      if (nat === "PE") return { status: "check", summary: "Georgia and Peru signed a visa-free agreement in 2023, but we couldn't confirm when it took effect or the stay allowed. Ask a Georgian embassy.", checklist: [common.passport()], links: [["MFA Georgia announcement", "https://mfa.gov.ge/en/news/979610-saqartvelosa-da-perus-respublikas-shoris-uvizo-mimosvlis-shesakheb-shetankhmeba-gaphormda"]] };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm Georgia's transit rules for your nationality. Ask your airline.", checklist: [common.passport()], links: [["Georgia eVisa portal", GE_EV]] };
      return {
        status: "check",
        summary: "You need a visa. Georgia's eVisa (US$20 + 2% fee, at least 5 working days) is open to many nationalities, but we couldn't read the official eligibility list. Try the eVisa portal or ask a Georgian embassy.",
        checklist: [common.passport("Valid 3 months beyond the visa, issued within 10 years, with 2 blank pages."), ins],
        links: [["Georgia eVisa portal", GE_EV], ["eVisa FAQ", "https://www.evisa.gov.ge/GeoVisa/en/Home/FAQ"]]
      };
    }
  };

  // =====================================================================
  // ARMENIA
  // Sources (checked 2026-11-28):
  //  https://www.mfa.am/en/visa/ ; https://www.mfa.am/en/visafreelist (unilateral list, 02.02.2024) ; https://www.mfa.am/en/whoneedvisa (agreements)
  //  https://www.mfa.am/en/invitation_only (invitation-only nationalities) ; https://www.mfa.am/en/fees (fees from 1 Jan 2026)
  //  https://www.mfa.am/filemanager/consular/visa/2025/2026-06-30-LIST-OF-COUNTRIES-TEMPORARY-VISA-EXEMPTION.pdf
  //    (1 Jul 2026 - 1 Jul 2027: 111 nationalities with a US, EU/Schengen or GCC residence permit)
  //  https://consular.e-gov.am/en/service/e_visa/info and /visa/info (eVisa for 73 nationalities, VOA for 21)
  //  https://kuwait.mfa.am/en/news/2026/01/01/important-clarifications-regarding-updates-on-visa-free-entry-to-armenia/15211 (EG, IQ, PH, IN get VOA)
  //  https://migration.mia.gov.am/en/acquiring-employment-based-residence-status ; https://www.mfa.am/en/residency/
  //  https://www.gov.uk/foreign-travel-advice/armenia/entry-requirements (FCDO, 1 Mar 2026)
  // The 73 eVisa and 21 VOA nationalities aren't published, so others return "check". SA, KW, BH, OM (embassy says
  // visa-free, MFA lists don't) and AZ return "check".
  // =====================================================================
  const AM_FREE = S("AD AU AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT JP LV LI LT LU MT MC ME NL NZ NO PL PT QA KR RO SM SG SK SI ES SE CH VA AE GB US AL AR BY BR CN GE HK IR KZ KG MO PA MD RU RS TJ UA UY UZ EC");
  const AM_RES = S("DZ AO AG BS BZ BJ BT BO BA BW BN BF BI CV KH CM CA CF TD CL CO KM CG CR CI CU KP CD DJ DM DO EG SV GQ ER SZ ET FJ GA GM GH GD GT GN GW GY HT HN IN ID IQ IL JM JO KE KI LA LB LR LY MG MW MY MV ML MR MU MX FM MN MA MZ NA NR NP NI NE MK PK PW PY PE PH RW KN LC VC SN SC SL SB SO ZA LK PS SR SY TH TL TG TT TN TM TV UG TZ VU VE VN ZM ZW");
  const AM_INVITE = S("AF AO BD BJ BW BF BI CM CV CF TD KM CG CD CI DJ GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MZ NA NP NE NG PK PS RW ST SN SC SL SO SS LK SD SY TZ TG UG YE ZM ZW");
  const AM_VOA = S("EG IQ PH IN");
  const AM_EV = "https://evisa.mfa.am";
  const EAEU = S("RU BY KZ KG");

  const AM = {
    id: "AM", name: "Armenia", flag: "🇦🇲", verified: "2026-11-28",
    links: [
      ["Armenia eVisa (MFA)", AM_EV],
      ["Visa information (MFA)", "https://www.mfa.am/en/visa/"],
      ["Residence-permit exemption list (2026-27, PDF)", "https://www.mfa.am/filemanager/consular/visa/2025/2026-06-30-LIST-OF-COUNTRIES-TEMPORARY-VISA-EXEMPTION.pdf"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay.";
      if (nat === "AM") return { status: "citizen", summary: "Enter on your Armenian passport." };
      if (p === "work" && EAEU.has(nat)) return { status: "free", summary: "EAEU citizens can work in Armenia without a work permit. Register online once you start.", checklist: [common.passport(passport), item("Employment contract", "")] };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study longer than your visa-free or visa stay needs a temporary residence permit, based on your enrolment." : "Work needs a work permit (your employer applies at workpermit.am, with Labour Ministry consent), then a temporary residence card.",
        auth: { name: "Temporary residence (up to 1 year)", fee: "AMD 105,000 (US citizens AMD 85,000)", time: "Up to 30 days", url: "https://migration.mia.gov.am/en/acquiring-employment-based-residence-status" },
        checklist: [item(p === "study" ? "Enrolment letter from an Armenian institution" : "Work permit (employer applies)", ""), common.passport(passport), common.photo()],
        notes: ["Since 1 Nov 2026 residence applications go through a new electronic system."]
      };
      if (AM_FREE.has(nat)) return { status: "free", stay: "Up to 180 days a year", summary: "No visa needed.", checklist: [common.passport(passport), ...(p === "transit" ? [] : [common.ticket()])] };
      if (nat === "AZ" || S("SA KW BH OM").has(nat)) return {
        status: "check",
        summary: nat === "AZ" ? "We couldn't confirm the entry rules for Azerbaijani citizens on an official page. Ask Armenia's Ministry of Foreign Affairs." : "Official sources disagree on whether your nationality is visa-free. Ask an Armenian embassy before you travel.",
        checklist: [common.passport(passport)],
        links: [["Visa information (MFA)", "https://www.mfa.am/en/visa/"]]
      };
      if (AM_RES.has(nat) && has(ctx, "pr:US", "pr:EU", "pr:AE")) return {
        status: "resident", stay: "Up to 180 days a year",
        summary: "Your US, EU/Schengen or Gulf residence permit lets you enter Armenia without a visa (scheme runs to 1 July 2027). Border guards decide on entry.",
        checklist: [common.passport(passport), item("Residence permit card or sticker", "Valid at least 6 months from entry, with your details in Latin script. Visas don't count.")]
      };
      if (p === "transit") return { status: "check", summary: "A transit visa (AMD 10,000) exists. We couldn't confirm the rules for staying airside. Ask your airline.", checklist: [common.passport(passport)], links: [["Visa fees (MFA)", "https://www.mfa.am/en/fees"]] };
      if (AM_INVITE.has(nat)) return {
        status: "visa",
        auth: { name: "Visa with an invitation", fee: "AMD 5,000 invitation fee + visa fee", time: "Varies", url: "https://www.mfa.am/en/invitation_only" },
        summary: "Your nationality needs an invitation from a host in Armenia. Then apply at an Armenian embassy.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Invitation from a host in Armenia", "Applied for at e-request.am.")] })
      };
      if (AM_VOA.has(nat)) return {
        status: "voa", stay: "21 or 120 days",
        auth: { name: "Visa on arrival or eVisa", fee: "AMD 3,000 (21 days) or AMD 15,000 (120 days)", time: "On arrival, or apply online", url: AM_EV },
        summary: "Get a visa on arrival, or apply for an eVisa before you travel.",
        checklist: lightChecklist({ purpose: p, passport })
      };
      return {
        status: "check",
        summary: "Armenia offers an eVisa to 73 nationalities (AMD 3,000 for 21 days, AMD 15,000 for 120 days), but the official list isn't published. Check the eVisa portal or ask an Armenian embassy.",
        checklist: [common.passport(passport)],
        links: [["Armenia eVisa (MFA)", AM_EV]]
      };
    }
  };

  // =====================================================================
  // AZERBAIJAN
  // Sources (checked 2026-11-28):
  //  https://mfa.gov.az/en/category/visa/visa-free-countries (agreements and unilateral regimes to Feb 2027)
  //  https://evisa.gov.az/en/ (ASAN Visa: US$20, 3 working days) ; https://canberra.mfa.gov.az/en/category/asan-visa-e-visa (eligible list)
  //  https://washington.mfa.gov.az/en/content/203/e-visa (single entry, 30 days, valid 90 days)
  //  https://migration.gov.az/en/page/49 (registration within 15 days; airport visa list, 30.06.2022)
  //  https://london.mfa.gov.az/en/content/83/transit-visa (airside transit under 24 hours)
  //  https://migration.gov.az/en/page/75 (work permit) ; https://migration.gov.az/en/page/73 (study residence)
  //  https://www.gov.uk/foreign-travel-advice/azerbaijan/entry-requirements (FCDO, 26 Nov 2026: land borders closed, 6-month passport)
  // The airport visa page is from 2022, so it isn't used except as a "check" pointer for UAE residents.
  // =====================================================================
  const AZ_90 = S("BY GE KZ KG MD UZ TJ UA TR AE RS AL MA MV");
  const AZ_30 = S("QA CN HK MO SA OM BH KW");
  const AZ_EVISA = S("AL DZ AD AR AU AT BH BE BO BA BR BN BG CA CL CN CO CR HR CU CY CZ DK EE FI FR DE GR GT VA HU IS IN ID IR IE IL IT JP JO KW LV LI LT LU MK MY MT MX MC MN ME MA NP NL NZ NO OM PK PA PY PL PT QA KR RO SM SA RS SG SK SI ZA ES LK SE CH TH TR TM AE GB US UY VN");
  const AZ_EV = "https://evisa.gov.az/en/";

  const AZ = {
    id: "AZ", name: "Azerbaijan", flag: "🇦🇿", verified: "2026-11-28",
    links: [
      ["ASAN Visa (official eVisa)", AZ_EV],
      ["Visa-free countries (MFA)", "https://mfa.gov.az/en/category/visa/visa-free-countries"],
      ["State Migration Service", "https://migration.gov.az/en/page/49"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from arrival, with 2 blank pages (recommended).";
      const reg = "Staying more than 15 days? Register your address with the State Migration Service within 15 days of arrival.";
      const border = "Land borders are closed to travellers: enter by air.";
      if (nat === "AZ") return { status: "citizen", summary: "Enter on your Azerbaijani passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Full-time study needs a temporary residence permit from the State Migration Service." : "Work needs a work permit, applied for by your employer through the State Migration Service.",
        auth: { name: p === "study" ? "Temporary residence (study)" : "Work permit", fee: p === "study" ? "State fee applies" : "AZN 350 to 1,400 (by length and speed)", time: p === "study" ? "Apply 30+ days before your stay ends" : "10 to 20 working days", url: p === "study" ? "https://migration.gov.az/en/page/73" : "https://migration.gov.az/en/page/75" },
        checklist: [item(p === "study" ? "Enrolment at an Azerbaijani institution" : "Employer application", ""), common.passport(passport), ...(p === "work" ? [item("Medical certificate", "Including HIV and hepatitis B/C tests.")] : [])]
      };
      if (p === "transit") return {
        status: "free",
        summary: "No transit visa needed if you stay airside for under 24 hours with an onward ticket.",
        checklist: [common.passport(passport), common.ticket()]
      };
      if (AZ_90.has(nat) || AZ_30.has(nat) || nat === "RU") return {
        status: "free",
        stay: nat === "RU" ? "90 days a year" : nat === "CN" ? "30 days per entry (90 in 180)" : AZ_90.has(nat) ? "90 days" : "30 days per entry (up to 3 entries)",
        summary: "No visa needed." + (S("SA OM BH KW HK MO").has(nat) ? " This one-sided scheme runs until February 2027." : ""),
        checklist: [common.passport(passport), common.ticket()],
        notes: [reg, border]
      };
      if (nat === "AM") return { status: "check", summary: "Armenian citizens can't use the eVisa. We couldn't confirm the entry rules on an official page. Ask Azerbaijan's Ministry of Foreign Affairs.", checklist: [common.passport(passport)], links: [["Visa-free countries (MFA)", "https://mfa.gov.az/en/category/visa/visa-free-countries"]] };
      if (AZ_EVISA.has(nat)) return {
        status: "evisa", stay: "30 days",
        auth: { name: "ASAN Visa (eVisa)", fee: "US$20 state fee (urgent option costs more)", time: "3 working days (urgent: 3 hours)", url: AZ_EV },
        summary: "Apply online for an ASAN eVisa before you travel. It's single entry and valid 90 days.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("ASAN Visa printout", "", AZ_EV) }),
        notes: [reg, border, "Visited Karabakh without Azerbaijan's permission? You could be refused entry."]
      };
      if (has(ctx, "pr:AE")) return { status: "check", summary: "UAE residents could get an airport visa under a 2022 rule we couldn't confirm is still current. Ask an Azerbaijani embassy.", checklist: [common.passport(passport)], links: [["State Migration Service", "https://migration.gov.az/en/page/49"]] };
      return {
        status: "visa",
        auth: { name: "Visa from an embassy", fee: "US$20 single entry", time: "Varies", url: "https://www.mfa.gov.az/en/category/visa/state-fee" },
        summary: "You need a visa from an Azerbaijani embassy or consulate before you travel.",
        checklist: visitorChecklist({ purpose: p, passport }),
        notes: [reg, border]
      };
    }
  };

  // =====================================================================
  // KAZAKHSTAN
  // Sources (checked 2026-11-28):
  //  https://www.gov.kz/memleket/entities/mfa-newyork/press/article/details/21798 (57 countries, 30 days, 90 in 180)
  //  https://www.gov.kz/memleket/entities/mfa-abudhabi/press/article/details/42871?lang=en (30-day and 90-day groups)
  //  https://www.gov.kz/memleket/entities/mfa-london/press/article/details/7002?lang=en (India and Iran: 14 days, 42 in 180)
  //  https://english.beijing.gov.cn/latest/news/202311/t20231113_3300275.html (China mutual visa exemption, 30 days, 90 in 180)
  //  https://www.gov.kz/org/mfa-brussels/projects/details/4047?lang=en and https://www.gov.kz/org/mfa-busan/press/news/details/1143480?lang=en
  //    (QazETA rollout from 1 Nov 2026, mandatory 1 Jul 2027; eVisa list of 104 countries)
  //  https://www.gov.kz/memleket/entities/mfa/activities/34748?lang=en (eVisa fees) ; https://www.gov.kz/situations/497/1149?lang=en (registration)
  //  https://invest.gov.kz/invest-guide/arrival/visa/types-of-visas/ (visa categories)
  //  https://www.gov.uk/foreign-travel-advice/kazakhstan/entry-requirements (FCDO, 26 Nov 2026)
  // Argentina is visa-free but its stay is unconfirmed (30 or 90 days). Transit for visa nationals returns "check".
  // =====================================================================
  const KZ_30 = S("AU US AT BH BE BG AE VA VN DE GR DK NZ JP IL IE IS ES ID IT CA QA CY CO KR KW LV LT LI LU HU MY MT MX MC NL NO OM PL PT RO SA SG SK SI TH TR GB PH FI FR HR CZ CL CH SE EE AZ BR RS TJ UZ CN");
  const KZ_90 = S("AM BY GE KG MD MN RU UA");
  const KZ_14 = S("IN IR HK");
  const KZ_EVISA = S("DZ AO AD AG BS BB BZ BJ BO BA BW BN BF BI BT VU VE GA GY HT GM GT GN GW HN GD DJ DM DO EG ZM ZW IN IR KH CM KI KP TW MO KM CG CR CI CU LA LS LR LB MU MR MG MK MW ML MV MA MH FM MZ MM NA NR NP NE NI PW PA PG PY PE RW SV SM WS ST SZ SC SN VC KN LC SR SL TZ TG TO TT TV UG UY FJ CF TD ME LK ER ET ZA JM TN TM");
  const KZ_EV = "https://www.vmp.gov.kz";

  const KZ = {
    id: "KZ", name: "Kazakhstan", flag: "🇰🇿", verified: "2026-11-28",
    links: [
      ["Kazakhstan eVisa (Migration Service portal)", KZ_EV],
      ["How to get an eVisa (gov.kz)", "https://www.gov.kz/situations/763/1629?lang=en"],
      ["QazETA travel authorisation (MFA)", "https://www.gov.kz/org/mfa-brussels/projects/details/4047?lang=en"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay (at least 3 months beyond a visa's expiry).";
      const reg = "Your hotel or host must notify the migration police within 3 working days of your arrival.";
      const eta = "QazETA, a free online travel authorisation for visa-free visitors, is being rolled out (Aktau from 1 Nov 2026, Astana and Almaty airports from 1 Jan 2027). It becomes mandatory on 1 Jul 2027. Apply at least 72 hours ahead in the QazETA app.";
      if (nat === "KZ") return { status: "citizen", summary: "Enter on your Kazakh passport or ID card." };
      if (p === "work" && S("AM BY KG RU").has(nat)) return { status: "free", summary: "EAEU citizens can work in Kazakhstan without a work permit.", checklist: [common.passport(passport), item("Employment contract", "")], notes: [reg] };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a C9 education visa, with an invitation from your institution." : "Work needs a C3 work visa, with an invitation carrying a Ministry of Internal Affairs visa support number and an employment contract.",
        auth: { name: p === "study" ? "C9 education visa" : "C3 work visa", fee: "Varies by visa type", time: "Varies", url: "https://invest.gov.kz/invest-guide/arrival/visa/types-of-visas/" },
        checklist: [item(p === "study" ? "Invitation from a Kazakh institution" : "Invitation with visa support number", ""), common.passport(passport), common.photo()],
        notes: [reg]
      };
      const stay = KZ_90.has(nat) ? "90 days" : KZ_30.has(nat) ? "30 days per entry (90 in 180)" : KZ_14.has(nat) ? "14 days (42 in 180)" : nat === "AR" ? "30 or 90 days (unconfirmed)" : null;
      if (stay) return {
        status: "free", stay,
        summary: p === "transit" ? "No visa needed." : "No visa needed." + (KZ_14.has(nat) ? " For a longer stay, get an eVisa." : ""),
        checklist: [common.passport(passport), common.ticket()],
        notes: p === "transit" ? [] : [eta, reg]
      };
      if (p === "transit") return { status: "check", summary: "A B13 transit visa (up to 5 days) exists. We couldn't confirm the rules for staying airside. Ask your airline.", checklist: [common.passport(passport)], links: [["Visa types (Kazakh Invest)", "https://invest.gov.kz/invest-guide/arrival/visa/types-of-visas/"]] };
      if (KZ_EVISA.has(nat)) return {
        status: "evisa", stay: "30 days",
        auth: { name: "eVisa (tourist B12)", fee: "US$60 tourist, US$80 business", time: "Needs an approved invitation first", url: KZ_EV },
        summary: "Apply for an eVisa online. You need an invitation from a host or tour company in Kazakhstan. Enter and leave through an international airport.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("eVisa approval", "", KZ_EV), extra: [item("Invitation from a host in Kazakhstan", "")] }),
        notes: [reg]
      };
      return {
        status: "visa",
        auth: { name: "Visa from an embassy", fee: "Varies", time: "Varies", url: "https://www.gov.kz/memleket/entities/mfa/activities/34748?lang=en" },
        summary: "You need a visa from a Kazakh embassy or consulate, usually with an invitation.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Invitation from a host in Kazakhstan", "")] }),
        notes: [reg]
      };
    }
  };

  // =====================================================================
  // UZBEKISTAN
  // Sources (checked 2026-11-28):
  //  https://gov.uz/en/mfa/pages/o-zbekiston-respublikasi-vizasi (MFA, updated 2026-11-06: visa-free groups, eVisa Annex 1,
  //    5-day transit Annex 2, fees, visa categories, India rule from 2026-09-01)
  //  https://kuwait.mfa.uz/page/452 (eVisa: 2 working days, 30 days, valid 90 days)
  //  https://gov.uz/en/iiv/news/view/10609 and https://gendermadad.adliya.uz/en/document/1827 (registration within 3 days)
  //  https://www.gov.uk/foreign-travel-advice/uzbekistan/entry-requirements (FCDO, 26 Nov 2026)
  // e-visa.gov.uz couldn't be loaded. The countries whose visas qualify Indians for visa-free entry aren't listed,
  // so Indians get the eVisa result with a note.
  // =====================================================================
  const UZ_NOLIMIT = S("AZ GE AM BY KZ MD RU UA");
  const UZ_30 = S("AU AT AR BA VA LU HU BN IL GR IE IS IT CA AD LI MC BE DK ES NL NO SE LV LT MY MN NZ AE PT BG ID CY KR MT PL SM RS SI HR CL RO SG SK GB TR BR DE FI FR ME CZ CH EE JP AG BB BZ GD DO MX GT HN CR CU NI PA TT SV VC LC BS DM KN JM QA US TJ CN BH KW OM");
  const UZ_EVISA = S("DZ EG VE UY GA QA KW LK JO IR CN HK GY KP BH BT KH MA SA TH TO LA LB MV BO BD WS AL AO VU GH IN CV CM KI CO CI MU MK MH NR PW PY PE SC SN SR FJ PH EC SB VN OM TN NP FM");
  const UZ_TRANSIT = S("AL DZ AG BS BB BZ BT VE VN GA GY GT HN GD DM DO IN CO CR LB MU MK MV MA MX NR PW PA PE SA SC VC KN LC SR TH TT TN TM UY FJ PH LK EC GQ ZA JM");
  const UZ_EV = "https://e-visa.gov.uz";
  const UZ_MFA = "https://gov.uz/en/mfa/pages/o-zbekiston-respublikasi-vizasi";

  const UZ = {
    id: "UZ", name: "Uzbekistan", flag: "🇺🇿", verified: "2026-11-28",
    links: [
      ["Uzbekistan eVisa (official)", UZ_EV],
      ["Visa rules (Ministry of Foreign Affairs)", UZ_MFA],
      ["Register your stay (E-mehmon)", "https://reg.emehmon.uz"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 3 months after arrival (3 months beyond a visa's expiry).";
      const reg = "Register your stay within 3 days of arrival. Hotels do this for you; if you stay privately, register at emehmon.uz.";
      if (nat === "UZ") return { status: "citizen", summary: "Enter on your Uzbek passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs an A-1 student visa (up to 1 year), with enrolment at an Uzbek institution." : "Work needs an E work visa, after your employer gets labour-right confirmation from the External Labour Migration Agency.",
        auth: { name: p === "study" ? "A-1 student visa" : "E work visa", fee: "Consular fee applies", time: "Varies", url: p === "study" ? UZ_MFA : "https://gov.uz/en/migration" },
        checklist: [item(p === "study" ? "Enrolment letter" : "Employer's labour-right confirmation", ""), common.passport(passport)],
        notes: [reg]
      };
      const stay = UZ_NOLIMIT.has(nat) ? "No fixed limit" : nat === "KG" ? "60 days" : UZ_30.has(nat) ? "30 days" : (nat === "HK" || nat === "MO") ? "10 days" : null;
      if (stay) return {
        status: "free", stay,
        summary: "No visa needed.",
        checklist: [common.passport(passport), ...(S("BH KW OM QA").has(nat) ? [item("Onward air ticket", "Required for your nationality.")] : [common.ticket()])],
        notes: p === "transit" ? [] : [reg]
      };
      if (p === "transit" && UZ_TRANSIT.has(nat)) return {
        status: "free", stay: "5 days",
        summary: "Visa-free transit for up to 5 days when you fly through Uzbekistan on an Uzbekistan Airways ticket to a third country.",
        checklist: [common.passport(passport), item("Uzbekistan Airways ticket to a third country", "")]
      };
      if (p === "transit") return { status: "visa", auth: { name: "Transit visa (TRAN, up to 72 hours)", fee: "US$40", time: "About 3 days", url: UZ_MFA }, summary: "You need a transit visa, with a visa for your next country and a confirmed departure.", checklist: [common.passport(passport), common.ticket()] };
      if (UZ_EVISA.has(nat)) return {
        status: "evisa", stay: "30 days",
        auth: { name: "Uzbekistan eVisa", fee: "US$20 single entry (US$35 double, US$50 multiple)", time: "2 working days", url: UZ_EV },
        summary: "Apply online for an eVisa at least 3 working days before travel. It's valid 90 days.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("eVisa printout", "", UZ_EV) }),
        notes: [reg, ...(nat === "IN" ? ["Since 1 Sep 2026, Indians with a valid multiple-entry business or tourist visa from certain countries can visit for 30 days visa-free. The MFA doesn't name the countries, so check before relying on it."] : [])]
      };
      return {
        status: "visa",
        auth: { name: "Visa from an embassy", fee: "From US$40", time: "Varies", url: UZ_MFA },
        summary: "You need a visa from an Uzbek embassy or consulate, usually with an invitation.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Invitation from a host in Uzbekistan", "")] }),
        notes: [reg]
      };
    }
  };

  // =====================================================================
  // CYPRUS (EU, not Schengen: national visas under EU rules)
  // Sources (checked 2026-11-28):
  //  https://www.legislation.gov.uk/eur/2018/1806/data.html and https://eur-lex.europa.eu/eli/reg/2025/11/oj (EU visa-exempt list, Annex II; Vanuatu removed)
  //  https://cyprusinuk.com/visa-information/ (Cyprus High Commission London, © 2026: Schengen/BG/RO/HR visa rule, TR and AZ excluded,
  //    passport valid 3 months after leaving, €90 fee, 15 days)
  //  https://mfa.gov.cy/requiring-airport-transit-visa.html (airport transit visa list) ; https://mfa.gov.cy/types-of-visa ; https://mfa.gov.cy/visa-fees.html
  //  https://moi.gov.cy/moi/CRMD/crmd.nsf/All/6324DD28E926D4CEC22589200033B369 (student entry permit)
  //  https://www.gov.uk/foreign-travel-advice/cyprus/entry-requirements (FCDO, 14 Aug 2026: Cyprus not in EES)
  // Cyprus's own visa-exempt list on gov.cy couldn't be read; Annex II applies directly. Kosovo (not recognised by
  // Cyprus) returns "check".
  // =====================================================================
  const CY_FREE = S("AD AE AG AL AR AU BA BB BN BR BS CA CL CO CR DM FM GD GE GT HN IL JP KI KN KR LC MC MD ME MH MK MU MX MY NI NR NZ PA PE PW PY RS SB SC SG SM SV TL TO TT TV UA GB US UY VA VC VE WS HK MO TW");
  const CY_BIO = S("AL BA GE MD ME MK RS UA");
  const CY_ATV = S("AF BD CD ER ET GH IR IQ NG PK SO LK TR");
  const CY_MFA = "https://mfa.gov.cy/types-of-visa";

  const CY = {
    id: "CY", name: "Cyprus", flag: "🇨🇾", verified: "2026-11-28",
    links: [
      ["Visa information (Cyprus High Commission, London)", "https://cyprusinuk.com/visa-information/"],
      ["Types of visa (Ministry of Foreign Affairs)", CY_MFA],
      ["Civil Registry and Migration Department", "https://moi.gov.cy/moi/CRMD/crmd.nsf/index_en/index_en"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 3 months after you leave Cyprus, and issued within the last 10 years.";
      if (nat === "CY") return { status: "citizen", summary: "Travel on your Cypriot passport or ID card." };
      if (EEA_CH.has(nat)) return { status: "free", summary: "EU/EEA/Swiss free movement: you can visit, study and work without a visa.", checklist: [item("Passport or national ID card", "Valid for your stay."), ...(p === "work" || p === "study" ? [item("Register if staying over 3 months", "With the Civil Registry and Migration Department.")] : [])] };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a student entry permit from the Civil Registry and Migration Department, then a temporary residence permit. Register within 7 days of arrival." : "Work needs an entry permit and a temporary residence and employment permit, applied for with your employer.",
        auth: { name: p === "study" ? "Student entry permit" : "Entry + employment permit", fee: p === "study" ? "€70 application + €55 residence permit" : "Set by the Civil Registry and Migration Department", time: p === "study" ? "About 1 month for the entry permit" : "Varies", url: p === "study" ? "https://moi.gov.cy/moi/CRMD/crmd.nsf/All/6324DD28E926D4CEC22589200033B369" : "https://moi.gov.cy/moi/CRMD/crmd.nsf/All/B7B7F5D47ED0F2FAC2258903002E3ED7" },
        checklist: [item(p === "study" ? "Admission letter from a Cypriot institution" : "Employment contract", ""), common.passport(passport), common.insurance("Must cover the whole stay, including medical repatriation.")]
      };
      if (p === "transit") {
        if (CY_ATV.has(nat)) return { status: "visa", auth: { name: "Airport transit visa", fee: "€90", time: "Apply at a Cyprus mission", url: "https://mfa.gov.cy/requiring-airport-transit-visa.html" }, summary: "Your nationality needs an airport transit visa, even to stay airside.", checklist: [common.passport(passport), common.ticket()] };
        return { status: "free", summary: "No visa needed to stay airside.", checklist: [common.passport(passport), common.ticket()] };
      }
      if (nat === "XK") return { status: "check", summary: "Cyprus doesn't recognise Kosovo and has its own rules for Kosovo passports. Ask a Cypriot embassy.", checklist: [common.passport(passport)], links: [["Cyprus MFA notice on Kosovo passports", "https://mfa.gov.cy/pdfs/Visa%20liberalization%20for%20Kosovo%20passport%20holders.pdf"]] };
      const notes = ["Cyprus isn't in the EU Entry/Exit System, and ETIAS isn't live yet.", "Time spent in the north counts toward your 90 days."];
      if (CY_FREE.has(nat)) return {
        status: "free", stay: "90 days in any 180",
        summary: "No visa needed for short stays.",
        checklist: [common.passport(CY_BIO.has(nat) ? "Biometric passport, " + passport.charAt(0).toLowerCase() + passport.slice(1) : passport), common.ticket(), common.funds()],
        notes
      };
      if (nat !== "TR" && nat !== "AZ" && has(ctx, "visa:SCHENGEN", "pr:EU")) return {
        status: "resident", stay: "90 days in any 180",
        summary: "A valid double- or multiple-entry Schengen visa, or a Schengen residence permit, lets you visit Cyprus without a Cyprus visa.",
        checklist: [common.passport(passport), item("Schengen visa or residence permit", "Single-entry visas don't count. It must cover your whole stay.")],
        notes
      };
      return {
        status: "visa", stay: "Up to 90 days in any 180",
        auth: { name: "Cyprus short-stay visa", fee: "€90 (children 6 to 12: €45)", time: "15 days (up to 45)", url: CY_MFA },
        summary: "You need a Cyprus national visa. A Schengen visa doesn't replace it" + (nat === "TR" || nat === "AZ" ? " for your nationality." : " unless it's double- or multiple-entry."),
        checklist: visitorChecklist({ purpose: p, passport, insurance: "Must cover the whole stay, including medical repatriation." }),
        notes
      };
    }
  };

  // =====================================================================
  // THE BAHAMAS
  // Sources (checked 2026-11-28):
  //  https://mofa.gov.bs/visa-information-for-foreigners/ (MOFA table, modified 3 Nov 2026: 8-month and 3-month groups, visa nationals)
  //  https://www.immigration.gov.bs/entry-requirements/before-your-arrival/ (Immigration: DO/HT/IN/SA exemptions, 6-month passport, D/E card)
  //  https://mofa.gov.bs/consular-services/needs-visas-enter-bahamas/ (KM, TN need visas)
  //  https://mofa.gov.bs/evisa-online-services (eVisa: $160 single, 7 to 10 business days)
  //  https://www.immigration.gov.bs/residence/annual-work-permit/ ; https://www.immigration.gov.bs/applying-to-stay/immigration-fee-scale/
  // Transit rules weren't found on an official page, so transit for visa nationals returns "check". Nationalities on
  // no list return "check".
  // =====================================================================
  const BS_8M = S("AG BE CA DK GR IS IT LI LU NO SM CH TR GB US");
  const BS_3M = S("AR AM AU AT AZ BH BD BB BZ BJ BO BW BR BN BG CV CL CN CO CR HR CY CZ DM EC SV EE SZ FJ FI FR GM GE DE GH GD GT GY VA HN HU IE IL JM JP KE KI KR XK KW LV LS LT MW MY MV ML MT MH MU MX FM MD MC NA NR NL NZ NI MK OM PA PG PY PE PL PT QA RO RU RW KN LC VC WS ST SC SL SG SK SI SB ZA ES LK SR SE TZ TO TT TV UG AE UY VU VE ZM ZW HK");
  const BS_VISA = S("AF AL DZ AO BY BT BA BF BI KH CM CF TD CD CG CI DJ EG ER ET GA GN GW ID IR IQ JO KZ KP KG LA LB LR LY MG MR MN ME MA MZ MM NP NE NG PK PW PS PH SN RS SO SS SD SY TJ TH TL TG TM UA UZ VN YE MO TW CU GQ KM TN");
  const BS_EV = "https://evisa.mofa.gov.bs/bs-evics-entitlement-online-ui/";

  const BS = {
    id: "BS", name: "Bahamas", flag: "🇧🇸", verified: "2026-11-28",
    links: [
      ["Visa information (Ministry of Foreign Affairs)", "https://mofa.gov.bs/visa-information-for-foreigners/"],
      ["Bahamas eVisa", BS_EV],
      ["Before your arrival (Immigration Department)", "https://www.immigration.gov.bs/entry-requirements/before-your-arrival/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months. Passport cards aren't accepted.";
      const card = item("Immigration disembarkation/embarkation card", "Filled in on arrival.");
      const notes = ["The officer at the border decides how long you can stay and stamps it in your passport."];
      if (nat === "BS") return { status: "citizen", summary: "Enter on your Bahamian passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a student permit (permit to reside) from the Immigration Department." : "Work needs a work permit, applied for with your employer. Short-term permits cover up to 90 days.",
        auth: { name: p === "study" ? "Student permit" : "Work permit", fee: p === "study" ? "$300 a year + $100 processing" : "$200 processing + annual fee by scale ($500 to $16,275)", time: p === "work" ? "8 to 12 weeks" : "Varies", url: p === "study" ? "https://www.immigration.gov.bs/applying-to-stay/immigration-fee-scale/" : "https://www.immigration.gov.bs/residence/annual-work-permit/" },
        checklist: [item(p === "study" ? "Admission letter" : "Labour Certificate and job offer", ""), common.passport(passport), item("Police certificate", ""), item("Medical certificate", "")]
      };
      const lightChecks = [common.passport(passport), common.ticket(), common.funds(), card];
      if (BS_8M.has(nat) || BS_3M.has(nat)) return { status: "free", stay: BS_8M.has(nat) ? "Up to 8 months" : "Up to 3 months", summary: "No visa needed.", checklist: lightChecks, notes };
      const caGbUsSch = has(ctx, "visa:CA", "visa:GB", "visa:US", "visa:SCHENGEN");
      const prOk = has(ctx, "pr:CA", "pr:GB", "pr:US", "pr:EU");
      if (((nat === "DO" || nat === "HT" || nat === "IN") && (caGbUsSch || prOk)) || (nat === "SA" && caGbUsSch)) return {
        status: "resident", stay: "Up to 3 months",
        summary: "Your valid Canadian, UK, US or Schengen visa or residence lets you visit the Bahamas without a visa.",
        checklist: [...lightChecks, item("Your visa or residence card", "Valid at least 6 more months.")], notes
      };
      if (BS_VISA.has(nat) || S("DO HT IN SA").has(nat)) {
        if (p === "transit") return { status: "check", summary: "We couldn't find the Bahamas' transit rules on an official page. Ask your airline.", checklist: [common.passport(passport)], links: [["Visa information (Ministry of Foreign Affairs)", "https://mofa.gov.bs/visa-information-for-foreigners/"]] };
        return {
          status: "evisa",
          auth: { name: "Bahamas visitor eVisa", fee: "$160 single entry, $250 multiple entry", time: "7 to 10 business days", url: BS_EV },
          summary: "You need a visa before you travel. Apply online through the Ministry of Foreign Affairs eVisa system. There's no visa on arrival.",
          checklist: visitorChecklist({ purpose: p, passport, extra: [card] }), notes
        };
      }
      return { status: "check", summary: "Your nationality isn't on the Bahamas' official visa table. Ask the Ministry of Foreign Affairs.", checklist: [common.passport(passport)], links: [["Visa information (Ministry of Foreign Affairs)", "https://mofa.gov.bs/visa-information-for-foreigners/"]] };
    }
  };

  // =====================================================================
  // BARBADOS
  // Sources (checked 2026-11-28):
  //  https://www.foreign.gov.bb/wp-content/uploads/2022/08/Updated-visa-list-August-2022.pdf (MFA visa list, revised 5 Aug 2022;
  //    the ministry warns it may be out of date) ; https://gisbarbados.gov.bb/?p=521564 (2019 visa waivers)
  //  https://immigration.gov.bb/pages/Visa_Requirements.aspx (fees, 12-hour transit exemption) ; https://apps.immigration.gov.bb/portal/portal/login
  //  https://immigration.gov.bb/pages/visitor.aspx (6-month passport, return ticket) ; https://travelform.gov.bb/ (mandatory form)
  //  https://immigration.gov.bb/pages/WorkPermit.aspx ; https://immigration.gov.bb/pages/StudentVisa.aspx
  //  https://travel.state.gov/content/tsg_data/en/destinations/brb.html (US: 6 months) ; https://travel.gc.ca/destinations/barbados (13 Nov 2026)
  // Australia (PDF row misaligned) and nationalities not on the PDF (MV, XK, PS, TL) return "check".
  // =====================================================================
  const BB_VISA = S("AF BA DO ER HT IR IQ KP LA LY MM PG SO SY TW YE");
  const BB_FREE = S("AL DZ AD AO AG AR AM AT AZ BS BH BD BY BE BZ BJ BT BO BW BR BN BG BF BI KH CM CA CV CF TD CL CN HK MO CO KM CG CD CR CI HR CU CY CZ DK DJ DM EC EG SV GQ EE ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HN HU IS IN ID IE IL IT JM JP JO KZ KE KI KR KW KG LV LB LS LR LI LT LU MK MG MW MY ML MT MH MR MU MX FM MD MC MN ME MA MZ NA NR NP NL NZ NI NE NG NO OM PK PW PA PY PE PH PL PT QA RO RU RW WS SM ST SA SN RS SC SL SG SK SI SB ZA SS ES LK KN LC VC SD SR SZ SE CH TJ TZ TH TG TO TT TN TR TM TV UG UA AE GB UY UZ VU VE VN ZM ZW VA US");
  const BB_PORTAL = "https://apps.immigration.gov.bb/portal/portal/login";

  const BB = {
    id: "BB", name: "Barbados", flag: "🇧🇧", verified: "2026-11-28",
    links: [
      ["Visa requirements (Immigration Department)", "https://immigration.gov.bb/pages/Visa_Requirements.aspx"],
      ["Immigration and Customs form (mandatory)", "https://travelform.gov.bb/"],
      ["Visa list (Ministry of Foreign Affairs, 2022)", "https://www.foreign.gov.bb/wp-content/uploads/2022/08/Updated-visa-list-August-2022.pdf"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const form = item("Immigration and Customs form", "Fill it in online within 72 hours before arrival and show the receipt.", "https://travelform.gov.bb/");
      if (nat === "BB") return { status: "citizen", summary: "Enter on your Barbadian passport." };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a student visa, obtained before you arrive." : "Work needs a work permit, applied for by your employer. Remote workers for foreign employers can apply for the 12-month Welcome Stamp instead.",
        auth: { name: p === "study" ? "Student visa" : "Work permit", fee: "BDS$300 application", time: p === "study" ? "Up to 60 working days" : "Varies", url: p === "study" ? "https://immigration.gov.bb/pages/StudentVisa.aspx" : "https://immigration.gov.bb/pages/WorkPermit.aspx" },
        checklist: [item(p === "study" ? "Forms H-1 (school) and H-2" : "Forms C-1/C-2 (long term) or C-3 (short term)", ""), common.passport(passport), item("Police certificate", "")]
      };
      if (p === "transit") return { status: "free", summary: "No visa needed if you continue to another destination within 12 hours.", checklist: [common.passport(passport), common.ticket()] };
      if (nat === "HT" && has(ctx, "pr:GB", "pr:US", "pr:CA", "pr:EU")) return {
        status: "resident",
        summary: "Haitian nationals with UK, US or Canadian permanent residence, or Schengen residence, don't need a visa.",
        checklist: [common.passport(passport), item("Residence card", ""), item("Return ticket to your country of residence", ""), form]
      };
      if (BB_VISA.has(nat)) return {
        status: "visa",
        auth: { name: "Barbados entry visa", fee: "US$107 single, US$211 multiple (older official figures)", time: "About 3 weeks", url: BB_PORTAL },
        summary: "You need a visa before you travel. Apply through the Immigration Department's online portal.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [form] })
      };
      if (BB_FREE.has(nat)) return {
        status: "free",
        stay: EU.has(nat) || S("IS LI NO CH").has(nat) ? "90 days in any 180" : (nat === "US" || nat === "CA") ? "Up to 6 months" : "Set on arrival",
        summary: "No visa needed.",
        checklist: [common.passport(passport), item("Return ticket to your country of residence", ""), common.stay(), common.funds(), form],
        notes: ["Barbados's official visa list dates from 2022. Check the Immigration Department if in doubt."]
      };
      return { status: "check", summary: "We couldn't confirm the rules for your nationality on an official page. Ask the Barbados Immigration Department.", checklist: [common.passport(passport), form], links: [["Visa requirements (Immigration Department)", "https://immigration.gov.bb/pages/Visa_Requirements.aspx"]] };
    }
  };

  // =====================================================================
  // AFGHANISTAN
  // Sources (checked 2026-11-28):
  //  https://www.gov.uk/foreign-travel-advice/afghanistan/entry-requirements (FCDO, 30 Jul 2026: advise against all travel, visa required)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Afghanistan.html (Level 4)
  //  https://travel.gc.ca/destinations/afghanistan (14 Oct 2026: avoid all travel, visa required)
  //  https://www.smartraveller.gov.au/destinations/asia/afghanistan (do not travel)
  // No internationally recognised government. The e-visa site eafghans.com isn't on a government domain, so it isn't
  // linked. Only nationalities whose own governments confirm a visa is required get "visa"; everyone else "check".
  // =====================================================================
  const AF_WARN = ["The UK, US, Canada and Australia all advise against all travel to Afghanistan. There's no internationally recognised government and consular help is very limited."];

  const AF = {
    id: "AF", name: "Afghanistan", flag: "🇦🇫", verified: "2026-11-28",
    links: [
      ["UK travel advice: entry requirements", "https://www.gov.uk/foreign-travel-advice/afghanistan/entry-requirements"],
      ["US State Department: Afghanistan", "https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Afghanistan.html"],
      ["Government of Canada: Afghanistan", "https://travel.gc.ca/destinations/afghanistan"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "AF") return { status: "citizen", summary: "Enter on your Afghan passport or ID (tazkira).", warn: AF_WARN };
      if (S("US GB CA AU").has(nat) && p !== "transit") return {
        status: "visa",
        summary: "You need a visa before you travel, from an Afghan mission that can issue valid visas. You must also register with the Foreigners' Registration Office on arrival.",
        checklist: [common.passport("Valid at least 6 months from entry, with a blank page."), item("Afghan visa", "Not every Afghan mission can issue valid documents.")],
        warn: AF_WARN,
        ...(nat === "US" ? { notes: ["US citizens born in Afghanistan to Afghan parents don't need a visa."] } : {})
      };
      return { status: "check", summary: "We couldn't confirm Afghanistan's entry rules for your nationality on an official page. Ask your own government for advice before any travel.", checklist: [common.passport("Valid at least 6 months from entry.")], warn: AF_WARN, links: [["UK travel advice: entry requirements", "https://www.gov.uk/foreign-travel-advice/afghanistan/entry-requirements"]] };
    }
  };

  // =====================================================================
  // ALBANIA
  // Sources (checked 2026-11-29):
  //  https://punetejashtme.gov.al/en/?p=553 and https://punetejashtme.gov.al/regjimi-i-vizave-per-te-huajt/ (MFA visa regime: Schengen
  //    visa-free nationals are visa-free; holders of used multiple-entry Schengen/EU/US/UK visas or permits; 10-year UAE permit; IR excluded;
  //    SA and QA seasonal exemption 15 Apr - 31 Dec 2026)
  //  https://punetejashtme.gov.al/en/aplikim-per-vize/ (e-visa.al application, C/D/A visas, 15-30 days processing)
  //  https://punetejashtme.gov.al/en/?p=1323 (22 Aug 2024: Kazakhstan) ; https://www.mfa.gov.tr/turk-vatandaslarinin-tabi-oldugu-vize-uygulamalari.tr.mfa (TR 90 days)
  //  https://mfa.gov.az/en/category/visa/visa-free-countries (AZ) ; https://www.mfa.am/en/bilateral-relations/al (AM)
  //  https://cs.mfa.gov.cn/lh/lhqz_149493/list/202607/t20260713_11981384.html (CN ordinary passports, since 18 Mar 2023)
  //  https://mb.gov.al/wp-content/uploads/2024/10/Ligj-per-te-Huajt-%E2%80%93-nr.-79.2021_English.pdf (Law 79/2021: 90/180, registration, permits)
  //  https://aida.gov.al/en/business-in-albania/obtaining-work-and-residence-permit/ (Unique Permit)
  //  https://www.gov.uk/foreign-travel-advice/albania/entry-requirements (FCDO, 15 Oct 2026)
  // The MFA per-country table loads dynamically and couldn't be read. Small Pacific and Caribbean states on the Schengen
  // list (not confirmed for Albania), Kuwait (2015 embassy page only), NR and VU return "check".
  // =====================================================================
  const AL_CHECK = S("DM GD KI MH FM PW LC VC WS SB TL TO TV NR VU KW");
  const AL_FREE = new Set([...union(SCH_EXEMPT, EEA_CH, S("AD MC SM VA TR AZ AM KZ CN"))].filter((c) => !AL_CHECK.has(c) && c !== "AL" && c !== "IR"));
  const AL_SEASONAL = S("SA QA");
  const AL_EV = "https://e-visa.al/";

  const AL = {
    id: "AL", name: "Albania", flag: "🇦🇱", verified: "2026-11-29",
    links: [
      ["Visa regime for foreigners (Albanian MFA)", "https://punetejashtme.gov.al/en/?p=553"],
      ["Albania e-Visa application", AL_EV],
      ["Work and residence permits (AIDA)", "https://aida.gov.al/en/business-in-albania/obtaining-work-and-residence-permit/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 3 months after you leave, and issued in the last 10 years.";
      if (nat === "AL") return { status: "citizen", summary: "Enter on your Albanian passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a Unique Permit (combined residence and work permit), applied for on e-albania. Visa nationals first need a type D visa." : "Study needs a residence permit for study. Visa nationals first need a type D (ST) visa. Apply for the permit within 30 days of entry.",
        auth: { name: p === "work" ? "Unique Permit (Leje Unike)" : "Residence permit for study", fee: "Set by the Albanian government", time: "Varies", url: p === "work" ? "https://aida.gov.al/en/business-in-albania/obtaining-work-and-residence-permit/" : "https://punetejashtme.gov.al/en/aplikim-per-vize/" },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract or business documents" : "University admission letter", ""), common.funds(), item("Health insurance", "")]
      };
      if (nat === "IR") return {
        status: "visa",
        auth: { name: "Albania visa (type C)", fee: "Set by reciprocity", time: "Usually 15 days, up to 30", url: AL_EV },
        summary: "Iranian citizens always need a visa for Albania, even with a Schengen, EU, US or UK visa or residence permit.",
        checklist: visitorChecklist({ purpose: p, passport: "Valid at least 3 months after the visa ends, issued in the last 10 years, with 2 blank pages." })
      };
      if (AL_FREE.has(nat)) return {
        status: "free", stay: "90 days in any 180",
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport }),
        ...(nat === "US" ? { notes: ["The US State Department says US citizens may stay up to 1 year. Albanian law says 90 days in any 180, so plan for that unless Albanian authorities tell you otherwise."] } : {}),
        ...(nat === "CN" ? { notes: ["Visa-free entry for Chinese ordinary passports is in force since March 2023. We couldn't confirm the stay allowed on an official page."] } : {})
      };
      if (AL_SEASONAL.has(nat) && p === "tourism" && Date.now() < Date.parse("2027-01-01")) return {
        status: "free", stay: "Until 31 December 2026",
        summary: "No visa needed for tourism under Albania's seasonal exemption, which runs until 31 December 2026.",
        checklist: lightChecklist({ purpose: p, passport })
      };
      const docOk = has(ctx, "pr:EU", "visa:SCHENGEN", "pr:US", "visa:US", "pr:GB", "visa:GB");
      if (docOk) return {
        status: "resident", stay: "90 days in any 180",
        summary: "A valid multiple-entry Schengen, EU, US or UK visa, or a residence permit from one of them, lets you enter Albania without a visa.",
        checklist: [common.passport(passport), item("Your multiple-entry visa or residence permit", "A visa must already have been used to enter the country that issued it.")],
        warn: ["Leave Albania at least 3 days before your visa or permit expires."]
      };
      if (has(ctx, "pr:AE")) return {
        status: "resident", stay: "90 days in any 180",
        summary: "Holders of a 10-year UAE residence permit can enter Albania without a visa.",
        checklist: [common.passport(passport), item("UAE 10-year residence permit", "Must be valid at least 1 more year on the day you enter.")],
        warn: ["Only the 10-year UAE permit counts. Other UAE residence visas don't."]
      };
      if (AL_CHECK.has(nat)) return { status: "check", summary: "Your nationality may be visa-free, but we couldn't confirm it on an official Albanian page. Ask an Albanian embassy.", checklist: [common.passport(passport)], links: [["Visa regime for foreigners (Albanian MFA)", "https://punetejashtme.gov.al/en/?p=553"]] };
      if (p === "transit") return { status: "check", summary: "Albania issues airport transit (type A) visas, but we couldn't confirm which nationalities need one. Ask your airline or an Albanian embassy.", checklist: [common.passport(passport)], links: [["Visa application (Albanian MFA)", "https://punetejashtme.gov.al/en/aplikim-per-vize/"]] };
      return {
        status: "visa",
        auth: { name: "Albania visa (type C)", fee: "Set by reciprocity (free under 6)", time: "Usually 15 days, up to 30", url: AL_EV },
        summary: "You need a visa. Apply online at e-visa.al, then hand in your documents at an Albanian embassy or consulate.",
        checklist: visitorChecklist({ purpose: p, passport: "Valid at least 3 months after the visa ends, issued in the last 10 years, with 2 blank pages.", insurance: "Travel health insurance is required for the visa." })
      };
    }
  };

  // =====================================================================
  // ALGERIA
  // Sources (checked 2026-11-29):
  //  https://cglondon.mfa.gov.dz/services-for-foreigners/entry-visa-to-algeria (exempt list, passport, insurance list), /tourist-visa,
  //    /transit-visa, /work-visa ; https://cglondon.mfa.gov.dz/consular-services/visa-fees
  //  https://embdublin.mfa.gov.dz/visas/general-information ; https://embabudhabi.mfa.gov.dz/en/visa/entry-visa-to-algeria-1
  //  https://embwashington.mfa.gov.dz/services-for-foreigners/entry-visa-to-algeria-1 (fees, study and work)
  //  https://embbaku.mfa.gov.dz/en/announcements/southern-algeria-tourist-destination-new-visa-issuance-measures (Saharan visa on arrival)
  //  https://amb-algerie.fr/wp-content/uploads/2025/02/Communique-Mesures-Facilitation.pdf (Algerian dual nationals)
  //  https://www.gov.uk/foreign-travel-advice/algeria/entry-requirements (FCDO, 25 Sep 2026)
  // Embassy exempt lists date from 2023. Morocco (visas reinstated in 2024, MFA text not read), Israel, airside transit and
  // stay lengths for exempt nationals return "check" or are noted.
  // =====================================================================
  const DZ_FREE = S("LY MY MV ML MR SC TN");
  const DZ_INSURANCE = S("AU AT BE BG CA CZ DK EE FI MK FR DE GR HU IS IT LV LT LU MT NL NZ NO PL PT SK SI ES SE CH RO");
  const DZ_VISA_URL = "https://cglondon.mfa.gov.dz/services-for-foreigners/entry-visa-to-algeria";

  const DZ = {
    id: "DZ", name: "Algeria", flag: "🇩🇿", verified: "2026-11-29",
    links: [
      ["Entry visa to Algeria (Consulate General, London)", DZ_VISA_URL],
      ["Saharan tourism visa on arrival (Embassy, Baku)", "https://embbaku.mfa.gov.dz/en/announcements/southern-algeria-tourist-destination-new-visa-issuance-measures"],
      ["Entry visa (Embassy, Washington)", "https://embwashington.mfa.gov.dz/services-for-foreigners/entry-visa-to-algeria-1"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after arrival, with 2 blank pages.";
      if (nat === "DZ") return { status: "citizen", summary: "Enter on your Algerian passport or ID card.", notes: ["Algerian dual nationals on a foreign passport can enter without a visa by showing an Algerian biometric ID card or passport, even an expired one."] };
      if (nat === "IL") return { status: "check", summary: "Algeria has no relations with Israel. We couldn't confirm the entry rules on an official page.", checklist: [common.passport(passport)] };
      if (nat === "MA") return { status: "check", summary: "Older Algerian embassy pages list Morocco as visa-free, but Algeria reportedly brought back visas for Moroccan passports in 2024. Ask an Algerian consulate.", checklist: [common.passport(passport)], links: [["Entry visa to Algeria (Consulate General, London)", DZ_VISA_URL]] };
      if (DZ_FREE.has(nat) && p !== "work" && p !== "study") return {
        status: "free", stay: "Not stated on an official page",
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport }),
        notes: ["Algeria's official exempt list is on embassy pages from 2023. Check with an Algerian consulate if in doubt."]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work visa, backed by a temporary work permit (APTT) from the local labour office and a work contract." : "Study needs a student visa, with an enrolment letter from an Algerian-accredited institution.",
        auth: { name: p === "work" ? "Work visa" : "Student visa", fee: p === "work" ? "£270 (UK) / US$190 (US)" : "US$160 (US)", time: "About 5 to 15 working days", url: p === "work" ? "https://cglondon.mfa.gov.dz/services-for-foreigners/work-visa" : "https://embwashington.mfa.gov.dz/services-for-foreigners/entry-visa-to-algeria-1" },
        checklist: [common.passport(passport), item(p === "work" ? "Work contract and APTT work permit" : "Enrolment letter", ""), common.funds()]
      };
      if (p === "transit") return { status: "check", summary: "Algeria issues transit visas (up to 7 days) for anyone leaving the airport. We couldn't confirm whether you can stay airside without one. Ask your airline.", checklist: [common.passport(passport), common.ticket()], links: [["Transit visa (Consulate General, London)", "https://cglondon.mfa.gov.dz/services-for-foreigners/transit-visa"]] };
      const ins = DZ_INSURANCE.has(nat) ? [item("Travel insurance", "Required for your nationality's visa application.")] : [];
      return {
        status: "visa",
        auth: { name: "Algeria tourist or business visa", fee: nat === "GB" ? "£85" : nat === "US" ? "US$160" : "Depends on nationality", time: "About 5 to 15 working days", url: DZ_VISA_URL },
        summary: "You need a visa before you travel, from the Algerian embassy or consulate where you live. Organised Sahara trips through an accredited Algerian agency can get a visa on arrival instead.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Proof of accommodation", "Hotel booking, an agency itinerary, or a host certificate stamped by the town hall."), ...ins] }),
        notes: ["Sahara visa on arrival: up to 30 days, only for trips to the southern wilayas organised by an agency accredited by the Ministry of Tourism. The agency registers you and you get a QR boarding authorisation before you fly."]
      };
    }
  };

  // =====================================================================
  // ANDORRA
  // Sources (checked 2026-11-29):
  //  https://www.govern.ad/en/ministries-and-secretaries-of-state/ministry-of-foreign-affairs/travel-to-andorra (no Andorran visa;
  //    non-exempt travellers need a double or multiple-entry Schengen visa)
  //  https://www.exteriores.gob.es/Embajadas/andorra/es/ViajarA/Paginas/Documentaci%C3%B3n-y-tr%C3%A1mites.aspx (Spain's embassy in Andorra)
  //  https://www.consellgeneral.ad/fitxers/documents/lleis-2012/llei-9-2012.pdf (Llei 9/2012: 90-day tourist stay, immigration permits)
  //  https://www.gov.uk/foreign-travel-advice/andorra/entry-requirements (FCDO, 10 Dec 2025)
  // Andorra has no airport and is reached through France or Spain, so the Schengen visa-exempt list (SCH_EXEMPT) applies.
  // govern.ad immigration pages were down for maintenance, so permit fees aren't shown.
  // =====================================================================
  const AD_IMMI = "https://www.govern.ad/ca/ministeris-i-secretaries-d-estat/ministeri-de-justicia-i-interior/departament-d-immigracio";

  const AD = {
    id: "AD", name: "Andorra", flag: "🇦🇩", verified: "2026-11-29",
    links: [
      ["Travel to Andorra (Andorran government)", "https://www.govern.ad/en/ministries-and-secretaries-of-state/ministry-of-foreign-affairs/travel-to-andorra"],
      ["Immigration Department (Andorran government)", AD_IMMI],
      ["EU short-stay visa rules", "https://home-affairs.ec.europa.eu/policies/schengen/visa-policy_en"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const note = "Andorra has no airport. You arrive through France or Spain, so Schengen entry rules apply on the way in.";
      if (nat === "AD") return { status: "citizen", summary: "Enter on your Andorran passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Andorra isn't in the EU, so everyone (EU citizens too) needs an immigration authorisation to live and work there, such as a residence and work authorisation or a seasonal temporary authorisation." : "Study needs an immigration authorisation for studies from Andorra's Immigration Department.",
        auth: { name: p === "work" ? "Autorització de residència i treball" : "Autorització d'immigració per estudis", fee: "Set by the Andorran government", time: "Varies", url: AD_IMMI },
        checklist: [common.passport(), item(p === "work" ? "Job offer from an Andorran employer" : "Enrolment at an Andorran school or university", ""), item("Apply in person at the Immigration Department", "Required for stays over 3 months.")],
        ...(EEA_CH.has(nat) ? {} : { warn: ["You also need the right Schengen visa to travel through France or Spain."] })
      };
      if (EEA_CH.has(nat)) return { status: "free", stay: "90 days", summary: "No visa needed.", checklist: [item("Passport or national ID card", "Valid for your stay.")], notes: [note] };
      if (SCH_EXEMPT.has(nat)) return {
        status: "free", stay: "90 days (also counts towards your Schengen 90 in 180)",
        summary: "No visa needed. Your entry to France or Spain follows the Schengen visa-free rules.",
        checklist: lightChecklist({ purpose: p, passport: "Issued in the last 10 years and valid 3+ months after you leave the Schengen Area." }),
        notes: [note]
      };
      if (has(ctx, "pr:EU")) return { status: "resident", stay: "90 days", summary: "A Schengen residence permit lets you travel through France or Spain to Andorra without a visa.", checklist: [item("Valid Schengen residence permit", ""), common.passport()], notes: [note] };
      if (has(ctx, "visa:SCHENGEN")) return {
        status: "resident", stay: "As shown on your visa",
        summary: "Use your Schengen visa. It must allow at least two entries, because you leave the Schengen Area when you enter Andorra.",
        checklist: [item("Double or multiple-entry Schengen visa", "A single-entry visa isn't enough."), common.passport()], notes: [note]
      };
      return {
        status: "visa",
        auth: { name: "Schengen visa (double or multiple entry)", fee: "€90", time: "Usually up to 15 days", url: "https://france-visas.gouv.fr" },
        summary: "Andorra doesn't issue visas, but you need a double or multiple-entry Schengen visa from a French or Spanish consulate to get there.",
        checklist: visitorChecklist({ purpose: p, passport: "Issued in the last 10 years and valid 3+ months after you leave the Schengen Area.", insurance: "Travel medical insurance (at least €30,000) is required for the Schengen visa." }),
        notes: [note]
      };
    }
  };

  // =====================================================================
  // ANGOLA
  // Sources (checked 2026-11-29):
  //  https://lex.ao/docs/presidente-da-republica/2023/decreto-presidencial-n-o-189-23-de-29-de-setembro/ (98 nationalities, tourism,
  //    30 days per entry, 90 per year) ; https://governo.gov.ao/noticias/1046/ (2 Oct 2023)
  //  https://lex.ao/docs/presidente-da-republica/2025/decreto-presidencial-n-o-193-25-de-17-de-outubro/ (Philippines added)
  //  https://lex.ao/docs/presidente-da-republica/2018/decreto-presidencial-n-o-166-18-de-13-de-julho/ (Zambia agreement)
  //  https://www.suedafrika.org/en/visa-immigration/... (South Africa embassy: ZA-AO exemption since 1 Dec 2017)
  //  https://evisa.ao/ao/ and https://evisa.ao/ao/perguntas-frequentes/evisa-english-version/ (SME eVisa pre-approval, 72 hours)
  //  https://lex.ao/docs/assembleia-nacional/2019/lei-n-o-13-19-de-23-de-maio/ (Law 13/19: visas, transit, registration)
  //  https://www.gov.uk/foreign-travel-advice/angola/entry-requirements (FCDO, 28 May 2026)
  // NU and CK are in the decree but not in countries.js. Stays for MZ, NA, ST, business trips for decree nationalities,
  // and airside transit return "check" or are noted.
  // =====================================================================
  const AO_FREE = S("SZ MA LS GQ MU SC CV BW MG MW RW ZW DZ TZ AE IL QA JP SA KR IN ID SG TL CN PH CH VA CZ RU LU HU NL MC BE DK SE ES GB NO AT BG HR SK EE FI FR GR IE LV LT MT PL RO TR CY SI DE IT PT IS US MX AR CA CL PA BR UY AU FJ MH SB FM NR NZ PW PG WS TO TV VU AG BS BB BZ GD GY HT JM KI DO LC KN VC SR TT");
  const AO_BILATERAL = S("MZ NA ST ZA ZM");
  const AO_EV = "https://evisa.ao/ao/catalogo/actos/e-visa/";

  const AO = {
    id: "AO", name: "Angola", flag: "🇦🇴", verified: "2026-11-29",
    links: [
      ["Angola eVisa (Migration and Foreigners Service, SME)", AO_EV],
      ["Visa-free list: Presidential Decree 189/23", "https://lex.ao/docs/presidente-da-republica/2023/decreto-presidencial-n-o-189-23-de-29-de-setembro/"],
      ["Immigration law 13/19", "https://lex.ao/docs/assembleia-nacional/2019/lei-n-o-13-19-de-23-de-maio/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid more than 6 months, with 2 blank pages.";
      const yf = item("Yellow fever vaccination certificate", "Required for the eVisa and may be checked on arrival.");
      if (nat === "AO") return { status: "citizen", summary: "Enter on your Angolan passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work visa (Visto de Trabalho) from an Angolan embassy or consulate, tied to one employer." : "Study needs a study visa (Visto de Estudo) from an Angolan embassy or consulate.",
        auth: { name: p === "work" ? "Visto de Trabalho" : "Visto de Estudo", fee: "Set by the consulate", time: "Varies", url: "https://evisa.ao/ao/perguntas-frequentes/vistos/" },
        checklist: [common.passport("Valid at least 1 year, with 4 blank pages."), item(p === "work" ? "Work contract and ministry approval" : "Admission letter", ""), item("Criminal record certificate", ""), item("Medical certificate", ""), yf]
      };
      if (nat === "ZA" || nat === "ZM") return {
        status: "free", stay: "30 days per visit, 90 days per year",
        summary: p === "transit" ? "No visa needed to transit." : "No visa needed under a bilateral agreement.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (AO_BILATERAL.has(nat)) return {
        status: "free", stay: "Not stated on an official page",
        summary: "No visa needed under a bilateral agreement. Check the stay allowed with the SME.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (p === "transit") return { status: "check", summary: "Angola issues transit visas (up to 5 days) to people leaving the airport. We couldn't confirm the rules for staying airside. Ask your airline.", checklist: [common.passport(passport), common.ticket()], links: [["Immigration law 13/19", "https://lex.ao/docs/assembleia-nacional/2019/lei-n-o-13-19-de-23-de-maio/"]] };
      if (AO_FREE.has(nat) && p === "tourism") return {
        status: "free", stay: "30 days per entry, 90 days per year",
        summary: "No visa needed for tourism.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        notes: ["Visa-free entry is for tourism only. Paid work isn't allowed."]
      };
      if (AO_FREE.has(nat)) return { status: "check", summary: "Angola's visa exemption for your nationality covers tourism only. For a business trip, check with the SME eVisa portal or an Angolan consulate.", checklist: [common.passport(passport), yf], links: [["Angola eVisa (SME)", AO_EV]] };
      return {
        status: "evisa",
        auth: { name: "Tourist visa pre-approval (eVisa)", fee: "Tourist visa 36,600 Kz (SME FAQ)", time: "Up to 72 hours", url: AO_EV },
        summary: "Apply online for visa pre-approval before you travel. Show the approval on arrival and the visa is issued at the border.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [yf] }),
        notes: ["Use the approval within 60 days. Stay up to 30 days, extendable once."]
      };
    }
  };

  // =====================================================================
  // ANTIGUA AND BARBUDA
  // Sources (checked 2026-11-29):
  //  https://immigration.gov.ag/visa-services/countries-exempt-from-visa/ (exempt list, undated; CN and CU 30 days)
  //  https://immigration.gov.ag/visa-services/visa-on-arrival/ (US$100 VOA with US, CA, UK or Schengen visa or PR card, 30 days)
  //  https://immigration.gov.ag/visa-services/general-visa-information/ (stays up to 6 months) ; https://immigration.gov.ag/frequently-asked-questions/visa-faqs/
  //  https://evisa.immigration.gov.ag/agEvisa-app/ (eVisa portal, 7 working days)
  //  https://immigration.gov.ag/frequently-asked-questions/student-permit-faqs/
  //  https://ab.gov.ag/detail_template.php?page=media%2Fcabinet_notes%2F2026%2F2026_may_27-cabinet_meeting (27 May 2026: no visa waivers
  //    for people travelling from African countries, Ebola precautions)
  //  https://www.gov.uk/foreign-travel-advice/antigua-and-barbuda/entry-requirements (FCDO, 13 Mar 2026: UK 90 days on entry)
  //  https://travel.gc.ca/destinations/antigua-and-barbuda (13 Nov 2026)
  // eVisa fees are only shown as an image. African exempt nationals return "check" because of the May 2026 measure.
  // =====================================================================
  const AG_FREE = S("AD AE AL AM AR AT AU AZ BB BE BG BN BO BR BS BW BY BZ CA CH CL CO CY CZ DE DK DM EE ES FI FJ FR GB GD GE GR GY HU IE IT JM JP KE KG KI KN KR KZ LC LI LS LT LU LV MC MD MT MU MV MW MX MY NA NL NO NR NZ PE PG PL PT RO RS RU SB SC SE SG SI SK SM SR SZ TJ TM TO TR TT TV TZ UA UG US UZ VC VE VU WS ZA ZM");
  const AG_AFRICA = S("BW KE LS MW MU NA SC ZA SZ TZ UG ZM");
  const AG_EV = "https://evisa.immigration.gov.ag/agEvisa-app/";

  const AG = {
    id: "AG", name: "Antigua and Barbuda", flag: "🇦🇬", verified: "2026-11-29",
    links: [
      ["Countries exempt from visa (Immigration Department)", "https://immigration.gov.ag/visa-services/countries-exempt-from-visa/"],
      ["Antigua and Barbuda eVisa", AG_EV],
      ["Visa on arrival (Immigration Department)", "https://immigration.gov.ag/visa-services/visa-on-arrival/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your departure.";
      const form = item("ArriveAntigua online form", "Recommended within 72 hours before travel. You may be asked for its QR code.", "https://arriveantigua.com");
      if (nat === "AG") return { status: "citizen", summary: "Enter on your Antigua and Barbuda passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "study" ? "Study needs a student permit from the Immigration Department, granted 1 year at a time." : "Work needs a work permit before you start work. We couldn't find the official work permit page.",
        auth: { name: p === "study" ? "Student permit" : "Work permit", fee: "Set by the government", time: "Varies", url: p === "study" ? "https://immigration.gov.ag/frequently-asked-questions/student-permit-faqs/" : "https://immigration.gov.ag/general-services/residency/" },
        checklist: [common.passport(passport), ...(p === "study" ? [item("Acceptance letters from the school and the Ministry of Education", ""), item("Health certificate", ""), common.funds()] : [item("Job offer from a local employer", "")])]
      };
      if (p === "transit") return { status: "free", summary: "No visa needed for same-day transit if you stay at the airport and hold an onward ticket.", checklist: [common.passport(passport), common.ticket()] };
      if (AG_AFRICA.has(nat)) return { status: "check", summary: "Your nationality is on Antigua and Barbuda's visa-exempt list, but since May 2026 no visa waivers are granted to people travelling from African countries (Ebola precautions). Check with the Immigration Department before you travel.", checklist: [common.passport(passport), form], links: [["Cabinet notes, 27 May 2026", "https://ab.gov.ag/detail_template.php?page=media%2Fcabinet_notes%2F2026%2F2026_may_27-cabinet_meeting"], ["Antigua and Barbuda eVisa", AG_EV]] };
      if (AG_FREE.has(nat)) return {
        status: "free", stay: "Up to 6 months (the officer decides)",
        summary: "No visa needed.",
        checklist: [common.passport(passport), common.ticket(), common.stay(), common.funds(), form],
        notes: ["The official exempt list is undated. Check with the Immigration Department if in doubt.", ...(nat === "GB" ? ["The UK government says British visitors are usually given 90 days on entry. You can apply to extend."] : [])]
      };
      if ((nat === "CN" || nat === "CU") && p !== "business") return {
        status: "free", stay: "30 days",
        summary: "No visa needed for stays up to 30 days.",
        checklist: [common.passport(passport), common.ticket(), common.stay(), common.funds(), form]
      };
      const africaWarn = ["Since May 2026, travellers from African countries must declare 45 days of travel history, and anyone recently in an Ebola-affected area is refused a visa."];
      if (has(ctx, "pr:US", "pr:CA", "pr:GB", "visa:US", "visa:CA", "visa:GB", "visa:SCHENGEN") && p === "tourism") return {
        status: "voa", stay: "Up to 30 days, single entry",
        auth: { name: "Visa on arrival", fee: "US$100", time: "On arrival", url: "https://immigration.gov.ag/visa-services/visa-on-arrival/" },
        summary: "With a valid US, Canadian, UK or Schengen visa or permanent residence card, you can get a visa on arrival for tourism or to visit friends and family.",
        checklist: [common.passport(passport), item("Your US, Canadian, UK or Schengen visa or PR card", "Must be valid. The consulate says at least 6 months."), common.ticket(), common.funds(), form],
        warn: africaWarn
      };
      return {
        status: "evisa",
        auth: { name: "Antigua and Barbuda eVisa", fee: "Shown on the Immigration Department fee page", time: "About 7 working days (up to 30)", url: AG_EV },
        summary: "You need a visa. Apply online through the eVisa portal before you travel.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [form] }),
        warn: africaWarn
      };
    }
  };

  // =====================================================================
  // BANGLADESH
  // Sources (checked 2026-11-29):
  //  https://immi.specialbranch.gov.bd/docs/visa_policy.pdf (Visa Policy 2026, Ministry of Home Affairs, August 2026: VOA list,
  //    NVR, transit, student and employment visas, registration for IN/PK, 6-month passport)
  //  https://voa.specialbranch.gov.bd/public/voa-info.html and /voa-instructions.html (VOA pre-registration, US$50, Dhaka airport)
  //  https://visa.gov.bd (online visa form, submitted at a mission) ; https://bida.gov.bd/details/work-permit-new
  //  https://edcard.specialbranch.gov.bd/foreigner/register (online arrival card)
  //  https://www.gov.uk/foreign-travel-advice/bangladesh/entry-requirements (FCDO, 22 Oct 2026)
  // The policy's "other European countries" isn't defined: EU/EEA/CH and the European microstates get VOA, other
  // European states (AL BA BY MD ME MK RS UA XK) return "check". Israel also returns "check".
  // =====================================================================
  const BD_VOA = union(S("SG MY ID CN JP KR BN SA AE QA KW OM BH EG US CA BR AU NZ RU TR GB"), EEA_CH, S("AD MC SM VA"));
  const BD_EU_UNCLEAR = S("AL BA BY MD ME MK RS UA XK");
  const BD_VOA_URL = "https://voa.specialbranch.gov.bd/public/voa-info.html";

  const BD = {
    id: "BD", name: "Bangladesh", flag: "🇧🇩", verified: "2026-11-29",
    links: [
      ["Visa Policy 2026 (Ministry of Home Affairs)", "https://immi.specialbranch.gov.bd/docs/visa_policy.pdf"],
      ["Visa on arrival pre-registration (Special Branch)", "https://voa.specialbranch.gov.bd/login"],
      ["Online visa application form", "https://visa.gov.bd"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with 2 blank pages.";
      const nvr = "Foreign citizens of Bangladeshi origin, and foreign spouses and children of Bangladeshi citizens, can get a No Visa Required (NVR) endorsement (US$80) instead.";
      if (nat === "BD") return { status: "citizen", summary: "Enter on your Bangladeshi passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs an E2 employment visa. Within 15 working days of arrival, get a work permit from BIDA, BEZA, BEPZA or the relevant authority." : "Study needs an S (student) visa, with an admission letter from a government-approved institution.",
        auth: { name: p === "work" ? "E visa + work permit" : "S (student) visa", fee: "Set by reciprocity", time: "Varies", url: p === "work" ? "https://bida.gov.bd/details/work-permit-new" : "https://visa.gov.bd" },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract and sponsor documents" : "Admission letter", ""), common.funds(), item("Police report", "Needed for extensions.")]
      };
      if (nat === "IL") return { status: "check", summary: "Bangladesh has no relations with Israel. We couldn't confirm the entry rules on an official page.", checklist: [common.passport(passport)] };
      if (BD_VOA.has(nat)) return {
        status: "voa", stay: "30 days, single entry",
        auth: p === "transit" ? { name: "Transit visa on arrival", fee: "US$20", time: "On arrival", url: BD_VOA_URL } : { name: "Visa on arrival", fee: "US$50 + processing fee", time: "On arrival at Dhaka airport", url: BD_VOA_URL },
        summary: p === "transit" ? "You can get a transit visa on arrival for up to 72 hours, until your connecting flight." : "Get a visa on arrival at Dhaka (Hazrat Shahjalal) airport for tourism or business. Pre-register online first and print the acknowledgement.",
        checklist: [common.passport(passport), item("VOA pre-registration receipt", "Register online before you fly.", "https://voa.specialbranch.gov.bd/login"), common.ticket(), item("Hotel booking", ""), item("Funds", "At least US$500 in cash, or a credit card."), ...(p === "business" ? [common.business()] : [])],
        warn: ["Visa on arrival is at the officer's discretion. Enter and leave through the same port."],
        notes: [nvr]
      };
      if (BD_EU_UNCLEAR.has(nat)) return { status: "check", summary: "Bangladesh's visa policy gives visa on arrival to 'other European countries' without listing them. Ask a Bangladesh mission whether your nationality qualifies.", checklist: [common.passport(passport)], links: [["Visa Policy 2026", "https://immi.specialbranch.gov.bd/docs/visa_policy.pdf"]] };
      if (p === "transit") return { status: "check", summary: "Bangladesh issues transit visas (up to 96 hours) to people leaving the airport. We couldn't confirm the rules for staying airside. Ask your airline.", checklist: [common.passport(passport), common.ticket()], links: [["Visa Policy 2026", "https://immi.specialbranch.gov.bd/docs/visa_policy.pdf"]] };
      return {
        status: "visa",
        auth: { name: "Bangladesh visa (T tourist / B business)", fee: "Set by reciprocity", time: "Varies by mission", url: "https://visa.gov.bd" },
        summary: "You need a visa before you travel. Fill in the online form at visa.gov.bd, then submit it with your documents at a Bangladesh embassy or high commission.",
        checklist: visitorChecklist({ purpose: p, passport }),
        notes: [nvr, ...(nat === "IN" || nat === "PK" ? ["With a visa of 90 days or more, register with the police within 14 days of arrival."] : [])]
      };
    }
  };

  // =====================================================================
  // BELARUS
  // Sources (checked 2026-11-29):
  //  https://mfa.gov.by/en/visa/freemove/europe/ (38 European countries, 30 days per entry / 90 per year, PL LT LV 90 per entry, to 31 Dec 2027)
  //  https://mfa.gov.by/en/visa/freemove/airport/ and https://slovakia.mfa.gov.by/kcfinder/upload/files/GKU/21.10.17_List_countries_eng.pdf
  //    (76-country airport scheme, 30 days, 12 need a used multiple-entry EU/Schengen visa)
  //  https://usa.mfa.gov.by/en/embassy/news/ecf627e506003862.html (US citizens need a visa since 17 Oct 2021)
  //  https://mfa.gov.by/en/visa/freemove/general/ (bilateral agreements) ; https://mfa.gov.by/en/visa/general/evisa/ (eVisa, 68 states)
  //  https://mfa.gov.by/en/visa/viezd_vyezd/transit/ ; https://mfa.gov.by/en/visa/registration/ ; https://mfa.gov.by/en/visa/ru_visa_types/
  //  https://www.gov.uk/foreign-travel-advice/belarus/entry-requirements (FCDO, 30 Oct 2026)
  // The full 68-country eVisa list isn't published on the MFA page: nationalities without a visa-free scheme get "visa"
  // with the eVisa noted. Work rules for EAEU citizens weren't checked, so they return "check".
  // =====================================================================
  const BY_EUROPE = S("AD AT BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LT LI LU MT MC MK NL NO PL PT RO SM SK SI ES CH SE GB VA");
  const BY_AIR = S("AD AG AU AT BB BH BE BA BG CA CL HR CY CZ DK DM EG EE FI FR GM DE GR HT HU IS IN ID IR IE IT JP JO KR KW LV LB LI LT LU MY MT MX FM MC NA NL NZ NI MK NO OM PK PA PE PL PT RO VC SV WS SM SA SC SG SK SI ZA ES SE CH GB UY VU VA VN");
  const BY_AIR_STAR = S("EG GM HT IN IR JO LB NA PK WS ZA VN");
  const BY_BI = { CU: "30 days", LA: "30 days", MM: "30 days", OM: "30 days", QA: "30 days", KN: "30 days", RS: "30 days", TR: "30 days", VN: "30 days",
    AL: "30 days (90 per calendar year)", AR: "90 days", BR: "90 days", CO: "90 days", MN: "90 days", NI: "90 days", VE: "90 days", AE: "90 days",
    IL: "90 days in any 180", CN: "30 days per stay (90 per calendar year)", HK: "30 days", MO: "30 days (90 per year)" };
  const BY_CIS = S("AM AZ EC GE KZ KG MD RU TJ UA UZ");
  const BY_EV = "https://e-pasluga.by/en_US/home.html";

  const BY = {
    id: "BY", name: "Belarus", flag: "🇧🇾", verified: "2026-11-29",
    links: [
      ["Visa-free entry (Belarus MFA)", "https://mfa.gov.by/en/visa/freemove/general/"],
      ["Belarus eVisa (e-Pasluga)", BY_EV],
      ["Registration of foreigners (Belarus MFA)", "https://mfa.gov.by/en/visa/registration/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 90 days after you leave. National ID cards aren't accepted.";
      const ins = item("Medical insurance", "At least €10,000 cover, valid in Belarus.");
      const reg = item("Register within 10 days", "Free online via e-Pasluga. Hotels do it for you.");
      const ru = "Not valid for travel to or from Russia: the Belarus-Russia border isn't an international crossing.";
      if (nat === "BY") return { status: "citizen", summary: "Enter on your Belarusian passport." };
      if (p === "work" || p === "study") {
        if (S("RU AM KZ KG").has(nat) && p === "work") return { status: "check", summary: "Eurasian Economic Union citizens may be able to work without a permit. We couldn't confirm the rules on an official page.", checklist: [common.passport()] };
        return {
          status: "permit",
          summary: p === "work" ? "Work needs a special permit for employment from the internal affairs citizenship and migration unit, then an employment visa." : "Study needs a study visa, based on an invitation from your educational institution.",
          auth: { name: p === "work" ? "Special work permit + employment visa" : "Study visa", fee: "Set by the Belarus MFA", time: "About 5 working days", url: p === "work" ? "https://e-pasluga.by/en_US/services/documentation/5481541obtaining-a-special-permit-for-the-right-to-work-in-the-republic-of-belar" : "https://mfa.gov.by/en/visa/ru_visa_types/" },
          checklist: [common.passport(passport), item(p === "work" ? "Employer's work permit" : "Invitation from the institution", ""), ins, reg]
        };
      }
      if (BY_CIS.has(nat)) return {
        status: "free", stay: "Set by the bilateral agreement",
        summary: "No visa needed under a visa-free agreement.",
        checklist: [common.passport(passport), reg],
        ...(nat === "UA" ? { warn: ["The Ukraine-Belarus land border is closed."] } : {})
      };
      if (BY_BI[nat]) return {
        status: "free", stay: BY_BI[nat],
        summary: "No visa needed under a visa-free agreement.",
        checklist: [common.passport(passport), ins, reg]
      };
      if (BY_EUROPE.has(nat)) return {
        status: "free", stay: S("PL LT LV").has(nat) ? "90 days per entry (until 31 Dec 2027)" : "30 days per entry, 90 per year (until 31 Dec 2027)",
        summary: p === "transit" ? "No visa needed." : "No visa needed under Belarus's visa-free scheme for European countries, at any road, rail or air crossing.",
        checklist: [common.passport(passport), ins, reg, item("Funds", "About 2 base values (roughly €25) per day.")],
        warn: [ru]
      };
      if (p === "transit") return { status: "free", stay: "Up to 24 hours airside", summary: "No visa needed if you stay airside for up to 24 hours with an onward ticket and the documents for your destination.", checklist: [common.passport(passport), common.ticket()], notes: ["Leaving the airport needs a transit (type B) visa, up to 2 days."] };
      if (BY_AIR.has(nat) && (!BY_AIR_STAR.has(nat) || has(ctx, "visa:SCHENGEN"))) return {
        status: BY_AIR_STAR.has(nat) ? "resident" : "free", stay: "30 days (arrival and departure days included)",
        summary: "No visa needed if you arrive and leave through Minsk National Airport or Brest, Gomel, Grodno, Mogilev or Vitebsk airports.",
        checklist: [common.passport(passport), ins, reg, item("Funds", "2 base values per day."), ...(BY_AIR_STAR.has(nat) ? [item("Multiple-entry EU or Schengen visa", "Valid, with a stamp showing it was used.")] : [])],
        warn: ["Flights to or from Russia aren't covered.", "The 30 days can't be extended."]
      };
      return {
        status: nat === "US" ? "evisa" : "visa",
        auth: nat === "US" ? { name: "Belarus eVisa", fee: "€60 + €6 service fee", time: "Up to 7 days", url: BY_EV } : { name: "Belarus visa", fee: "Set by the Belarus MFA", time: "About 5 working days (2 urgent)", url: "https://mfa.gov.by/en/visa/oformlenie/" },
        summary: nat === "US" ? "You need a visa. US citizens can apply online for a single-entry eVisa for up to 30 days." : "You need a visa from a Belarusian embassy. Belarus also offers an eVisa to 68 nationalities, but the full list isn't published: check the e-Pasluga portal.",
        checklist: visitorChecklist({ purpose: p, passport, insurance: "Medical insurance of at least €10,000 is required.", extra: [reg] }),
        warn: [ru]
      };
    }
  };

  // =====================================================================
  // BELIZE
  // Sources (checked 2026-11-29):
  //  https://immigration.gov.bz/visa/visa-who-qualify/ (visa-free and visa-required tables; US/CA/Schengen visa and PR exemption; 2020)
  //  https://immigration.gov.bz/visa/visa-fees/ ; https://immigration.gov.bz/visa/visa-requirements/ ; https://immigration.gov.bz/visa/visa-how-to-apply/
  //  https://immigration.gov.bz/permits/student-permit/ (16 Oct 2026) ; https://immigration.gov.bz/permits/work-permit/ (23 Sep 2026)
  //  https://ideclare.gov.bz/Belize_Digital_Forms/ (mandatory iDeclare form)
  //  https://www.gov.uk/foreign-travel-advice/belize/entry-requirements (FCDO, 26 Nov 2026) ; https://travel.gc.ca/destinations/Belize (3 Nov 2026)
  // The official tables date from 2020. SK, SI, SS and TL are in neither table and return "check", as does airside transit.
  // =====================================================================
  const BZ_FREE = S("AD AG AR AU AT BS BB BE BO BW BR BN BG CA CL CO CR HR CY CZ DK DM SV EE FJ FI FR GM DE GH GR GD GT GY VA HN HK HU IS IE IL IT JM JP KI LV LS LI LT LU MW MY MV MT MH MU MX FM MC MA NA NR NL NZ NI NO PW PA PG PY PE PL PT RO RU KN LC VC WS SM SC SL SG SB ZA KR ES SR SZ SE CH TW TZ TO TT TN TR TV UG GB US UY VU ZM");
  const BZ_90 = S("AR BR CL IL JP SM TR");
  const BZ_HIGH = S("IN NP TH MM BD PK LK");
  const BZ_VISA_URL = "https://immigration.gov.bz/visa/visa-who-qualify/";

  const BZ = {
    id: "BZ", name: "Belize", flag: "🇧🇿", verified: "2026-11-29",
    links: [
      ["Who needs a visa (Belize Immigration)", BZ_VISA_URL],
      ["iDeclare immigration and customs form", "https://ideclare.gov.bz/Belize_Digital_Forms/"],
      ["Visa fees (Belize Immigration)", "https://immigration.gov.bz/visa/visa-fees/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your departure.";
      const form = item("iDeclare form", "Mandatory online immigration and customs form, for arrival and departure.", "https://ideclare.gov.bz/Belize_Digital_Forms/");
      if (nat === "BZ") return { status: "citizen", summary: "Enter on your Belizean passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a Temporary Employment Permit: apply at the Labour Department, then it's processed by Immigration." : "Study needs a Student Permit, issued per school year or semester at an Immigration Office.",
        auth: { name: p === "work" ? "Temporary Employment Permit" : "Student Permit", fee: p === "work" ? "BZ$150 to BZ$3,000, by category" : nat === "CN" ? "BZ$3,000" : BZ_HIGH.has(nat) ? "BZ$750" : "BZ$200", time: "Varies", url: p === "work" ? "https://immigration.gov.bz/permits/work-permit/" : "https://immigration.gov.bz/permits/student-permit/" },
        checklist: [common.passport(passport), item(p === "work" ? "Job offer and Labour Department approval" : "Acceptance letter from the school", ""), common.funds(), form]
      };
      if (BZ_FREE.has(nat)) return {
        status: "free", stay: BZ_90.has(nat) ? "90 days" : "30 days (extendable)",
        summary: "No visa needed.",
        checklist: [common.passport(passport), common.ticket(), common.funds(), form],
        notes: ["Extend your stay with a Visitor's Permit at an Immigration Office (BZ$200 per 30 days).", ...(nat === "US" ? ["The Immigration table lists 180 days for US citizens, but the UK and Canadian governments say 30 days on entry. Plan for 30 days."] : [])]
      };
      if (has(ctx, "pr:US", "visa:US", "pr:CA", "visa:CA", "visa:SCHENGEN") && p !== "transit") return {
        status: "resident", stay: "Up to 30 days",
        summary: "A valid multiple-entry US, Canadian or Schengen visa, or a US or Canadian permanent resident card, lets you visit Belize without a visa.",
        checklist: [common.passport(passport), item("Your multiple-entry visa or PR card", "Must be valid. Single-entry visas don't count."), common.ticket(), common.funds(), form]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm Belize's transit rules for your nationality. Ask your airline.", checklist: [common.passport(passport), common.ticket(), form], links: [["Who needs a visa (Belize Immigration)", BZ_VISA_URL]] };
      if (S("SK SI SS TL").has(nat)) return { status: "check", summary: "Your nationality isn't in Belize's official visa tables. Ask a Belize embassy or the Immigration Department.", checklist: [common.passport(passport), form], links: [["Who needs a visa (Belize Immigration)", BZ_VISA_URL]] };
      return {
        status: "visa",
        auth: { name: "Belize visa", fee: nat === "CN" ? "BZ$3,000 single / BZ$4,000 multiple" : BZ_HIGH.has(nat) ? "BZ$750 single / BZ$1,000 multiple" : "BZ$200 single / BZ$300 multiple", time: "Varies", url: "https://immigration.gov.bz/visa/visa-how-to-apply/" },
        summary: "You need a visa before you travel, from a Belize embassy or consulate.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [form] }),
        notes: ["A valid multiple-entry US, Canadian or Schengen visa, or a US or Canadian PR card, removes the need for a Belize visa for visits up to 30 days."]
      };
    }
  };

  // =====================================================================
  // BENIN
  // Sources (checked 2026-11-29):
  //  https://www.gouv.bj/doc/151/download and https://www.gouv.bj/article/851/ (Sept 2020: all African nationalities visa-free, 90 days)
  //  https://evisa.bj/faqs and https://evisa.bj/articles/les-couts-des-visas-dentree-au-benin/8c948600-ca08-443e-bac9-33aae6583b54 (eVisa, fees)
  //  https://evisa.bj/articles/controle-du-carnet-de-vaccination-fievre-jaune-aux-points-dentree-du-benin/0225cd59-9365-4534-94ee-c1e3cdc996c7
  //    (16 Sep 2026: yellow fever cards no longer checked at entry points)
  //  https://www.mfa.gov.sg/Countries-Regions/B/Benin/Travel-Page (Singapore MFA: 14 days visa-free)
  //  https://www.gouv.bj/article/1463/ (work permit on service-public.bj) ; https://travel.gc.ca/destinations/benin (14 Oct 2026)
  //  https://www.gov.uk/foreign-travel-advice/benin/entry-requirements (FCDO, Nov 2026)
  // diplomatie.gouv.bj/voyager-sans-visa loads by JavaScript and couldn't be read; a 2026 news report says the African list
  // was narrowed, which isn't confirmed. Transit returns "check".
  // =====================================================================
  const BJ_AFRICA = S("ZA DZ AO BW BF BI CM CV KM CI DJ EG ER SZ ET GA GM GH GN GQ GW KE LS LR LY MG MW ML MA MU MR MZ NA NE NG UG CF CG CD RW ST SN SC SL SO SD SS TZ TD TG TN ZM ZW");
  const BJ_EV = "https://evisa.bj";

  const BJ = {
    id: "BJ", name: "Benin", flag: "🇧🇯", verified: "2026-11-29",
    links: [
      ["Benin eVisa (official)", BJ_EV],
      ["Visa-free nationalities (Benin government, 2020)", "https://www.gouv.bj/article/851/diplomatie---liste-pays-dont-ressortissants-sont-exemptes-visa-entree-benin-sans-exigence-reciprocite/"],
      ["Travel without a visa (Benin MFA)", "https://diplomatie.gouv.bj/voyager-sans-visa/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you leave.";
      const yf = item("Yellow fever vaccination", "Strongly recommended. Benin stopped checking certificates at entry in September 2026, but airlines may still ask.");
      if (nat === "BJ") return { status: "citizen", summary: "Enter on your Beninese passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work permit and an approved employment contract, applied for online at service-public.bj, then a residence card." : "Study needs a student visa, then a residence card. We couldn't find the official student visa page.",
        auth: { name: p === "work" ? "Work permit (permis de travail)" : "Student visa", fee: "Set by the Benin government", time: "Varies", url: p === "work" ? "https://service-public.bj" : BJ_EV },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract" : "Admission letter", ""), yf],
        ...(BJ_AFRICA.has(nat) ? { notes: ["You don't need a visa to enter Benin, but you still need the right permit to work or study."] } : {})
      };
      if (BJ_AFRICA.has(nat)) return {
        status: "free", stay: "90 days",
        summary: "No visa needed: Benin exempts all African nationalities.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        notes: ["This list dates from 2020. A 2026 report says it may have been narrowed: check Benin's MFA before you travel."]
      };
      if (nat === "SG" && p !== "transit") return { status: "free", stay: "14 days", summary: "No visa needed for stays up to 14 days.", checklist: lightChecklist({ purpose: p, passport, extra: [yf] }) };
      if (p === "transit") return { status: "check", summary: "The UK government says a visa is needed to enter or transit Benin. We couldn't confirm the rules for staying airside. Ask your airline.", checklist: [common.passport(passport)], links: [["Benin eVisa", BJ_EV]] };
      return {
        status: "evisa",
        auth: { name: "Benin eVisa", fee: "€50 (30 days single), €75 (30 days multiple), €100 (90 days multiple)", time: "Up to 96 hours", url: BJ_EV },
        summary: "Apply online for an eVisa before you travel, at least 7 days ahead.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [yf] }),
        notes: ["There's no visa on arrival.", "Cruise passengers on a stop organised by a licensed Benin agency can visit for up to 72 hours without a visa."]
      };
    }
  };

  // =====================================================================
  // BHUTAN
  // Sources (checked 2026-11-29):
  //  https://bhutan.travel/visa and https://bhutan.travel/faqs (Department of Tourism: US$40 visa, SDF, up to 5 working days, 90 days)
  //  https://www.bhutan.travel/announcements (1 Nov 2026: SDF US$100 extended to 31 Dec 2029; insurance optional since Apr 2024)
  //  https://www.doi.gov.bt/wp-content/uploads/2024/01/GENERAL-INFORMATION.pdf (Department of Immigration: IN permit, BD/MV, SAARC sticker)
  //  https://www.doi.gov.bt/wp-content/uploads/2026/08/SOP-SDF-waiver-tourist_2024.pdf (24-hour border-town waiver, Jun 2026 - Aug 2027)
  //  https://doi.gov.bt/?lang=en&page_id=627 (student visa) ; https://www.doi.gov.bt/?page_id=1288&lang=en (work permit)
  //  https://www.gov.uk/foreign-travel-advice/bhutan/entry-requirements (FCDO, Dec 2025) ; https://travel.gc.ca/destinations/bhutan (14 Oct 2026)
  // Maldives SDF rate, stay limits for IN/BD/MV and transit rules weren't on an official page: noted or "check".
  // =====================================================================
  const BT_EV = "https://visit.doi.gov.bt";

  const BT = {
    id: "BT", name: "Bhutan", flag: "🇧🇹", verified: "2026-11-29",
    links: [
      ["Bhutan visa portal (Department of Immigration)", BT_EV],
      ["Visa and SDF (Department of Tourism)", "https://bhutan.travel/visa"],
      ["Travel FAQs (Department of Tourism)", "https://bhutan.travel/faqs"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your departure.";
      if (nat === "BT") return { status: "citizen", summary: "Enter on your Bhutanese passport or citizenship ID." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs an employment visa and a work permit, arranged by your employer in Bhutan." : "Study needs a student visa, with an admission offer and a recommending agency in Bhutan.",
        auth: { name: p === "work" ? "Employment visa + work permit" : "Student visa", fee: "Set by the Department of Immigration", time: "Varies", url: p === "work" ? "https://www.doi.gov.bt/?page_id=1288&lang=en" : "https://doi.gov.bt/?lang=en&page_id=627" },
        checklist: [common.passport(passport), item(p === "work" ? "Employer sponsorship in Bhutan" : "Admission offer and agency recommendation", "")]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't find Bhutan's transit rules on an official page. Ask your airline.", checklist: [common.passport(passport)], links: [["Travel FAQs (Department of Tourism)", "https://bhutan.travel/faqs"]] };
      if (nat === "IN") return {
        status: "free",
        summary: "No visa needed, but you need an entry permit (apply online in advance, or on arrival) and must pay the Sustainable Development Fee.",
        auth: { name: "Entry permit + SDF", fee: "SDF Nu 1,200 per night (Nu 600 ages 6-11)", time: "Online in advance or on arrival", url: BT_EV },
        checklist: [item("Indian passport or Voter ID card", "Under-18s can use a birth certificate and must travel with a guardian."), item("Sustainable Development Fee", "Nu 1,200 per adult per night."), common.stay()]
      };
      if (nat === "BD" || nat === "MV") return {
        status: "voa",
        auth: { name: "Visa (in advance or on arrival) + SDF", fee: nat === "BD" ? "SDF US$15 or Nu 1,200 per day (offer for Bangladeshi guests)" : "SDF rate not shown on an official page", time: "Online in advance or on arrival", url: BT_EV },
        summary: "Get your visa online in advance or on arrival, and pay the Sustainable Development Fee.",
        checklist: [common.passport(passport), item("Sustainable Development Fee", "Paid per night."), common.stay()]
      };
      return {
        status: "evisa", stay: "Up to 90 days",
        auth: { name: "Bhutan visa (online)", fee: "US$40 + SDF US$100 per adult per night", time: "Up to 5 working days", url: BT_EV },
        summary: "Apply online for your visa before you travel, yourself or through a tour operator or hotel. You pay the Sustainable Development Fee for every night.",
        checklist: [common.passport(passport), common.photo(), item("Sustainable Development Fee", "US$100 per adult per night (US$50 ages 6-11, free under 6), discounted rate until 31 Dec 2029."), common.stay(), common.ticket(), common.insurance("Recommended. No longer mandatory since April 2024.")],
        notes: ["A licensed guide is required outside the border towns.", "Holders of a SAARC Visa Exemption Sticker don't need a visa.", "Day visits to Samtse, Phuentsholing, Gelephu and Samdrup Jongkhar (up to 24 hours) are SDF-free until August 2027."]
      };
    }
  };

  // =====================================================================
  // BOLIVIA
  // Sources (checked 2026-11-30):
  //  https://cancilleria.gob.bo/mre/2025/12/01/23577/ (MFA, 1 Dec 2025: KR, ZA, BG, MT, RO, AE, IL, US moved to Group I, no visa)
  //  https://www.consuladodebolivia.com.ar/2023/12/21/quienes-necesitan-visa-para-viajar-a-bolivia-y-como-se-la-solicita/
  //    (Consulate of Bolivia in Rosario, 21 Dec 2023: full Group I, II and III lists; visa fees)
  //  https://consulados.cancilleria.gob.bo/base/visas/ and https://cancilleria.gob.bo/mre/servicios/ (MFA: what each group means,
  //    visa types, 6-month passport, tourist visa documents, student and "objeto determinado" visas; 2026)
  //  https://visas.cancilleria.gob.bo/ (official online visa application)
  //  https://embajadabolivia.ec/visa-de-turismo/ (Embassy in Ecuador: 30-day visa, Group II in 24h, Group III about 3 weeks)
  //  https://travel.gc.ca/destinations/bolivia (14 Oct 2026: 30 days extendable to 90 a year, SIGEMIG pre-registration, business visa needed)
  //  https://www.gov.uk/foreign-travel-advice/bolivia/entry-requirements (FCDO, 22 Sep 2026: 6-month passport, yellow fever)
  // Group lists are from Dec 2023 plus the Dec 2025 decree; the full consolidated list isn't on an official page.
  // Left as "check": Laos (shown only as "República Democrática" in the list), nationalities in no list (TW, HK, MO, XK, SS, TL),
  // business trips for Group I, and transit for visa-required nationalities.
  // =====================================================================
  const BO_G1 = S("DE AD AG AR AU AT BE BR CA CO CR CZ CL HR DK EC SV SK SI ES EE PH FI FR GB GR HU IE IS IT JP LV LI LT LU MX MC NO NZ NL PS PA PY PE PL PT RU VC SE CH SR TR UY VA VE KR ZA BG MT RO AE IL US");
  const BO_G2 = S("AL SA AM DZ AZ BS BH BD BB BZ BJ BY BA BW BN BF BI CV CM CF CN CY KM CI CU DJ DO DM EG ET ER FJ GA GM GE GD GT GY GH GQ GN GW HT HN IN IR MH SB JM JO KZ KE KI KW KG LS LB LR MK MG MY MW MV ML MA MU MR FM MD MN ME MZ MM NA NR NP NI NE OM PW PG QA KN SM LC ST WS SG SL LK SN RS SC SZ TH TZ TJ TG TO TT TN TM TV UA UG UZ VU VN ZM ZW");
  const BO_G3 = S("AF AO BT KH TD CD CG KP ID IQ LY NG PK RW SY SO SD YE");
  const BO_VISA_URL = "https://consulados.cancilleria.gob.bo/base/visas/";
  const BO_APPLY = "https://visas.cancilleria.gob.bo/";

  const BO = {
    id: "BO", name: "Bolivia", flag: "🇧🇴", verified: "2026-11-30",
    links: [
      ["Visas and country groups (Bolivia MFA)", BO_VISA_URL],
      ["Apply for a visa online (Bolivia MFA)", BO_APPLY],
      ["2025 visa exemptions (Bolivia MFA)", "https://cancilleria.gob.bo/mre/2025/12/01/23577/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from the day you arrive.";
      const reg = item("SIGEMIG pre-registration", "Register online with Bolivian Migration before you arrive, with your lodging details. Otherwise you'll be registered at the border.", "https://www.migracion.gob.bo");
      const yf = item("Yellow fever certificate", "Needed if you arrive from a country with yellow fever risk.");
      if (nat === "BO") return { status: "citizen", summary: "Enter on your Bolivian passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a specific-purpose visa (visa de objeto determinado) from a Bolivian consulate, then temporary residence from Migration (DIGEMIG)." : "Study needs a student visa from a Bolivian consulate, then a one-year temporary stay from Migration (DIGEMIG), renewable until you finish.",
        auth: { name: p === "work" ? "Visa de objeto determinado" : "Student visa", fee: p === "work" ? "US$85" : "US$50 (free under state agreements)", time: "Varies", url: BO_VISA_URL },
        checklist: [common.passport(passport), item(p === "work" ? "Invitation or contract from your employer" : "Acceptance letter and your last study certificate (legalised)", ""), item("Criminal record certificate", "From your country of origin or last residence, if 16 or older."), common.photo(), yf]
      };
      if (nat === "LA" || (!BO_G1.has(nat) && !BO_G2.has(nat) && !BO_G3.has(nat))) return {
        status: "check",
        summary: "We couldn't confirm which visa group your nationality is in. Ask a Bolivian consulate before you travel.",
        checklist: [common.passport(passport), reg],
        links: [["Visas and country groups (Bolivia MFA)", BO_VISA_URL]]
      };
      if (BO_G1.has(nat)) {
        if (p === "business") return {
          status: "check",
          summary: "Bolivia's visa exemption covers tourism. Canada's government says business trips need a visa: confirm with a Bolivian consulate.",
          checklist: [common.passport(passport), common.business(), reg],
          links: [["Visas and country groups (Bolivia MFA)", BO_VISA_URL]]
        };
        return {
          status: "free", ...(p === "transit" ? {} : { stay: "30 days (extendable to 90 a year)" }),
          summary: p === "transit" ? "No visa needed to pass through Bolivia." : "No visa needed for tourism.",
          checklist: lightChecklist({ purpose: p, passport, extra: [reg, yf] }),
          notes: ["Extend your stay at a Migration office before the 30 days run out, up to 90 days in a calendar year.", "Get your passport stamped on entry, or you may be fined when you leave."]
        };
      }
      if (p === "transit") return {
        status: "check",
        summary: "Bolivia issues a free transit visa (up to 15 days) to travellers passing through to a third country. Ask a Bolivian consulate or your airline whether you need it.",
        checklist: [common.passport(passport), common.ticket()],
        links: [["Visas and country groups (Bolivia MFA)", BO_VISA_URL]]
      };
      const g3 = BO_G3.has(nat);
      return {
        status: "visa", stay: "30 days (extendable to 90 a year)",
        auth: { name: p === "business" ? "Bolivia visa (tourist, or multiple-entry for business)" : "Bolivia tourist visa", fee: p === "business" ? "US$30 tourist / US$200 multiple-entry business" : "About US$30 (can vary by reciprocity)", time: g3 ? "About 3 weeks (needs Migration approval)" : "About 24 hours once complete", url: BO_APPLY },
        summary: g3 ? "You need a visa before you travel. The consulate must first get approval from Bolivian Migration (DIGEMIG)." : "You need a visa before you travel: apply online, then sign and submit at a Bolivian consulate.",
        checklist: visitorChecklist({ purpose: p, passport, photoSpec: "Recent 4x4 cm photo with a red background.", form: item("Visa application form", "Sworn statement, filled in online.", BO_APPLY), extra: [reg, yf] }),
        notes: g3 ? [] : ["If there's no Bolivian consulate near where you live, entry may exceptionally be granted at the first border post for a fee. Confirm with a consulate first."]
      };
    }
  };

  // =====================================================================
  // BOSNIA AND HERZEGOVINA
  // Sources (checked 2026-11-30):
  //  https://fipa.vijeceministara.gov.ba/en/visasinformation-for-visitors (Council of Ministers FIPA: visa-free list A, agreement list B,
  //    US/Schengen/EU visa and residence exemption, summer 2025 Gulf exemption, visa fees)
  //  https://sluzbenilist.ba/page/akt/Mk1PXXuNd54= (Official Gazette 73/17: Pacific and Caribbean additions incl. Tonga; Article 17 exemption)
  //  https://sps.gov.ba/wp-content/uploads/wpfd/preview_files/Odluka-o-vizama(3b92d18aa7a6176dd37d372bc2f1eb71).pdf (Decision on Visas 3/15)
  //  https://sps.gov.ba/en/information-for-foreigners/entry-of-aliens-to-bih/ (SFA, 12 Apr 2026: visa types, border visa, funds)
  //  https://sps.gov.ba/en/information-for-foreigners/faq/ (SFA, 26 May 2026: 90/180 days, 48-hour registration, work permit)
  //  https://sps.gov.ba/en/information-for-foreigners/stay-of-aliens-in-bih/ (SFA, 12 Apr 2026: temporary residence for work and study)
  //  https://planalto.gov.br/ccivil_03/_ato2011-2014/2013/Decreto/D8004.htm (Brazil: BR-BiH visa waiver, 90 days)
  //  https://www.gov.uk/foreign-travel-advice/bosnia-and-herzegovina/entry-requirements (FCDO, 13 Aug 2026: passport 3 months after leaving)
  //  https://www.bhembassy.org/visainfo.html (Embassy in Washington: Green Card counts, apply in person)
  // mvp.gov.ba couldn't be read. Left as "check": Bahrain (in list A but also in the 2025 seasonal waiver), Hong Kong, Macao,
  // Taiwan, Kosovo, and transit for visa-required nationalities without a qualifying visa or permit.
  // =====================================================================
  const BA_FREE = S("AL AD AR AU AT BE BN BG ME CZ CL DK EE FI FR GR GT HN HR IE IS IT JP CR KR CA QA CY KW LV LI LT LU HU MK MT MX MC NI NL DE NO NZ PA PY PL PT RO US SV SM SG SK SI VA RS ES SE CH TR GB UY VE AG BS BB MU SC AE KN DM GE GD TL KI CO MH FM PW PE WS SB LC VC TO TT TV VU CN");
  const BA_AGREE = S("AZ RU UA IL MY BR"); // visa-free on ordinary passports under bilateral agreements
  const BA_CHECK = S("BH HK MO TW XK");
  const BA_URL = "https://fipa.vijeceministara.gov.ba/en/visasinformation-for-visitors";
  const BA_SFA = "https://sps.gov.ba/en/information-for-foreigners/entry-of-aliens-to-bih/";

  const BA = {
    id: "BA", name: "Bosnia and Herzegovina", flag: "🇧🇦", verified: "2026-11-30",
    links: [
      ["Visas and visa-free countries (BiH Council of Ministers)", BA_URL],
      ["Entry of foreigners (Service for Foreigners' Affairs)", BA_SFA],
      ["Stay and residence (Service for Foreigners' Affairs)", "https://sps.gov.ba/en/information-for-foreigners/stay-of-aliens-in-bih/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 3 months after you plan to leave.";
      const reg = item("Register your stay", "Hotels do it for you. Otherwise register with the Service for Foreigners' Affairs within 48 hours.", "https://sps.gov.ba/en/information-for-foreigners/faq/");
      if (nat === "BA") return { status: "citizen", summary: "Enter on your Bosnia and Herzegovina passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work permit, obtained by your employer from the Employment Agency, then temporary residence. You can't start work before residence is granted." : "Study needs temporary residence for education, usually applied for at a BiH embassy before you travel.",
        auth: { name: p === "work" ? "Work permit + temporary residence" : "Temporary residence (education)", fee: "Set by the Service for Foreigners' Affairs", time: "Varies", url: "https://sps.gov.ba/en/information-for-foreigners/stay-of-aliens-in-bih/" },
        checklist: [common.passport(passport), item(p === "work" ? "Work permit from the Employment Agency" : "Enrolment confirmation from your school", ""), item("Criminal record certificate", "From your home country."), common.funds()],
        notes: ["Citizens of visa-free countries can apply for a first residence permit inside BiH. Others apply at a BiH embassy."]
      };
      if (BA_CHECK.has(nat)) return {
        status: "check",
        summary: "We couldn't confirm the visa rules for your passport. Ask a BiH embassy before you travel.",
        checklist: [common.passport(passport), reg],
        links: [["Visas and visa-free countries (BiH Council of Ministers)", BA_URL]]
      };
      if (BA_FREE.has(nat) || BA_AGREE.has(nat)) return {
        status: "free", stay: BA_AGREE.has(nat) && nat !== "BR" ? "Set by bilateral agreement" : "90 days in any 180",
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [reg] }),
        notes: [
          ...(BA_AGREE.has(nat) && nat !== "BR" ? ["Your visa-free entry comes from a bilateral agreement. Check the maximum stay with a BiH embassy."] : []),
          "Get your passport stamped on entry and exit."
        ]
      };
      if (has(ctx, "pr:US", "visa:US", "visa:SCHENGEN", "pr:EU")) return {
        status: "resident", stay: "Up to 30 days per visit, 90 in any 180",
        summary: "A valid multiple-entry Schengen, EU or US visa, or a Schengen, EU or US residence permit (incl. Green Card), lets you enter without a visa.",
        checklist: [common.passport(passport), item("Your multiple-entry visa or residence permit", "Must be valid for your whole stay. Single-entry visas don't count."), common.ticket(), common.funds(), reg]
      };
      if (p === "transit") return {
        status: "check",
        summary: "You may need an airport transit visa (Visa A) or a transit visa. Ask a BiH embassy or your airline.",
        checklist: [common.passport(passport), common.ticket()],
        links: [["Entry of foreigners (Service for Foreigners' Affairs)", BA_SFA]]
      };
      return {
        status: "visa", stay: "Up to 90 days in any 180",
        auth: { name: "Short-stay visa (Visa C)", fee: "€31 single entry / €57 multiple entry", time: "Varies", url: BA_URL },
        summary: "You need a visa before you travel, from a BiH embassy or consulate.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Invitation letter", "Certified by the competent BiH authority, from your host or business partner."), reg] }),
        notes: [
          "A valid multiple-entry Schengen, EU or US visa, or a Schengen, EU or US residence permit, removes the need for a BiH visa (up to 30 days per visit).",
          ...(nat === "SA" || nat === "OM" ? ["BiH waived visas for Saudi and Omani citizens from 1 June to 30 September 2025. Check whether a summer waiver applies to your dates."] : [])
        ]
      };
    }
  };

  // =====================================================================
  // BOTSWANA
  // Sources (checked 2026-11-30):
  //  https://botswanaembassy.org/node/1682 (Botswana Embassy, Washington: visa-exempt list, visa fees in US$, © 2026)
  //  https://www.botswanaembassy.or.jp/visa.php (Botswana Embassy, Japan: exempt list, Commonwealth rule and its exceptions)
  //  https://www.gov.bw/visa-applications/visa-application-tourism-visa ; .../visa-application-visitors-visa ;
  //    .../visa-application-transit-visa ; .../visa-application-study-visa (apply on evisa.gov.bw, 7 to 14 working days, 6 months passport)
  //  https://www.gov.bw/residency-and-work/work-permit-application ; https://www.gov.bw/residency-and-work/residence-permit-application
  //  https://evisa.gov.bw (official eVisa portal)
  //  https://www.gov.uk/foreign-travel-advice/botswana/entry-requirements (FCDO, 26 Nov 2026: 90 days, 6 months, 3 blank pages)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Botswana.html
  //    (90 days in 12 months, no visa on arrival) ; https://mzv.gov.cz/jnp/cz/encyklopedie_statu/afrika/botswana/cestovani/visa.html
  //    (Czech MFA: 90 days a year, Botswana note of 1 Aug 2024)
  // The two embassy lists differ slightly (the Washington list still names "Yugoslavia"). Serbia and Montenegro, and
  // Commonwealth members on neither list (Gabon, Togo, Rwanda) return "check". No residence/visa-based exemption was found.
  // =====================================================================
  const BW_FREE = S("AO AG AR AU AT BS BH BB BE BZ BR BN BG CA CL CR HR CU CY CZ DK DM DO EE FI FR GM DE GR GD GY VA HK HU IS IE IL IT JM JP KE KI KW LV LS LI LT LU MW MY MV MT MU MX MC MZ NA NR NL NZ NO OM PG PY PE PL PT QA RO RU WS SM SA SC SL SG SK SI SB ZA KR SS ES KN LC VC SZ SE CH TZ TO TT TR TV UG AE GB US UY VU VE ZM ZW FJ");
  const BW_CHECK = S("GA TG RW RS ME");
  const BW_EV = "https://evisa.gov.bw";
  const BW_LIST = "https://botswanaembassy.org/node/1682";

  const BW = {
    id: "BW", name: "Botswana", flag: "🇧🇼", verified: "2026-11-30",
    links: [
      ["Botswana eVisa (official)", BW_EV],
      ["Countries that don't need a visa (Botswana Embassy, Washington)", BW_LIST],
      ["Tourism visa (Government of Botswana)", "https://www.gov.bw/visa-applications/visa-application-tourism-visa"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with at least 3 blank pages. Make sure it's stamped on entry.";
      const yf = item("Yellow fever certificate", "Only if you arrive from a country with yellow fever risk.");
      const kids = item("Children: birth certificate", "Under-18s need a full birth certificate, and parental consent if not travelling with both parents.");
      if (nat === "BW") return { status: "citizen", summary: "Enter on your Botswana passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work permit (apply at a Labour Office with your job offer) and a residence permit." : "Study needs a study permit and a residence permit. If your nationality needs a visa, you also get a study visa on the eVisa portal.",
        auth: { name: p === "work" ? "Work permit + residence permit" : "Study permit + residence permit", fee: p === "work" ? "Set by the Department of Labour" : "P1,500 (study permit)", time: p === "work" ? "14 working days" : "7 to 14 working days (visa), 30 working days (residence permit)", url: p === "work" ? "https://www.gov.bw/residency-and-work/work-permit-application" : "https://www.gov.bw/visa-applications/visa-application-study-visa" },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract and job offer" : "Acceptance letter and proof of sponsorship", ""), common.photo(), yf]
      };
      if (BW_FREE.has(nat)) return {
        status: "free", stay: "Up to 90 days a year",
        summary: "No visa needed. The officer writes your allowed days on the entry stamp, and it can be less than 90.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf, kids] }),
        notes: ["Travelling on a temporary or emergency passport? You need a visa.", "There's no visa on arrival."]
      };
      if (BW_CHECK.has(nat)) return { status: "check", summary: "We couldn't confirm from Botswana's official lists whether your nationality needs a visa. Ask a Botswana embassy.", checklist: [common.passport(passport), yf], links: [["Botswana eVisa", BW_EV], ["Visa-exempt list (Botswana Embassy)", BW_LIST]] };
      if (p === "transit") return {
        status: "evisa",
        auth: { name: "Transit visa", fee: "Set by Botswana Immigration", time: "7 to 14 working days", url: "https://www.gov.bw/visa-applications/visa-application-transit-visa" },
        summary: "No visa if you leave on the same aircraft. Otherwise you need a transit visa (up to 7 days, apply online), with onward travel within 3 days.",
        checklist: [common.passport(passport), common.photo(), common.ticket(), common.stay(), item("Visa for your next country", "If it needs one."), yf]
      };
      return {
        status: "evisa",
        auth: { name: p === "business" ? "Business visa" : "Tourism visa", fee: p === "business" ? "From US$50 (embassy rate)" : "From US$30 (embassy rate)", time: "7 to 14 working days", url: BW_EV },
        summary: "Apply online for a visa before you travel. If it isn't printed yet, carry the approval letter: the visa is printed when you arrive.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("Cover letter", "Explain the reason for your visit and your plans."), extra: [yf, kids] }),
        notes: ["There's no visa on arrival.", "You can also apply at a Botswana embassy or any immigration office (Form 1)."]
      };
    }
  };

  // =====================================================================
  // BRUNEI
  // Sources (checked 2026-11-30):
  //  https://www.mfa.gov.bn/Pages/Visa-Information.aspx (MFA visa categories A, B, C1-C4, D1-D3 with country lists)
  //  https://www.mfa.gov.bn/Pages/D1---D90.aspx ; https://www.mfa.gov.bn/Pages/D2---D30.aspx ; https://www.mfa.gov.bn/Pages/D3---D14.aspx
  //    (visa-free 90/30/14 days; business and professional visits still need a visa; no transit visa needed)
  //  https://www.mfa.gov.bn/Pages/C1---CS30.aspx (VOA 30 days, BND20/30) ; https://www.mfa.gov.bn/Pages/C2---CM30.aspx ;
  //    https://www.mfa.gov.bn/Pages/C3---CE14.aspx ; https://www.mfa.gov.bn/pages/c4.aspx (VOA 14 days)
  //  https://www.mfa.gov.bn/Pages/Category-A.aspx (14 working days) ; https://www.mfa.gov.bn/Pages/Category-B.aspx (3 working days), BND20
  //  https://www.mfa.gov.bn/Pages/Types-of-Visa.aspx (72-hour transit visa at Brunei International Airport, incl. AU/NZ/US/JP/UK residents)
  //  http://www.immigration.gov.bn/en/SitePages/Visa,%20Visit%20and%20Diplomatic.aspx ; https://www.imm.gov.bn/ (e-Arrival Card)
  //  https://www.business.gov.bn/employing-workers/ (foreign worker licence, employment visa, work pass)
  //  https://www.gov.uk/foreign-travel-advice/brunei/entry-requirements (FCDO, 19 Mar 2026: 90 days, 6 months, e-Arrival)
  //  https://www.mfa.gov.sg/countries-regions/b/brunei-darussalam/travel-page (Singapore MFA, 30 Nov 2026: 30 days, e-Arrival 3 days ahead)
  //  https://smartraveller.gov.au/destinations/asia/brunei-darussalam (Australians need a visa)
  // Slovakia is on both the visa (B) and visa-free (D1) lists; Bolivia, Israel and Thailand (ordinary passports) aren't
  // listed: all return "check". Transit for other nationalities returns "check". The 2026 exemption amendment order couldn't be read.
  // =====================================================================
  const BN_D90 = S("AT BE BG CA HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SI ES SE CH GB US");
  const BN_D30 = S("JP KR LA MY NZ OM SG TR UA AE");
  const BN_D14 = S("KH CR HK ID MO MV MM PE PH RU VN TW CN XK");
  const BN_VOA30 = S("AU KW");
  const BN_VOA14 = S("SA QA BH");
  const BN_A = S("AF DZ BR CU EG IQ IR JO KP LB LY MX NG PK SD SY VA");
  const BN_B = S("AL AD AO AG AR AM AZ BS BD BB BY BZ BJ BT BW BI CV CM CF CG CD RW BA BF TD CL CO KM CI DJ DM DO EC SV GQ ER ET FJ GA GM GE GH GD GT GN GW GY HT HN IN JM KZ KE KI KG LS LR MK MG MW ML MH MR MU FM MD MC MN ME MA MZ NA NR NP NI NE PW PS PA PG PY KN LC VC WS ST SM SN RS SC SL SB SO ZA SS LK SR SZ TZ TL TG TO TT TN TM TV UG UY UZ VU VE YE ZM ZW TJ");
  const BN_TRANSIT = S("AU IN TJ MN QA BH KW SA");
  const BN_VISA_URL = "https://www.mfa.gov.bn/Pages/Visa-Information.aspx";
  const BN_ARRIVAL = "https://www.imm.gov.bn/";

  const BN = {
    id: "BN", name: "Brunei", flag: "🇧🇳", verified: "2026-11-30",
    links: [
      ["Visa categories by country (Brunei MFA)", BN_VISA_URL],
      ["e-Arrival Card (Immigration Department)", BN_ARRIVAL],
      ["Visa, visit and diplomatic (Immigration Department)", "http://www.immigration.gov.bn/en/SitePages/Visa,%20Visit%20and%20Diplomatic.aspx"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from arrival, undamaged, with blank pages.";
      const arrival = item("e-Arrival Card", "Free. Submit online at least 3 days before you arrive. Not needed if you stay airside in transit.", BN_ARRIVAL);
      const free = BN_D90.has(nat) || BN_D30.has(nat) || BN_D14.has(nat);
      if (nat === "BN") return { status: "citizen", summary: "Enter on your Brunei passport. Brunei doesn't recognise dual nationality." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs an employment visa and then a work pass. Your employer first gets a Foreign Workers Licence from the Department of Labour." : "Study needs a student visa and a Student Pass, arranged with your school after you get an offer letter.",
        auth: { name: p === "work" ? "Employment visa + work pass" : "Student visa + Student Pass", fee: p === "work" ? "Set by Immigration (employer pays a security deposit)" : "Set by Immigration", time: p === "work" ? "Licence about 7 working days, visa 3 to 5 working days" : "Varies", url: p === "work" ? "https://www.business.gov.bn/employing-workers/" : "https://www.mfa.gov.bn/Pages/Types-of-Visa.aspx" },
        checklist: [common.passport(passport), item(p === "work" ? "Job offer from a licensed Brunei employer" : "Offer letter from your school", ""), common.photo(), arrival]
      };
      if (!free && !BN_VOA30.has(nat) && !BN_VOA14.has(nat) && !BN_A.has(nat) && !BN_B.has(nat)) return { status: "check", summary: "Brunei's official visa lists don't clearly cover your nationality. Ask a Brunei embassy before you travel.", checklist: [common.passport(passport), arrival], links: [["Visa categories (Brunei MFA)", BN_VISA_URL]] };
      if (p === "transit") {
        if (free) return { status: "free", summary: "No transit visa needed.", checklist: [common.passport(passport), common.ticket(), item("e-Arrival Card", "Only if you pass through immigration.", BN_ARRIVAL)] };
        if (BN_TRANSIT.has(nat) || has(ctx, "pr:AU", "pr:NZ", "pr:US", "pr:JP", "pr:GB")) return {
          status: "voa",
          auth: { name: "Transit visa (Brunei International Airport only)", fee: "Not shown on the official page", time: "On arrival", url: "https://www.mfa.gov.bn/Pages/Types-of-Visa.aspx" },
          summary: "You can get a transit visa on arrival at Brunei International Airport if you fly on within 72 hours. It can't be extended.",
          checklist: [common.passport(passport), item("Confirmed onward flight", "Leaving within 72 hours."), item("Visa for your next country", "If it needs one."), common.funds(), arrival]
        };
        return { status: "check", summary: "We couldn't confirm Brunei's transit rules for your nationality. Ask your airline or a Brunei embassy.", checklist: [common.passport(passport), common.ticket()], links: [["Types of visa (Brunei MFA)", "https://www.mfa.gov.bn/Pages/Types-of-Visa.aspx"]] };
      }
      if (p === "business") return {
        status: "visa",
        auth: { name: "Business Visit Visa", fee: "Set by Immigration", time: "3 to 5 working days", url: BN_VISA_URL },
        summary: "Brunei says business visits need a visa, even for visa-free nationalities. A registered Brunei company applies for you, then you get the visa stamped at a Brunei embassy.",
        checklist: [common.passport(passport), item("Application by your Brunei host company", "Sent to the Visa and Diplomatic Section of the Immigration Department."), item("Approval letter", "Take it to a Brunei embassy for the visa stamp."), common.ticket(), arrival]
      };
      if (free) return {
        status: "free", stay: BN_D90.has(nat) ? "90 days" : BN_D30.has(nat) ? "30 days" : "14 days",
        summary: "No visa needed for tourism or social visits.",
        checklist: lightChecklist({ purpose: p, passport, extra: [arrival] }),
        notes: ["Overstaying can lead to jail, fines or caning."]
      };
      if (BN_VOA30.has(nat) || BN_VOA14.has(nat)) return {
        status: "voa", stay: BN_VOA30.has(nat) ? "30 days" : "14 days",
        auth: { name: "Visa on arrival", fee: BN_VOA30.has(nat) || nat === "BH" ? "BND20 single / BND30 multiple" : "BND20", time: "On arrival", url: BN_VISA_URL },
        summary: "Get a visa on arrival. The visa form is handed out on incoming flights.",
        checklist: lightChecklist({ purpose: p, passport, extra: [arrival] })
      };
      return {
        status: "visa",
        auth: { name: "Social Visit Visa", fee: "BND20", time: BN_A.has(nat) ? "14 working days" : "3 working days", url: BN_VISA_URL },
        summary: "You need a visa before you travel. Apply in person at a Brunei embassy, or by courier if there's none in your country.",
        checklist: visitorChecklist({ purpose: p, passport, photoSpec: "Two recent passport-size photos.", form: item("Visa application form", "From the Brunei MFA website.", "https://www.mfa.gov.bn/Pages/Download-Visa-Form.aspx"), extra: [arrival] })
      };
    }
  };

  // =====================================================================
  // BURKINA FASO
  // Sources (checked 2026-11-30):
  //  https://www.visaburkina.bf/en/ (official visa portal, Ministry of Security: eVisa, up to 90 days)
  //  https://www.visaburkina.bf/en/entry-visas-to-burkina-faso-the-short-term-visa/ (short-stay visa fees in F CFA; work needs labour minister's approval)
  //  https://www.visaburkina.bf/en/entry-visas-to-burkina-faso-the-long-term-visa/ (long-stay visa: studies 110,000, business 187,000 F CFA)
  //  https://www.visaburkina.bf/en/entry-visas-to-burkina-faso-the-transit-visa/ (transit visa, up to 5 days, 22,000 F CFA)
  //  https://www.visaburkina.bf/en/get-your-visa-online/ (decision in about 72 hours) ; https://www.visaburkina.bf/en/burkina-faso-entry-conditions/ (information sheet at the border)
  //  https://gouvernement.gov.bf/actualites/synthese-du-conseils-des-ministres-du-11-septembre-2025-gratuite-de-visa-pour-les-ressortissants-africains/
  //    (11 Sep 2025: visa free of charge for all African nationals, "la gratuité ne signifie pas exemption de visa")
  //  https://www.lesahel.org/declaration-du-college-des-chefs-detat-de-la-confederation-des-etats-du-sahel-aes-sur-la-libre-circulation-le-droit-de-residence-et-detablissement-des-ressortissants-de-la-cedeao/
  //    (AES heads of state declaration, Bamako 14 Dec 2024: AES is a visa-free space for ECOWAS nationals; Niger state newspaper copy)
  //  https://gouvernement.gov.bf/communiques/communique-du-gouvernement-du-30-12-2025/ (31 Dec 2025: communiqué on restricting visas for US nationals; scanned PDF, unreadable)
  //  https://www.mfa.gov.sg/countries-regions/b/burkina-faso/travel-page (Singapore MFA, 30 Nov 2026: 30 days visa-free)
  //  https://www.mofa.gov.ae/travel-updates?code=BFA (UAE MOFA, 27 Jun 2026: visa exempt 90 days; travel ban for UAE citizens)
  //  https://www.gov.uk/foreign-travel-advice/burkina-faso/entry-requirements (FCDO, 26 Nov 2026) ; https://travel.gc.ca/destinations/burkina-faso (14 Oct 2026)
  // Left as "check": US citizens (reciprocal visa restriction, details unreadable), Hong Kong and Morocco (exemptions not on an
  // official page), and airside transit.
  // =====================================================================
  const BF_ECOWAS = S("BJ CV CI GM GH GN GW LR NG SN SL TG ML NE");
  const BF_AFRICA = S("ZA DZ AO BW BI CM KM DJ EG ER SZ ET GA GQ KE LS LY MG MW MU MR MZ NA UG CF CG CD RW ST SC SO SD SS TZ TD TN ZM ZW");
  const BF_EV = "https://www.visaburkina.bf/en/";

  const BF = {
    id: "BF", name: "Burkina Faso", flag: "🇧🇫", verified: "2026-11-30",
    links: [
      ["Visa Burkina (official eVisa portal)", BF_EV],
      ["Apply online (eVisa)", "https://applicant.visaburkina.bf"],
      ["Entry conditions (Visa Burkina)", "https://www.visaburkina.bf/en/burkina-faso-entry-conditions/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay, with 2 blank pages. Airlines may expect 6 months.";
      const yf = item("Yellow fever certificate", "Mandatory for all travellers, checked at the border.");
      const sheet = item("Arrival information sheet", "Filled in, dated and signed at the border.");
      if (nat === "BF") return { status: "citizen", summary: "Enter on your Burkinabè or AES passport." };
      if (nat === "US") return {
        status: "check",
        summary: "On 30 December 2025 Burkina Faso announced it is restricting visas for US citizens, in reply to US restrictions. We couldn't read the details. Ask a Burkina Faso embassy before you plan travel.",
        checklist: [common.passport(passport), yf],
        links: [["Government communiqué (30 Dec 2025)", "https://gouvernement.gov.bf/communiques/communique-du-gouvernement-du-30-12-2025/"], ["Visa Burkina", BF_EV]],
        warn: ["The UK and Canadian governments advise against all travel to Burkina Faso."]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs prior approval from the Minister of Labour and a long-stay visa (over 90 days). Your employer starts the process." : "Study needs a studies visa: short-stay up to 90 days, or long-stay for a full course.",
        auth: { name: p === "work" ? "Labour approval + long-stay visa" : "Studies visa", fee: BF_AFRICA.has(nat) ? "Visa free of charge for African nationals" : p === "work" ? "Long-stay business visa 187,000 F CFA" : "55,000 F CFA (up to 90 days) or 110,000 F CFA (long stay)", time: "Varies", url: p === "work" ? "https://www.visaburkina.bf/en/entry-visas-to-burkina-faso-the-short-term-visa/" : "https://www.visaburkina.bf/en/entry-visas-to-burkina-faso-the-long-term-visa/" },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract approved by the labour administration" : "Proof of enrolment", ""), item("Medical certificate", "Showing no contagious disease."), common.insurance("Health insurance for the whole stay is required."), yf],
        ...(BF_ECOWAS.has(nat) ? { notes: ["You can enter without a visa, but you still need the right approval to work or study. ECOWAS nationals don't need a residence permit but do need a consular ID card."] } : {})
      };
      if (BF_ECOWAS.has(nat)) return {
        status: "free", stay: "Up to 90 days",
        summary: "No visa needed: the AES countries (Burkina Faso, Mali, Niger) keep visa-free entry for ECOWAS nationals.",
        checklist: [item("Passport or national ID card", "Valid for your whole stay."), common.ticket(), yf, sheet]
      };
      if (nat === "SG" && p !== "transit") return { status: "free", stay: "30 days", summary: "No visa needed for stays up to 30 days.", checklist: [common.passport("Valid at least 6 months after you leave."), common.ticket(), common.funds(), yf, sheet] };
      if (nat === "AE" && p !== "transit") return {
        status: "free", stay: "90 days (renewable)",
        summary: "No visa needed for UAE citizens.",
        checklist: [common.passport(passport), common.ticket(), yf, sheet],
        warn: ["The UAE government currently bans its citizens from travelling to Burkina Faso."]
      };
      if (p === "transit") return {
        status: "check",
        summary: "If you leave the airport you need a transit visa (up to 5 days, 22,000 F CFA). We couldn't confirm the rules for staying airside. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf],
        links: [["Transit visa (Visa Burkina)", "https://www.visaburkina.bf/en/entry-visas-to-burkina-faso-the-transit-visa/"]]
      };
      if (nat === "HK" || nat === "MA") return {
        status: "check",
        summary: "Your nationality may be visa-free, but we couldn't confirm this on an official page. Ask a Burkina Faso embassy, or apply for an eVisa to be safe.",
        checklist: [common.passport(passport), yf],
        links: [["Visa Burkina", BF_EV]]
      };
      const african = BF_AFRICA.has(nat);
      return {
        status: "evisa", stay: "Up to 90 days",
        auth: { name: "Burkina Faso eVisa", fee: african ? "Free for African nationals (since September 2025)" : p === "business" ? "77,000 F CFA single / 93,500 F CFA multiple" : "33,000 F CFA single / 55,000 F CFA multiple", time: "About 72 hours", url: "https://applicant.visaburkina.bf" },
        summary: african ? "You need a visa, but it's free for African nationals. Apply online before you travel." : "Apply online for an eVisa before you travel. Print it and show it when boarding and on arrival.",
        checklist: visitorChecklist({ purpose: p, passport, photoSpec: "2 recent colour photos, 3.5 x 4.5 cm, white background.", insurance: "Health insurance for the whole stay is required.", extra: [item("Medical certificate", "Showing no contagious disease."), ...(p === "tourism" ? [item("Hotel booking", "Required for a tourist visa.")] : []), yf, sheet] }),
        notes: ["Official sources don't offer a visa on arrival: get your eVisa before you fly.", "An express visa (104,500 F CFA) exists for urgent trips."],
        warn: ["The UK and Canadian governments advise against all travel to Burkina Faso."]
      };
    }
  };

  // =====================================================================
  // BURUNDI
  // Sources (checked 2026-11-30):
  //  https://www.gov.uk/foreign-travel-advice/burundi/entry-requirements (FCDO, 21 May 2026: apply online for a validation certificate,
  //    visa issued on arrival, US$90 for one month; 6 months passport validity; yellow fever mandatory)
  //  https://travel.gc.ca/destinations/burundi (25 Aug 2026: online visa certificate, visa on arrival at Bujumbura airport; yellow fever)
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/burundi/conseils-aux-voyageurs-entree-sejour (15 Sep 2026: apply at migration.gov.bi, US$90 at the airport)
  //  https://www.ambabulondres.mae.gov.bi/visa/ (Burundi embassy London: EAC and DRC nationals need no visa)
  //  https://www.mae.gov.bi/en/free-visa/ (MFA: free EAC access visa, 1 to 6 months; free EAC study visa; free CEPGL access visa)
  //  https://www.mae.gov.bi/en/transit-visa/ (MFA: transit visa US$40, 3 days, granted at any entry point)
  //  https://www.mae.gov.bi/visa-detablissement/ (MFA: establishment visa US$500, 2 years; work contract needed) ; https://www.mae.gov.bi/permis-de-travail/ (empty page)
  //  https://presidence.gov.bi/2024/11/02/le-president-ndayishimiye-prend-les-renes-du-comesa/ (Presidency, 2 Nov 2024: short-stay visa waived for COMESA members)
  // migration.gov.bi couldn't be read. The COMESA waiver isn't shown on any immigration or embassy page, so non-EAC COMESA nationals
  // return "check". Airside transit and the student visa for non-EAC nationals weren't on an official page.
  // =====================================================================
  const BI_EAC = S("KE UG TZ RW CD SS SO");
  const BI_COMESA = S("KM DJ EG ER SZ ET LY MG MW MU SC SD TN ZM ZW");
  const BI_EV = "https://www.migration.gov.bi/";

  const BI = {
    id: "BI", name: "Burundi", flag: "🇧🇮", verified: "2026-11-30",
    links: [
      ["Online visa application (Commissariat Général des Migrations)", BI_EV],
      ["Visa-free and free visas (Burundi MFA)", "https://www.mae.gov.bi/en/free-visa/"],
      ["Transit visa (Burundi MFA)", "https://www.mae.gov.bi/en/transit-visa/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with one blank page.";
      const yf = item("Yellow fever certificate", "Mandatory for all travellers.");
      if (nat === "BI") return { status: "citizen", summary: "Enter on your Burundian passport." };
      if (p === "work" || p === "study") {
        if (p === "study" && BI_EAC.has(nat)) return {
          status: "permit",
          summary: "Study needs an EAC study visa. It's free and valid for a year.",
          auth: { name: "EAC study visa", fee: "Free", time: "Varies", url: "https://www.mae.gov.bi/en/free-visa/" },
          checklist: [common.passport(passport), item("Admission letter", "From your school or university in Burundi."), yf]
        };
        return {
          status: "permit",
          summary: p === "work" ? "Work needs a work permit and an establishment visa, issued by the Commissariat Général des Migrations. Your employer provides the contract." : "Study needs a visa arranged before you travel. We couldn't find the official student visa page: ask a Burundi embassy.",
          auth: { name: p === "work" ? "Work permit + establishment visa" : "Student visa", fee: p === "work" ? "Establishment visa US$500 (2 years)" : "Set by the Burundi government", time: "Varies", url: p === "work" ? "https://www.mae.gov.bi/visa-detablissement/" : BI_EV },
          checklist: [common.passport(passport), item(p === "work" ? "Employment contract and service certificate" : "Admission letter", ""), common.photo(), yf],
          ...(BI_EAC.has(nat) ? { notes: ["You can enter without a visa, but you still need a work permit to work."] } : {})
        };
      }
      if (BI_EAC.has(nat)) return {
        status: "free", stay: "1 to 6 months (free EAC access visa)",
        summary: "No visa needed: East African Community citizens enter free of charge.",
        checklist: [common.passport(passport), common.ticket(), yf]
      };
      if (BI_COMESA.has(nat)) return {
        status: "check",
        summary: "Burundi's President announced in November 2024 that COMESA citizens no longer need a short-stay visa, but immigration pages don't show it yet. Check with a Burundi embassy, or apply online to be safe.",
        checklist: [common.passport(passport), yf],
        links: [["COMESA announcement (Presidency)", "https://presidence.gov.bi/2024/11/02/le-president-ndayishimiye-prend-les-renes-du-comesa/"], ["Online visa application", BI_EV]]
      };
      if (p === "transit") return {
        status: "voa", stay: "Up to 3 days",
        auth: { name: "Transit visa (apply online, issued on arrival)", fee: "US$40", time: "Apply online before you fly", url: BI_EV },
        summary: "If you leave the airport you need a transit visa: apply online first, then it's issued on arrival. We couldn't confirm the rules for staying airside.",
        checklist: [common.passport(passport), item("Validation certificate", "Printed copy of the certificate emailed after you apply online."), common.ticket(), yf]
      };
      return {
        status: "voa", stay: "1 month (extendable in Burundi)",
        auth: { name: "Visa on arrival (apply online first)", fee: "US$90 for one month", time: "Apply online before you fly", url: BI_EV },
        summary: "Apply online first for a validation certificate, then get your visa on arrival at Bujumbura airport.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Validation certificate", "Printed copy of the certificate emailed after you apply online."), extra: [yf] }),
        notes: ["You can also get a visa in advance from a Burundi embassy.", "The Burundi–Rwanda land border is closed."]
      };
    }
  };

  // =====================================================================
  // CABO VERDE
  // Sources (checked 2026-11-30):
  //  https://www.gov.cv/en/paises-isentos-de-visto-para-cabo-verde (GOV.CV: 67 visa-exempt nationalities and stay; EASE + TSA for all)
  //  https://www.gov.cv/en/paises-com-visto-obrigatorio-para-cabo-verde (GOV.CV: 91 nationalities that need a visa before travelling)
  //  https://www.gov.cv/en/pedir-visto (visa fee 4,898 CVE; apply at embassies/consulates; all foreigners pre-register on EASE)
  //  https://boe.incv.cv/Bulletins/DownloadAct?id=89461 (Despacho 244/GMAI/2025 as corrected 22-23 Jan 2026: prior entry/transit visa
  //    from 1 Jan 2026 for the 91; exempts holders of EU, IS, LI, UK, SM, CH, VA, BR, CA and US residence permits)
  //  https://boe.incv.cv/Bulletins/DownloadAct?id=114435 (Decree-Law 49/2026, 3 Nov 2026: online visa platform for the 91, no visa
  //    on arrival for them; TSA 4,400 CVE on international flights, in force 4 Nov 2026)
  //  https://portalconsular.mnec.gov.cv/en/vistos and https://portalconsular.mnec.gov.cv/en/perguntas-frequentes (MNEC: visa types,
  //    residence visa for work/study, 4-day transit visa, TSA exemptions incl. transit passengers and under-2s, 6-month passport rule)
  //  https://www.ease.gov.cv/ (official pre-registration portal)
  //  https://www.gov.uk/foreign-travel-advice/cape-verde/entry-requirements (FCDO, 28 Jul 2026: 30 days, EASE 5 days ahead, double fee
  //    without pre-registration from 1 Jul 2026, 6-month passport, yellow fever only from risk countries)
  //  https://travel.gc.ca/destinations/cabo-verde (26 May 2026: 30 days visa-free, business visa needed for Canadians)
  // Nationalities on neither GOV.CV list (e.g. IN, JP, AU, TR, CM) return "check": the official FAQ mentions buying a tourist visa at
  // entry, but no official page confirms who can. Cuba ("duration of mission") and airside transit for these also return "check".
  // Puerto Rico and Tokelau are on the visa list but not in countries.js. The online visa platform's launch isn't confirmed.
  // =====================================================================
  const CV_30 = S("AD AT BE BR BG CA CN HR CY CZ DK EE FI FR DE GR HK HU IS IE IT LV LI LT LU MT MC MA NL NO PL PT RO SM SG SK SI ZA ES SE CH TL GB US VA");
  const CV_60 = S("RU ST");
  const CV_90 = S("BJ BF GM GH GN CI LR MO ML NE NG SN SL KR TG");
  const CV_180 = S("AO GW MZ UA");
  const CV_VISA = S("AF DZ AM AZ BH BD BY BO BW BN BI BT KH KZ TD CL CO KM CG KP CR DJ DM EG SV EC ER SZ ET PH GA GT GY HT HN YE ID IR IQ JM JO KI LA LS LB LY MG MW MR MX MN MM NA NR NP NI OM PS PW PA PG PK PY PE KG CF CD DO WS SY SO LK SD SS SR TJ TZ TO TT TN TM TV UG UZ VU VE VN ZM ZW");
  const CV_EASE = "https://www.ease.gov.cv/";
  const CV_VISA_URL = "https://www.gov.cv/en/pedir-visto";
  const CV_CONS = "https://portalconsular.mnec.gov.cv/en/vistos";

  const CV = {
    id: "CV", name: "Cabo Verde", flag: "🇨🇻", verified: "2026-11-30",
    links: [
      ["EASE pre-registration and airport fee (official)", CV_EASE],
      ["Visa-free nationalities (GOV.CV)", "https://www.gov.cv/en/paises-isentos-de-visto-para-cabo-verde"],
      ["Nationalities that need a visa (GOV.CV)", "https://www.gov.cv/en/paises-com-visto-obrigatorio-para-cabo-verde"],
      ["Visas (Cabo Verde Consular Portal)", CV_CONS]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months on arrival.";
      const ease = item("EASE pre-registration and airport fee", "Register at ease.gov.cv at least 5 days before you arrive and pay the Airport Security Fee (4,400 CVE). Without it you pay double at the border. Under-2s are exempt from the fee.", CV_EASE);
      const yf = item("Yellow fever certificate", "Only if you arrive from a country with yellow fever risk.");
      const resPR = has(ctx, "pr:US", "pr:CA", "pr:GB", "pr:EU");
      if (nat === "CV") return { status: "citizen", summary: "Enter on your Cabo Verdean passport. No pre-registration or airport fee." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a residence visa (or a temporary visa for short professional work), then a residence permit. Residence visas are decided in Cabo Verde by the Foreigners and Borders Directorate (DEF)." : "Study longer than a year needs a residence visa, then a residence permit. Shorter courses use a temporary visa.",
        auth: { name: p === "work" ? "Residence visa (professional activity)" : "Residence visa (higher education)", fee: "Set by the Cabo Verde government", time: "Varies", url: CV_CONS },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract or proof of professional activity" : "Admission letter", ""), common.funds(), item("Criminal record certificate", "May be needed, translated into Portuguese."), item("Health and vaccination certificates", ""), ease]
      };
      const stay = CV_30.has(nat) ? "30 days" : CV_60.has(nat) ? "60 days" : CV_90.has(nat) ? "90 days" : CV_180.has(nat) ? "180 days" : null;
      if (stay) return {
        status: "free", ...(p === "transit" ? {} : { stay }),
        summary: p === "transit" ? "No visa needed. Transit passengers don't pay the airport fee." : "No visa needed, but you must pre-register on EASE and pay the airport fee before you travel.",
        checklist: p === "transit" ? [common.passport(passport), common.ticket()] : lightChecklist({ purpose: p, passport, extra: [ease, yf] }),
        notes: ["To stay longer, apply for a visa at a Cabo Verde embassy or consulate before your visa-free period ends.", ...(nat === "CA" && p === "business" ? ["Canada's travel advice says Canadians need a visa for business. Check with a Cabo Verde embassy."] : [])]
      };
      if (CV_VISA.has(nat) && resPR) return {
        status: "resident",
        summary: "No advance visa needed: holders of a valid US, Canadian, UK or EU residence permit are exempt from Cabo Verde's prior-visa rule. You still pre-register on EASE.",
        checklist: [common.passport(passport), item("Your residence permit", "Must be valid and let you return to the issuing country. Norwegian permits aren't on the official list."), common.ticket(), ...(p === "transit" ? [] : [ease, yf])]
      };
      if (CV_VISA.has(nat)) return {
        status: "visa",
        auth: { name: p === "transit" ? "Transit visa" : "Cabo Verde visa", fee: "4,898 CVE", time: "Varies", url: CV_VISA_URL },
        summary: p === "transit" ? "You need a transit or airport transit visa before you travel, even to change planes." : "You need a visa before you travel, from a Cabo Verde embassy or consulate. There's no visa on arrival for your nationality.",
        checklist: p === "transit" ? [common.passport(passport), common.ticket(), item("Visa for your next destination", "If needed.")] : visitorChecklist({ purpose: p, passport, extra: [ease, yf] }),
        notes: ["A November 2026 law allows these visas to be requested online, but EASE still directs applicants to embassies. Check before you apply.", "A valid US, Canadian, UK or EU residence permit removes the need for an advance visa."]
      };
      if (p === "transit") return { status: "check", summary: "We couldn't confirm Cabo Verde's transit rules for your nationality. Ask your airline.", checklist: [common.passport(passport), common.ticket()], links: [["Visas (Cabo Verde Consular Portal)", CV_CONS]] };
      return {
        status: "check",
        summary: nat === "CU" ? "Cuban nationals are exempt only for official missions. Ask a Cabo Verde embassy." : "Your nationality isn't on Cabo Verde's visa-free or visa-required lists. Official pages mention buying a tourist visa (4,898 CVE) on arrival or with EASE pre-registration, but we couldn't confirm it applies to you. Ask a Cabo Verde embassy.",
        checklist: [common.passport(passport), ease, common.ticket(), common.funds(), yf],
        links: [["Visa information (GOV.CV)", CV_VISA_URL], ["EASE pre-registration", CV_EASE]]
      };
    }
  };

  // =====================================================================
  // CAMEROON
  // Sources (checked 2026-11-30):
  //  https://www.evisacam.cm/ (official consular services portal: online visa applications)
  //  https://www.prc.cm/files/47/4a/a3/a84330acd666b5684ff46711e2b7669e.pdf (Decree 2023/047, 2 Mar 2023: visas applied for and paid
  //    online only, decision within 3 days or 24h express, biometrics and visa printed at border post; transit visa max 5 days,
  //    short stay max 6 months, long stay max 12 months; only long-stay visa allows work or study; work contract endorsed by the
  //    Employment Minister; carte de séjour / carte de résident)
  //  https://prc.cm/files/b0/d6/cc/836c05f5343abd438e0cd3fd4375bb1c.pdf (Presidency, 31 Oct 2017: CEMAC free movement in force in Cameroon)
  //  https://ambacamcaire.com/consular-services/general-info/exemption-to-the-requirement-of-an-entry-visa/ (Embassy of Cameroon,
  //    Cairo, modified 8 Sep 2024: NG, CG, CF, TD exempt)
  //  https://www.cameroonembassyusa.org/main23/Images/documents_folder/EVisaRequirements.pdf (Embassy in Washington, Jan 2026:
  //    fees US$181.82 / US$272.73, 3 business days, yellow fever certificate for all over 1 year, 6-month passport)
  //  https://cameroonhighcommission.co.uk/faq-e-visa.html (High Commission London, 2026: €153 short stay, €229 express, up to 72h)
  //  https://www.gov.uk/foreign-travel-advice/cameroon/entry-requirements (FCDO, 12 Nov 2026: eVisa, no visa on arrival, eVisa only
  //    at airports, 6-month passport, yellow fever certificate)
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/cameroun/conseils-aux-voyageurs-entree-sejour (France MFA, 5 Nov 2026)
  // Airside transit (no official rule found) returns "check". Stay limits for visa-exempt nationals aren't on an official page.
  // Other bilateral exemptions for ordinary passports, if any, couldn't be confirmed.
  // =====================================================================
  const CM_FREE = S("CF CG GA GQ TD NG");
  const CM_EV = "https://www.evisacam.cm/";

  const CM = {
    id: "CM", name: "Cameroon", flag: "🇨🇲", verified: "2026-11-30",
    links: [
      ["Cameroon eVisa (official)", CM_EV],
      ["eVisa FAQ (High Commission, London)", "https://cameroonhighcommission.co.uk/faq-e-visa.html"],
      ["Visa exemptions (Embassy of Cameroon, Cairo)", "https://ambacamcaire.com/consular-services/general-info/exemption-to-the-requirement-of-an-entry-visa/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive.";
      const yf = item("Yellow fever certificate", "Mandatory for everyone over 1 year old.");
      if (nat === "CM") return { status: "citizen", summary: "Enter on your Cameroonian passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a long-stay visa, applied for online, with a work contract endorsed by the Ministry of Employment. Then apply for a residence card (carte de séjour)." : "Study needs a long-stay visa, applied for online, with your enrolment certificate. Then apply for a residence card (carte de séjour).",
        auth: { name: "Long-stay visa", fee: "Set by the Cameroon mission where you apply (e.g. US$272.73 in the US)", time: "About 3 working days", url: CM_EV },
        checklist: [common.passport(passport), item(p === "work" ? "Work contract endorsed by the Ministry of Employment" : "Enrolment certificate from a Cameroonian institution", ""), common.funds(), yf],
        ...(CM_FREE.has(nat) ? { notes: ["You can visit without a visa, but you may still need the right papers to work or study. Check with a Cameroon embassy."] } : {})
      };
      if (CM_FREE.has(nat)) return {
        status: "free",
        summary: ["CF", "CG", "GA", "GQ", "TD"].includes(nat) ? "No visa needed: free movement for CEMAC citizens." : "No visa needed for Nigerian citizens.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find an official rule for staying airside. If you leave the airport you need a transit visa (eVisa, up to 5 days). Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf],
        links: [["Cameroon eVisa (official)", CM_EV]]
      };
      return {
        status: "evisa",
        auth: { name: "Cameroon eVisa (short stay)", fee: "Set by the mission for where you live (e.g. €153 via London, US$181.82 via Washington); express costs more", time: "Up to 3 working days (24 hours express)", url: CM_EV },
        summary: "Apply online for an eVisa at least 10 days before you travel. You give fingerprints and get the visa printed on arrival at the airport.",
        checklist: visitorChecklist({ purpose: p, passport, photo: false, extra: [yf, item("Invitation or hotel booking", "Invitations must be legalised by the police in Cameroon.")] }),
        notes: ["There's no visa on arrival without an approved eVisa.", "eVisas are only valid at Yaoundé and Douala airports. Arriving by land or sea needs a visa from an embassy.", "Apply through the Cameroon mission that covers the country where you live."]
      };
    }
  };

  // =====================================================================
  // CENTRAL AFRICAN REPUBLIC
  // Sources (checked 2026-11-30):
  //  https://paris.diplomatie.gouv.cf/services/24/visa-court-sejour (CAR Embassy Paris: short-stay visa, online or paper form,
  //    passport + 2 photos; latest news item on page 14 Sep 2023) ; https://paris.diplomatie.gouv.cf/nos-services (visa long séjour listed)
  //  https://sgg.cg/fr/droit-rgional/cemac.html?page=2 (Congo government legal register: CEMAC Additional Act 01/13-CEMAC-070 U-CCE-SE,
  //    25 Jun 2013, "suppression du visa pour tous les ressortissants de la CEMAC")
  //  https://au.int/fr/pressreleases/20171103/communique-du-president-de-la-commission-de-l%E2%80%99union-africaine-sur-la-libre
  //    (AU Commission, 3 Nov 2017: free movement in force in all six CEMAC states incl. CAR)
  //  https://www.gov.uk/foreign-travel-advice/central-african-republic/entry-requirements (FCDO, 28 May 2026: visa needed, apply via
  //    Paris embassy, passport 6 months, yellow fever certificate required)
  //  https://travel.gc.ca/destinations/central-african-republic (14 Oct 2026: visa required, 6 months beyond departure, YF for all)
  //  https://www.diplomatie.gouv.fr/files/files/pdf/cav/R%C3%A9publique%20centrafricaine%20-%20Minist%C3%A8re%20de%20l%27Europe%20et%20des%20Affaires%20%C3%A9trang%C3%A8res.pdf
  //    (France MFA travel advice,
  //    15 Sep 2026: visa obligatoire, YF certificate at entry, 6 months after departure)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/CentralAfricanRepublic.html
  //    (11 Dec 2023: visa required for US citizens, no visa on arrival, YF from 9 months)
  // No official eVisa, visa-free list or residence-permit exemption was found. Non-CEMAC African nationalities (possible bilateral
  // exemptions) and UAE (reported visa on arrival, unconfirmed) return "check", as do transit and the long-stay visa details.
  // =====================================================================
  const CF_CEMAC = S("CM CG GA GQ TD");
  const CF_AFRICA = S("DZ AO BJ BW BF BI CV KM CD CI DJ EG ER SZ ET GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO SS SD TZ TG TN UG ZM ZW");
  const CF_EMB = "https://paris.diplomatie.gouv.cf/services/24/visa-court-sejour";

  const CF = {
    id: "CF", name: "Central African Republic", flag: "🇨🇫", verified: "2026-11-30",
    links: [
      ["Short-stay visa (CAR Embassy in Paris)", CF_EMB],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/central-african-republic/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your departure, with a blank page.";
      const yf = item("Yellow fever certificate", "Required for all travellers aged 9 months and over. You'll be checked at the border.");
      if (nat === "CF") return { status: "citizen", summary: "Enter on your Central African passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: CF_CEMAC.has(nat) ? "As a CEMAC national you don't need a visa to enter, but ask a CAR embassy what permit you need to work or study." : "Work or study needs a long-stay visa from a CAR embassy. We couldn't read the official page, so ask the embassy what's needed.",
        auth: { name: "Long-stay visa (visa long séjour)", fee: "Set by the embassy", time: "Varies", url: "https://paris.diplomatie.gouv.cf/services/7/visa-long-sejour" },
        checklist: [common.passport(passport), common.photo(), item(p === "work" ? "Employment contract" : "Admission letter", ""), yf]
      };
      if (CF_CEMAC.has(nat) && p !== "transit") return {
        status: "free",
        summary: "No visa needed: CEMAC citizens move freely between member states.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (p === "transit") return { status: "check", summary: "We couldn't find the Central African Republic's transit rules on an official page. Ask your airline or a CAR embassy.", checklist: [common.passport(passport), common.ticket(), yf], links: [["CAR Embassy in Paris", CF_EMB]] };
      if (CF_AFRICA.has(nat) || nat === "AE") return {
        status: "check",
        summary: "The Central African Republic doesn't publish its visa-free list. Some African countries have visa deals with it, so ask a CAR embassy before you travel.",
        checklist: [common.passport(passport), yf], links: [["CAR Embassy in Paris", CF_EMB]]
      };
      return {
        status: "visa",
        auth: { name: "CAR short-stay visa", fee: "Set by the embassy", time: "Varies", url: CF_EMB },
        summary: "You need a visa before you travel, from a Central African Republic embassy. Where there's no CAR embassy, ask the French embassy.",
        checklist: visitorChecklist({ purpose: p, passport, photoSpec: "2 passport photos.", extra: [yf] }),
        notes: ["There's no visa on arrival and no eVisa.", "Declare all cash when you arrive."]
      };
    }
  };

  // =====================================================================
  // CHAD
  // Sources (checked 2026-11-30):
  //  https://evisa.td (official eVisa platform, Direction de l'Emigration et de l'Immigration: 22 exempt countries, apply 7 to 90 days
  //    ahead, documents, yellow fever proof checked on arrival, no refunds)
  //  https://evisa.td/articles/8/nouvelles-tarifications-des-visas-en-republique-du-tchad (11 May 2026: all visas online only;
  //    visas issued outside evisa.td invalid after 21 May 2026; new fees under Arrêté conjoint 033/PR/PM/MFBEPCI/MSPI/2026, amounts not shown)
  //  https://www.gov.uk/foreign-travel-advice/chad/entry-requirements (FCDO, 12 Nov 2026: visa, evisa.td, police registration after 72 hours)
  //  https://travel.gc.ca/destinations/chad (2 Nov 2026: 6 months beyond departure, register with police within 72 hours, onward ticket)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Chad.html (YF required, 2 blank pages)
  // Bermuda and Cook Islands are on Chad's exempt list but not in our country list. Fees, stay length and processing time aren't on an
  // official page. US citizens return "check" (Chad announced a suspension of visas for US citizens in June 2025; current status not on an
  // official page). Transit returns "check". No residence-permit exemption found.
  // =====================================================================
  const TD_FREE = S("BB BJ BF CM CG CI DM GA GQ ML MR FM NE NG CF RW VC SR TG");
  const TD_EV = "https://evisa.td";

  const TD = {
    id: "TD", name: "Chad", flag: "🇹🇩", verified: "2026-11-30",
    links: [
      ["Chad eVisa (official)", TD_EV],
      ["Online visas and new fees (Chad eVisa, May 2026)", "https://evisa.td/articles/8/nouvelles-tarifications-des-visas-en-republique-du-tchad"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your departure, with 2 blank pages.";
      const yf = item("Yellow fever certificate", "Checked by immigration when you arrive.");
      const reg = item("Police registration", "Register with the police within 72 hours of arrival. Bring a passport photo.");
      if (nat === "TD") return { status: "citizen", summary: "Enter on your Chadian passport or ID card." };
      if (nat === "US") return {
        status: "check",
        summary: "In June 2025 Chad said it would stop issuing visas to US citizens. We couldn't confirm the current position on an official page. Ask a Chad embassy before you apply.",
        checklist: [common.passport(passport), yf], links: [["Chad eVisa (official)", TD_EV]]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: TD_FREE.has(nat) ? "You don't need a visa to enter, but ask a Chad embassy what permit you need to work or study." : p === "work" ? "Apply for your visa on the Chad eVisa platform with your employment contract. Ask your employer about the work permit." : "Apply for your visa on the Chad eVisa platform with your admission documents.",
        auth: { name: p === "work" ? "Visa (work) via eVisa platform" : "Visa (study) via eVisa platform", fee: "Shown when you apply", time: "Apply at least 7 days ahead", url: TD_EV },
        checklist: [common.passport(passport), common.photo(), item(p === "work" ? "Employment contract" : "Admission letter", ""), yf, reg]
      };
      if (TD_FREE.has(nat) && p !== "transit") return {
        status: "free",
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf, reg] })
      };
      if (p === "transit") return { status: "check", summary: "We couldn't find Chad's transit rules on an official page. Ask your airline.", checklist: [common.passport(passport), common.ticket(), yf], links: [["Chad eVisa (official)", TD_EV]] };
      return {
        status: "evisa",
        auth: { name: "Chad eVisa", fee: "Shown when you apply (non-refundable)", time: "Apply at least 7 days ahead (not more than 90)", url: TD_EV },
        summary: "Apply online for an eVisa before you travel. Since May 2026 all Chad visas are issued online only.",
        checklist: visitorChecklist({ purpose: p, passport, photoSpec: "Visa-format photo.", extra: [yf, reg] }),
        notes: ["There's no visa on arrival.", "Visas issued outside evisa.td after 21 May 2026 aren't valid."]
      };
    }
  };

  // =====================================================================
  // COMOROS
  // Sources (checked 2026-12-01):
  //  https://www.gov.uk/foreign-travel-advice/comoros/entry-requirements (FCDO, 26 Nov 2026: visa on arrival, €30 / 15,000 KMF,
  //    at Hahaya airport or other points of entry; passport 6 months from arrival; visa needed to enter or travel through)
  //  https://travel.gc.ca/destinations/comoros (26 May 2026: visa on arrival, fee payable in euros, student visa required,
  //    passport 6 months beyond departure)
  //  https://www.auswaertiges-amt.de/de/service/laender/komoren-node/komorensicherheit-226660 (German MFA, 1 Dec 2026: visa on
  //    arrival up to 45 days, extendable; return ticket, €30 a day, address)
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/comores/conseils-aux-voyageurs-entree-sejour and
  //    .../conseils-aux-voyageurs-voyages-d-affaires (France MFA, 15 Sep 2026: one-month visa at the airport; conversion to a
  //    one-year visa for €240 with an employment contract or investment project)
  //  https://km.diplomatie.gouv.fr/fr/vivre-venir/formalites-dentree-et-dinstallation (French Embassy, 20 Feb 2026: ports of entry)
  // No Comorian government page could be read. Visa on arrival is confirmed only for UK, US, German, French and Canadian
  // citizens (each by its own government); all other nationalities return "check". No official eVisa exists: sites selling a
  // "Comoros eVisa" are unofficial. Transit returns "check".
  // =====================================================================
  const KM_VOA = S("GB US DE FR CA");
  const KM_UK = "https://www.gov.uk/foreign-travel-advice/comoros/entry-requirements";

  const KM = {
    id: "KM", name: "Comoros", flag: "🇰🇲", verified: "2026-12-01",
    links: [
      ["Entry requirements (UK FCDO)", KM_UK],
      ["Entry and stay (France MFA)", "https://www.diplomatie.gouv.fr/fr/information-par-pays/comores/conseils-aux-voyageurs-entree-sejour"],
      ["Comoros travel advice (Government of Canada)", "https://travel.gc.ca/destinations/comoros"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with a blank page.";
      if (nat === "KM") return { status: "citizen", summary: "Enter on your Comorian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Arrive on an ordinary visa, then convert it in the Comoros into a one-year visa with your employment contract (or investment project)." : "Study needs a student visa. We couldn't find an official Comorian page on it, so ask a Comoros embassy.",
        auth: { name: p === "work" ? "One-year visa (converted on site)" : "Student visa", fee: p === "work" ? "€240 (France MFA)" : "Set by the Comoros authorities", time: "Varies", url: "https://www.diplomatie.gouv.fr/fr/information-par-pays/comores/conseils-aux-voyageurs-voyages-d-affaires" },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract or investment project" : "Admission letter", ""), common.funds()]
      };
      if (p === "transit") return {
        status: "check",
        summary: "The UK says you need a visa even to travel through the Comoros, but we couldn't find official airside transit rules. Ask your airline.",
        checklist: [common.passport(passport), common.ticket()],
        links: [["Entry requirements (UK FCDO)", KM_UK]]
      };
      if (KM_VOA.has(nat)) return {
        status: "voa", stay: "Up to 45 days (France says one month), extendable",
        auth: { name: "Visa on arrival", fee: "€30 (15,000 KMF)", time: "At the airport or port of entry", url: KM_UK },
        summary: "Get your visa when you arrive in the Comoros. Pay €30 in cash.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Cash for the visa", "€30 (15,000 KMF), payable in euros."), item("About €30 a day", "Immigration may ask for proof of funds of about €30 for each day of your stay.")] }),
        notes: ["There's no official Comoros eVisa. Sites selling one aren't government sites."]
      };
      return {
        status: "check",
        summary: "The Comoros is reported to give visas on arrival (€30) to all nationalities, but no official source confirms it for your passport. Ask a Comoros embassy or your airline before you travel.",
        checklist: [common.passport(passport), common.ticket(), common.stay(), common.funds()],
        links: [["Entry requirements (UK FCDO)", KM_UK]]
      };
    }
  };

  // =====================================================================
  // CONGO (DEMOCRATIC REPUBLIC)
  // Sources (checked 2026-12-01):
  //  https://ambardcke.org/?p=2045 (DRC Embassy, Nairobi, notice effective 10 Nov 2025: Kenyan citizens visa-free)
  //  https://eac.int/press-releases/2871-eac-lauds-the-republic-of-kenya-and-the-united-republic-of-tanzania-for-waiving-visa-requirements-for-citizens-of-the-democratic-republic-of-congo (EAC, 8 Sep 2023)
  //  https://www.eac.int/press-releases/2889-eac-lauds-the-republic-of-uganda-and-the-democratic-republic-of-congo-for-waiving-visa-requirements-for-their-citizens
  //    (EAC, 21 Oct 2023: says both "visa free" and "visa fee waiver" for Ugandans: ambiguous)
  //  https://www.ambadrcusa.org/consular-affairs/passport-visa-tenant-lieu/ (DRC Embassy, Washington: fees, US citizens' 2-year
  //    reciprocity visa US$185, airport transit visa US$45 / US$75)
  //  https://ambardcparis.com/en/visas/ (DRC Embassy, Paris, 31 Aug 2025: 1-6 month visas €85-310, legalised invitation letter)
  //  https://forms.ambardc.london/visa/ (DRC Embassy, London: up to 21 days, needs approval from Kinshasa)
  //  https://acp.cd/nation/rdc-le-gouvernement-engage-la-modernisation-du-systeme-de-delivrance-des-visas/ (ACP, 18 Nov 2026:
  //    eVisa concession cancelled 23 Oct 2026, new tender, no launch date)
  //  https://www.exteriores.gob.es/Embajadas/kinshasa/es/ViajarA/Paginas/Documentaci%C3%B3n-y-tr%C3%A1mites.aspx (Spain: residence visa types)
  //  https://www.gov.uk/foreign-travel-advice/democratic-republic-of-congo/entry-requirements (FCDO, 26 Nov 2026: 6-month passport,
  //    yellow fever, Ebola passenger locator form) ; https://travel.gc.ca/destinations/congo-kinshasa (27 Nov 2026: no visa at entry,
  //    transit visa required) ; https://www.smartraveller.gov.au/destinations/africa/democratic-republic-congo (no visa on arrival)
  // evisa.gouv.cd couldn't be read. Tanzania (April 2025 exemption, official text not found) and Uganda (fee waiver vs visa-free)
  // return "check". congo-evisa.com is NOT an official site. No residence- or visa-based exemption found.
  // =====================================================================
  const CD_FREE = S("KE");
  const CD_CHECK = S("TZ UG");
  const CD_US = "https://www.ambadrcusa.org/consular-affairs/passport-visa-tenant-lieu/";

  const CD = {
    id: "CD", name: "Congo (DR)", flag: "🇨🇩", verified: "2026-12-01",
    links: [
      ["Visas (DRC Embassy, Washington)", CD_US],
      ["Visas (DRC Embassy, Paris)", "https://ambardcparis.com/en/visas/"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/democratic-republic-of-congo/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with 2 blank pages.";
      const yf = item("Yellow fever certificate", "Mandatory for all arrivals.");
      const ebola = "An Ebola outbreak is under way: expect health screening and fill in the passenger locator form on arrival and departure.";
      if (nat === "CD") return { status: "citizen", summary: "Enter on your Congolese (DRC) passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work visa from the Directorate-General of Migration (DGM), requested by your employer, and a foreign worker's card from the national commission for foreign employment (CNEE)." : "Study needs a student residence visa from the Directorate-General of Migration (DGM). Canada notes students first enter on a visa from a DRC embassy.",
        auth: { name: p === "work" ? "Work residence visa + work card" : "Student residence visa", fee: "Set by DGM", time: "Varies", url: "https://www.exteriores.gob.es/Embajadas/kinshasa/es/ViajarA/Paginas/Documentaci%C3%B3n-y-tr%C3%A1mites.aspx" },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract" : "Admission letter", ""), yf],
        warn: [ebola]
      };
      if (CD_FREE.has(nat) && p !== "transit") return {
        status: "free",
        summary: "No visa needed for Kenyan citizens.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        warn: [ebola]
      };
      if (CD_CHECK.has(nat)) return {
        status: "check",
        summary: nat === "TZ" ? "The DRC reportedly exempted Tanzanians from visas in April 2025, but we couldn't find the official text. Ask a DRC embassy." : "The DRC and Uganda agreed in 2023 to waive visas or visa fees for each other's citizens. It's unclear which, so ask a DRC embassy.",
        checklist: [common.passport(passport), yf], links: [["Visas (DRC Embassy, Washington)", CD_US]]
      };
      if (p === "transit") return {
        status: "visa",
        auth: { name: "Transit visa", fee: "US$45 one way / US$75 return (Washington embassy)", time: "Apply before you travel", url: CD_US },
        summary: "Canada says you need a transit visa. We couldn't confirm whether staying airside is allowed without one, so get it before you fly.",
        checklist: [common.passport(passport), common.ticket(), item("Visa for your next country", "If it needs one."), yf]
      };
      return {
        status: "visa", stay: "1 to 6 months, as on your visa",
        auth: { name: nat === "US" ? "Reciprocity visa (2 years, tourism, business or study)" : "DRC visa", fee: nat === "US" ? "US$185" : "Set by the embassy (e.g. €85 for one month via Paris, US$100 via Washington)", time: "Up to about 3 weeks (needs approval from Kinshasa)", url: nat === "US" ? CD_US : "https://ambardcparis.com/en/visas/" },
        summary: "You need a visa before you travel, from the DRC embassy covering where you live. There's no visa on arrival.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Invitation letter", "Legalised by a notary and the DRC Foreign Ministry in Kinshasa (or a hotel booking where accepted)."), yf] }),
        warn: [ebola],
        notes: ["The DRC's online eVisa isn't running yet (tender relaunched in October 2026). Sites like congo-evisa.com aren't official.", "You pay a 'Go Pass' departure fee when you leave."]
      };
    }
  };

  // =====================================================================
  // CONGO (REPUBLIC)
  // Sources (checked 2026-12-01):
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/congo/conseils-aux-voyageurs-entree-sejour (France MFA, 26 Nov 2026:
  //    no visa issued on arrival; 6-month passport; yellow fever)
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/congo/conseils-aux-voyageurs-voyages-d-affaires (26 Nov 2026: about 7
  //    working days / 3 express; DDST-approved invitation; work contract endorsed by labour ministry)
  //  https://ambacongofr.org/site/services?cat=visas (Congo Embassy, Paris: online form, €55 15 days / €110 91 days, express x2)
  //  https://www.beac.int/wp-content/uploads/2016/10/CEMAC_17_octobre_2017.pdf (CEMAC, 31 Oct 2017: free movement in force) and
  //    https://au.int/fr/pressreleases/20171103/communique-du-president-de-la-commission-de-l%E2%80%99union-africaine-sur-la-libre
  //  https://travel.gc.ca/destinations/congo-brazzaville (8 Sep 2026: visa from embassy for your country of residence; transit and
  //    student visas required)
  //  https://www.gov.uk/foreign-travel-advice/congo/entry-requirements (FCDO, 30 Oct 2026)
  //  https://interieur.gouv.cg/e-services (Interior Ministry lists e-Visa / e-TA, not live)
  // Pending: a bill (Council of Ministers, 14 Oct 2026) for visa-free entry for Africans with an ETA from 1 Jan 2027 is not law
  // yet. No residence- or visa-based exemption found. Airside transit couldn't be confirmed, so transit returns "visa" (Canada).
  // =====================================================================
  const CG_CEMAC = S("CM CF TD GA GQ");
  const CG_EMB = "https://ambacongofr.org/site/services?cat=visas";

  const CG = {
    id: "CG", name: "Congo (Republic)", flag: "🇨🇬", verified: "2026-12-01",
    links: [
      ["Visas (Embassy of Congo in Paris)", CG_EMB],
      ["Entry and stay (France MFA)", "https://www.diplomatie.gouv.fr/fr/information-par-pays/congo/conseils-aux-voyageurs-entree-sejour"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your trip, with a blank page.";
      const yf = item("Yellow fever certificate", "Mandatory. Get vaccinated at least 10 days before you travel.");
      if (nat === "CG") return { status: "citizen", summary: "Enter on your Congolese passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: CG_CEMAC.has(nat) ? "As a CEMAC national you don't need a visa to enter, but ask a Congo embassy what permit you need to work or study." : p === "work" ? "Work needs a visa from a Congo embassy, with a work contract endorsed by the labour ministry. Then renew your stay in Congo." : "Study needs a student visa from a Congo embassy.",
        auth: { name: p === "work" ? "Visa with endorsed work contract" : "Student visa", fee: "Set by the embassy", time: "About 7 working days", url: CG_EMB },
        checklist: [common.passport(passport), item(p === "work" ? "Work contract endorsed by the labour ministry" : "Admission letter", ""), yf]
      };
      if (CG_CEMAC.has(nat) && p !== "transit") return {
        status: "free",
        summary: "No visa needed: CEMAC citizens move freely between member states.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (p === "transit") return {
        status: "visa",
        auth: { name: "Transit visa", fee: "Set by the embassy", time: "About 7 working days", url: CG_EMB },
        summary: "Canada says you need a transit visa. We couldn't confirm a visa-free airside transit, so get one before you fly.",
        checklist: [common.passport(passport), common.ticket(), yf]
      };
      return {
        status: "visa", stay: "As on your visa (15 or 91 days via Paris)",
        auth: { name: "Congo visa", fee: "e.g. €55 (15 days) or €110 (91 days) via Paris; express costs double", time: "About 7 working days (3 express)", url: CG_EMB },
        summary: "You need a visa before you travel, from the Congo embassy covering where you live. There's no visa on arrival.",
        checklist: visitorChecklist({ purpose: p, passport, insurance: "Repatriation insurance is required.", extra: [item("Invitation or hotel booking", "Invitations need approval from the DDST in Congo; a paid hotel booking also works."), yf] }),
        notes: [
          "Congo's online e-Visa isn't live yet.",
          ...(["DZ","AO","BJ","BW","BF","BI","CV","KM","CD","CI","DJ","EG","ER","SZ","ET","GM","GH","GN","GW","KE","LS","LR","LY","MG","MW","ML","MR","MU","MA","MZ","NA","NE","NG","RW","ST","SN","SC","SL","SO","ZA","SS","SD","TZ","TG","TN","UG","ZM","ZW"].includes(nat) ? ["Congo plans visa-free entry (with an online authorisation) for all Africans from 1 January 2027, if Parliament passes the law."] : [])
        ]
      };
    }
  };

  // =====================================================================
  // CÔTE D'IVOIRE
  // Sources (checked 2026-12-01):
  //  https://snedai.com/e-visa/ (official e-Visa portal, "the only site officially recognised and approved by the State")
  //  https://snedai.com/faq-visa-biometrique/ (€73 incl. commission, 3-month multiple-entry visa, ~48 working hours, residence card holders exempt)
  //  https://sftp.225invest.ci/CEPICI/EDBI/DOCUMENTS/Informations_essentielles_Visa_02102018.pdf (CEPICI, Government investment
  //    centre, about 2018: visa-exempt list, 3-day transit visa) ; https://ecowas.int/wp-content/uploads/2024/08/PROTOCOL-RELATING-TO-FREE-MOVEMENT-OF-PERSONS.pdf (90 days)
  //  https://www.mfa.gov.sg/Countries-Regions/C/Cote-d-Ivoire/Travel-Page (Singapore MFA, 1 Dec 2026: 90 days visa-free)
  //  https://www.gov.uk/foreign-travel-advice/cote-d-ivoire/entry-requirements (FCDO, 9 Nov 2026: eVisa via snedai, 6-month passport,
  //    yellow fever, health declaration on destinationci.com if arriving from or via Africa)
  //  https://www.travel.gc.ca/destinations/cote-d-ivoire-ivory-coast (2 Nov 2026) ; https://exteriores.gob.es/Embajadas/abidjan/es/ViajarA/Paginas/Trabajar.aspx (work visa, AGEPE)
  // The newest official exempt list is from about 2018. Burkina Faso, Mali and Niger (left ECOWAS in January 2025) return "check".
  // Transit for non-exempt nationalities returns "check". No exemption based on other countries' visas or residence was found.
  // =====================================================================
  const CI_FREE = S("BJ CV GM GH GN GW LR NG SN SL TG CF CG MA MR SC SG TD TN PH");
  const CI_CHECK = S("BF ML NE");
  const CI_EV = "https://snedai.com/e-visa/";

  const CI = {
    id: "CI", name: "Côte d'Ivoire", flag: "🇨🇮", verified: "2026-12-01",
    links: [
      ["Côte d'Ivoire e-Visa (official, SNEDAI)", CI_EV],
      ["e-Visa FAQ (SNEDAI)", "https://snedai.com/faq-visa-biometrique/"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/cote-d-ivoire/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with a blank page.";
      const yf = item("Yellow fever certificate", "Mandatory for all travellers.");
      const health = item("Health declaration", "If you arrive from or via another African country, fill it in at destinationci.com and show the QR code.", "https://www.destinationci.com");
      if (nat === "CI") return { status: "citizen", summary: "Enter on your Ivorian passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work-contract visa approved by AGEPE (the employment agency), then a residence card from ONECI." : "Study needs a long-stay visa and then a residence card. Ask a Côte d'Ivoire embassy for the documents.",
        auth: { name: p === "work" ? "Work-contract visa + residence card" : "Long-stay visa + residence card", fee: "Set by AGEPE / ONECI", time: "Varies", url: p === "work" ? "https://exteriores.gob.es/Embajadas/abidjan/es/ViajarA/Paginas/Trabajar.aspx" : CI_EV },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract" : "Admission letter", ""), yf],
        ...(CI_FREE.has(nat) ? { notes: ["You can visit without a visa, but you still need the right permit to work or study."] } : {})
      };
      if (CI_CHECK.has(nat)) return {
        status: "check",
        summary: "Your country left ECOWAS in January 2025. We couldn't confirm whether its citizens still enter Côte d'Ivoire without a visa. Ask a Côte d'Ivoire embassy.",
        checklist: [common.passport(passport), yf], links: [["Côte d'Ivoire e-Visa (SNEDAI)", CI_EV]]
      };
      if (CI_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf, health] })
      };
      if (p === "transit") return {
        status: "check",
        summary: "Côte d'Ivoire issues transit visas for up to 3 days, but we couldn't confirm whether airside transit needs one. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf],
        links: [["Côte d'Ivoire e-Visa (SNEDAI)", CI_EV]]
      };
      return {
        status: "evisa", stay: "Visa valid 3 months, multiple entry",
        auth: { name: "Côte d'Ivoire e-Visa (biometric visa)", fee: "€73 (non-refundable)", time: "Usually within 48 working hours (apply 10 working days ahead)", url: CI_EV },
        summary: "Apply online first. Your visa is printed at Abidjan airport after fingerprints, using your approval letter.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("e-Visa approval letter and payment receipt", "Show both at the airport.", CI_EV), item("Invitation letter or hotel booking", ""), yf, health] }),
        notes: ["Only use snedai.com. It's the only state-approved e-Visa site.", "Children under 12 don't give fingerprints but must come to the counter."]
      };
    }
  };

  // =====================================================================
  // DJIBOUTI
  // Sources (checked 2026-12-01):
  //  https://www.evisa.gouv.dj/ (official eVisa portal: confirmed by FCDO, Canada, Germany, France; the portal itself couldn't be read)
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/djibouti/conseils-aux-voyageurs-entree-sejour (France MFA, 15 Sep 2026:
  //    eVisa transit / short stay; one-month visa on arrival at the airline's and immigration's discretion; residence card holders
  //    exempt; temporary residence card for stays over 3 months; overstay fines)
  //  https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/djibouti/ (France MFA, undated: fees
  //    US$12 transit, US$23 short stay, US$180 long stay)
  //  https://www.gov.uk/foreign-travel-advice/djibouti/entry-requirements (FCDO, 12 Nov 2026: eVisa or tourist VOA paid in US$ cash,
  //    onward travel, 6-month passport, yellow fever)
  //  https://www.auswaertiges-amt.de/de/service/laender/dschibuti-node/dschibutisicherheit-212168 (German MFA, 1 Dec 2026)
  //  https://travel.gc.ca/destinations/djibouti (14 Oct 2026) ; travel.state.gov Djibouti page (2 blank pages)
  // No visa-free nationality confirmed officially: Singapore and Kenya (reported) return "check". Visa on arrival fee and eVisa
  // processing time aren't on an official page. Airside transit without a visa couldn't be confirmed.
  // =====================================================================
  const DJ_CHECK = S("SG KE");
  const DJ_EV = "https://www.evisa.gouv.dj/";

  const DJ = {
    id: "DJ", name: "Djibouti", flag: "🇩🇯", verified: "2026-12-01",
    links: [
      ["Djibouti eVisa (official)", DJ_EV],
      ["Entry and stay (France MFA)", "https://www.diplomatie.gouv.fr/fr/information-par-pays/djibouti/conseils-aux-voyageurs-entree-sejour"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/djibouti/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with 2 blank pages.";
      const yf = item("Yellow fever certificate", "Only if you arrive from a country with yellow fever risk.");
      if (nat === "DJ") return { status: "citizen", summary: "Enter on your Djiboutian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "Stays over 3 months need a temporary residence card (up to one year) from the Djibouti authorities. Arrive on a long-stay visa (eVisa).",
        auth: { name: "Long-stay visa + temporary residence card", fee: "US$180 long-stay visa (France MFA)", time: "Varies", url: DJ_EV },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract" : "Admission letter", ""), yf]
      };
      if (DJ_CHECK.has(nat)) return {
        status: "check",
        summary: "Your nationality is reported to be visa-free, but we couldn't confirm it on an official page. Ask a Djibouti embassy, or apply for an eVisa to be safe.",
        checklist: [common.passport(passport), yf], links: [["Djibouti eVisa (official)", DJ_EV]]
      };
      if (p === "transit") return {
        status: "evisa",
        auth: { name: "Transit eVisa", fee: "US$12 (France MFA)", time: "Apply before you travel", url: DJ_EV },
        summary: "If you leave the airport you need a transit eVisa. We couldn't confirm whether staying airside needs one: ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf]
      };
      return {
        status: "evisa", stay: "Up to 90 days (short-stay eVisa)",
        auth: { name: "Short-stay eVisa", fee: "US$23 (France MFA)", time: "Apply before you travel", url: DJ_EV },
        summary: "Apply online for an eVisa before you travel. A visa on arrival may be possible, but it's at the airline's and immigration's discretion.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [yf] }),
        notes: ["Use only evisa.gouv.dj. Other 'Djibouti eVisa' sites aren't official.", "If you hold a valid Djibouti residence card, you don't need a visa.", "Overstaying is fined 40,000 FDJ (more after 90 days)."]
      };
    }
  };

  // =====================================================================
  // DOMINICA
  // Sources (checked 2026-12-01):
  //  https://www.dominica.gov.dm/services/passports-and-travel-documents-non-nationals/do-i-need-a-visa-to-enter-into-dominica
  //    (Government of Dominica: Commonwealth, CARICOM and listed countries exempt)
  //  https://printery.dominica.gov.dm/ProductDocuments/DownloadPreview/3726 (Aliens (Visa Exemption) Regulations 2019, SRO 37/2019:
  //    listed countries exempt for 6 months. Where gov.dm says 3 months for some, we follow the regulation)
  //  http://www.dominica.gov.dm/laws/2015/Aliens%20(Visa%20Exemption)%20Regulations,%202015.pdf (2015 regs: 21-day tourist/transit
  //    exemption and US/UK/Schengen/Canada visa exemption; replaced in 2019, so whether they still apply is unconfirmed)
  //  https://discoverdominica.com/en/visa-and-entry-requirements (Discover Dominica Authority: Dominican Republic and Haiti need a visa)
  //  https://dominica.gov.dm/services/passports-and-travel-documents-non-nationals/how-do-i-apply-for-a-visitor-s-visa (24 Aug 2023: paper
  //    application to the Ministry of National Security, $200 fee at the Treasury)
  //  https://www.dominica.gov.dm/services/residency/how-do-i-apply-for-a-residence-permit (EC$800, EC$250 CARICOM)
  //  https://dominica.gov.dm/notices/online-immigration-and-customs-declaration-card-website-notice (online ED card, 2 Jan 2025)
  //  https://www.foreign.gov.bb/public-diplomacy/history-is-made-free-movement-between-barbados-belize-dominica-st-vincent-the-grenadines/
  //    (Barbados MFA, 21 Oct 2025: full free movement BB, BZ, DM, VC from 1 Oct 2025)
  //  https://www.gov.uk/foreign-travel-advice/dominica/entry-requirements (FCDO, 10 Dec 2025: 6-month passport, departure tax)
  // Haiti returns "check" (CARICOM member, but listed as visa-required). Nationalities not on any exempt list return "check"
  // (the 21-day and US/UK/Schengen/Canada visa exemptions may have lapsed). SRO 2/2026 amendment couldn't be read.
  // =====================================================================
  const DM_COMMONWEALTH = S("AG AU BS BD BB BZ BW BN CM CA CY FJ GA GM GH GD GY IN JM KE KI LS MW MY MV MT MU MZ NA NR NZ NG PK PG RW KN LC VC WS SC SL SG SB ZA LK SZ TZ TG TO TT TV UG GB VU ZM");
  const DM_CARICOM = S("AG BS BB BZ GD GY JM KN LC VC SR TT");
  const DM_SRO = S("AR AT BE BG CR HR CY CZ DK EE FI FR DE GR HU IS IE IL IT JP LV LI LT LU MT MX NL NO CN PL PT RO SK SI KR ES SR SE CH GB US VE");
  const DM_FULL = S("BB BZ VC");
  const DM_VISA = "https://dominica.gov.dm/services/passports-and-travel-documents-non-nationals/how-do-i-apply-for-a-visitor-s-visa";
  const DM_LIST = "https://www.dominica.gov.dm/services/passports-and-travel-documents-non-nationals/do-i-need-a-visa-to-enter-into-dominica";
  const DM_ED = "https://edcard.dominica.gov.dm";

  const DM = {
    id: "DM", name: "Dominica", flag: "🇩🇲", verified: "2026-12-01",
    links: [
      ["Do I need a visa? (Government of Dominica)", DM_LIST],
      ["Apply for a visitor's visa (Government of Dominica)", DM_VISA],
      ["Online ED card (official)", DM_ED]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from arrival.";
      const ed = item("Immigration and customs (ED) card", "Free, online.", DM_ED);
      const yf = item("Yellow fever certificate", "Only if you arrive from a country with yellow fever risk.");
      if (nat === "DM") return { status: "citizen", summary: "Enter on your Dominican (Dominica) passport." };
      if (DM_FULL.has(nat)) return {
        status: "free", stay: "Indefinite",
        summary: "Full free movement between Barbados, Belize, Dominica and St Vincent since 1 October 2025: you get an indefinite-stay stamp.",
        checklist: lightChecklist({ purpose: p, passport: "Valid passport.", extra: [ed] })
      };
      const exempt = DM_COMMONWEALTH.has(nat) || DM_CARICOM.has(nat) || DM_SRO.has(nat);
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work permit from the Ministry of National Security (with job adverts and an employer letter), and longer stays a residence permit." : "Long study needs a residence permit. Ask the Immigration Department which permit fits your course.",
        auth: { name: p === "work" ? "Work permit + residence permit" : "Residence permit", fee: DM_CARICOM.has(nat) ? "EC$250 (CARICOM)" : "EC$800", time: "Varies", url: "https://www.dominica.gov.dm/services/residency/how-do-i-apply-for-a-residence-permit" },
        checklist: [common.passport(passport), item(p === "work" ? "Employer letter and job adverts" : "Admission letter", ""), item("Medical certificate", "Including HIV test and chest X-ray."), item("Police record", ""), common.funds()],
        ...(!exempt && nat !== "HT" ? { notes: ["You may need a visitor's visa to enter first."] } : {})
      };
      if (nat === "DO") return {
        status: "visa",
        auth: { name: "Visitor's visa", fee: "$200, paid at the Treasury", time: "Not published", url: DM_VISA },
        summary: "Dominican Republic citizens need a visa before they travel. Apply on paper to the Ministry of National Security in Roseau.",
        checklist: visitorChecklist({ purpose: p, passport, photoSpec: "2 passport photos.", form: item("Visa application form", "", "https://www.nationalsecurity.gov.dm/forms/4-visas"), extra: [item("Medical certificate", ""), item("Invitation letter", "Notarised."), ed] })
      };
      if (nat === "HT") return {
        status: "check",
        summary: "Haiti is in CARICOM, but Dominica's tourism authority lists Haitians as needing a visa. Ask Dominica's Immigration Department before you travel.",
        checklist: [common.passport(passport), ed], links: [["Apply for a visitor's visa", DM_VISA]]
      };
      if (exempt) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 6 months" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [ed, yf] }),
        notes: ["You pay a departure tax (XCD 86 / US$33), usually included in your ticket."]
      };
      return {
        status: "check",
        summary: "Your nationality isn't on Dominica's visa-exempt list. Older rules let tourists stay up to 21 days, and holders of US, UK, Canada or Schengen visas up to 6 months, but we couldn't confirm these still apply. Ask Dominica's Immigration Department.",
        checklist: [common.passport(passport), common.ticket(), ed],
        links: [["Do I need a visa? (Government of Dominica)", DM_LIST], ["Apply for a visitor's visa", DM_VISA]]
      };
    }
  };

  // =====================================================================
  // ECUADOR
  // Sources (checked 2026-12-01):
  //  https://www.gob.ec/mremh/tramites/concesion-visa-visitante-temporal-turista-90-dias (Foreign Ministry, 31 Dec 2024: the 45
  //    nationalities that need a tourist visa; online only; USD 50 + 30; 6-month passport, criminal record, funds, itinerary)
  //  https://www.gob.ec/sites/default/files/sign/procedure-17317-20260909141414-20312742-signed.pdf (transit visa for the same 45,
  //    from 1 Sep 2025: up to 30 days, USD 50 + 30, apply 20 days ahead)
  //  https://www.gob.ec/mdi/tramites/emision-prorroga-autorizacion-permanencia-territorio-extranjeros (Interior Ministry, 31 Oct 2025:
  //    90 days a year, one extension; South Americans 180 days)
  //  https://www.gob.ec/mdi/tramites/registro-ingreso-al-pais-personas-extranjeras-turistas (9 Jun 2025: South Americans with ID card)
  //  https://www.gob.ec/mremh/tramites/concesion-visa-residencia-temporal-estudiante ; .../concesion-visa-residencia-temporal-trabajo-actividades-laborales-relacion-dependencia
  //  https://serviciosdigitales.cancilleria.gob.ec/ (official e-VISAS portal)
  //  https://www.gov.uk/foreign-travel-advice/ecuador/entry-requirements (FCDO, 26 Nov 2026: Galápagos insurance and transit card)
  //  https://travel.gc.ca/destinations/ecuador (9 Nov 2026: health insurance no longer required for mainland)
  //  https://www.salud.gob.ec/el-ministerio-de-salud-publica-de-ecuador-modifica-la-obligatoriedad-del-carne-de-vacunacion-contra-fiebre-amarilla/ (28 Aug 2025)
  // No exemption based on other countries' visas or residence was found. eVisa processing time isn't published.
  // =====================================================================
  const EC_VISA = S("AF AL AO BD CM TD CI CU EG ER ET PH GM GH GN GW HT IN IQ IR KE KG LY ML MR MM NP NG PK CG CD CN KP SN SL SY SO LK SD SS TJ UZ VE VN YE");
  const EC_SOUTH = S("AR BO BR CL CO GY PY PE SR UY VE");
  const EC_ID = S("AR BO BR CL CO PE PY UY");
  const EC_EV = "https://serviciosdigitales.cancilleria.gob.ec/";

  const EC = {
    id: "EC", name: "Ecuador", flag: "🇪🇨", verified: "2026-12-01",
    links: [
      ["Tourist visa and who needs it (gob.ec)", "https://www.gob.ec/mremh/tramites/concesion-visa-visitante-temporal-turista-90-dias"],
      ["e-VISAS portal (Foreign Ministry)", EC_EV],
      ["Extending your stay (Interior Ministry)", "https://www.gob.ec/mdi/tramites/emision-prorroga-autorizacion-permanencia-territorio-extranjeros"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const galap = "Going to the Galápagos? You need health insurance, a Transit Control Card, a hotel booking or invitation, and a return ticket (max 60 days).";
      if (nat === "EC") return { status: "citizen", summary: "Enter on your Ecuadorian passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a temporary residence visa for work, applied for online, with a contract registered with the labour ministry." : "Study needs a temporary student residence visa (up to 2 years), applied for online with your enrolment certificate.",
        auth: { name: p === "work" ? "Temporary residence visa (work)" : "Temporary residence visa (student)", fee: p === "work" ? "USD 50 + 270" : "USD 50 + 80", time: "Not published", url: p === "work" ? "https://www.gob.ec/mremh/tramites/concesion-visa-residencia-temporal-trabajo-actividades-laborales-relacion-dependencia" : "https://www.gob.ec/mremh/tramites/concesion-visa-residencia-temporal-estudiante" },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract registered with the labour ministry" : "Enrolment certificate", ""), item("Criminal record certificate", "From your home country, if over 18."), common.funds()]
      };
      if (EC_VISA.has(nat)) {
        if (p === "transit") return {
          status: "evisa", stay: "Up to 30 days",
          auth: { name: "Transit visa (visitante temporal de transeúnte)", fee: "USD 50 + 30", time: "Apply at least 20 days ahead", url: EC_EV },
          summary: "Since 1 September 2025 your nationality needs a transit visa, applied for online. We couldn't confirm an airside exemption.",
          checklist: [common.passport(passport), common.ticket(), item("Proof of funds", "At least one basic monthly wage (SBU).")]
        };
        return {
          status: "evisa", stay: "Up to 90 days",
          auth: { name: "Tourist visa (visitante temporal turista)", fee: "USD 50 application + USD 30 visa", time: "Not published", url: EC_EV },
          summary: "You need a tourist visa before you travel, applied for online from outside Ecuador.",
          checklist: visitorChecklist({ purpose: p, passport, extra: [item("Criminal record certificate", "If you're over 18.")] }),
          notes: [galap]
        };
      }
      const south = EC_SOUTH.has(nat);
      return {
        status: "free", ...(p === "transit" ? {} : { stay: south ? "Up to 180 days" : "90 days in any 12 months (one extension possible)" }),
        summary: "No visa needed." + (EC_ID.has(nat) ? " You can enter with your national ID card." : ""),
        checklist: lightChecklist({ purpose: p, passport }),
        notes: [galap, ...(south ? [] : ["Extend once by up to 90 days at the Interior Ministry before your first 90 days end."])]
      };
    }
  };

  // =====================================================================
  // EL SALVADOR
  // Sources (checked 2026-12-01):
  //  https://www.gov.uk/foreign-travel-advice/el-salvador/entry-requirements (FCDO, 25 Nov 2026: UK no visa, up to 180 days,
  //    6-month passport, CA-4 90 days combined)
  //  https://travel.gc.ca/destinations/el-salvador (2 Nov 2026: Canada no visa for tourism, business or study up to 180 days)
  //  https://www.transparencia.gob.sv/institutions/dgme/services/9721.pdf (DGME: CA-4 nationals enter with ID, free, up to 180 days)
  //  https://www.migracion.gob.sv/servicios/listado-visa/ (DGME visa list: links to a Drive PDF we couldn't open)
  //  https://www.migracion.gob.sv/servicios/residencias-temporales/ (temporary residence: work F3, study F10)
  //  https://www.migracion.gob.sv/wp-content/uploads/2022/04/F.47-VISA-MULTIPLE-DE-NO-RESIDENTE.pdf (multiple-entry visa US$50)
  // rree.gob.sv, cepa.gob.sv and travel.state.gov couldn't be read. Only UK, Canadian and CA-4 citizens are confirmed; every other
  // nationality (including the US) returns "check". The US$1,130 airport fee for Indian and many African nationals, and the
  // US/Canada/Schengen visa exemption, couldn't be confirmed officially.
  // =====================================================================
  const SV_CA4 = S("GT HN NI");
  const SV_FREE = S("GB CA");
  const SV_LIST = "https://www.migracion.gob.sv/servicios/listado-visa/";

  const SV = {
    id: "SV", name: "El Salvador", flag: "🇸🇻", verified: "2026-12-01",
    links: [
      ["Countries that need a visa (DGME)", SV_LIST],
      ["Visas and extensions (DGME)", "https://www.migracion.gob.sv/servicios/visas-prorrogas/"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/el-salvador/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from arrival.";
      const yf = item("Yellow fever certificate", "Only if you arrive from, or transited through, a country with yellow fever risk.");
      const ca4 = "El Salvador, Guatemala, Honduras and Nicaragua share one 90-day limit (CA-4). It doesn't restart when you cross a border.";
      if (nat === "SV") return { status: "citizen", summary: "Enter on your Salvadoran passport or ID card." };
      if (SV_CA4.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 180 days" }),
        summary: "No visa needed. CA-4 citizens can enter with their national ID card by land or sea.",
        checklist: lightChecklist({ purpose: p, passport: "Passport or national ID card." }),
        ...(p === "work" || p === "study" ? { notes: ["To live, work or study long-term you still need temporary residence from DGME."] } : {})
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs temporary residence with permission to work (form F3) from the Directorate-General of Migration (DGME)." : "Study needs temporary residence for studies (form F10) from DGME." + (nat === "CA" ? " Canadians can study up to 180 days without a visa." : ""),
        auth: { name: p === "work" ? "Temporary residence with work authorisation" : "Temporary residence for studies", fee: "Set by DGME", time: "Varies", url: "https://www.migracion.gob.sv/servicios/residencias-temporales/" },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract" : "Enrolment letter", ""), item("Criminal record certificate", "")]
      };
      if (SV_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 180 days" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        notes: [ca4]
      };
      return {
        status: "check",
        summary: "We couldn't read El Salvador's official list of nationalities that need a visa. Check the DGME list or ask a Salvadoran consulate before you travel.",
        checklist: [common.passport(passport), common.ticket(), yf],
        links: [["Countries that need a visa (DGME)", SV_LIST]],
        notes: [ca4]
      };
    }
  };

  // =====================================================================
  // EQUATORIAL GUINEA
  // Sources (checked 2026-12-01):
  //  https://equatorialguinea-evisa.com/ (eVisa portal run by VFS Global for the Ministry of Foreign Affairs since 1 Jul 2023;
  //    endorsed by FCDO and Spain) ; https://equatorialguinea-evisa.com/tourist-visa.html (US$50 + US$25 service, 24-72 hours)
  //  https://www.gov.uk/foreign-travel-advice/equatorial-guinea/entry-requirements (FCDO, 8 Jan 2026: eVisa, residence permit holders
  //    exempt, 6-month passport, yellow fever)
  //  https://www.exteriores.gob.es/Embajadas/malabo/es/ViajarA/Paginas/Recomendaciones-de-viaje.aspx (Spain MFA, 19 Jun 2026: eVisa,
  //    residence and work permits mandatory, Decree 49/2019 visa types)
  //  https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/guinee-equatoriale/ (France: no visa on arrival)
  //  https://www.osac.gov/Country/EquatorialGuinea/Content/Detail/Report/4b73afa7-da00-49a6-8319-21520fced689 (OSAC: US visa-free
  //    entry suspended 24 Apr 2023)
  //  https://www.beac.int/wp-content/uploads/2016/10/CEMAC_17_octobre_2017.pdf (CEMAC free movement)
  // Transit rules couldn't be found ("check"). China and India exemptions cover official passports only. Spain quotes €105 for a
  // short stay; we show the portal's fee.
  // =====================================================================
  const GQ_CEMAC = S("CM CF TD CG GA");
  const GQ_EV = "https://equatorialguinea-evisa.com/";

  const GQ = {
    id: "GQ", name: "Equatorial Guinea", flag: "🇬🇶", verified: "2026-12-01",
    links: [
      ["Equatorial Guinea eVisa (official, run by VFS Global)", GQ_EV],
      ["Travel advice (Spanish Embassy in Malabo)", "https://www.exteriores.gob.es/Embajadas/malabo/es/ViajarA/Paginas/Recomendaciones-de-viaje.aspx"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/equatorial-guinea/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from entry, with a blank page.";
      const yf = item("Yellow fever certificate", "Required.");
      if (nat === "GQ") return { status: "citizen", summary: "Enter on your Equatoguinean passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "Stays over 90 days need a residence permit, and work needs a work permit too. Ask an Equatorial Guinea embassy how to apply.",
        auth: { name: "Residence permit (+ work permit)", fee: "Set by the Ministry of National Security", time: "Varies", url: "https://www.exteriores.gob.es/Embajadas/malabo/es/ViajarA/Paginas/Recomendaciones-de-viaje.aspx" },
        checklist: [common.passport(passport), item(p === "work" ? "Employment contract" : "Admission letter", ""), yf],
        ...(GQ_CEMAC.has(nat) ? { notes: ["As a CEMAC national you don't need a visa to enter."] } : {})
      };
      if (GQ_CEMAC.has(nat) && p !== "transit") return {
        status: "free",
        summary: "No visa needed: CEMAC citizens move freely between member states.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        notes: ["Land borders can be strictly controlled. Carry your passport and yellow fever certificate."]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find Equatorial Guinea's transit rules on an official page. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf],
        links: [["Equatorial Guinea eVisa", GQ_EV]]
      };
      return {
        status: "evisa", stay: "Up to 90 days",
        auth: { name: p === "business" ? "Business eVisa" : "Tourist eVisa", fee: "US$50 + US$25 service fee (non-refundable)", time: "24 to 72 hours", url: GQ_EV },
        summary: "Apply online for an eVisa before you travel. It's valid only for arrival by air at Malabo, where it's stamped in your passport.",
        checklist: visitorChecklist({ purpose: p, passport, insurance: "Travel insurance is required for the eVisa.", extra: [item("Bank statements", "Last 90 days."), yf] }),
        notes: ["There's no visa on arrival.", "If you hold an Equatorial Guinea residence permit, you don't need a visa.", ...(nat === "US" ? ["US citizens' visa-free entry was suspended in April 2023."] : [])]
      };
    }
  };

  // =====================================================================
  // ERITREA
  // Sources (checked 2026-12-01):
  //  https://us.embassyeritrea.org/visa/ and https://us.embassyeritrea.org/?p=3560 (Embassy of Eritrea, Washington, 19 Apr 2025:
  //    online CAPS form + mailed passport; tourist US$50, transit US$30, student US$50, employment US$100, business US$100-300,
  //    plus US$13 photo and US$10 service fee; at least 15 business days; visa valid 3 months, stay usually 1 month)
  //  https://home.eritreaembassy.ch/our-services/visa-and-travel-services (Embassy in Switzerland: ~10 working days, 3 blank pages)
  //  https://eritreaembindia.com/visa/ (Embassy in India: business and employment visas need Immigration approval)
  //  https://president.go.ke/?p=5160 (Kenya Presidency, 9 Feb 2023: Kenya and Eritrea scrap visas for each other's citizens)
  //  https://travel.gc.ca/destinations/eritrea (14 Oct 2026: all visas before travel, transit visa required, travel permits)
  //  https://www.gov.uk/foreign-travel-advice/eritrea/entry-requirements (FCDO, 26 Nov 2026: 6-month passport, 2 blank pages, exit visa)
  // Uganda (reported visa-free) returns "check". Visa on arrival via a sponsor and airside transit couldn't be confirmed officially.
  // =====================================================================
  const ER_FREE = S("KE");
  const ER_EMB = "https://us.embassyeritrea.org/visa/";

  const ER = {
    id: "ER", name: "Eritrea", flag: "🇪🇷", verified: "2026-12-01",
    links: [
      ["Visa information (Embassy of Eritrea, Washington)", ER_EMB],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/eritrea/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from arrival, with 2 blank pages next to each other.";
      const permit = "Travelling more than 25 km outside Asmara needs a travel permit (for tourists, from the Ministry of Tourism).";
      const yf = item("Yellow fever certificate", "If you arrive from a country with yellow fever risk.");
      if (nat === "ER") return { status: "citizen", summary: "Enter on your Eritrean passport or national ID card.", warn: ["If you hold another nationality and entered on Eritrean documents, you'll need an exit visa to leave."] };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs an employment visa, which first needs approval from Eritrea's Department of Immigration, started by your employer in Eritrea." : "Study needs a student visa from an Eritrean embassy, with a letter from your school.",
        auth: { name: p === "work" ? "Employment visa" : "Student visa", fee: p === "work" ? "US$100 (Washington embassy)" : "US$50 (Washington embassy)", time: "At least 15 business days", url: ER_EMB },
        checklist: [common.passport(passport), item(p === "work" ? "Letter from your employer in Eritrea" : "Letter from your school", ""), common.photo(), yf],
        warn: [permit]
      };
      if (ER_FREE.has(nat) && p !== "transit") return {
        status: "free",
        summary: "No visa needed for Kenyan citizens, under a 2023 agreement.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        warn: [permit]
      };
      if (nat === "UG") return {
        status: "check",
        summary: "Ugandans are reported to be visa-free, but we couldn't confirm it on an official page. Ask an Eritrean embassy.",
        checklist: [common.passport(passport), yf], links: [["Visa information (Embassy of Eritrea)", ER_EMB]]
      };
      if (p === "transit") return {
        status: "visa",
        auth: { name: "Transit visa", fee: "US$30 (Washington embassy)", time: "At least 15 business days", url: ER_EMB },
        summary: "You need a transit visa before you travel. We couldn't confirm any airside exemption.",
        checklist: [common.passport(passport), common.ticket(), item("Visa for your final destination", "If it needs one."), yf]
      };
      return {
        status: "visa", stay: "Usually up to 1 month (extendable in Asmara)",
        auth: { name: p === "business" ? "Business visa" : "Tourist visa", fee: p === "business" ? "US$100-300 (Washington embassy)" : "US$50 (Washington embassy), plus photo and service fees", time: "At least 15 business days (about 10 in Switzerland)", url: ER_EMB },
        summary: "You need a visa before you travel, from an Eritrean embassy. You'll send your original passport.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [yf] }),
        warn: [permit],
        notes: ["Declare more than US$10,000 on arrival. Change money only at official Himbol offices.", "Your visa is valid for 3 months from issue."]
      };
    }
  };

  // ---------- Batch 11 shared groups ----------
  const ECOWAS = S("BJ CV CI GM GH GN GW LR NG SN SL TG");
  const AES = S("BF ML NE"); // left ECOWAS 29 Jan 2025; ECOWAS asked members to keep free movement "until further notice"
  const AFRICA = S("DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW");
  const studyWork = (p, passport, extra = []) => [common.passport(passport), item(p === "work" ? "Employment contract or job offer" : "Admission letter", ""), ...extra];

  // =====================================================================
  // ESWATINI
  // Sources (checked 2026-12-02):
  //  https://gov.sz/index.php/services-sp-22242747/visa (Government of Eswatini: listed countries need a visa, all others don't;
  //    visa on arrival "to be suspended"; visas cover up to one month; longer stays need a Temporary Residence Permit; 2 blank pages)
  //  https://evisa.gov.sz/Faq and https://evisa.gov.sz/VisaRequirementDocuments (official eVisa pilot: no visa on arrival,
  //    2-5 business days, single entry, used within 90 days, up to 30 days, not extendable; fee "prescribed", not published)
  //  https://gov.sz/index.php/visit-eswatini/81-home-affairs/home-affairs/307-immigration (Permits Section: work permits, student passes)
  //  https://www.eswatini-embassy.eu/?p=3669 (Eswatini Embassy, Brussels, undated: countries not needing a visa)
  //  https://eswatiniembassy.tw/visa-information/ (Eswatini Embassy, Taipei, 17 Feb 2023: Taiwan 90 days visa-free)
  //  https://www.gov.uk/foreign-travel-advice/eswatini/entry-requirements (FCDO, 26 Nov 2026: 30 days, +30 extension, 3-month passport)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Eswatini.html (21 Jan 2025)
  //  https://travel.gc.ca/destinations/eswatini (14 Oct 2026) ; https://www.mfa.gov.sg/countries-regions/e/eswatini/travel-page (2 Dec 2026)
  // The Ministry's own visa / no-visa lists (gov.sz items 314, 315) couldn't be read. Nigeria is on the Brussels list but 2026
  // reports say it needs a visa, so it returns "check". Nationalities on no list return "check". Transit returns "check".
  // =====================================================================
  const SZ_FREE = S("AU BS BB BE BW CA CY DK IE FI GM GH GD GY IS IL IT JM KE LS LI LU MW MY MT NL NZ NO PG PT WS SM SC SL SG SB ZA SE TZ TO TT UG GB US ZM ZW TW");
  const SZ_EV = "https://evisa.gov.sz/";
  const SZ_GOV = "https://gov.sz/index.php/services-sp-22242747/visa";

  const SZ = {
    id: "SZ", name: "Eswatini", flag: "🇸🇿", verified: "2026-12-02",
    links: [
      ["Visas (Government of Eswatini)", SZ_GOV],
      ["Eswatini eVisa (official)", SZ_EV],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/eswatini/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive (the UK says 3 months), with 2 blank pages. Bring 2 more if you also pass through South Africa.";
      const yf = item("Yellow fever certificate", "Only if you arrive from, or transit through, a country with yellow fever risk.");
      if (nat === "SZ") return { status: "citizen", summary: "Enter on your Eswatini passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work permit (a Temporary Residence Permit) from the Permits Section of the Department of Immigration. A committee decides each case." : "Study needs a student pass (a Temporary Residence Permit) from the Department of Immigration, with a letter from your school and support from the Ministry of Education.",
        auth: { name: p === "work" ? "Work permit (Temporary Residence Permit)" : "Student pass (Temporary Residence Permit)", fee: "Set by the Ministry of Home Affairs", time: "Varies (committee decision)", url: "https://gov.sz/index.php/visit-eswatini/81-home-affairs/home-affairs/307-immigration" },
        checklist: studyWork(p, passport, [item("Police clearance and medical certificate", "Listed on the official document checklist.", "https://evisa.gov.sz/VisaRequirementDocuments"), yf])
      };
      if (SZ_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: nat === "TW" ? "Up to 90 days" : "Up to 30 days (extendable at the Ministry of Home Affairs)" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        notes: ["Staying more than 30 days (or 60 with an extension) needs a Temporary Residence Permit.", ...(["US", "GB", "CA", "SG", "TW"].includes(nat) ? [] : ["Based on an older Eswatini embassy list. If in doubt, ask an Eswatini embassy."])]
      };
      return {
        status: "check",
        summary: nat === "NG" ? "An older Eswatini embassy list says Nigerians don't need a visa, but 2026 reports say they do. Ask an Eswatini embassy, or apply for an eVisa to be safe." : "Eswatini publishes a list of countries that need a visa, but we couldn't read it. If you need one, apply online first: there's no visa on arrival.",
        checklist: [common.passport(passport), common.ticket(), common.funds(), yf],
        links: [["Eswatini eVisa (official)", SZ_EV], ["Visas (Government of Eswatini)", SZ_GOV]],
        notes: ["The eVisa takes 2-5 business days and allows up to 30 days. Most travellers arrive through South Africa, so check South Africa's rules too."]
      };
    }
  };

  // =====================================================================
  // ETHIOPIA
  // Sources (checked 2026-12-02):
  //  https://www.evisa.gov.et (official eVisa portal, all nationalities; the portal itself is JavaScript-only and couldn't be read)
  //  https://consular.ethiopianembassy.org/service-details_visa (Ethiopian Embassy, Washington: all foreign nationals need a visa;
  //    US$60 single / US$150 multiple; 1-3 business days; airside transit without passing immigration needs no visa)
  //  https://www.ethioembassy.org.uk/consular-services/visa (Ethiopian Embassy, London: all visitors need visas)
  //  https://www.gov.uk/foreign-travel-advice/ethiopia/entry-requirements (FCDO, 30 Nov 2026: eVisa 30 days; residence permit,
  //    Origin ID 'Yellow Card' and diplomatic ID holders exempt; overstay US$30/day; mpox survey and health declaration)
  //  https://www.auswaertiges-amt.de/de/service/laender/aethiopien-node/aethiopiensicherheit-209504 (German MFA, 2 Dec 2026: visa on
  //    arrival at Bole for tourism, cash US$; eVisa entry only via Bole; US$20 departure fee)
  //  https://travel.gc.ca/destinations/ethiopia ("transit visa required") ; https://eoiaddisababa.gov.in/?p=107 (Jan 2026: India
  //    waiver for diplomatic passports only)
  // The visa-on-arrival country list and the eVisa fees on the portal couldn't be read. Kenya and Djibouti (reported visa-free)
  // return "check". Transit returns "check" (Washington embassy and Canada disagree).
  // =====================================================================
  const ET_CHECK = S("KE DJ");
  const ET_EV = "https://www.evisa.gov.et/";
  const ET_UK = "https://www.gov.uk/foreign-travel-advice/ethiopia/entry-requirements";

  const ET = {
    id: "ET", name: "Ethiopia", flag: "🇪🇹", verified: "2026-12-02",
    links: [
      ["Ethiopia eVisa (official)", ET_EV],
      ["Visas (Ethiopian Embassy, Washington)", "https://consular.ethiopianembassy.org/service-details_visa"],
      ["Entry requirements (UK FCDO)", ET_UK]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Machine-readable, valid at least 6 months, with a blank page.";
      const yf = item("Yellow fever certificate", "If you arrive from a country with yellow fever risk.");
      const resident = "If you hold an Ethiopian residence permit or Ethiopian Origin ID ('Yellow Card'), you don't need a visa.";
      if (nat === "ET") return { status: "citizen", summary: "Enter on your Ethiopian passport. Ethiopia doesn't recognise dual nationality." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work visa and a work permit from the Ministry of Labour and Skills, arranged with your employer. A tourist visa doesn't allow any work, even volunteering." : "Study needs a student visa, applied for through the official eVisa portal, then a residence permit from the Immigration and Citizenship Service.",
        auth: { name: p === "work" ? "Work visa + work permit" : "Student visa + residence permit", fee: "Set by the Ethiopian authorities", time: "Varies", url: ET_EV },
        checklist: studyWork(p, passport, [yf]),
        notes: [resident]
      };
      if (ET_CHECK.has(nat)) return {
        status: "check",
        summary: "Your nationality is reported to be visa-free, but we couldn't confirm it officially. Ask an Ethiopian embassy, or apply for an eVisa to be safe.",
        checklist: [common.passport(passport), yf], links: [["Ethiopia eVisa (official)", ET_EV]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "The Ethiopian embassy in Washington says you don't need a visa if you stay airside, but Canada says a transit visa is required. Ask your airline, or get a transit eVisa if you'll leave the airport.",
        checklist: [common.passport(passport), common.ticket(), yf],
        links: [["Ethiopia eVisa (official)", ET_EV]]
      };
      return {
        status: "evisa", stay: "30 days (90-day eVisa also available)",
        auth: { name: p === "business" ? "Business eVisa" : "Tourist eVisa", fee: "Shown on the portal (the Washington embassy charges US$60 single / US$150 multiple entry)", time: "Apply a few days before you travel", url: ET_EV },
        summary: "Apply online for an eVisa before you travel. You must arrive through Addis Ababa Bole airport.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Printed eVisa approval", "Show it on arrival at Bole.", ET_EV), yf] }),
        notes: [
          "A tourist visa on arrival is also sold at Bole for some nationalities (cash, new US dollar notes), but we couldn't read the official list. The US and UK advise getting an eVisa first.",
          resident,
          "Overstaying costs US$30 a day. A US$20 departure fee applies if it isn't in your ticket.",
          "You may need to fill in a health declaration on arrival."
        ]
      };
    }
  };

  // =====================================================================
  // FIJI
  // Sources (checked 2026-12-02):
  //  https://www.foreignaffairs.gov.fj/?p=37132 (Ministry of Foreign Affairs, visa-exempt list "as of 20.09.23", page modified
  //    18 Nov 2024: 4-month visitor permit, extendable once by 2 months for FJD 93; 6-month passport, return ticket, accommodation,
  //    bank statement, re-entry visa for your country of residence)
  //  https://www.foreignaffairs.gov.fj/?p=38692 (18 Nov 2024: transit within 3 hours with a visa for the next country needs no visa)
  //  https://immigration.gov.fj/visa-application/ (IMMI HUB online visa: FJD 95 single entry, valid 3 months, ~14 working days)
  //  https://www.immigration.gov.fj/work-permits (W-01 to W-08) ; https://www.immigration.gov.fj/student-permit-application (FJD 321)
  //  https://immigration.gov.fj/frequently-asked-questions (business visitor permit 14 or 21 days)
  //  https://www.gov.uk/foreign-travel-advice/fiji/entry-requirements (FCDO, 2 Dec 2026) ; https://www.travel.gc.ca/destinations/fiji (23 Nov 2026)
  //  https://fijihighcommission.au/visa-exempted-countries/ (29 Sep 2025: also lists Taiwan; drops Nigeria, apparently a typo)
  // Taiwan (only on the High Commission list) returns "check". No residence- or visa-based exemption exists.
  // =====================================================================
  const FJ_FREE = S("AG AR AU AT BS BD BB BE BZ BW BR BN BG CA CL CN CO HR CY CU CZ DK EE DE FM FI FR GM GE GH GR GD GY VA HK HU IS IN ID IL IT JM JP KE KI LV LS LI LT LU MO MW MY MV MT MU MX MD MC NR NL NZ NG NO PW PG PY PE PH PL PT IE MH RO RU WS RS SK KN LC VC SC SL SG SI SB ZA KR ES SZ SE CH TZ TH TO TT TN TR TV UG AE UA GB US UY VU VE ZM ZW DM");
  const FJ_HUB = "https://immihub.immigration.gov.fj/FIDPortal/";
  const FJ_LIST = "https://www.foreignaffairs.gov.fj/?p=37132";

  const FJ = {
    id: "FJ", name: "Fiji", flag: "🇫🇯", verified: "2026-12-02",
    links: [
      ["Visa-exempt countries (Fiji MFA)", FJ_LIST],
      ["Visa applications (Fiji Immigration)", "https://immigration.gov.fj/visa-application/"],
      ["IMMI HUB online portal (official)", FJ_HUB]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from the date you travel.";
      const yf = item("Yellow fever certificate", "Only if you arrive from a country with yellow fever risk.");
      const reentry = item("Re-entry visa for where you live", "If you live in a country you're not a citizen of (e.g. an Australian permanent resident's re-entry visa).");
      if (nat === "FJ") return { status: "citizen", summary: "Enter on your Fijian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work permit from the Ministry of Immigration (categories W-01 to W-07), lodged online through IMMI HUB. A security bond may be needed." : "Study needs a Student Permit (1-3 years), applied for online from outside Fiji.",
        auth: { name: p === "work" ? "Work permit" : "Student Permit", fee: p === "work" ? "Depends on category" : "FJD 321", time: "Varies", url: p === "work" ? "https://www.immigration.gov.fj/work-permits" : "https://www.immigration.gov.fj/student-permit-application" },
        checklist: studyWork(p, passport, [yf])
      };
      if (p === "business") return {
        status: "permit", stay: "14 or 21 days (can't be extended)",
        auth: { name: "Business visitor permit (W-08)", fee: "Set by Fiji Immigration", time: "Apply before you travel", url: "https://www.immigration.gov.fj/work-permits" },
        summary: "Business visits need a business visitor permit from Fiji Immigration, even if your nationality is visa-exempt for tourism.",
        checklist: [common.passport(passport), common.business(), common.ticket(), common.stay(), yf]
      };
      if (nat === "TW") return {
        status: "check",
        summary: "Taiwan appears on the Fiji High Commission in Australia's visa-exempt list, but not on the Foreign Ministry's list. Ask a Fiji mission before you travel.",
        checklist: [common.passport(passport), common.ticket()], links: [["Visa-exempt countries (Fiji MFA)", FJ_LIST]]
      };
      if (FJ_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 4 months (extendable once by 2 months)" }),
        summary: "No visa needed. You get a visitor permit on arrival.",
        checklist: lightChecklist({ purpose: p, passport, extra: [reentry, yf] }),
        notes: ["Extend before your permit runs out (FJD 93)."]
      };
      if (p === "transit") return {
        status: "free",
        summary: "No visa needed if you hold a visa for your next country and leave on a connecting flight within 3 hours. Longer layovers need a transit visa.",
        checklist: [common.passport(passport), common.ticket(), item("Visa for your next country", "Required for the 3-hour exemption.")],
        warn: ["Staying more than 3 hours? Apply for a transit visa on IMMI HUB first."]
      };
      return {
        status: "visa", stay: "As on your visa (valid 3 months)",
        auth: { name: "Visitor visa", fee: "FJD 95 single entry (plus card surcharge)", time: "About 14 working days", url: FJ_HUB },
        summary: "You need a visa before you travel. Apply online through IMMI HUB. There's no visa on arrival.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [reentry, yf] })
      };
    }
  };

  // =====================================================================
  // GABON
  // Sources (checked 2026-12-02):
  //  https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/gabon/ (France MFA: e-Visa on
  //    evisa.dgdi.ga, authorisation by email, visa issued at Libreville airport; 45,000 XAF 1-3 months / 120,000 XAF 6 months
  //    + 10,000 XAF, cash on arrival; 72 hours; machine-readable passport)
  //  https://ga.diplomatie.gouv.fr/vivre-venir/gabon (French Embassy, 6 Feb 2026: residence card from DGDI beyond 3 months)
  //  https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Gabon (Spain, 1 Jun 2026:
  //    visa required even for EU citizens; yellow fever from 9 months)
  //  https://www.ga.emb-japan.go.jp/files/000524558.pdf (Japan Embassy: fake e-Visa sites; no agents, no online payment)
  //  https://gabonembassyusa.org/visa-consular/visa (Gabon Embassy, Washington: US$160, 3-5 business days)
  //  https://travel.gc.ca/destinations/gabon (15 Oct 2026: tourist, business and transit visas required)
  //  https://www.gov.uk/foreign-travel-advice/gabon/entry-requirements (FCDO) ; https://cs.mfa.gov.cn/lh/lhqz_149493/list/202607/t20260713_11981384.html
  //    (China MFA: Gabon waiver for diplomatic/service passports only)
  //  https://www.beac.int/wp-content/uploads/2016/10/CEMAC_17_octobre_2017.pdf (CEMAC free movement in force, 2017)
  // dgdi.ga couldn't be read. Mauritius, Morocco and South Africa (reported exempt in 2026 press) return "check".
  // =====================================================================
  const GA_CEMAC = S("CM CF TD CG GQ");
  const GA_CHECK = S("MU MA ZA");
  const GA_EV = "https://evisa.dgdi.ga/";
  const GA_FR = "https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/gabon/";

  const GA = {
    id: "GA", name: "Gabon", flag: "🇬🇦", verified: "2026-12-02",
    links: [
      ["Gabon e-Visa (official, DGDI)", GA_EV],
      ["Gabon travel advice (France MFA)", GA_FR],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/gabon/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Machine-readable, valid at least 6 months after you arrive, with a blank page.";
      const yf = item("Yellow fever certificate", "Mandatory for everyone aged 9 months and over, vaccinated at least 10 days before arrival.");
      if (nat === "GA") return { status: "citizen", summary: "Enter on your Gabonese passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (GA_CEMAC.has(nat) ? "As a CEMAC national you don't need a visa to enter, but " : "") + (p === "work" ? "work needs an employment authorisation and a residence card (carte de séjour) from the DGDI." : "stays over 3 months need a residence card (carte de séjour) from the DGDI. Ask a Gabon embassy which visa to arrive on."),
        auth: { name: p === "work" ? "Employment authorisation + residence card" : "Residence card (carte de séjour)", fee: "Set by the DGDI", time: "Varies", url: "https://ga.diplomatie.gouv.fr/vivre-venir/gabon" },
        checklist: studyWork(p, passport, [yf])
      };
      if (GA_CEMAC.has(nat) && p !== "transit") return {
        status: "free",
        summary: "No visa needed: CEMAC citizens move freely between member states.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (GA_CHECK.has(nat)) return {
        status: "check",
        summary: "Gabon reportedly exempted your nationality from visas in 2026, but we couldn't confirm it on an official page. Ask a Gabon embassy, or apply for an e-Visa to be safe.",
        checklist: [common.passport(passport), yf], links: [["Gabon e-Visa (official, DGDI)", GA_EV]]
      };
      if (p === "transit") return {
        status: "visa",
        auth: { name: "Transit visa", fee: "Set by the embassy", time: "Apply before you travel", url: GA_EV },
        summary: "Canada says you need a transit visa. We couldn't confirm a visa-free airside transit, so get one before you fly.",
        checklist: [common.passport(passport), common.ticket(), yf]
      };
      return {
        status: "evisa", stay: "1-3 months (single entry) or 6 months (multiple entry)",
        auth: { name: "Gabon e-Visa (entry authorisation)", fee: "45,000 XAF (1-3 months) or 120,000 XAF (6 months), plus 10,000 XAF processing, paid in cash on arrival", time: "About 72 hours", url: GA_EV },
        summary: "Apply online first. You get an entry authorisation by email, and the visa is issued at Libreville airport when you arrive.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Printed e-Visa authorisation", "Show it at Libreville Léon-Mba airport.", GA_EV), item("Cash for the visa fee", "In CFA francs (XAF)."), item("Hotel booking or invitation", "May be checked at the airport."), yf] }),
        notes: ["The official e-Visa takes no online payment and uses no agents. Sites charging your card aren't official.", "You can also get a visa from a Gabon embassy (e.g. US$160 in Washington)."]
      };
    }
  };

  // =====================================================================
  // THE GAMBIA
  // Sources (checked 2026-12-02):
  //  https://gid.gov.gm/visa/ and https://gid.gov.gm/entry-requirements/ (Gambia Immigration Department, undated: country groups,
  //    visas at gazetted ports of entry; Mauritania, Mali, Niger, Burkina Faso "enjoy privileges as accorded")
  //  https://gambiaembassy.eu/wp-content/uploads/2019/02/Visa-List.pdf (Gambian Embassy, Brussels, 2019: Annexures A-E)
  //  https://gambiaembassy.eu/faqs/ (90 days visa-free; entry clearance D3,000, at least 7 days' notice, valid 30 days)
  //  https://gid.gov.gm/residential-permit/ (Resident Permit A and B, Alien Card)
  //  https://www.gov.uk/foreign-travel-advice/gambia/entry-requirements (FCDO, 2 Dec 2026: 28-day stamp, extendable; US$20 security fee)
  //  https://travel.state.gov/en/international-travel/travel-advisories/the-gambia.html (29 Jan 2026: US citizens visa on arrival US$100-105)
  //  https://ecowas.int/wp-content/uploads/2024/08/PROTOCOL-RELATING-TO-FREE-MOVEMENT-OF-PERSONS.pdf (90 days)
  // Where the PDF and the GID page disagree (CZ, ID, TN, MA, SZ, BN, DM/DO, the Pacific group), we return "check". Nationalities
  // on no list return "check". No eVisa and no residence- or visa-based exemption. Transit returns "check" for visa nationals.
  // =====================================================================
  const GM_FREE = S("AU BE CA FI DE IS IT LU PL RU SM ES SE NL GB");
  const GM_CLEAR_VISA = S("DZ AO BW BI CM CF TD KM CG CD DJ EG GQ ER ET GA LY MG RW MZ SO ZA SS SD AL BY BA BG HR EE GE LT MK MD RS SK SI UA AF AM AZ BH BD BT KH CN IN IR IQ IL JP JO KZ KW KG LA LB MN MM NP KP OM PK PS QA SA SY TJ TM AE UZ YE BS BO CL CO HT LS");
  const GM_VISA = S("ZM AD AT BR FR LI MT PT CH HU RO GR AR BZ CR CU MX NI PA NZ");
  const GM_CLEAR = S("KE MW MU NA ST SC TZ UG ZW TL MY MV PH SG KR LK TH VN AG BB EC SV GD GY HN JM KN LC VC SR TT UY VE");
  const GM_CHECK = S("CZ ID TN MA SZ BN DM DO FJ KI NR PG WS SB TO TV VU");
  const GM_GID = "https://gid.gov.gm/visa/";
  const GM_FAQ = "https://gambiaembassy.eu/faqs/";

  const GM = {
    id: "GM", name: "Gambia", flag: "🇬🇲", verified: "2026-12-02",
    links: [
      ["Visas (Gambia Immigration Department)", GM_GID],
      ["Visa FAQ (Gambian Embassy, Brussels)", GM_FAQ],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/gambia/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay, with a blank page.";
      const yf = item("Yellow fever certificate", "Only if you arrive from (or spent over 12 hours in transit in) a country with yellow fever risk.");
      const fee = "A US$20 (D1,000) security fee is charged on arrival and departure.";
      if (nat === "GM") return { status: "citizen", summary: "Enter on your Gambian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (ECOWAS.has(nat) || GM_FREE.has(nat) ? "You can visit without a visa, but " : "") + (p === "work" ? "work needs Resident Permit B from the Gambia Immigration Department, plus an Alien Card for non-ECOWAS nationals." : "study needs Resident Permit A from the Gambia Immigration Department, plus an Alien Card for non-ECOWAS nationals."),
        auth: { name: p === "work" ? "Resident Permit B" : "Resident Permit A", fee: ECOWAS.has(nat) ? (p === "work" ? "D3,600" : "D3,100") : (p === "work" ? "D7,700 + D2,500 Alien Card" : "D5,700 + D2,500 Alien Card"), time: "Varies", url: "https://gid.gov.gm/residential-permit/" },
        checklist: studyWork(p, passport, p === "work" ? [item("Payroll tax receipt", "From the Gambia Revenue Authority."), yf] : [yf])
      };
      if (ECOWAS.has(nat) || GM_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: ECOWAS.has(nat) ? "Up to 90 days" : nat === "GB" ? "28 days on arrival, extendable" : "Up to 90 days" }),
        summary: ECOWAS.has(nat) ? "No visa needed: ECOWAS citizens move freely." : "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        notes: [fee]
      };
      if (AES.has(nat) || nat === "MR" || GM_CHECK.has(nat)) return {
        status: "check",
        summary: AES.has(nat) || nat === "MR" ? "The Gambia says your citizens 'enjoy privileges as accorded', without saying what they are. Ask a Gambian embassy before you travel." : "Gambia's official visa lists disagree about your nationality. Ask a Gambian embassy before you travel.",
        checklist: [common.passport(passport), yf], links: [["Visas (Gambia Immigration Department)", GM_GID]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official rules for transit through The Gambia. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf], links: [["Visas (Gambia Immigration Department)", GM_GID]]
      };
      const clearance = item("Entry clearance", "Your host in The Gambia applies to the Director General of Immigration at least 7 days ahead (D3,000, non-refundable). It's valid 30 days; bring the original.", GM_FAQ);
      if (nat === "US") return {
        status: "voa", stay: "As granted on arrival",
        auth: { name: "Visa on arrival", fee: "US$100-105, cash (US State Department)", time: "At Banjul airport", url: "https://travel.state.gov/en/international-travel/travel-advisories/the-gambia.html" },
        summary: "You can get a visa when you arrive, or from a Gambian embassy before you travel.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Cash for the visa", "US$100-105."), yf] }),
        notes: [fee]
      };
      if (GM_CLEAR.has(nat)) return {
        status: "visa", stay: "As granted",
        auth: { name: "Entry clearance (no visa)", fee: "D3,000", time: "At least 7 days", url: GM_FAQ },
        summary: "You don't need a visa, but you need entry clearance before you travel. Your host in The Gambia applies for it.",
        checklist: lightChecklist({ purpose: p, passport, extra: [clearance, yf] }),
        notes: [fee]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: GM_CLEAR_VISA.has(nat) ? "Visa + entry clearance" : "Visa", fee: "Set by the Gambian embassy" + (GM_CLEAR_VISA.has(nat) ? " (+ D3,000 entry clearance)" : ""), time: "Apply well ahead", url: GM_GID },
        summary: GM_CLEAR_VISA.has(nat) ? "You need a visa and entry clearance before you travel. Your host in The Gambia applies for the clearance." : "You need a visa, from a Gambian embassy.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [...(GM_CLEAR_VISA.has(nat) ? [clearance] : []), yf] }),
        notes: ["If your country has no Gambian embassy, a visa on arrival at Banjul airport may be possible. Check first.", fee]
      };
    }
  };

  // =====================================================================
  // GHANA
  // Sources (checked 2026-12-02):
  //  https://evisa.immigration.gov.gh/ and https://evisa.immigration.gov.gh/applicant-guide.html (official portal since 25 May 2026:
  //    ECOWAS and AES visa-free; African nationals and bilateral-waiver countries use an ETA; others eVisa US$260 standard (96 h),
  //    US$338 priority (48 h), US$442 express (5 h); fees waived for African passports; single entry valid 90 days, stay up to
  //    60 days set at the border; 6-month passport, 3 blank pages; yellow fever)
  //  https://mfa.gov.gh/?p=6581 (MFA: e-Visa portal launched 25 May 2026, fee waiver for Africans)
  //  https://gis.gov.gh/visas/ (Ghana Immigration Service: ECOWAS list; 60-day table SG TT MU LS BW NA MW SZ TZ UG ZW KE)
  //  https://gis.gov.gh/permits-and-visas/ (direct airside transit needs no visa) ; https://gis.gov.gh/service/transit-visa/ (US$50)
  //  https://gis.gov.gh/service/residence-permit-student/ ; https://gis.gov.gh/service/work-and-residence-permit-companies/
  //  https://www.gov.uk/foreign-travel-advice/ghana/entry-requirements (FCDO, 4 Nov 2026: health declaration ehds.ghs.gov.gh)
  // The December 2025 bilateral list (BB BS DM JM GY VC GD, etc.) is known only from press reports, so those non-African
  // nationalities return "check". The ETA fee for non-Africans (SG, TT) isn't published.
  // =====================================================================
  const GH_ETA = union(new Set([...AFRICA].filter((c) => !ECOWAS.has(c) && !AES.has(c))), S("SG TT"));
  const GH_CHECK = S("BB BS DM JM GY VC GD");
  const GH_EV = "https://evisa.immigration.gov.gh/";
  const GH_HD = item("Ghana Health Declaration", "Fill it in online before you travel.", "https://ehds.ghs.gov.gh");

  const GH = {
    id: "GH", name: "Ghana", flag: "🇬🇭", verified: "2026-12-02",
    links: [
      ["Ghana eVisa and ETA (official)", GH_EV],
      ["Applicant guide (official)", "https://evisa.immigration.gov.gh/applicant-guide.html"],
      ["Visas (Ghana Immigration Service)", "https://gis.gov.gh/visas/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with 3 blank pages.";
      const yf = item("Yellow fever certificate", "Mandatory for everyone aged 9 months and over, including in transit.");
      if (nat === "GH") return { status: "citizen", summary: "Enter on your Ghanaian passport or Ghana Card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (ECOWAS.has(nat) || AES.has(nat) ? "You can visit without a visa, but " : "") + (p === "work" ? "work needs a work and residence permit from the Ghana Immigration Service, applied for by your employer." : "study needs a student residence permit from the Ghana Immigration Service."),
        auth: { name: p === "work" ? "Work and residence permit" : "Residence permit (student)", fee: p === "work" ? (ECOWAS.has(nat) ? "US$647 (company permit)" : "US$1,293 (company permit)") : "Set by GIS", time: "Varies", url: p === "work" ? "https://gis.gov.gh/service/work-and-residence-permit-companies/" : "https://gis.gov.gh/service/residence-permit-student/" },
        checklist: studyWork(p, passport, [yf])
      };
      if (p === "transit") return {
        status: "free",
        summary: "No visa needed if you stay airside. If you leave the airport you need a transit visa (US$50) unless you're visa-free.",
        checklist: [common.passport(passport), common.ticket(), yf],
        links: [["Transit visa (GIS)", "https://gis.gov.gh/service/transit-visa/"]]
      };
      if (ECOWAS.has(nat) || AES.has(nat)) return {
        status: "free", ...(ECOWAS.has(nat) ? { stay: "Up to 90 days" } : {}),
        summary: "No visa needed: ECOWAS and AES citizens enter freely.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf, GH_HD] })
      };
      if (GH_ETA.has(nat)) return {
        status: "eta", stay: "Set at the border, up to 60 days",
        auth: { name: "Ghana ETA", fee: AFRICA.has(nat) ? "Free for African passports" : "Shown on the portal", time: "Apply before you travel", url: GH_EV },
        summary: "No visa needed, but apply online for a travel authorisation (ETA) before you fly. Visa on arrival has been replaced.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved ETA", "From the official portal.", GH_EV), extra: [yf, GH_HD] })
      };
      if (GH_CHECK.has(nat)) return {
        status: "check",
        summary: "Ghana announced a visa waiver for your nationality in December 2025, but we couldn't find the official notice. The portal's eligibility check will tell you whether you need an ETA or an eVisa.",
        checklist: [common.passport(passport), yf, GH_HD], links: [["Ghana eVisa and ETA (official)", GH_EV]]
      };
      return {
        status: "evisa", stay: "Set at the border, up to 60 days (visa valid 90 days, single entry)",
        auth: { name: "Ghana eVisa", fee: "US$260 standard (96 h), US$338 priority (48 h), US$442 express (5 h)", time: "5 to 96 hours, depending on the fee", url: GH_EV },
        summary: "Apply online for an eVisa before you travel.",
        checklist: visitorChecklist({ purpose: p, passport, extra: p === "business" ? [item("Host's documents", "Host's ID, company registration and tax clearance certificate."), yf, GH_HD] : [yf, GH_HD] }),
        notes: ["Use only the official portal. Stays of 90 days or more need registration with the National Identification Authority."]
      };
    }
  };

  // =====================================================================
  // GRENADA
  // Sources (checked 2026-12-02):
  //  https://grenadaembassyusa.org/wp-content/uploads/2024/07/Visa-Requirements-for-Grenada-final-UPDATED-April-2024-Approved1.pdf
  //    (Embassy of Grenada, Washington, updated April 2024: no-visa, port-of-entry visa and visa-required lists; stays for AR 30,
  //    BR 90, CN 30, CU 60 days) ; https://grenadaembassyusa.org/consulate/consular-visitors/ (US permanent residents not exempt)
  //  https://grenadaembassyusa.org/wp-content/uploads/2018/03/Grenada-Visa-Requirements-for-Applicants-of-Visas-at-Port-of-Entry-in-Grenada-as-of-Mar-2018.pdf
  //    (port-of-entry visas EC$200 single / EC$375 multiple, pre-clearance letter)
  //  https://rgpf.gd/index.php/departments/immigration-department (Immigration: visa XCD 100 single / 250 multiple, extension XCD 25/month)
  //  https://gndembassyprc.mofa.gov.gd/who-needs-a-visa/ (cruise passengers under 24 hours need no visa)
  //  https://llca.gov.gd/labour/wp-content/uploads/sites/3/2023/12/LABOUR-WORK-PERMIT-GUIDE.pdf (work permits; OECS citizens exempt)
  //  https://travel.state.gov/content/tsg_data/en/destinations/grd.html (6 Aug 2026: US 90 days) ; https://www.gov.uk/foreign-travel-advice/grenada/entry-requirements
  //  (FCDO: 3 months) ; https://travel.gc.ca/destinations/grenada (13 Nov 2026: 90 days)
  // Nationalities on no list return "check". Nigeria stays "visa" (official list); a 2026 waiver is reported but unconfirmed.
  // Air transit for visa nationals returns "check".
  // =====================================================================
  const GD_FREE = S("AG AR AU AT BS BD BB BE BZ BW BR BN BG CM CA CL CN CR HR CU CY CZ DK DM DO EC SV EE FI FR GM GE DE GH GR GY HT VA HK HU IS IN IE IL IT JM JP KE KI KR LV LS LI LT LU MO MW MY MV MT MU MX FM MC MA MZ NA NR NL NZ NI NO PW PG PE PL PT RO RU RW KN LC VC SM WS RS SC SL SG SK SI SB ZA ES LK SR SZ SE CH TZ TO TT TV UG UA AE GB US UY VU VE ZM");
  const GD_POE = S("AZ BY BA EG KZ KG MK MD ME TJ TM UZ");
  const GD_VISA = S("AF AL DZ AD AO AM BH BJ BT BO BF BI KH CV CF TD CO KM CG CI CD DJ GQ ER ET FJ GA GT GN GW HN ID IR IQ KP XK KW LA LB LR LY MG ML MH MR MN MM NP NE NG OM PK PA PY PH QA ST SA SN SO SS SD SY TW TH TL TG TN TR VN YE ZW");
  const GD_STAY = { AR: "Up to 30 days", BR: "Up to 90 days", CN: "Up to 30 days", CU: "Up to 60 days", US: "Up to 90 days", CA: "Up to 90 days", GB: "Up to 3 months" };
  const GD_OECS = S("AG DM KN LC VC");
  const GD_LIST = "https://grenadaembassyusa.org/wp-content/uploads/2024/07/Visa-Requirements-for-Grenada-final-UPDATED-April-2024-Approved1.pdf";
  const GD_ED = item("Online ED card", "Fill in the immigration and customs form within 72 hours before you arrive.", "https://edcard.gov.gd");

  const GD = {
    id: "GD", name: "Grenada", flag: "🇬🇩", verified: "2026-12-02",
    links: [
      ["Visa requirements (Embassy of Grenada, April 2024)", GD_LIST],
      ["Immigration Department (Royal Grenada Police Force)", "https://rgpf.gd/index.php/departments/immigration-department"],
      ["Online ED card (official)", "https://edcard.gov.gd"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive.";
      const yf = item("Yellow fever certificate", "Only if you arrive from, or transit through, a country with yellow fever risk.");
      const pr = has(ctx, "pr:US") ? ["A US green card doesn't exempt you from Grenada's visa."] : [];
      if (nat === "GD") return { status: "citizen", summary: "Enter on your Grenadian passport." };
      if (p === "work" && GD_OECS.has(nat)) return {
        status: "free",
        summary: "No visa or work permit needed: OECS citizens can work in Grenada.",
        checklist: [common.passport(passport), GD_ED]
      };
      if (p === "work") return {
        status: "permit",
        summary: "Work needs a work permit, approved by the Minister for Labour (Work Permit Unit) and endorsed by the Immigration and Passport Office." + (GD_VISA.has(nat) || GD_POE.has(nat) ? " You'll also need an entry visa." : ""),
        auth: { name: "Work permit", fee: "XCD 100 application + XCD 1,000-5,000 a year, depending on nationality", time: "About 12 working days", url: "https://llca.gov.gd/labour/wp-content/uploads/sites/3/2023/12/LABOUR-WORK-PERMIT-GUIDE.pdf" },
        checklist: studyWork(p, passport, [yf]),
        notes: ["CARICOM Skills Certificate holders don't need a work permit."]
      };
      if (p === "study") return {
        status: "permit",
        summary: "Studying beyond your visitor stay needs permission from the Immigration and Passport Department in St. George's." + (GD_FREE.has(nat) ? "" : " You also need a visa: a university letter doesn't replace it."),
        auth: { name: "Student stay permission", fee: "Set by the Immigration Department", time: "Varies", url: "https://rgpf.gd/index.php/departments/immigration-department" },
        checklist: studyWork(p, passport, [common.funds(), yf])
      };
      if (GD_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: GD_STAY[nat] || "Set by the immigration officer on arrival" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [GD_ED, yf] }),
        notes: ["You can extend your stay at the Immigration Department (XCD 25 a month). Departure tax is XCD 20."]
      };
      if (p === "transit") return {
        status: "check",
        summary: "Cruise passengers staying under 24 hours don't need a visa, but we couldn't find official rules for air transit. Ask your airline or a Grenada mission.",
        checklist: [common.passport(passport), common.ticket()], links: [["Visa requirements (Embassy of Grenada)", GD_LIST]]
      };
      if (GD_POE.has(nat)) return {
        status: "voa", stay: "Set by the immigration officer",
        auth: { name: "Port-of-entry visa", fee: "EC$200 single / EC$375 multiple entry", time: "On arrival, with a pre-clearance letter", url: "https://grenadaembassyusa.org/wp-content/uploads/2018/03/Grenada-Visa-Requirements-for-Applicants-of-Visas-at-Port-of-Entry-in-Grenada-as-of-Mar-2018.pdf" },
        summary: "You get your visa on arrival in Grenada, but arrange a pre-clearance letter with a Grenada mission first.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Pre-clearance letter", "From the Embassy of Grenada (US$10 in Washington)."), GD_ED, yf] }),
        ...(pr.length ? { notes: pr } : {})
      };
      if (GD_VISA.has(nat)) return {
        status: "visa", stay: "As on your visa",
        auth: { name: "Grenada visa", fee: "XCD 100 single / XCD 250 multiple (Immigration); missions charge their own fee, e.g. £200 in London", time: "About 10 business days (apply 6 weeks ahead)", url: "https://rgpf.gd/index.php/departments/immigration-department" },
        summary: "You need a visa before you travel, from a Grenada mission or the Immigration Department.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [GD_ED, yf] }),
        notes: [...pr, ...(nat === "NG" ? ["A visa waiver for Nigerians was reported in 2026, but we couldn't confirm it is in force."] : [])]
      };
      return {
        status: "check",
        summary: "Your nationality isn't on Grenada's official visa list. Ask a Grenada mission before you travel.",
        checklist: [common.passport(passport)], links: [["Visa requirements (Embassy of Grenada)", GD_LIST]]
      };
    }
  };

  // =====================================================================
  // GUATEMALA
  // Sources (checked 2026-12-02):
  //  https://igm.gob.gt/wp-content/uploads/2025/09/24.1.3-Reglamento-de-Visas-ACUERDO-NUMERO-IGM-015-2025.pdf (Visa Regulation
  //    IGM-015-2025: categories A/B/C (Art. 9, no country annex); Art. 10: category B nationals with a valid US, Mexican, Canadian
  //    or Schengen visa are exempt; Art. 29.2: category C with those visas becomes B; Art. 14: 90 days, extendable once, max 180)
  //  https://botschaft-guatemala.de/2020/02/13/visas/?lang=en (Embassy of Guatemala, Berlin, 15 Jun 2026: links the regulation)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Guatemala.html (30 Apr 2025)
  //  https://www.gov.uk/foreign-travel-advice/guatemala/entry-requirements (FCDO, 16 Nov 2026: 90 days across CA-4, +30 days)
  //  https://travel.gc.ca/destinations/guatemala (15 Nov 2026) ; https://www.mfa.gov.sg/travelling-overseas/travel-advisories-notices-and-visa-information/guatemala/
  //  https://www.auswaertiges-amt.de/de/service/laender/guatemala-node/guatemalasicherheit-221882 (2 Dec 2026: 90 days, CA-4, DJRV form)
  //  https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Guatemala (8 May 2026)
  // The official A/B/C country lists (minex.gob.gt, controlmigratorio.igm.gob.gt) couldn't be read, so only nationalities confirmed
  // by their own government are visa-free; everyone else returns "check" (with the visa-holder rule explained).
  // =====================================================================
  const GT_FREE = S("US GB CA DE ES SG");
  const GT_CA4 = S("SV HN NI");
  const GT_REG = "https://igm.gob.gt/wp-content/uploads/2025/09/24.1.3-Reglamento-de-Visas-ACUERDO-NUMERO-IGM-015-2025.pdf";
  const GT_DJRV = item("Electronic traveller declaration (DJRV)", "Mandatory on entry and exit. Fill it in online and show the QR code.");

  const GT = {
    id: "GT", name: "Guatemala", flag: "🇬🇹", verified: "2026-12-02",
    links: [
      ["Visa regulation IGM-015-2025 (official)", GT_REG],
      ["Visas (Embassy of Guatemala, Berlin)", "https://botschaft-guatemala.de/2020/02/13/visas/?lang=en"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/guatemala/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with 2 blank pages.";
      const yf = item("Yellow fever certificate", "Only if you arrive from, or transit through, a country with yellow fever risk.");
      if (nat === "GT") return { status: "citizen", summary: "Enter on your Guatemalan passport or ID." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs residence from the Guatemalan Migration Institute (IGM) and a work permit from the Ministry of Labour (MINTRAB), valid one year and renewable." : "Study needs a student visa or residence from the Guatemalan Migration Institute (IGM). Ask a Guatemalan embassy.",
        auth: { name: p === "work" ? "IGM residence + MINTRAB work permit" : "Student visa / residence", fee: "Set by IGM / MINTRAB", time: "Varies", url: GT_REG },
        checklist: studyWork(p, passport, [yf])
      };
      if (GT_FREE.has(nat) || GT_CA4.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: GT_CA4.has(nat) ? "Free movement under the CA-4 agreement" : "Up to 90 days in total across Guatemala, El Salvador, Honduras and Nicaragua (extendable)" }),
        summary: GT_CA4.has(nat) ? "No visa needed: CA-4 citizens move freely." : "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [GT_DJRV, yf] }),
        ...(GT_CA4.has(nat) ? {} : { notes: ["The 90 days run from your first entry into any CA-4 country. Overstaying is fined GTQ 15 a day.", "A US$30 departure tax is usually in your ticket."] })
      };
      const holds = has(ctx, "visa:US", "visa:CA", "visa:SCHENGEN");
      return {
        status: "check",
        summary: "Guatemala sorts nationalities into visa categories A (no visa), B (consular visa) and C (visa needing approval), but we couldn't read the official list. Ask a Guatemalan embassy." + (holds ? " If your nationality is category B, your US, Canadian or Schengen visa means you don't need a Guatemalan visa." : ""),
        checklist: [common.passport(passport), common.ticket(), common.funds(), GT_DJRV],
        links: [["Visa regulation IGM-015-2025 (official)", GT_REG]],
        notes: ["Under the 2025 regulation, category B nationals with a valid US, Mexican, Canadian or Schengen visa don't need a visa, and category C nationals with one only need a consular visa."]
      };
    }
  };

  // =====================================================================
  // GUINEA
  // Sources (checked 2026-12-02):
  //  https://www.paf.gov.gn/visa (official eVisa, border police DCPAF: every foreigner needs a visa except visa-waiver countries;
  //    fees not refunded if refused)
  //  https://www.gov.uk/foreign-travel-advice/guinea/entry-requirements (FCDO, 26 Nov 2026: apply online, visa issued at the airport
  //    with your registration receipt, up to 90 days, 6-month passport)
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/guinee/conseils-aux-voyageurs-entree-sejour (France MFA, 15 Sep 2026:
  //    documents; biometrics at Conakry airport) ; https://www.auswaertiges-amt.de/de/service/laender/guinea-node/guineasicherheit-206098
  //  https://travel.state.gov/content/passports/en/country/guinea.html (25 Feb 2026: yellow fever from 9 months, about US$50 exit fine)
  //  https://travel.gc.ca/destinations/guinea (13 Oct 2026: transit visa required) ; https://www.mfa.gov.sg/countries-regions/g/republic-of-guinea/travel-page (30 days)
  //  ECOWAS protocol and https://www.ecowas.int/wp-content/uploads/2025/01/FINAL_Press-Statement-_-ECOWAS-_-Withdrawal-BURKINA_MALI_NIGER.pdf
  // The eVisa fee isn't published officially (press: US$80, rising to US$100 from Aug 2026). Burkina Faso, Mali and Niger return
  // "check". No official work or study permit page found.
  // =====================================================================
  const GN_EV = "https://www.paf.gov.gn/visa";
  const GN_FR = "https://www.diplomatie.gouv.fr/fr/information-par-pays/guinee/conseils-aux-voyageurs-entree-sejour";

  const GN = {
    id: "GN", name: "Guinea", flag: "🇬🇳", verified: "2026-12-02",
    links: [
      ["Guinea eVisa (official, border police)", GN_EV],
      ["Entry and stay (France MFA)", GN_FR],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/guinea/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with a blank page.";
      const yf = item("Yellow fever certificate", "Required for everyone aged 9 months and over (you upload it with the eVisa application).");
      if (nat === "GN") return { status: "citizen", summary: "Enter on your Guinean passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (ECOWAS.has(nat) ? "You can visit without a visa, but " : "") + "we couldn't find an official Guinean page on " + (p === "work" ? "work permits" : "student visas") + ". Ask a Guinean embassy which visa and permit you need.",
        auth: { name: p === "work" ? "Work visa + permit" : "Student visa", fee: "Set by the Guinean authorities", time: "Varies", url: GN_EV },
        checklist: studyWork(p, passport, [yf])
      };
      if (AES.has(nat)) return {
        status: "check",
        summary: "Your country left ECOWAS in January 2025. ECOWAS asked members to keep visa-free entry for now, but we couldn't confirm Guinea's position. Ask a Guinean embassy.",
        checklist: [common.passport(passport), yf], links: [["Guinea eVisa (official)", GN_EV]]
      };
      if (ECOWAS.has(nat) || nat === "SG") return {
        status: "free", ...(p === "transit" ? {} : { stay: nat === "SG" ? "Up to 30 days" : "Up to 90 days" }),
        summary: ECOWAS.has(nat) ? "No visa needed: ECOWAS citizens move freely." : "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (p === "transit") return {
        status: "visa",
        auth: { name: "Transit visa", fee: "Set by the Guinean authorities", time: "Apply before you travel", url: GN_EV },
        summary: "Canada says you need a transit visa. We couldn't confirm a visa-free airside transit, so get one before you fly.",
        checklist: [common.passport(passport), common.ticket(), yf]
      };
      return {
        status: "evisa", stay: "Up to 90 days",
        auth: { name: "Guinea eVisa", fee: "Shown when you apply (not published officially; not refunded if refused)", time: "Apply several days before you travel", url: GN_EV },
        summary: "Apply online first. Your visa is issued at Conakry airport, after fingerprints, when you show your registration receipt.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("eVisa registration receipt", "Show it at Conakry airport.", GN_EV), item("Hotel booking or host's accommodation certificate", ""), ...(p === "business" ? [item("Mission order", "Or invitation letter.")] : []), yf] }),
        warn: ["The UK says travellers have been refused entry with the wrong visa type. Apply for the type that matches your trip."],
        notes: ["Leaving without a valid visa can cost a fine of about US$50."]
      };
    }
  };

  // =====================================================================
  // GUINEA-BISSAU
  // Sources (checked 2026-12-02):
  //  https://www.auswaertiges-amt.de/de/ReiseUndSicherheit/guineabissausicherheit/220332 (German MFA, 2 Dec 2026: visa on arrival at
  //    Bissau airport, €80 for 30 days, not at land borders; yellow fever from 12 months; elections postponed, curfews possible)
  //  https://travel.state.gov/content/passports/en/country/guinea-bissau.html (11 Dec 2025: US citizens can get a visa on arrival)
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/guinee-bissao/conseils-aux-voyageurs-entree-sejour (France MFA,
  //    15 Sep 2026: airport visa only in limited cases, cash)
  //  https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Guinea-Bissau (Spain,
  //    19 Mar 2026: online visa system suspended; border visas "unclear and unstable"; get the visa before travel)
  //  https://www.gov.uk/foreign-travel-advice/guinea-bissau/entry-requirements (FCDO) ; https://travel.gc.ca/destinations/guinea-bissau
  //  ECOWAS protocol and 29 Jan 2025 statement (as for Guinea) ; https://www.ecowas.int/wp-content/uploads/2025/11/Final-Communique-on-Guinea-Bissau_PORT_251128_090314.pdf
  // Visa on arrival is confirmed only for US and German citizens. rgb-visa.com is not a government site. Burkina Faso, Mali and
  // Niger return "check". Transit returns "check". No official work or study permit page found.
  // =====================================================================
  const GW_VOA = S("US DE");
  const GW_ES = "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Guinea-Bissau";
  const GW_DE = "https://www.auswaertiges-amt.de/de/ReiseUndSicherheit/guineabissausicherheit/220332";

  const GW = {
    id: "GW", name: "Guinea-Bissau", flag: "🇬🇼", verified: "2026-12-02",
    links: [
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/guinea-bissau/entry-requirements"],
      ["Travel advice (Spain MFA)", GW_ES],
      ["Travel advice (German Foreign Office)", GW_DE]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with a blank page.";
      const yf = item("Yellow fever certificate", "Mandatory for all arrivals aged 1 and over.");
      const politics = "Since the November 2025 coup the military is in charge. Elections have been postponed and curfews can return at short notice.";
      if (nat === "GW") return { status: "citizen", summary: "Enter on your Bissau-Guinean passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (ECOWAS.has(nat) ? "You can visit without a visa, but " : "") + "we couldn't find an official page on Guinea-Bissau's " + (p === "work" ? "work and residence permits" : "student visas") + ". Ask a Guinea-Bissau embassy.",
        auth: { name: p === "work" ? "Work visa + residence card" : "Student visa", fee: "Set by the Guinea-Bissau authorities", time: "Varies", url: GW_ES },
        checklist: studyWork(p, passport, [yf]), warn: [politics]
      };
      if (AES.has(nat)) return {
        status: "check",
        summary: "Your country left ECOWAS in January 2025. ECOWAS asked members to keep visa-free entry for now, but we couldn't confirm Guinea-Bissau's position. Ask an embassy.",
        checklist: [common.passport(passport), yf], links: [["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/guinea-bissau/entry-requirements"]]
      };
      if (ECOWAS.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days" }),
        summary: "No visa needed: ECOWAS citizens move freely.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }), warn: [politics]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official transit rules for Guinea-Bissau. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf], links: [["Travel advice (Spain MFA)", GW_ES]]
      };
      if (GW_VOA.has(nat)) return {
        status: "voa", stay: "Up to 30 days",
        auth: { name: "Visa on arrival", fee: nat === "DE" ? "€80 (German Foreign Office)" : "Paid in cash on arrival", time: "At Bissau airport only (not at land borders)", url: nat === "DE" ? GW_DE : "https://travel.state.gov/content/passports/en/country/guinea-bissau.html" },
        summary: "You can get a visa when you land at Bissau airport. It isn't available at land borders.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Cash for the visa", "Bring euros or US dollars in cash."), yf] }),
        warn: [politics, "Spain describes airport visas as unreliable. Getting a visa from an embassy first is safer."]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: "Guinea-Bissau visa", fee: "Set by the embassy", time: "Apply well ahead", url: GW_ES },
        summary: "You need a visa before you travel, from a Guinea-Bissau embassy. The online visa system is suspended.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [yf] }),
        warn: [politics],
        notes: ["An airport visa may be possible if your host notifies immigration in advance, but it isn't guaranteed.", "rgb-visa.com isn't a government site."]
      };
    }
  };

  // =====================================================================
  // GUYANA
  // Sources (checked 2026-12-03):
  //  https://www.minfor.gov.gy/node/173 (Ministry of Foreign Affairs, updated 17 Jul 2025: countries whose nationals don't need
  //    a visa, with stays where given; several countries exempt only on diplomatic/official passports; Guatemala exempt with a
  //    US green card or a valid US, Canadian or Schengen visa)
  //  https://www.minfor.gov.gy/csme (CARICOM nationals work without a work permit, except the Bahamas, Montserrat and Haiti)
  //  https://www.minfor.gov.gy/sites/default/files/2025-04/New_Immigration_Procedures_Visa_Fees_2.pdf (visa on arrival for
  //    nationals with no Guyanese mission: sponsor letter, US$25 a month; employment/student US$140)
  //  https://portal.gov.gy/services/work-permit and https://eservices.iss.gov.gy (Ministry of Home Affairs e-services, Oct 2025)
  //  https://ed.gpf.gov.gy (online ED form, Guyana Police Force) ; https://www.gov.uk/foreign-travel-advice/guyana/entry-requirements
  //  (FCDO, 30 Dec 2025: usually 30 days, 6-month passport) ; https://travel.gc.ca/destinations/guyana (26 Nov 2026: up to 90 days)
  // Nationalities not on the list need a visa. Transit for visa nationals returns "check".
  // =====================================================================
  const GY_FREE = S("AG BS BB BZ DM DO GD JM KN LC VC SR TT AR BR CL CO CR EC PE PA CA US HK JP KP MV QA KR SG AE BW GH ZA AL AT AU BE DK FI FR GR IE IT LU NZ NO PT RU SE CH NL GB");
  const GY_TOURISM_ONLY = S("CR PE PA");
  const GY_STAY = { DO: 90, AR: 90, BR: 90, CL: 90, CO: 90, CR: 90, EC: 90, PE: 90, PA: 90, HK: 90, AE: 90, GH: 90, AL: 90, RU: 90, MV: 30, QA: 30, KR: 30, SG: 30, ZA: 30 };
  const GY_CARICOM_WORK = S("AG BB BZ DM GD JM KN LC VC SR TT"); // Bahamas, Montserrat and Haiti excluded
  const GY_LIST = "https://www.minfor.gov.gy/node/173";
  const GY_ES = "https://eservices.iss.gov.gy";
  const GY_ED = item("Online ED form", "Immigration and customs form, one per family. Fill it in before you fly and show the receipt.", "https://ed.gpf.gov.gy");

  const GY = {
    id: "GY", name: "Guyana", flag: "🇬🇾", verified: "2026-12-03",
    links: [
      ["Countries not needing a visa (Guyana MFA)", GY_LIST],
      ["Immigration e-services (Ministry of Home Affairs)", GY_ES],
      ["Online ED form (official)", "https://ed.gpf.gov.gy"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive.";
      const yf = item("Yellow fever certificate", "Only if you arrive from, or transit through, a country with yellow fever risk.");
      const gtOk = nat === "GT" && has(ctx, "pr:US", "visa:US", "visa:CA", "visa:SCHENGEN");
      if (nat === "GY") return { status: "citizen", summary: "Enter on your Guyanese passport." };
      if (p === "work" && GY_CARICOM_WORK.has(nat)) return {
        status: "free",
        summary: "No work permit needed: Guyana's MFA says CARICOM nationals can work in Guyana without one.",
        checklist: [common.passport(passport), item("CARICOM Skills Certificate", "If you have one, bring it.", "https://csme.minfor.gov.gy/"), GY_ED]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work permit and employment visa from the Ministry of Home Affairs (Central Immigration and Passport Office). Your employer applies." : "Study needs a student visa from the Ministry of Home Affairs. Your school sends your details before you arrive.",
        auth: { name: p === "work" ? "Work permit / employment visa" : "Student visa", fee: "US$140 (valid up to 3 years)", time: p === "work" ? "2 weeks to 1 month" : "Varies", url: p === "work" ? "https://portal.gov.gy/services/work-permit" : "https://www.minfor.gov.gy/sites/default/files/2025-04/student_visa_H_A_2.pdf" },
        checklist: studyWork(p, passport, [yf, GY_ED])
      };
      if ((GY_FREE.has(nat) && !(GY_TOURISM_ONLY.has(nat) && p === "business")) || gtOk) return {
        status: gtOk ? "resident" : "free", ...(p === "transit" ? {} : { stay: GY_STAY[nat] ? `Up to ${GY_STAY[nat]} days` : gtOk ? "Up to 90 days" : "Set by the immigration officer (often 30 days, extendable)" }),
        summary: gtOk ? "No visa needed: Guatemalans with a US green card or a valid US, Canadian or Schengen visa are exempt." : "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [GY_ED, yf] }),
        notes: ["Check the stamp in your passport: it shows how long you may stay. Extensions are possible at the Central Immigration and Passport Office."]
      };
      if (GY_TOURISM_ONLY.has(nat)) return {
        status: "check",
        summary: "Guyana's list exempts your nationality for tourism only. Ask a Guyanese mission which visa a business trip needs.",
        checklist: [common.passport(passport), GY_ED], links: [["Countries not needing a visa (Guyana MFA)", GY_LIST]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official transit rules for Guyana. Ask your airline or a Guyanese mission.",
        checklist: [common.passport(passport), common.ticket()], links: [["Countries not needing a visa (Guyana MFA)", GY_LIST]]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: "Guyana visitor visa", fee: "Set by the mission; visa on arrival US$25 a month", time: "Apply well ahead", url: GY_ES },
        summary: "You need a visa. Apply online with the Ministry of Home Affairs or at a Guyanese mission." + (nat === "HT" ? " Haiti is in CARICOM, but Haitian ordinary passports still need a visa." : ""),
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Invitation letter and sponsor details", "Or your hotel name and address if you're a tourist."), GY_ED, yf] }),
        notes: ["If there's no Guyanese mission where you live, a visa on arrival is possible with a sponsor letter, 2 photos and proof of funds for 30 days. Arrange it before you fly.", "A US, UK or Schengen visa doesn't exempt you (only Guatemalans have that rule)."]
      };
    }
  };

  // =====================================================================
  // HAITI
  // Sources (checked 2026-12-03):
  //  https://www.haiti.org/tourist-visa/ (Embassy of Haiti, Washington, © 2026: visa needed only for DO PA CO CU SY LY IR VN YE;
  //    others pay a US$10 tourist fee; apply at least 1 month ahead)
  //  https://immigration.mict.gouv.ht/formulaire-electronique-dentree-et-de-sortie-ikat/ (DIE: iKat entry/exit form for everyone)
  //  https://immigration.mict.gouv.ht/informations-utiles/obtention-dun-permis-de-sejour-en-haiti/ (permis de séjour, 5,000 gourdes)
  //  https://www.gov.uk/foreign-travel-advice/haiti/entry-requirements (FCDO: against all travel; 90 days; US$10 fee; 6-month passport)
  //  https://travel.gc.ca/destinations/haiti (24 Jun 2026: avoid all travel; no regular flights to Port-au-Prince; work and student permits)
  //  https://www.faa.gov/air_traffic/publications/us_restrictions/KICZ_NOTAM_A0046-26_Haiti_Prohibition.pdf (US operators banned
  //    below 10,000 ft over Port-au-Prince, 1 Sep 2026 to 2 Mar 2027)
  // Transit returns "check". A reported exemption for US/Canadian/Schengen visa holders is unconfirmed, so it isn't applied.
  // =====================================================================
  const HT_VISA = S("DO PA CO CU SY LY IR VN YE");
  const HT_EMB = "https://www.haiti.org/tourist-visa/";
  const HT_IKAT = item("iKat entry and exit form", "Mandatory for everyone, for arrival and departure. Use only the official .gouv.ht portal.", "https://immigration.mict.gouv.ht/formulaire-electronique-dentree-et-de-sortie-ikat/");
  const HT_WARN = "The UK and Canada advise against all travel to Haiti. There are no regular international flights to Port-au-Prince, and US airlines are banned from flying low over the area until March 2027. Cap-Haïtien is the main way in and out.";

  const HT = {
    id: "HT", name: "Haiti", flag: "🇭🇹", verified: "2026-12-03",
    links: [
      ["Tourist visa (Embassy of Haiti, Washington)", HT_EMB],
      ["iKat form (Haiti Immigration)", "https://immigration.mict.gouv.ht/formulaire-electronique-dentree-et-de-sortie-ikat/"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/haiti/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive.";
      const yf = item("Yellow fever certificate", "If you arrive from a country with yellow fever risk.");
      if (nat === "HT") return { status: "citizen", summary: "Enter on your Haitian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (HT_VISA.has(nat) ? "" : "You can visit without a visa, but ") + (p === "work" ? "working needs a work permit and a residence permit (permis de séjour) from the Immigration Directorate." : "studying needs a student permit and a residence permit (permis de séjour) from the Immigration Directorate."),
        auth: { name: "Permis de séjour" + (p === "work" ? " + work permit" : ""), fee: "5,000 gourdes (residence permit)", time: "Apply before your 90 days end", url: "https://immigration.mict.gouv.ht/informations-utiles/obtention-dun-permis-de-sejour-en-haiti/" },
        checklist: studyWork(p, passport, [yf, HT_IKAT]), warn: [HT_WARN]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official transit rules for Haiti. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), HT_IKAT], links: [["Tourist visa (Embassy of Haiti)", HT_EMB]], warn: [HT_WARN]
      };
      if (HT_VISA.has(nat)) return {
        status: "visa", stay: "As on your visa",
        auth: { name: "Haiti visa", fee: "Set by the embassy", time: "Apply at least 1 month ahead", url: HT_EMB },
        summary: "You need a visa from a Haitian embassy or consulate before you travel.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [HT_IKAT, yf] }),
        warn: [HT_WARN],
        notes: ["Exemptions for holders of US, Canadian or Schengen visas have been reported, but we couldn't confirm them officially."]
      };
      return {
        status: "free", stay: "Up to 90 days",
        summary: "No visa needed. Pay the US$10 tourist fee in cash when you arrive.",
        checklist: lightChecklist({ purpose: p, passport, extra: [HT_IKAT, item("US$10 tourist fee", "Cash, on arrival."), yf] }),
        warn: [HT_WARN],
        notes: ["Keep the entry card you get on arrival: it's collected when you leave. Departure tax (US$55) is usually in your ticket.", "Staying over 90 days needs a residence permit from the Immigration Directorate."]
      };
    }
  };

  // =====================================================================
  // HOLY SEE (VATICAN CITY)
  // Sources (checked 2026-12-03):
  //  https://www.auswaertiges-amt.de/de/service/laender/heiligerstuhlvatikan-node/heiligerstuhlvatikansicherheit-226808 (German
  //    Foreign Office, 3 Dec 2026: no border or customs controls in public areas; Italian/EU entry rules apply)
  //  https://international.gc.ca/country-pays/holy_see-saint-siege/visiting-vatican-visiter.aspx?lang=eng (Global Affairs Canada:
  //    longer stays, work or study need an Italian visa)
  //  https://www.vatican.va/roman_curia/secretariat_state/documents/informazione_generale/cittadinanza_it.html (Secretariat of
  //    State: Vatican residence and citizenship only through office or employment)
  //  https://ambwashingtondc.esteri.it/wp-content/uploads/2024/09/Religious-reasons.pdf (Italian Embassy: Italian visa for
  //    religious study, with a Nunciature letter) ; https://vistoperitalia.esteri.it/
  // Every result is Italy's (Schengen) result, explained as such.
  // =====================================================================
  const VA = {
    id: "VA", name: "Holy See (Vatican City)", flag: "🇻🇦", verified: "2026-12-03",
    links: [
      ["Travel advice (German Foreign Office)", "https://www.auswaertiges-amt.de/de/service/laender/heiligerstuhlvatikan-node/heiligerstuhlvatikansicherheit-226808"],
      ["Italy visa finder (official)", "https://vistoperitalia.esteri.it/"],
      ["Visiting the Vatican (Global Affairs Canada)", "https://international.gc.ca/country-pays/holy_see-saint-siege/visiting-vatican-visiter.aspx?lang=eng"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "VA") return { status: "citizen", summary: "Vatican citizenship comes with your office. You still enter through Italy." };
      const via = "Vatican City has no border controls of its own: you get there through Italy, so Italy's Schengen rules apply. ";
      if (nat === "IT") return { status: "free", summary: via + "As an Italian citizen you need nothing extra.", checklist: [item("Passport or national ID card", "For travel to Italy.")] };
      const r = IT.evaluate(nat, ctx);
      const extra = p === "work" ? ["Vatican jobs: you live in Italy, so you need Italian status. Residence inside Vatican City is only granted by the Pope or the Governor, and comes with your office."]
        : p === "study" ? ["Pontifical universities are in Rome, so you need an Italian study visa. Religious students need a letter from the Apostolic Nunciature."] : [];
      return { ...r, summary: via + r.summary, notes: [...(r.notes || []), ...extra] };
    }
  };

  // =====================================================================
  // HONDURAS
  // Sources (checked 2026-12-03):
  //  https://hondurasemb.org/red-consular/visas-honduras (Embassy of Honduras, Washington, © 2026: categories A exempt,
  //    B consular, C "consultada"; fees US$30 single / US$60 multiple / US$30 transit 96 h)
  //  https://embajadahondurasencanada.hn/en/visas-2/ and https://www.gov.uk/foreign-travel-advice/honduras/entry-requirements
  //    (FCDO, 26 Nov 2026: British citizens visa-free again from 31 Oct 2026, Acuerdo 005-SG-2026; 90 days across CA-4)
  //  https://www.tsc.gob.hn/web/leyes/Acuerdo-003-SG-2026.pdf (Costa Rica: criminal-record certificate unless holding a US,
  //    Canadian or Schengen visa or residence)
  //  https://transparencia.gob.sv/institutions/dgme/documents/489400/download (CA-4 consular manual, 2011: category B with a US,
  //    Canadian or Schengen visa treated as A, C as B; internal, so shown as "check")
  //  https://www.hondurasembassykr.com/visas (China needs prior approval: conflicts with the Washington list, so "check")
  //  https://travel.gc.ca/destinations/honduras (13 Oct 2026) ; https://inm.gob.hn/extranjeria (INM, 30 Sep 2026)
  //  https://exteriores.gob.es/Embajadas/tegucigalpa/es/ViajarA/Paginas/Establecerse.aspx (permisos especiales de permanencia)
  // Nationalities on no list (XK, PS, HK, MO, SS) return "check". Category C transit returns "check".
  // =====================================================================
  const HN_A = S("AD AE AG AR AT AU BB BE BH BN BO BR BS BY BZ CA CH CL CO CR CY CZ DE DK DO EC EE ES FI FR GR HR HU IE IL IS IT JP KN KR KW LC LI LT LU LV MC MG MH MK MT MX MY NL NO NZ PA PE PL PT PY QA RO RU SA SB SE SG SI SK SM ST TR TT TV TW UA US UY VA VC VU ZA GB");
  const HN_CA4 = S("GT SV NI");
  const HN_B = S("AL AZ BF BI BJ BT CF CI CV DJ DM EG FJ FM GA GD GE GM GN GQ GW GY HT IN JM JO KG KH KI KM KZ LS MA MD ME MM MR MU MV MW NA NE NR PG PH PW RS RW SC SN SR SZ TD TG TH TJ TM TN TO TZ UG UZ WS ZM ZW");
  const HN_C = S("AF AO AM BA BD BW CD CG CM CU DZ ER ET GH ID IQ IR KE KP LA LB LR LY ML MN MZ NG NP OM PK SD SL SO SY TL VE VN YE");
  const HN_EMB = "https://hondurasemb.org/red-consular/visas-honduras";
  const HN_DJRV = item("Online customs declaration", "Mandatory on entry and exit. Fill it in online and show the QR code.", "https://sisglobal.aduanas.gob.hn/Pech/#/plataforma/otra_gestiones/formularioDJRV");

  const HN = {
    id: "HN", name: "Honduras", flag: "🇭🇳", verified: "2026-12-03",
    links: [
      ["Visas for Honduras (Embassy of Honduras, Washington)", HN_EMB],
      ["Immigration (Instituto Nacional de Migración)", "https://inm.gob.hn/extranjeria"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/honduras/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with 2 blank pages.";
      const yf = item("Yellow fever certificate", "Only if you arrive from, or transit through, a country with yellow fever risk.");
      const holds = has(ctx, "visa:US", "visa:CA", "visa:SCHENGEN");
      if (nat === "HN") return { status: "citizen", summary: "Enter on your Honduran passport or ID." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "You need a special permit to stay (permiso especial de permanencia) from the National Migration Institute (INM), usually filed through a Honduran lawyer." + (p === "study" ? " Students can apply after arrival." : ""),
        auth: { name: "Permiso especial de permanencia (" + (p === "work" ? "worker" : "student") + ")", fee: "Set by INM", time: "Varies", url: "https://inm.gob.hn/extranjeria" },
        checklist: studyWork(p, passport, [yf])
      };
      if (HN_CA4.has(nat)) return {
        status: "free", summary: "No visa needed: CA-4 citizens move freely.",
        checklist: lightChecklist({ purpose: p, passport: "Passport or national ID card.", extra: [HN_DJRV] })
      };
      if (HN_A.has(nat)) {
        const cr = nat === "CR" && !has(ctx, "visa:US", "visa:CA", "visa:SCHENGEN", "pr:US", "pr:CA", "pr:EU");
        return {
          status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days in total across Honduras, Guatemala, El Salvador and Nicaragua (extendable by 30)" }),
          summary: "No visa needed.",
          checklist: lightChecklist({ purpose: p, passport, extra: [HN_DJRV, yf, ...(cr ? [item("Criminal record certificate", "Required for Costa Rican ordinary passports, unless you hold a valid US, Canadian or Schengen visa or residence.")] : [])] }),
          notes: ["Check your entry stamp: officers sometimes give fewer days. Extensions are at the INM."]
        };
      }
      const b = HN_B.has(nat) && nat !== "CN", c = HN_C.has(nat);
      if (!b && !c) return {
        status: "check",
        summary: nat === "CN" ? "Honduran embassies disagree on Chinese citizens: one lists a consular visa, another says approval from Honduras is needed. Ask a Honduran consulate." : "Your nationality isn't on Honduras's published visa lists. Ask a Honduran consulate.",
        checklist: [common.passport(passport)], links: [["Visas for Honduras (official)", HN_EMB]]
      };
      if (holds) return {
        status: "check",
        summary: "Your US, Canadian or Schengen visa may " + (b ? "mean you don't need a Honduran visa" : "let you get a regular consular visa without waiting for approval from Honduras") + ", but this rule isn't published officially. Ask a Honduran consulate before you travel.",
        checklist: [common.passport(passport), item("Your valid US, Canadian or Schengen visa", "")], links: [["Visas for Honduras (official)", HN_EMB]]
      };
      if (p === "transit" && c) return {
        status: "check",
        summary: "We couldn't confirm whether your nationality can get a Honduran transit visa. Ask a Honduran consulate.",
        checklist: [common.passport(passport), common.ticket()], links: [["Visas for Honduras (official)", HN_EMB]]
      };
      return {
        status: "visa", stay: p === "transit" ? "Up to 96 hours" : "As on your visa",
        auth: { name: p === "transit" ? "Transit visa" : c ? "Visa (consultada: approved in Honduras)" : "Consular visa", fee: p === "transit" ? "US$30" : "US$30 single entry, US$60 multiple entry (1 year)", time: c ? "Several weeks (sent to Honduras for approval)" : "Apply with an appointment and interview", url: HN_EMB },
        summary: "You need a visa from a Honduran consulate before you travel." + (c ? " Your application is sent to Honduras for approval, so apply early." : ""),
        checklist: visitorChecklist({ purpose: p, passport, extra: [HN_DJRV, yf] }),
        notes: ["Cruise passengers visiting Roatán don't need a visa."]
      };
    }
  };

  // =====================================================================
  // IRAN
  // Sources (checked 2026-12-03):
  //  https://belgium.mfa.gov.ir/en/newsview/740375 and https://hongkong.mfa.gov.ir/en/NewsView/739159 (Iranian MFA missions:
  //    unilateral 15-day visa waiver from 4 Feb 2024, ordinary passports, tourism by air)
  //  https://www.mea.gov.in/press-releases.htm?dtl/40303/ (India MEA: waiver for Indian nationals suspended, Nov 2025)
  //  https://mumbai.mfa.gov.ir/en/GeneralCategoryServices/16596 (eVisa portal evisa.mfa.ir; mandatory insurance since 21 May 2024)
  //  https://norway.mfa.gov.ir/en/GeneralCategoryServices/8547 (airport visa at IKA, 30 days; undated)
  //  https://www.gov.uk/foreign-travel-advice/iran (FCDO, 1 Dec 2026: against all travel; British citizens need a tour or sponsor)
  //  https://travel.state.gov/en/international-travel/travel-advisories/iran.html (Level 4) ; https://travel.gc.ca/destinations/iran
  //  https://www.auswaertiges-amt.de/de/service/laender/iran-node/iransicherheit-202396 (3 Dec 2026: travel warning; eVisa;
  //    visa on arrival unreliable; insurance)
  // Bilateral waivers (e.g. China, Türkiye, Armenia) couldn't be confirmed, so those nationalities get "visa". Israel returns
  // "check". Transit returns "check" (only an undated embassy page). Whether the waiver works during the 2026 conflict is unconfirmed.
  // =====================================================================
  const IR_WAIVER = S("BH BY BA BR BN KH HR CU ID JP KW KG MR MU MX PE QA SA RS SC SG TZ TN AE UZ VN ZW");
  const IR_TOUR = S("US GB CA");
  const IR_EV = "https://evisa.mfa.ir/";
  const IR_INS = item("Iranian travel insurance", "Mandatory. Issued by Iran Insurance Co. after your visa is approved and emailed to you.", IR_EV);
  const IR_WARN = "The UK, US, Canada, Germany and Australia all advise against all travel to Iran after the 2026 conflict. Airspace and borders can close at short notice.";
  const IR_DUAL = "Dual nationals are treated as Iranian only and must enter and leave on an Iranian passport.";

  const IR = {
    id: "IR", name: "Iran", flag: "🇮🇷", verified: "2026-12-03",
    links: [
      ["Iran eVisa (Ministry of Foreign Affairs)", IR_EV],
      ["Travel advice (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/iran"],
      ["Travel advisory (US State Department)", "https://travel.state.gov/en/international-travel/travel-advisories/iran.html"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with a blank page.";
      const stamps = "Israeli stamps, or stamps from crossings into Israel, can get you refused entry.";
      if (nat === "IR") return { status: "citizen", summary: "Enter on your Iranian passport.", warn: [IR_WARN] };
      if (nat === "IL") return {
        status: "check", summary: "Iran doesn't recognise Israel, and we couldn't find an official rule for Israeli passport holders. Don't travel without confirming.",
        checklist: [common.passport(passport)], warn: [IR_WARN], links: [["Travel advice (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/iran"]]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "You need an Iranian " + (p === "work" ? "work" : "student") + " visa, applied for with your employer or university. Ask an Iranian embassy.",
        auth: { name: p === "work" ? "Work visa" : "Student visa", fee: "Set by the Iranian MFA", time: "Varies", url: IR_EV },
        checklist: studyWork(p, passport, [IR_INS]), warn: [IR_WARN, IR_DUAL]
      };
      if (p === "transit") return {
        status: "check",
        summary: "An Iranian embassy describes an airport transit visa (15 days, with a sponsor request 48 hours ahead), but we couldn't confirm it's current. Ask your airline.",
        checklist: [common.passport(passport), common.ticket()], warn: [IR_WARN], links: [["Iran eVisa (MFA)", IR_EV]]
      };
      if (p === "tourism" && IR_WAIVER.has(nat)) return {
        status: "free", stay: "Up to 15 days (not extendable)",
        summary: "No visa needed for tourism, arriving by air, under Iran's 2024 visa waiver.",
        checklist: lightChecklist({ purpose: p, passport, extra: [IR_INS] }),
        warn: [IR_WARN, stamps], notes: ["The waiver can be used a limited number of times every 6 months. For longer stays get an eVisa.", IR_DUAL]
      };
      return {
        status: "visa", stay: "Usually up to 30 days, as on your visa",
        auth: { name: "Iranian visa (eVisa authorisation)", fee: "Shown when you apply, plus mandatory insurance", time: IR_TOUR.has(nat) ? "Can be long and unpredictable" : "Varies", url: IR_EV },
        summary: "You need a visa before you travel. Apply online through Iran's MFA eVisa system, then follow the instructions to collect it." + (IR_TOUR.has(nat) ? (nat === "GB" ? " British citizens must travel on an organised tour or have a sponsor in Iran." : " US and Canadian citizens are reported to need an organised tour, but we couldn't confirm it officially.") : ""),
        checklist: visitorChecklist({ purpose: p, passport: "Valid at least 6 months from the date you apply, with a blank page.", extra: [IR_INS] }),
        warn: [IR_WARN, stamps, ...(nat === "IN" ? ["India's visa waiver was suspended in November 2025."] : [])],
        notes: ["Visa on arrival at Imam Khomeini Airport exists on paper, but Germany says it may not work reliably. Don't rely on it.", IR_DUAL]
      };
    }
  };

  // =====================================================================
  // IRAQ
  // Sources (checked 2026-12-03):
  //  https://mofa.gov.iq/texas/en/2025/03/03/e-visa/ (Consulate in Houston: visa on arrival for P5, EU, CA, CH, AU, NZ, JP, KR
  //    suspended from 1 Mar 2025, eVisa needed) ; https://mofa.gov.iq/london/?p=4284 (2021 visa-on-arrival list)
  //  https://evisa.iq/Instructions (official eVisa: 30-day visa, pay online, print) ; https://eservice.evisa.iq (application;
  //    JavaScript-only, eligibility list unreadable)
  //  https://www.gov.uk/foreign-travel-advice/iraq/entry-requirements (FCDO, 26 Nov 2026: no visa on arrival; eVisa US$160, 60 days)
  //  https://services.gov.krd/en/node/1633 (KRG Interior MOI-29, 9 Feb 2026: Kurdistan Region visa, 30 days, IQD 100,000;
  //    list (a) by eVisa or on arrival; others need a KRI guarantor)
  //  https://mzv.gov.cz/erbil/cz/konzularni_informace/informace_o_teritoriu/index.html (no KRI visa on arrival at land crossings)
  //  https://travel.state.gov/en/international-travel/travel-advisories/destination.irq.html (Level 4, 23 Oct 2026)
  //  https://travel.gc.ca/destinations/iraq ; https://www.auswaertiges-amt.de/de/service/laender/irak-node/iraksicherheit-202738
  // Nationalities outside the confirmed eVisa group return "check" (eligibility list unreadable). Transit returns "check".
  // =====================================================================
  const IQ_EVISA = union(EU, S("US GB CN RU CA CH AU NZ JP KR"));
  const IQ_KRI_A = S("AL AU AT BH BE BR BG CA CN HR CY CZ DK EE FI FR DE GR VA HU IS IR IE IT JP JO KR KW LV LB LI LT LU MT NL NZ NO OM PL PT QA RO RU SA SK ES SE CH TR AE GB US");
  const IQ_EV = "https://evisa.iq/";
  const IQ_KRG = "https://services.gov.krd/en/node/1633";
  const IQ_WARN = "The US and Canada say don't travel to Iraq. The UK advises against all but essential travel everywhere, including the Kurdistan Region, and against all travel to several provinces.";

  const IQ = {
    id: "IQ", name: "Iraq", flag: "🇮🇶", verified: "2026-12-03",
    links: [
      ["Iraq eVisa (official)", IQ_EV],
      ["Kurdistan Region visa (KRG Ministry of Interior)", IQ_KRG],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/iraq/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with a blank page.";
      const kri = IQ_KRI_A.has(nat)
        ? "Only visiting the Kurdistan Region? A KRG visa (30 days, IQD 100,000) is available online or on arrival at Erbil and Sulaymaniyah airports, but it isn't valid in the rest of Iraq."
        : "Only visiting the Kurdistan Region? You need a KRG visa applied for by a guarantor in the Region.";
      const stamps = "Israeli visas or stamps can get you refused entry.";
      if (nat === "IQ") return { status: "citizen", summary: "Enter on your Iraqi passport or national ID card.", warn: [IQ_WARN] };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "You need an Iraqi " + (p === "work" ? "work" : "study") + " visa arranged through your employer or university, then a residence permit from the Ministry of Interior's Residency Office after 3 months. Ask an Iraqi embassy.",
        auth: { name: (p === "work" ? "Work" : "Study") + " visa + residence permit", fee: "Set by the Iraqi authorities", time: "Varies", url: IQ_EV },
        checklist: studyWork(p, passport, [item("HIV and hepatitis test", "Within 10 days of arrival (not needed on a visit visa).")]),
        warn: [IQ_WARN]
      };
      if (p === "transit" || nat === "IL") return {
        status: "check",
        summary: nat === "IL" ? "Iraq doesn't recognise Israel, and we couldn't find an official rule for Israeli passport holders." : "We couldn't find official transit rules for Iraq. Ask your airline.",
        checklist: [common.passport(passport), common.ticket()], warn: [IQ_WARN], links: [["Iraq eVisa (official)", IQ_EV]]
      };
      if (IQ_EVISA.has(nat)) return {
        status: "evisa", stay: "Up to 60 days (UK FCDO; the portal says the visa is valid 30 days)",
        auth: { name: "Iraq eVisa", fee: "US$160 (UK FCDO)", time: "Apply at least 24 hours before you fly", url: IQ_EV },
        summary: "Apply online for an eVisa before you travel. Visa on arrival stopped in March 2025. It covers all of Iraq, including the Kurdistan Region.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Printed eVisa", "Emailed after you pay online.", IQ_EV), extra: [common.photo("White background.")] }),
        warn: [IQ_WARN, stamps],
        notes: [kri, "Get an exit stamp when you leave. Longer stays need registration with the Residency Office."]
      };
      return {
        status: "check",
        summary: "We couldn't confirm whether your nationality can use Iraq's eVisa. Check the official portal or ask an Iraqi embassy.",
        checklist: [common.passport(passport)], warn: [IQ_WARN, stamps], links: [["Iraq eVisa (official)", IQ_EV], ["Kurdistan Region visa (KRG)", IQ_KRG]],
        notes: [kri]
      };
    }
  };

  // =====================================================================
  // KIRIBATI
  // Sources (checked 2026-12-03):
  //  https://immigration.mfai.gov.ki/visas-entry/ (Kiribati Immigration, Visa Exemption Order 2023 in force 1 Sep 2023: exempt
  //    countries, up to 90 days in 12 months, 6-month passport; visitor visa AUD 40, transit AUD 40/80, work and student AUD 150;
  //    apply by email to visaofficer@mfa.gov.ki)
  //  https://kiribatitourism.gov.ki/entry-requirements-visa-info (Tourism Authority: 90 days in 12 months)
  //  https://www.gov.uk/foreign-travel-advice/kiribati/entry-requirements (FCDO, 19 Mar 2026: one month on arrival, extendable)
  //  https://travel.gc.ca/destinations/kiribati (15 Oct 2026: business visitors need a visa; visas take 10 to 30 days)
  // The Order PDF couldn't be read and the list is labelled "featured". Malta, Latvia and Lithuania (missing from an otherwise
  // complete EU list) return "check".
  // =====================================================================
  const KI_FREE = S("BD BN CN TL HK IN ID IL JP MO MY MV PH QA SA SG KR LK TH AE BW CM EG GA GM GH KE SZ LS MW MU MA MZ NA NG RW SC SL ZA TG UG TZ ZM AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LI LU NL NO PL PT RO RU SK SI ES SE CH UA GB AG AR BS BB BZ BO BR CA CL CO CR CU DO DM SV GD GT GY HT HN JM MX PA PY PE KN LC VC SR TT US UY VE AU FJ MH FM NR NZ PW PG SB WS TO TV VU");
  const KI_UNSURE = S("MT LV LT");
  const KI_IMM = "https://immigration.mfai.gov.ki/visas-entry/";

  const KI = {
    id: "KI", name: "Kiribati", flag: "🇰🇮", verified: "2026-12-03",
    links: [
      ["Visas and entry (Kiribati Immigration)", KI_IMM],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/kiribati/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you leave, with 2 blank pages.";
      const apply = item("Visa application by email", "Send the form and scans to visaofficer@mfa.gov.ki. You get payment instructions back.", KI_IMM);
      if (nat === "KI") return { status: "citizen", summary: "Enter on your Kiribati passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need a work visa before you travel, based on an approved job offer." : "You need a student visa before you travel, with an acceptance letter from your school.",
        auth: { name: p === "work" ? "Work visa" : "Student visa", fee: "AUD 150 (renewal AUD 90)", time: "10 to 30 days", url: KI_IMM },
        checklist: studyWork(p, passport, [apply, ...(p === "study" ? [item("Medical clearance", "")] : [])])
      };
      if (KI_UNSURE.has(nat)) return {
        status: "check",
        summary: "Your country is missing from Kiribati's published exemption list, although the rest of the EU is on it. Ask Kiribati Immigration before you travel.",
        checklist: [common.passport(passport)], links: [["Visas and entry (Kiribati Immigration)", KI_IMM]]
      };
      if (KI_FREE.has(nat) && p !== "business") return {
        status: "free", ...(p === "transit" ? {} : { stay: "Permit on arrival, often 1 month, extendable up to 90 days in 12 months" }),
        summary: "No visa needed. You get a visitor permit when you arrive.",
        checklist: lightChecklist({ purpose: p, passport }),
        notes: ["Extend at the Immigration office in Bairiki, one month at a time (AUD 60)."]
      };
      return {
        status: "visa", stay: p === "transit" ? "Transit" : "As on your visa",
        auth: { name: p === "transit" ? "Transit visa" : "Visitor visa", fee: p === "transit" ? "AUD 40 single / AUD 80 multiple entry" : "AUD 40", time: "10 to 30 days", url: KI_IMM },
        summary: p === "business" && KI_FREE.has(nat) ? "Business visitors need a visa, except for short meetings or conferences. Apply by email to Kiribati Immigration." : "You need a visa before you travel. Apply by email to Kiribati Immigration.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [apply] })
      };
    }
  };

  // =====================================================================
  // KOSOVO
  // Sources (checked 2026-12-03):
  //  https://arkivi.mfa-ks.net/sherbimet_konsullore/503/kush-ka-nevoj-pr-viza-t-kosovs/503.html (MFA, archived: visa-free and
  //    visa-required lists, 90 days in 180; ID cards accepted for EU/Schengen, GB, VA, AD, MC, SM, AL, ME, RS)
  //  https://kryeministri.rks-gov.net/wp-content/uploads/2024/08/Decision-216.pdf (14 Aug 2024: BW, NA, ZA need a visa)
  //  https://kryeministri.rks-gov.net/wp-content/uploads/2024/12/Decision-237.pdf (12 Dec 2024: BA visa-free from 1 Jan 2025)
  //  https://kryeministri.rks-gov.net/en/news/280-sednica-vlade/ (19 Dec 2025: Fiji needs a visa)
  //  https://arkivi.mfa-ks.net/en/sherbimet_konsullore/505/kategorit-e-veanta-t-liruara-nga-viza/505.html and
  //    https://ambasadat.net/visas (Schengen multi-entry visa or residence: 15 days; visa type C €40, D €80)
  //  https://mpb.rks-gov.net/f/45/Temporary-residence-permit-for-foreigners (MIA: residence for work and study via eKosova)
  //  https://www.gov.uk/foreign-travel-advice/kosovo/entry-requirements (23 Sep 2026) ; https://travel.gc.ca/destinations/kosovo
  //  https://mzv.gov.cz/pristina/cz/informace_pro_vstup_do_zeme_turistika/upozorneni_pro_cechy_cestujici_do_kosova.html
  //    (Czech Embassy, 27 Oct 2026: register within 3 days from 15 Mar 2026) ; France MFA (15 Sep 2026: same)
  // The list predates 2024; later Government decisions are applied. Nationalities on neither list return "check".
  // =====================================================================
  const XK_FREE = S("AD AG AR AU AT BS BB BE BZ BR BN BG CA CL CO CR HR CY CZ DK DM SV EE FI FR DE GR GD GT VA HN HK HU IS IE IL IT JP JO KI KR KW LV LS LI LT LU MO MK MW MY MV MT MH MU MX FM MC ME AL SA NR NZ NI PW PA PG PY QA KN LC VC WS ST SC SG SB SZ TL TO TT TR TV UA AE US UY VU VE NL NO OM PL PT RO SM SK SI ES SE CH GB RS TW BA");
  const XK_VISA = S("AF DZ AO AM AZ BD BY BJ BT BO BF BI CV KH CM CF TD CN KM CG CI CU CD DJ DO EC EG GQ ER ET GA GM GE GH GN GW GY HT IN ID IR IQ JM KZ KE KP KG LA LB LR LY MG ML MR MD MN MA MZ MM NE NG PK PE PH RU RW SN SL SO SS LK SD SR SY TJ TZ TH TG TN TM UG UZ VN YE ZM ZW NP BW NA ZA FJ");
  const XK_ID = union(EEA_CH, S("GB VA AD MC SM AL ME RS BA"));
  const XK_EMB = "https://ambasadat.net/visas";
  const XK_REG = item("Register your stay within 3 days", "Hotels do it for you. In private accommodation register online, in the Kosovo Police app or at a police station.", "https://foreignerregistration.kosovopolice.com:8444/Registration");
  const XK_SERBIA = "Serbia doesn't recognise Kosovo's border crossings. Don't go from Kosovo straight into Serbia unless you entered Kosovo from Serbia; go via Albania, North Macedonia or Montenegro instead.";

  const XK = {
    id: "XK", name: "Kosovo", flag: "🇽🇰", verified: "2026-12-03",
    links: [
      ["Visas (Kosovo embassies, MFA)", XK_EMB],
      ["Who needs a visa (Kosovo MFA)", "https://arkivi.mfa-ks.net/sherbimet_konsullore/503/kush-ka-nevoj-pr-viza-t-kosovs/503.html"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/kosovo/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay.";
      const sch = has(ctx, "visa:SCHENGEN", "pr:EU");
      if (nat === "XK") return { status: "citizen", summary: "Enter on your Kosovo passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (XK_FREE.has(nat) ? "You can visit without a visa, but " : "") + (p === "work" ? "working needs a temporary residence permit for employment from the Ministry of Internal Affairs, applied for on eKosova." : "studying needs a temporary residence permit for education from the Ministry of Internal Affairs, applied for on eKosova.") + (XK_VISA.has(nat) ? " You also need a long-stay (D) visa." : ""),
        auth: { name: "Temporary residence permit (" + (p === "work" ? "employment" : "education") + ")", fee: XK_VISA.has(nat) ? "Visa D €80, plus the permit fee" : "Set by the Ministry", time: "Varies", url: "https://mpb.rks-gov.net/f/45/Temporary-residence-permit-for-foreigners" },
        checklist: studyWork(p, "Valid at least 3 months after your permit ends.", [item("Criminal record certificate", ""), item("Health insurance", "")])
      };
      if (XK_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days in any 180" }),
        summary: "No visa needed." + (XK_ID.has(nat) ? " You can also enter with your biometric national ID card." : ""),
        checklist: lightChecklist({ purpose: p, passport: XK_ID.has(nat) ? "Passport or biometric national ID card, valid for your whole stay." : passport, extra: p === "transit" ? [] : [XK_REG] }),
        warn: [XK_SERBIA, ...(nat === "RS" ? ["Serbian passports issued by the Coordination Directorate (to Kosovo residents) aren't accepted."] : [])]
      };
      if (XK_VISA.has(nat) && sch) return {
        status: "resident", stay: "Up to 15 days",
        summary: "No visa needed for up to 15 days: you hold a valid multiple-entry Schengen visa or a Schengen residence permit.",
        checklist: [common.passport(passport), item("Valid Schengen multiple-entry visa or biometric residence permit", "Single-entry visas don't count."), common.ticket(), XK_REG],
        notes: ["A US, UK or Canadian visa doesn't give the same exemption."]
      };
      if (XK_VISA.has(nat)) return {
        status: "visa", stay: p === "transit" ? "Transit" : "As on your visa",
        auth: { name: "Kosovo visa (type C)", fee: "€40", time: "Apply in person, up to 3 months before travel", url: XK_EMB },
        summary: "You need a visa from a Kosovo embassy or consulate before you travel" + (p === "transit" ? ", even to transit" : "") + ". There's no eVisa or visa on arrival.",
        checklist: visitorChecklist({ purpose: p, passport: "Valid at least 3 months after you leave, with 2 blank pages.", insurance: "Health insurance is required for the visa.", extra: [XK_REG] }),
        notes: ["A valid multiple-entry Schengen visa or Schengen residence permit lets you visit for up to 15 days without a Kosovo visa."]
      };
      return {
        status: "check",
        summary: "Your nationality isn't on Kosovo's published visa lists. Ask a Kosovo embassy before you travel." + (sch ? " Your Schengen visa or residence permit may let you visit for up to 15 days." : ""),
        checklist: [common.passport(passport)], links: [["Visas (Kosovo embassies)", XK_EMB]]
      };
    }
  };

  // =====================================================================
  // KYRGYZSTAN
  // Sources (checked 2026-12-03):
  //  https://www.gov.uk/foreign-travel-advice/kyrgyzstan/entry-requirements (FCDO, 26 Nov 2026: 30 days in each 60-day period
  //    from 1 Jan 2026; register within 5 days for longer stays; 6-month passport)
  //  https://travel.gc.ca/destinations/kyrgyzstan (19 Nov 2026: 30 days in 60; eVisa for longer stays)
  //  https://mzv.gov.cz/jnp/cz/encyklopedie_statu/asie/kyrgyzstan/cestovani/visa.html (Czech MFA: 30/60 from 1 Jan 2026)
  //  https://www.evisa.e-gov.kg/get_information.php?lng=en (official eVisa, MFA: tourist up to 30 days, business up to 90,
  //    transit up to 3 days; HK/MO permanent residents and Maldives 30 days visa-free; work, student, digital nomad visas)
  // Cabinet Resolution No. 855 (31 Dec 2025) and its list of 55 countries are known only from news (kaktus.media, 24.kg), so
  // nationalities other than GB, CA and CZ on that list return "check", as do EAEU, CIS, Gulf and other reported waivers.
  // eVisa fees aren't published.
  // =====================================================================
  const KG_FREE = S("GB CA CZ");
  const KG_FREE30 = S("MV HK MO");
  const KG_REPORTED = S("AU AT BE BA VA HU DE NL GR DK IS IE ES IT KR LV LT LI LU MT MC NZ NO PL PT SG SK SI US FI FR HR CH SE EE BN JP ME AD AR BR SM CL AL BG VN IL CY MK RO TH MX AM BY KZ RU UZ RS TR UA MN SA AE QA KW OM BH TJ AZ MD GE MY CU KP LA");
  const KG_EV = "https://www.evisa.e-gov.kg/";

  const KG = {
    id: "KG", name: "Kyrgyzstan", flag: "🇰🇬", verified: "2026-12-03",
    links: [
      ["Kyrgyzstan eVisa (Ministry of Foreign Affairs)", KG_EV],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/kyrgyzstan/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with 2 blank pages.";
      if (nat === "KG") return { status: "citizen", summary: "Enter on your Kyrgyz passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work visa and a permit. Since May 2026 the Ministry of Foreign Affairs issues a single residence and work permit." : "Study needs a student visa (S) through the official eVisa system, then registration for your stay.",
        auth: { name: p === "work" ? "Work visa + unified permit" : "Student visa (S)", fee: "Depends on visa type", time: "Varies", url: KG_EV },
        checklist: studyWork(p, passport, [])
      };
      if (KG_FREE.has(nat) || KG_FREE30.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: KG_FREE.has(nat) ? "Up to 30 days in each 60-day period" : "Up to 30 days" }),
        summary: "No visa needed." + (nat === "HK" || nat === "MO" ? " This applies to permanent residents." : ""),
        checklist: lightChecklist({ purpose: p, passport }),
        notes: ["For longer stays, get an eVisa before you travel. Overstaying brings fines and possible deportation."]
      };
      if (KG_REPORTED.has(nat)) return {
        status: "check",
        summary: "Kyrgyzstan changed its visa-free rules on 1 January 2026, and your nationality is reported to be visa-free, but we couldn't read the official list. Check with a Kyrgyz embassy or apply for an eVisa to be safe.",
        checklist: [common.passport(passport)], links: [["Kyrgyzstan eVisa (official)", KG_EV]],
        notes: ["The UK and Canada confirm the new limit for their citizens: 30 days in each 60-day period."]
      };
      return {
        status: "evisa", stay: p === "transit" ? "Up to 3 days (transit visa)" : p === "business" ? "Up to 90 days" : "Up to 30 days",
        auth: { name: "Kyrgyzstan eVisa (" + (p === "transit" ? "transit" : p === "business" ? "business" : "tourist") + ")", fee: "Depends on visa type (shown when you apply)", time: "Apply well ahead", url: KG_EV },
        summary: "Apply online for an eVisa before you travel. The portal confirms whether your nationality is eligible and whether you need an invitation letter.",
        checklist: lightChecklist({ purpose: p, passport: "Valid at least 6 months after your visa ends, with 2 blank pages.", auth: item("Approved eVisa", "Print it.", KG_EV) }),
        notes: ["Citizens of India and China with long-term US, UK or Schengen visas were given 7 days visa-free in 2023, but we couldn't confirm the rule is still in force."]
      };
    }
  };

  // =====================================================================
  // LAOS
  // Sources (checked 2026-12-03):
  //  https://laoevisa.gov.la/info and https://laoevisa.gov.la/faq (official eVisa: 30 days single entry, about 3 working days,
  //    used within 60 days, 9 accepted ports, fee non-refundable) ; https://laoevisa.gov.la/fee-calculator (nationalities offered)
  //  https://www.gov.uk/foreign-travel-advice/laos/entry-requirements (FCDO, 26 Nov 2026: visa needed; visa on arrival or eVisa,
  //    30 days; LDIF digital form; 6 months + 2 pages) ; https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Laos.html
  //  https://travel.gc.ca/destinations/laos (visa on arrival at main airports and many land borders)
  //  https://www.mfa.gov.sg/countries-regions/l/lao-peoples-democratic-republic/travel-page (3 Dec 2026: Singapore 30 days)
  //  https://kpl.gov.la/EN/detail.aspx?id=94709 (Timor-Leste 30 days) ; https://kpl.gov.la/En/detail.aspx?id=17005 (Russia)
  //  https://www.anzen.mofa.go.jp/info/pcsafetymeasure_020.html (Japan MOFA: 15 days, Dec 2024)
  //  https://um.dk/rejse-og-ophold/rejse-til-udlandet/pas-og-visum/laos/ (2024 Nordic exemption ended; visa needed)
  //  ASEAN Framework Agreement on Visa Exemption (2006): ASEAN nationals at least 14 days.
  // Korea, Switzerland, Luxembourg and Mongolia (reported visa-free) return "check", as do nationalities not offered by the eVisa
  // portal. Visa-on-arrival fees aren't officially published. Transit returns "check".
  // =====================================================================
  const LA_ASEAN = S("BN KH ID MY MM PH TH VN");
  const LA_FREE = { SG: "Up to 30 days", TL: "Up to 30 days", RU: "Up to 30 days", JP: "At least 15 days (30 days reported since June 2025)" };
  const LA_UNSURE = S("KR CH LU MN");
  const LA_EVISA = S("AL AD AO AG AR AM AU AT AZ BS BH BB BY BE BZ BJ BT BO BA BW BR BN BG BF KH CA CV CF TD CL CN CO KM CR HR CU CY CZ KP CD DK DJ DM DO EC EG SV GQ ER EE ET FJ FI FR GA GM GE DE GR GD GT GY HT HN HK HU IS IN ID IE IL IT JM JP KZ KE KI KW KG LV LI LT LU MO MK MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MM NA NP NL NZ NI NO OM PW PS PA PG PY PE PH PL PT QA KR XK RO RU RW KN LC VC WS SM ST SA RS SC SG SK SI SB ZA ES LK SE CH TW TJ TH TL TG TT TN TR TM TV UA AE GB TZ US UY UZ VU VE VN");
  const LA_EV = "https://laoevisa.gov.la/";

  const LA = {
    id: "LA", name: "Laos", flag: "🇱🇦", verified: "2026-12-03",
    links: [
      ["Lao eVisa (official)", LA_EV],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/laos/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with 2 blank pages.";
      const ldif = item("Lao Digital Immigration Form (LDIF)", "Fill it in online within 3 days before you arrive and before you leave (main airports and Friendship Bridge I).");
      if (nat === "LA") return { status: "citizen", summary: "Enter on your Lao passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "You need a " + (p === "work" ? "work visa and work permit, arranged by your employer" : "student visa, arranged with your school") + " before you travel. We couldn't read the official permit pages, so ask a Lao embassy.",
        auth: { name: p === "work" ? "Work visa + work permit" : "Student visa", fee: "Set by the Lao authorities", time: "Varies", url: LA_EV },
        checklist: studyWork(p, passport, [ldif])
      };
      if (LA_FREE[nat] || LA_ASEAN.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: LA_FREE[nat] || "At least 14 days (ASEAN agreement)" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [ldif] })
      };
      if (p === "transit" || LA_UNSURE.has(nat) || !LA_EVISA.has(nat)) return {
        status: "check",
        summary: p === "transit" ? "We couldn't find official transit rules for Laos. Ask your airline."
          : LA_UNSURE.has(nat) ? "Your nationality is reported to be visa-free for a short stay, but we couldn't confirm it officially. Ask a Lao embassy, or get an eVisa to be safe."
          : "Your nationality isn't offered by the Lao eVisa portal. Ask a Lao embassy for a visa before you travel.",
        checklist: [common.passport(passport), ldif], links: [["Lao eVisa (official)", LA_EV]]
      };
      return {
        status: "evisa", stay: "Up to 30 days (extendable twice)",
        auth: { name: "Lao eVisa", fee: "Shown by the portal's fee calculator (non-refundable)", time: "About 3 working days", url: LA_EV },
        summary: "Apply online for an eVisa and print the approval letter. You can enter only through the 9 ports the portal lists." + (p === "business" ? " Business visas must be arranged in advance." : ""),
        checklist: lightChecklist({ purpose: p, passport, auth: item("eVisa approval letter", "Without it you'll be refused entry.", LA_EV), extra: [common.photo("4x6 cm, taken in the last 6 months."), ldif] }),
        notes: ["Visa on arrival (30 days) is also possible at Vientiane, Luang Prabang and Pakse airports and many land borders, with a passport photo and cash. The fee isn't published officially.", "Overstaying is fined, and long overstays can lead to deportation."]
      };
    }
  };

  // ---------- Batch 13 shared groups ----------
  const ARAB_ASIA = S("SA KW AE BH QA OM YE IQ SY LB JO PS");
  const ISRAEL_STAMP = "Evidence of travel to Israel (an Israeli stamp or visa, or an Egyptian or Jordanian stamp from a crossing with Israel) can get you refused entry.";

  // =====================================================================
  // LEBANON
  // Sources (checked 2026-12-04):
  //  https://general-security.gov.lb/en/posts/38 (General Security, "Countries that have the right to a Lebanese visa", undated:
  //    Art. 1 GCC 6 months, Jordan 3 months; Art. 2 free 1-month visa at entry, extendable to 3; Art. 2 §2 conditions for women
  //    17-45 from listed countries; Türkiye 3 months; Art. 5 GCC residents in listed professions; Art. 7 prior authorisation;
  //    Art. 8 visa at entry with ticket, hotel and US$2,000; Art. 11 all others visa from an embassy or GS)
  //  https://www.general-security.gov.lb/en/posts/61 (embassy visa documents) ; https://www.general-security.gov.lb/en/posts/159 (visa types:
  //    transit, student 34, work, business 229 bis)
  //  https://www.gov.uk/foreign-travel-advice/lebanon/entry-requirements (FCDO, 26 Nov 2026: free visa at Beirut airport, Israel stamps)
  //  https://travel.gc.ca/destinations/lebanon (18 Nov 2026: 6-month passport, Israel, dual nationals treated as Lebanese)
  // GH, NG, EG, CI, KM and SD appear both in Art. 8 and in the prior-authorisation lists (Art. 7 / 10), so they return "check".
  // Israeli nationals aren't on any list and return "check". Transit returns "check".
  // =====================================================================
  const LB_FREE_VISA = S("AD AG AR AM AU AT AZ BS BB BY BE BZ BT BR BG CA CL CN CR HR CY CZ DK EE FI FR GE DE GB GR NL HK HU IS IQ IE IT JP KG LV LI LT LU MO MK MY MT MX MD MC ME NZ NO PA PY PE PL PT RO RU WS SM RS SG SK SI KR ES KN SE CH TJ TM UA UY US UZ VE");
  const LB_WOMEN_COND = S("AM AZ BY BG CN HR CZ EE GE HK HU KG LV LT MO MK MD ME PL RU RO RS SK SI TJ UA TM UZ");
  const LB_COND = S("DZ DJ LY MA MR SO TN YE");
  const LB_CONFLICT = S("GH NG EG CI KM SD");
  const LB_GS = "https://general-security.gov.lb/en/posts/38";

  const LB = {
    id: "LB", name: "Lebanon", flag: "🇱🇧", verified: "2026-12-04",
    links: [
      ["Visa rules by nationality (General Security)", LB_GS],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/lebanon/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive.";
      if (nat === "LB") return { status: "citizen", summary: "Enter on your Lebanese passport. Dual nationals are treated as Lebanese." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs prior approval from General Security and the Ministry of Labour, then a work visa. Your employer starts the process." : "Study needs a student visa: an admission letter from an institution accredited in Lebanon and proof of funds.",
        auth: { name: p === "work" ? "Work visa (GS + Ministry of Labour approval)" : "Student visa", fee: "Set by General Security", time: "Varies", url: "https://www.general-security.gov.lb/en/posts/159" },
        checklist: studyWork(p, passport, [item("Proof of funds", p === "study" ? "Not needed if you hold a scholarship." : "")]),
        warn: [ISRAEL_STAMP]
      };
      if (GCC.has(nat) || nat === "JO") return {
        status: "free", ...(p === "transit" ? {} : { stay: nat === "JO" ? "Up to 3 months (extendable to 1 year)" : "Up to 6 months (extendable to 1 year)" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport }), warn: [ISRAEL_STAMP]
      };
      if (p === "transit" || nat === "IL" || LB_CONFLICT.has(nat)) return {
        status: "check",
        summary: p === "transit" ? "Lebanon has a transit visa (you need a visa for your next country and an onward ticket), but we couldn't confirm when it's needed. Ask your airline or General Security."
          : nat === "IL" ? "Travel between Israel and Lebanon is illegal under Lebanese law. Israeli citizens can't expect to be admitted."
          : "General Security's list puts your nationality both under visa at entry (with conditions) and under prior authorisation. Ask a Lebanese embassy before you travel.",
        checklist: [common.passport(passport)], links: [["Visa rules (General Security)", LB_GS]], warn: [ISRAEL_STAMP]
      };
      if (LB_FREE_VISA.has(nat) || nat === "TR") return {
        status: "voa", stay: nat === "TR" ? "Up to 3 months" : "1 month (extendable to 3 months)",
        auth: { name: nat === "TR" ? "Free multiple-entry tourist visa" : "Free visa at entry", fee: "Free", time: "At Beirut airport or a border post", url: LB_GS },
        summary: "You get a free visa when you arrive.",
        checklist: lightChecklist({ purpose: p, passport }),
        warn: [ISRAEL_STAMP],
        notes: [...(LB_WOMEN_COND.has(nat) ? ["Women aged 17 to 45 must show a non-refundable return ticket and a hotel booking or a clear address in Lebanon."] : []),
          "Overstay fines are paid at the airport, in Lebanese pounds only."]
      };
      if (LB_COND.has(nat)) return {
        status: "voa", stay: "1 month (extendable to 3 months)",
        auth: { name: "Visa at entry (with conditions)", fee: "Free", time: "At the port of entry", url: LB_GS },
        summary: "You can get a visa when you arrive, if you show a return ticket, a hotel booking or address, and US$2,000 in cash.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("US$2,000 cash or a bank-certified cheque", "Not needed if you already hold a visa from a Lebanese embassy or General Security.")] }),
        warn: [ISRAEL_STAMP]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: "Lebanese visa (embassy) or General Security prior authorisation", fee: "Not published", time: "Apply at least 1 month before travel", url: "https://www.general-security.gov.lb/en/posts/61" },
        summary: "You need a visa from a Lebanese embassy, or prior authorisation from General Security, before you travel.",
        checklist: visitorChecklist({ purpose: p, passport, photoSpec: "3.5 x 4.5 cm.", extra: [item("Residence permit", "If you apply outside your own country: valid at least 6 more months.")] }),
        warn: [ISRAEL_STAMP],
        notes: [...(has(ctx, "pr:AE") ? ["GCC residents in certain professions can get an 11-month visa at entry. Check the list of professions on General Security's page."] : [])]
      };
    }
  };

  // =====================================================================
  // LESOTHO
  // Sources (checked 2026-12-04):
  //  https://www.homeaffairs.gov.ls/do-i-need-a-visa/ (Ministry of Home Affairs: visa-abolition and some Commonwealth countries exempt;
  //    no list) ; https://www.homeaffairs.gov.ls/wp-content/uploads/2021/09/REQUIREMENTS-OF-VISA-APPLICATION-REVISED-PDF.pdf (visa types)
  //  https://lesothohc.org.uk/visa-quick-checker/ (Lesotho High Commission London, 4 Jun 2025: partial exempt list, 90 and 14 days)
  //  https://lesothohc.org.uk/types-of-visas/ (eVisa suspended; apply by email; US$150 single / US$250 multiple; 5+ working days)
  //  https://www.gov.uk/foreign-travel-advice/lesotho/entry-requirements (FCDO, 26 Nov 2026: UK 90 days; travel through South Africa; 4 blank pages)
  //  https://travel.gc.ca/destinations/lesotho (15 Oct 2026: Canada 30 days) ; https://www.trade.gov/country-commercial-guides/lesotho-business-travel (US 90 days)
  // The official exempt list is partial (cut off after "Israel"), so unlisted nationalities, including South Africa, return "check".
  // Transit returns "check".
  // =====================================================================
  const LS_FREE90 = S("GB US AG BS BB BZ BW BN DO FJ GH GD GY HK IE IL");
  const LS_FREE14 = S("BE CZ DK FI FR DE IS IT LU NL NZ KR SE CH NO PT ES");
  const LS_HC = "https://lesothohc.org.uk/visa-quick-checker/";
  const LS_SA = "All routes into Lesotho go through South Africa, so you also need to meet South Africa's entry rules.";

  const LS = {
    id: "LS", name: "Lesotho", flag: "🇱🇸", verified: "2026-12-04",
    links: [
      ["Do I need a visa? (Ministry of Home Affairs)", "https://www.homeaffairs.gov.ls/do-i-need-a-visa/"],
      ["Visa checker (Lesotho High Commission, London)", LS_HC]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with 4 blank pages (Lesotho and South Africa both stamp it).";
      if (nat === "LS") return { status: "citizen", summary: "Enter on your Lesotho passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (p === "work" ? "Work needs a visa for employment and a work permit." : "Study needs a student visa: admission letter, proof of sponsorship, a medical report and medical insurance.") + " Residence permits are applied for after you arrive.",
        auth: { name: p === "work" ? "Work visa + work permit" : "Student visa", fee: "Set by the Ministry of Home Affairs", time: "At least 5 working days", url: "https://www.homeaffairs.gov.ls/wp-content/uploads/2021/09/REQUIREMENTS-OF-VISA-APPLICATION-REVISED-PDF.pdf" },
        checklist: studyWork(p, passport, p === "study" ? [item("Medical report and medical insurance", "")] : []), notes: [LS_SA]
      };
      const free = LS_FREE90.has(nat) || LS_FREE14.has(nat) || nat === "CA";
      if (free) return {
        status: "free", ...(p === "transit" ? {} : { stay: nat === "CA" ? "Up to 30 days" : LS_FREE90.has(nat) ? "Up to 90 days" : "Up to 14 days" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport }), notes: [LS_SA, "Extend your stay at the Visa Application Centre in Maseru before it ends. Overstaying can mean detention and fines."]
      };
      return {
        status: "check",
        summary: p === "transit" ? "We couldn't find official transit rules for Lesotho. Ask your airline." : "Lesotho's official list of visa-free countries is only partly published, and your nationality isn't on the part we could read. If you need a visa, apply by email to the Ministry of Home Affairs (the eVisa is suspended): US$150 single entry, US$250 multiple entry.",
        checklist: [common.passport(passport)], links: [["Visa checker (Lesotho High Commission)", LS_HC], ["Visa types and how to apply", "https://lesothohc.org.uk/types-of-visas/"]],
        notes: [LS_SA]
      };
    }
  };

  // =====================================================================
  // LIBERIA
  // Sources (checked 2026-12-04):
  //  https://liberianembassyus.org/page/visa (Embassy of Liberia, Washington: ECOWAS passports need no visa; yellow fever for all
  //    entrants; 12 working days) ; https://embassyofliberia.be/visiting-tourism/ (Brussels: fees, 7 working days)
  //  https://lis.gov.lr/visa and https://visaonarrival.lis.gov.lr (Liberia Immigration Service: e-VOA pre-approval since 11 Mar 2025,
  //    US$102.50, Roberts International Airport only, 30 or 90 days, apply 7 days to 3 months ahead; not for nationals of countries
  //    with a Liberian embassy)
  //  https://www.gov.uk/foreign-travel-advice/liberia/entry-requirements (FCDO, 11 Nov 2026) ; https://travel.gc.ca/destinations/liberia (1 Dec 2026)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Liberia.html
  //  https://www.auswaertiges-amt.de/DE/Laenderinformationen/00-SiHi/LiberiaSicherheit.html (4 Dec 2026: border visa on arrival ended)
  // Which countries have a Liberian embassy isn't published, so the visa result names both routes. Burkina Faso, Mali and Niger
  // (left ECOWAS) return "check". Transit returns "check".
  // =====================================================================
  const LR_EVOA = "https://visaonarrival.lis.gov.lr";

  const LR = {
    id: "LR", name: "Liberia", flag: "🇱🇷", verified: "2026-12-04",
    links: [
      ["Visas (Liberia Immigration Service)", "https://lis.gov.lr/visa"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/liberia/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you leave, with a blank page for each entry.";
      const yf = item("Yellow fever certificate", "Required for all arrivals.");
      if (nat === "LR") return { status: "citizen", summary: "Enter on your Liberian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (ECOWAS.has(nat) ? "You can visit without a visa, but " : "") + (p === "work" ? "work needs a work permit from the Ministry of Labour and a residence permit from the Liberia Immigration Service." : "longer stays need a residence permit. We couldn't find an official student visa page, so ask a Liberian embassy."),
        auth: { name: p === "work" ? "Work permit + residence permit" : "Residence permit (study)", fee: "Set by the Liberian authorities", time: "Varies", url: "https://lis.gov.lr/visa" },
        checklist: studyWork(p, passport, [yf])
      };
      if (ECOWAS.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days (ECOWAS)" }),
        summary: "No visa needed: ECOWAS citizens move freely.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (AES.has(nat)) return {
        status: "check",
        summary: "Your country left ECOWAS in January 2025, and we couldn't confirm Liberia's current rules for its citizens. Ask a Liberian embassy.",
        checklist: [common.passport(passport), yf], links: [["Visas (Liberia Immigration Service)", "https://lis.gov.lr/visa"]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official transit rules for Liberia. The e-VOA pre-approval covers transit too. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf], links: [["e-VOA pre-approval (official)", LR_EVOA]]
      };
      return {
        status: "visa", stay: "As on your visa (e-VOA: 30 or 90 days, set at the airport)",
        auth: { name: "Liberian visa (embassy) or e-VOA pre-approval", fee: "Embassy: varies (e.g. €100 single entry in Brussels). e-VOA: US$102.50", time: "Embassy: 7 to 12 working days. e-VOA: apply 7 days to 3 months ahead", url: LR_EVOA },
        summary: "You need a visa before you travel. Apply at a Liberian embassy. If there's no Liberian embassy in your country, apply online for an e-VOA pre-approval and collect the visa at Roberts International Airport." + (nat === "US" ? " US passports can get a 3-year visa." : ""),
        checklist: visitorChecklist({ purpose: p, passport, extra: [yf] }),
        notes: ["Without a visa or pre-approval you may be sent back on arrival.", "Extensions (up to 60 days, US$25) are at the immigration office in Monrovia."]
      };
    }
  };

  // =====================================================================
  // LIBYA
  // Sources (checked 2026-12-04):
  //  https://lana.gov.ly/post.php?lang=ar&id=359180 (LANA state news agency, 11 Jun 2026: Government circular suspends visas on
  //    arrival at airports pending review)
  //  https://www.gov.uk/foreign-travel-advice/libya/entry-requirements and https://www.gov.uk/foreign-travel-advice/libya (FCDO:
  //    visa needed; police registration within a week; Israel stamps; advice against travel)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Libya.html (Do not travel)
  //  https://travel.gc.ca/destinations/libya (1 Dec 2026: avoid all travel; embassy visas about 20 working days)
  //  https://www.smartraveller.gov.au/destinations/africa/libya ; https://www.auswaertiges-amt.de/de/service/laender/libyen-node/libyensicherheit-219624 (3 Dec 2026)
  // The eVisa portal (evisa.gov.ly) couldn't be read and no official visa-free list was found, so reported waivers (TN, DZ, MR, BY,
  // EG, TR, MY) return "check". Israel and transit return "check".
  // =====================================================================
  const LY_REPORTED = S("TN DZ MR BY EG TR MY");
  const LY_WARN = "Most governments advise against all travel to Libya (armed conflict, kidnapping, terrorism). Many have no embassy there.";

  const LY = {
    id: "LY", name: "Libya", flag: "🇱🇾", verified: "2026-12-04",
    links: [
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/libya/entry-requirements"],
      ["Travel advice (travel.gc.ca)", "https://travel.gc.ca/destinations/libya"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with a blank page for each stamp.";
      const reg = item("Police registration", "Register with the police within a week of arriving. Your host or travel agency usually does it.");
      if (nat === "LY") return { status: "citizen", summary: "Enter on your Libyan passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "You need a " + (p === "work" ? "work visa sponsored by a company operating in Libya" : "student visa") + " before you travel. We couldn't find official permit pages, so ask a Libyan embassy.",
        auth: { name: p === "work" ? "Work visa (sponsored)" : "Student visa", fee: "Set by the Libyan authorities", time: "Weeks to months", url: "https://travel.gc.ca/destinations/libya" },
        checklist: studyWork(p, passport, [reg]), warn: [LY_WARN, ISRAEL_STAMP]
      };
      if (p === "transit" || nat === "IL" || LY_REPORTED.has(nat)) return {
        status: "check",
        summary: p === "transit" ? "We couldn't find official transit rules for Libya. Ask your airline."
          : nat === "IL" ? "Israeli citizens can't expect to be admitted to Libya."
          : "Your nationality is reported to have visa-free entry (sometimes only at certain airports, or by age or sex), but we couldn't confirm it officially. Ask a Libyan embassy.",
        checklist: [common.passport(passport), reg], links: [["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/libya/entry-requirements"]],
        warn: [LY_WARN, ISRAEL_STAMP]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: "Libyan visa (embassy, or sponsored eVisa)", fee: "Not published officially", time: "About 20 working days at an embassy", url: "https://www.gov.uk/foreign-travel-advice/libya/entry-requirements" },
        summary: "You need a visa before you travel. Visas on arrival at airports were suspended in June 2026. Apply in person at a Libyan embassy; business visas need a Libyan sponsor.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [reg] }),
        warn: [LY_WARN, ISRAEL_STAMP],
        notes: ["An eVisa portal (evisa.gov.ly, usually through a licensed tour operator) is reported, but we couldn't confirm how it works now.", "A visa issued abroad may not be recognised in every part of Libya.", "Libyan dinars can't be brought in or taken out."]
      };
    }
  };

  // =====================================================================
  // MADAGASCAR
  // Sources (checked 2026-12-04):
  //  https://www.auswaertiges-amt.de/de/service/laender/madagaskar-node/madagaskarsicherheit/207960 (German Foreign Office, 4 Dec 2026:
  //    visa on arrival at international airports, €30 / 15 days, €35 / 30, €40 / 60, €50 / 90; or eVisa; DR Congo travellers refused)
  //  https://www.gov.uk/foreign-travel-advice/madagascar/entry-requirements (FCDO, 16 Nov 2026: 15 days with €10 fee; extend to 90 days;
  //    Kenya/Nigeria/DR Congo health rules)
  //  https://travel.gc.ca/destinations/madagascar (1 Dec 2026) ; https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Madagascar.html
  //  https://www.mdg-london.org/visas (Embassy, London: transformable visa, immigrant visa for long stays; embassy fees Jan 2026)
  // The official eVisa portal (evisamada.gov.mg) couldn't be read. The FCDO's 15-day €10 rule conflicts with the German fee table;
  // the German table (newer, Feb 2026 fees) is used. Transit returns "check".
  // =====================================================================
  const MG_EV = "https://evisamada.gov.mg";

  const MG = {
    id: "MG", name: "Madagascar", flag: "🇲🇬", verified: "2026-12-04",
    links: [
      ["Madagascar eVisa (official)", MG_EV],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/madagascar/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with 2 blank pages (3 to be safe).";
      const yf = item("Yellow fever certificate", "If you arrive from, or transited through, a yellow fever country (e.g. via Addis Ababa or Nairobi).");
      const health = "If you've been in or through the DR Congo in the last 21 days you may be refused entry. Kenya or Nigeria in the last 21 days means a health form and monitoring.";
      if (nat === "MG") return { status: "citizen", summary: "Enter on your Malagasy passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "Get a 1-month \"transformable\" visa from a Madagascar embassy, then apply in Madagascar to the Ministry of the Interior for an immigrant (long-stay) visa and resident card. This can't be done at the airport.",
        auth: { name: "Transformable visa, then immigrant visa", fee: "Set by the embassy and the Ministry of the Interior", time: "Embassy: 3 to 7 working days", url: "https://www.mdg-london.org/visas" },
        checklist: studyWork(p, passport, [yf])
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official transit rules for Madagascar. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf], links: [["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/madagascar/entry-requirements"]], warn: [health]
      };
      return {
        status: "voa", stay: "Up to 90 days (you choose 15, 30, 60 or 90)",
        auth: { name: "Visa on arrival or eVisa", fee: "€30 (15 days), €35 (30), €40 (60), €50 (90). Cash on arrival in EUR, USD or ariary; no cards", time: "At the airport, or online before you go", url: MG_EV },
        summary: "Get a visa when you land at an international airport, or apply for an eVisa beforehand." + (nat === "GB" ? " The UK FCDO still describes a 15-day stay for a €10 fee, but Madagascar's fees rose in February 2026." : ""),
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        warn: [health],
        notes: ["For stays over 90 days, or if you might change your status, get a visa from an embassy before you travel."]
      };
    }
  };

  // =====================================================================
  // MALAWI
  // Sources (checked 2026-12-04):
  //  https://embassymalawi.be/wp-content/uploads/2020/07/IMMIGRATION-AMENDMENT-REGULATIONS-2025_125837_260102_154611-2.pdf
  //    (Immigration (Amendment) Regulations, G.N. 1/2026, 2 Jan 2026: visas required by all except the listed countries, and SADC
  //    and COMESA nationals whose countries don't require visas from Malawians)
  //  https://malawihighcommission.co.uk/index.php/visa (Malawi High Commission London, 2026: exempt SADC/COMESA, Category 1 list)
  //  https://evisa.gov.mw/ and /Aboutus (public notice from 24 Feb 2026: Category One visa before departure; Category Two visa on
  //    arrival) ; https://evisa.gov.mw/Faq (3 working days; transit $50, single $50, 6-month multiple $150, 12-month $250)
  //  https://www.immigration.gov.mw/visa/visa-fees/ (single entry $75) ; https://www.immigration.gov.mw/visa/types-of-malawi-visa/
  //  https://www.gov.uk/foreign-travel-advice/malawi/entry-requirements (FCDO, 26 Nov 2026) ; https://travel.gc.ca/destinations/malawi (23 Nov 2026)
  // The official category lists aren't published on evisa.gov.mw. The High Commission's Category 1 list is used; nationalities it
  // puts in both categories (CO, QA, RS, AE), "Osman" (OM), and those on neither official list (KM, MG, IL, KN, NR, WS, TV) return "check".
  // =====================================================================
  const MW_FREE = S("AG BS BB BZ BJ DM EC FJ GM GH GD HT HK JM KI MY PH SG LC VC TT VU BW KE LS MU MZ NA SC ZA SZ TZ UG ZM ZW");
  const MW_CAT1 = S("AF DZ AO BD BF BI CF CM TD CN CU CD DJ EG ET ER IN IQ IR KZ LB LR LY ML MR MA NE NG NP PK PS RU RW SN LK SO SY SD SS TJ TG TN TR TM UA UZ YE");
  const MW_UNSURE = S("CO QA RS AE OM KM MG IL KN NR WS TV");
  const MW_EV = "https://evisa.gov.mw/";

  const MW = {
    id: "MW", name: "Malawi", flag: "🇲🇼", verified: "2026-12-04",
    links: [
      ["Malawi eVisa (official)", MW_EV],
      ["Visa checker (eVisa portal)", "https://evisa.gov.mw/VisaAssistance"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/malawi/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with 2 blank pages.";
      const yf = item("Yellow fever certificate", "If you arrive from, or transited through, a yellow fever country.");
      const fee = p === "transit" ? "US$50 (transit, 7 days)" : "US$50 single entry (US$75 on immigration.gov.mw), US$150 multiple 6 months, US$250 multiple 12 months";
      if (nat === "MW") return { status: "citizen", summary: "Enter on your Malawian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (MW_FREE.has(nat) ? "You can visit without a visa, but " : "") + (p === "work" ? "work needs a Temporary Employee Permit (TEP), applied for online." : "study needs a Student Permit, applied for online."),
        auth: { name: p === "work" ? "Temporary Employee Permit" : "Student Permit", fee: "Set by the Department of Immigration", time: "Varies", url: p === "work" ? "https://www.immigration.gov.mw/permits/temporary-employee-permit/" : "https://www.immigration.gov.mw/permits/student-permit/" },
        checklist: studyWork(p, passport, [item("Online application (ePermit)", "", "https://epermit.gov.mw"), yf])
      };
      if (MW_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Set by the immigration officer" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (MW_UNSURE.has(nat)) return {
        status: "check",
        summary: "We couldn't confirm whether your nationality can get a visa on arrival or must get one before travel. Use the official eVisa checker, or apply for an eVisa to be safe.",
        checklist: [common.passport(passport), yf], links: [["Visa checker (official)", "https://evisa.gov.mw/VisaAssistance"]]
      };
      if (MW_CAT1.has(nat)) return {
        status: "evisa", stay: p === "transit" ? "Up to 7 days" : "Up to 3 months (single entry)",
        auth: { name: "Malawi eVisa (" + (p === "transit" ? "transit" : "single or multiple entry") + ")", fee, time: "About 3 working days", url: MW_EV },
        summary: "Get your visa online before you travel. Your nationality isn't eligible for a visa on arrival.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("eVisa approval letter", "Print it or carry it on your phone.", MW_EV), extra: [yf] }),
        notes: ["Malawi updated its visa categories during 2026. Confirm with the official eVisa checker before you fly."]
      };
      return {
        status: "voa", stay: p === "transit" ? "Up to 7 days" : "Up to 3 months (single entry)",
        auth: { name: "Visa on arrival or eVisa", fee: fee + ". On arrival: US dollars cash only", time: "At designated ports, or about 3 working days online", url: MW_EV },
        summary: "You need a visa, but you can get it when you arrive, or online beforehand (recommended).",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        notes: ["Malawi updated its visa categories during 2026. Confirm with the official eVisa checker before you fly."]
      };
    }
  };

  // =====================================================================
  // MALI
  // Sources (checked 2026-12-04):
  //  https://maliembassy.us/visas/ (Embassy of Mali, Washington, undated; fees from 1 Dec 2023: no visa for ECOWAS citizens and DZ,
  //    CM, AD, MC, TD, GM, MA, MR, TN; no visa on arrival)
  //  https://maliembassy.us/mali-foreign-ministry-communique-suspension-of-entry-for-u-s-nationals-jan-2-2026/ (communiqué: entry
  //    of US nationals suspended, reciprocity)
  //  https://www.gov.uk/foreign-travel-advice/mali/entry-requirements (FCDO, 30 Oct 2026: visa applied for and paid online on the
  //    MFA portal https://diplomatiemdc.gouv.ml/vitrine/; yellow fever certificate)
  //  https://travel.gc.ca/destinations/mali (avoid all travel; visa before arrival; yellow fever for all)
  //  https://www.auswaertiges-amt.de/de/service/laender/mali-node/malisicherheit-208258 (4 Dec 2026: yellow fever from 9 months)
  // Burkina Faso and Niger (AES partners) are treated as visa-free. Maximum stays aren't published. Exceptions to the US
  // suspension aren't official. Transit returns "check".
  // =====================================================================
  const ML_FREE = union(ECOWAS, AES, S("DZ CM AD MC TD MA MR TN"));
  const ML_PORTAL = "https://diplomatiemdc.gouv.ml/vitrine/";
  const ML_WARN = "Most governments advise against all travel to Mali (terrorism, kidnapping, armed conflict).";

  const ML = {
    id: "ML", name: "Mali", flag: "🇲🇱", verified: "2026-12-04",
    links: [
      ["Visa portal (Mali Ministry of Foreign Affairs)", ML_PORTAL],
      ["Visas (Embassy of Mali, Washington)", "https://maliembassy.us/visas/"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/mali/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive.";
      const yf = item("Yellow fever certificate", "Required for everyone aged 9 months and over.");
      if (nat === "ML") return { status: "citizen", summary: "Enter on your Malian passport or ID card." };
      if (nat === "US") return {
        status: "banned",
        summary: "Mali suspended entry and visas for US citizens from 30 December 2025, in response to US restrictions on Malians. Any exceptions aren't published officially.",
        checklist: [common.passport(passport), yf], links: [["Mali Foreign Ministry communiqué (Embassy of Mali)", "https://maliembassy.us/mali-foreign-ministry-communique-suspension-of-entry-for-u-s-nationals-jan-2-2026/"]],
        warn: [ML_WARN]
      };
      if (p === "work" || p === "study") return {
        status: ML_FREE.has(nat) ? "check" : "permit",
        summary: (ML_FREE.has(nat) ? "You can visit without a visa, but " : "You need a visa before you travel, and ") + "we couldn't find an official page on Mali's " + (p === "work" ? "work and residence permits" : "student visas") + ". Ask a Malian embassy.",
        auth: { name: p === "work" ? "Work authorisation + residence card" : "Student visa", fee: "Set by the Malian authorities", time: "Varies", url: ML_PORTAL },
        checklist: studyWork(p, passport, [yf]), links: [["Visa portal (official)", ML_PORTAL]], warn: [ML_WARN]
      };
      if (ML_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Not published" }),
        summary: "No visa needed. You can enter with your passport or national ID card." + (ECOWAS.has(nat) ? " Mali left ECOWAS in 2025 but said ECOWAS citizens keep visa-free entry." : ""),
        checklist: lightChecklist({ purpose: p, passport: "Passport or national ID card, valid for your whole stay.", extra: [yf] }), warn: [ML_WARN]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official transit rules for Mali. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf], links: [["Visa portal (official)", ML_PORTAL]], warn: [ML_WARN]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: "Malian visa (entry permit)", fee: "Shown when you apply", time: "Apply well ahead", url: ML_PORTAL },
        summary: "You need a visa before you travel. There's no visa on arrival. Apply and pay online on the Ministry of Foreign Affairs portal, or at a Malian embassy.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [yf] }), warn: [ML_WARN]
      };
    }
  };

  // =====================================================================
  // MARSHALL ISLANDS
  // Sources (checked 2026-12-04):
  //  https://rmiimmigration.org/wp-content/uploads/2024/04/VOA-MARCH-2024.pdf (RMI Division of Immigration, March 2024: Compact
  //    exemption US/FM/PW; 90-day waiver in 180 for EU, UK, TW, GT; 90-day visa on arrival list, fee waived; 6-month passport)
  //  https://rmiimmigration.org/?p=658 (visas: V-1 US$100, T-1 transit up to 3 days, apply by email) ; https://rmiimmigration.org/?p=330
  //    (work permit, E-1 employment, S-1 student visas) ; https://www.rmiembassyus.org/consular (B-1 US$300, US$20 departure fee)
  //  https://www.gov.uk/foreign-travel-advice/marshall-islands/entry-requirements (FCDO, 25 Nov 2026: UK 90 days; ESTA via Guam/Hawaii)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/MarshallIslands.html
  // Visa-on-arrival list entries without an ISO code here (Cook Islands, Niue, New Caledonia, French Polynesia, Order of Malta)
  // are left out. Work/study for Compact citizens and transit for visa nationals return "check".
  // =====================================================================
  const MH_COMPACT = S("US FM PW");
  const MH_WAIVER = union(EU, S("GB TW GT"));
  const MH_VOA = S("AD DZ AR AU AZ BB BZ BA BN KH CA CV CL CO CR CU DO EC SV EG BR FJ GE GT HN IS IN ID IL JP KZ SZ MA TO KI XK KW KG LB LI MK MY MV MX MN MM NR NZ NI NO UY PG PY PE PH MC KR MU TR RU WS SC SG SB ZA KN LC VC CH TJ TH TL VA TM TV UA AE VU VN");
  const MH_IMM = "https://rmiimmigration.org/?p=658";
  const MH_US = "If you fly through Guam or Honolulu, you need a US visa or ESTA.";

  const MH = {
    id: "MH", name: "Marshall Islands", flag: "🇲🇭", verified: "2026-12-04",
    links: [
      ["Visas (RMI Division of Immigration)", MH_IMM],
      ["Visa exemptions and visa on arrival (March 2024)", "https://rmiimmigration.org/wp-content/uploads/2024/04/VOA-MARCH-2024.pdf"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you leave the Marshall Islands.";
      if (nat === "MH") return { status: "citizen", summary: "Enter on your Marshallese passport." };
      if (MH_COMPACT.has(nat) && (p === "work" || p === "study")) return {
        status: "check",
        summary: "Compact of Free Association citizens can enter without a visa. Ask RMI Immigration whether you also need a work permit or other paperwork for " + (p === "work" ? "your job." : "your studies."),
        checklist: [common.passport(passport)], links: [["Live and work (RMI Immigration)", "https://rmiimmigration.org/?p=330"]], notes: [MH_US]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work permit from the Labor Division, then an E-1 employment visa (up to 2 years) from Immigration." : "Study needs an S-1 student visa (up to 12 months) before you travel.",
        auth: { name: p === "work" ? "Work permit + E-1 employment visa" : "S-1 student visa", fee: "Set by RMI Immigration", time: "Varies", url: "https://rmiimmigration.org/?p=330" },
        checklist: studyWork(p, passport, p === "work" ? [item("Police and medical clearances", "Including an HIV test.")] : []), notes: [MH_US]
      };
      if (MH_COMPACT.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "No time limit (Compact of Free Association)" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport: "Valid for your whole stay." }), notes: ["A US$20 departure fee is paid in cash."]
      };
      if (MH_WAIVER.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days in any 180" }),
        summary: "No visa needed. You can't extend, change status or work.",
        checklist: lightChecklist({ purpose: p, passport }), notes: [MH_US, "A US$20 departure fee is paid in cash."]
      };
      if (MH_VOA.has(nat)) return {
        status: "voa", stay: p === "transit" ? "Transit" : "Up to 90 days",
        auth: { name: "Visa on arrival", fee: "Free (fee waived)", time: "At the airport", url: "https://rmiimmigration.org/wp-content/uploads/2024/04/VOA-MARCH-2024.pdf" },
        summary: "You get a free visa when you arrive. You can't extend it, change status, work or study.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Visa for your next country", "If you need one.")] }), notes: [MH_US, "A US$20 departure fee is paid in cash."]
      };
      if (p === "transit") return {
        status: "check",
        summary: "There's a T-1 transit visa (up to 3 days), but we couldn't confirm whether you need it to change planes. Ask your airline or RMI Immigration.",
        checklist: [common.passport(passport), common.ticket()], links: [["Visas (RMI Immigration)", MH_IMM]], notes: [MH_US]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: p === "business" ? "B-1 business visa" : "V-1 visitor visa", fee: p === "business" ? "US$300" : "US$100", time: "Apply by email or post, well ahead", url: MH_IMM },
        summary: "You need a visa before you travel. Send the application form to RMI Immigration by email, post or in person.",
        checklist: visitorChecklist({ purpose: p, passport }), notes: [MH_US, "A US$20 departure fee is paid in cash."]
      };
    }
  };

  // =====================================================================
  // MAURITANIA
  // Sources (checked 2026-12-04):
  //  https://www.diplomatie.gov.mr/fr/node/50 (MFA, circular 66-20250002: reciprocal visa-abolition countries; eVisa fee table,
  //    Arab world & Africa vs rest of world)
  //  https://anrpts.gov.mr/visa/requestvisa (official eVisa, ANRPTS: 30, 90 and 360-day packages, all international ports)
  //  https://www.gov.uk/foreign-travel-advice/mauritania/entry-requirements (FCDO, 26 Nov 2026: no visa on arrival from 5 Jan 2025;
  //    pay on arrival in exact cash; 6-month passport)
  //  https://www.auswaertiges-amt.de/ (Mauritania page, 4 Dec 2026: eVisa 30 days single entry, €55, fingerprints at the border)
  //  https://travel.gc.ca/destinations/mauritania (9 Oct 2026) ; https://www.smartraveller.gov.au/destinations/africa/mauritania
  // The MFA list gives no stay length. Countries listed only for diplomatic/service passports need an eVisa. Work, study and
  // transit return "check" / permit without official detail.
  // =====================================================================
  const MR_FREE = S("DZ TN LY ML SN GM NE CI GW TD BF");
  const MR_EV = "https://anrpts.gov.mr/visa/requestvisa";

  const MR = {
    id: "MR", name: "Mauritania", flag: "🇲🇷", verified: "2026-12-04",
    links: [
      ["Mauritania eVisa (ANRPTS, official)", MR_EV],
      ["Visas (Ministry of Foreign Affairs)", "https://www.diplomatie.gov.mr/fr/node/50"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive.";
      const yf = item("Yellow fever certificate", "If you arrive from a yellow fever country (some governments say for everyone, so carry it if you have one).");
      const africaArab = AFRICA.has(nat) || ARAB_ASIA.has(nat);
      if (nat === "MR") return { status: "citizen", summary: "Enter on your Mauritanian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (MR_FREE.has(nat) ? "You can visit without a visa, but " : "") + "we couldn't find an official page on Mauritania's " + (p === "work" ? "work permits and residence cards" : "student visas") + ". Ask a Mauritanian embassy.",
        auth: { name: p === "work" ? "Work permit + residence card" : "Student visa", fee: "Set by the Mauritanian authorities", time: "Varies", url: MR_EV },
        checklist: studyWork(p, passport, [yf])
      };
      if (MR_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Not published" }),
        summary: "No visa needed: your country has a visa-abolition agreement with Mauritania.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official transit rules for Mauritania. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf], links: [["Mauritania eVisa (official)", MR_EV]]
      };
      return {
        status: "evisa", stay: "30 days (single entry); 90-day multiple entry in some cases",
        auth: { name: "Mauritania eVisa", fee: (africaArab ? "€40 / US$45" : "€55 / US$60") + " for 30 days, paid in exact cash on arrival", time: "Apply online before you travel", url: MR_EV },
        summary: "Apply online for an eVisa before you travel and print it. There's no visa on arrival since January 2025. You pay the fee and give fingerprints when you land.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Printed eVisa", "Show it at check-in, on arrival and when you leave.", MR_EV), extra: [yf] }),
        warn: ["Several governments advise against travel to the north and east, near the Mali border."]
      };
    }
  };

  // =====================================================================
  // MAURITIUS
  // Sources (checked 2026-12-04):
  //  https://passport.govmu.org/passport/?page_id=605 (Passport and Immigration Office: EU passports exempt; visas free; tourist stay
  //    decided at entry; Guyana needs a visa) ; https://passport.govmu.org/passport/?page_id=587 (entry conditions; Taiwan 60-day
  //    visa on arrival) ; ?page_id=557, 595, 626, ?p=1533 (work permit, Premium Visa, Occupation Permit, student permit)
  //  https://www.gov.uk/foreign-travel-advice/mauritius/entry-requirements (FCDO, 26 Nov 2026: UK 60 days; All-in-One Travel Form)
  //  https://travel.gc.ca/destinations/mauritius (3 Nov 2026: Canada under 60 days) ; https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Mauritius.html (US 60 days)
  //  https://en.nia.gov.cn/n147418/n147463/c181470/content.html (China NIA: mutual exemption, 60 days)
  //  https://www.mea.gov.in/vffin.htm (India MEA, 2 Feb 2026: visa on arrival) ; https://safemauritius.govmu.org/ (All-in-One form)
  //  https://govmu.org/EN/infoservices/healthandmedicalservices/Pages/healthadvice.aspx (yellow fever infected areas)
  // The legal country schedules are scanned images that couldn't be read, so other nationalities return "check".
  // =====================================================================
  const MU_FREE60 = S("US GB CA CN");
  const MU_YF = S("AO BJ BF BI CM CF TD CG CI CD GQ ET GA GM GH GN GW KE LR ML NE NG RW ST SN SL SO SD TG UG TZ ZM BO BR CO EC GY PA PE SR VE");
  const MU_PIO = "https://passport.govmu.org/passport/?page_id=605";

  const MU = {
    id: "MU", name: "Mauritius", flag: "🇲🇺", verified: "2026-12-04",
    links: [
      ["Visa requirements (Passport and Immigration Office)", MU_PIO],
      ["All-in-One Travel Form (official)", "https://safemauritius.govmu.org/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay (6 months recommended), with a blank page.";
      const form = item("Mauritius All-in-One Travel Form", "Fill it in online before you arrive and keep the QR code.", "https://safemauritius.govmu.org/");
      const extra = [form, ...(MU_YF.has(nat) ? [item("Yellow fever certificate", "Required if you arrive from a yellow fever area (age 1 and over).")] : [])];
      if (nat === "MU") return { status: "citizen", summary: "Enter on your Mauritian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs an Occupation Permit (through the Economic Development Board) or a work permit plus a residence permit, approved before you travel. Remote workers can use the free Premium Visa." : "Study needs a student permit, approved before you travel.",
        auth: { name: p === "work" ? "Occupation Permit or work + residence permit" : "Student permit", fee: "Set by the EDB / Passport and Immigration Office", time: "Varies", url: p === "work" ? "https://passport.govmu.org/passport/?page_id=626" : "https://passport.govmu.org/passport/?p=1533" },
        checklist: studyWork(p, passport, extra)
      };
      if (MU_FREE60.has(nat) || EU.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: MU_FREE60.has(nat) ? "Up to 60 days" : "Set by the immigration officer" }),
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport, extra }),
        notes: ["Immigration decides how long you can stay. You need a return ticket, enough money and a confirmed place to stay."]
      };
      if ((nat === "TW" || nat === "IN") && p !== "transit") return {
        status: "voa", stay: nat === "TW" ? "Up to 60 days" : "Set by the immigration officer",
        auth: { name: "Visa on arrival", fee: "Free", time: "On arrival", url: MU_PIO },
        summary: "You get a free visa when you arrive." + (nat === "TW" ? " Mauritius doesn't recognise Taiwan passports, but grants a visa on arrival." : ""),
        checklist: lightChecklist({ purpose: p, passport, extra })
      };
      if (nat === "GY") return {
        status: "visa", stay: "As on your visa",
        auth: { name: "Mauritius visa", fee: "Free", time: "Apply before you travel", url: MU_PIO },
        summary: "You need a visa before you travel.",
        checklist: visitorChecklist({ purpose: p, passport, extra })
      };
      return {
        status: "check",
        summary: p === "transit" ? "Mauritius has a 24-hour transit visa, but we couldn't confirm who needs it. Ask your airline." : "Mauritius's official country lists couldn't be read, so we can't confirm whether you need a visa. Ask the Passport and Immigration Office or a Mauritian embassy. Visas are free.",
        checklist: [common.passport(passport), ...extra], links: [["Visa requirements (official)", MU_PIO]]
      };
    }
  };

  // ---------- Batch 14 shared groups ----------
  const ANY_DOC = (ctx, keys) => keys.some((k) => ctx.docs.has(k));

  // =====================================================================
  // MICRONESIA (FEDERATED STATES OF)
  // Sources (checked 2026-12-05):
  //  https://www.fsmlaw.org/fsm/code/title50/T50_Ch01_2014.html (FSM Code Title 50 §103: no permit for visits of 30 days or less;
  //    US nationals, MH and PW up to 365 days; student permit §103(3), alien worker's permit §103(6); extensions by permit)
  //  https://fsmembassy.fm/for-guests-visitors/ (FSM Embassy FAQ: passport, funds and onward ticket for 30 days)
  //  https://eur-lex.europa.eu/eli/dec/2017/234/oj (EU–FSM short-stay visa waiver: Schengen states 90 days in any 180)
  //  https://www.gov.uk/foreign-travel-advice/micronesia/entry-requirements (FCDO, 2 Dec 2026: 30 days, 120-day passport, US$20 departure tax)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/FederatedStatesOfMicronesia.html
  //    (22 Jan 2025: US citizens live, work and study without a visa; 6-month passport)
  // Work/study for MH and PW citizens and airside transit rules couldn't be confirmed.
  // =====================================================================
  const FM_SCHENGEN = union(S("AT BE BG HR CY CZ DK EE FI FR DE GR HU IT LV LT LU MT NL PL PT RO SK SI ES SE"), S("IS LI NO CH"));
  const FM_LAW = "https://www.fsmlaw.org/fsm/code/title50/T50_Ch01_2014.html";
  const FM_US = "Most routes go through Guam or Honolulu: you need a US visa or ESTA for those.";

  const FM = {
    id: "FM", name: "Micronesia", flag: "🇫🇲", verified: "2026-12-05",
    links: [
      ["Visiting the FSM (FSM Embassy)", "https://fsmembassy.fm/for-guests-visitors/"],
      ["Immigration law, Title 50 (FSM Code)", FM_LAW]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months (UK advice says 120 days after arrival; US advice says 6 months).";
      const notes = [FM_US, "Departure taxes are charged in cash when you leave each state (the UK says US$20)."];
      if (nat === "FM") return { status: "citizen", summary: "Enter on your Micronesian passport." };
      if (nat === "US") return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 1 year under the law (the US says no time limit)" }),
        summary: p === "work" || p === "study" ? "Under the Compact of Free Association, US citizens can live, work and study in the FSM without a visa." : "No visa needed (Compact of Free Association).",
        checklist: lightChecklist({ purpose: p, passport: "Valid for your whole stay (US advice: 6 months)." }), notes
      };
      if ((nat === "MH" || nat === "PW") && (p === "work" || p === "study")) return {
        status: "check",
        summary: "You can visit for up to a year without a permit. Ask FSM Immigration whether you need a permit for " + (p === "work" ? "your job." : "your studies."),
        checklist: [common.passport(passport)], links: [["Immigration law (FSM Code)", FM_LAW]]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs an alien worker's permit from FSM Immigration, approved before you start." : "Study needs a student permit from FSM Immigration.",
        auth: { name: p === "work" ? "Alien worker's permit" : "Student permit", fee: "Set by FSM Immigration", time: "Up to 1 year, renewable", url: FM_LAW },
        checklist: studyWork(p, passport), notes: [FM_US]
      };
      if (nat === "MH" || nat === "PW") return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 1 year" }),
        summary: "No visa or permit needed.", checklist: lightChecklist({ purpose: p, passport }), notes
      };
      return {
        status: "free", ...(p === "transit" ? {} : { stay: FM_SCHENGEN.has(nat) ? "Up to 90 days in any 180 (EU agreement)" : "Up to 30 days (extendable by permit up to 60 more days)" }),
        summary: "No visa needed. Every nationality can visit for at least 30 days. You can't work.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Arrival form (CIQ)", "Filled in on arrival.")] }), notes
      };
    }
  };

  // =====================================================================
  // MOLDOVA
  // Sources (checked 2026-12-05):
  //  https://www.mfa.gov.md/en/node/1289 (MFA "Visa regime for foreigners", © 2026: visa-exempt list; visa list with footnote [2]
  //    exempting holders of EU/Schengen, UK, US or Canadian visas (not transit) or residence permits; GIM invitation list;
  //    airport transit visa list) ; https://www.mfa.gov.md/en/content/types-visas-requirements (fees, €30,000 insurance, €30/day)
  //  https://www.evisa.gov.md/Info/ThingsYouShouldKnow?c=en-US (eVisa for types B and C, €40, up to 10 days)
  //  https://igm.gov.md/en/?p=37599 (work) ; https://igm.gov.md/en/?p=151454 (study)
  //  https://www.gov.uk/foreign-travel-advice/moldova/entry-requirements (FCDO, 1 Dec 2026: 90 days in 6 months, passport 3 months)
  //  https://invest.gov.md/en/travel-to-moldova (90 days in any 180)
  // The English MFA page lists "Dominican Republic" as both visa-free and visa-required: DM is treated as visa-free and DO as
  // visa-required. Nationalities on no MFA list (e.g. TW, XK) return "check".
  // =====================================================================
  const MD_FREE = S("AL US AD AG AE AR AM AU AT AZ BS BB BY BE BA BR BN BG CA CZ CL CY CO KR CR HR DK DM GR CH EE FI FR GE DE GD GT HN IE IS IL IT JP KZ KG KI LV LI LT LU MK MY MT GB MH MU MX FM MC ME NI NO PW PA PY PE PL PT RO RU SV WS SM RS SC LC KN VA VC SG SK SI SB ES SE TJ NL TL TO TT TR TV UA HU UY UZ VE VU NZ HK MO QA");
  const MD_FN2 = S("BH BZ BO KH CV CN CU DO EC FJ GA GY HT IN JM KW MG MV MN NR OM PG ST SA ZA SZ TH KM TG");
  const MD_NOFN = S("AF DZ AO BD BJ BT BW BF MM BI CM CF TD CG CI CD DJ EG GQ ER ET GM GH GN GW ID IR IQ JO KE LA LB LS LR LY MW ML MR MA MZ NA NP NE NG KP PK PH RW SN SL SO LK SD SS SR SY TZ TN TM UG VN YE ZM ZW PS");
  const MD_INV = S("AF DZ AO BD BJ MM BT BW BF BI CM CF TD CG CI CD DJ EG ER ET GM GH GN GW GQ ID IR IQ JO KE LA LS LB LR LY MW ML MR MA MZ NA NP NE NG KP PK PH RW SN SL SO LK SD SS SR SZ SY TZ TG TN TM UG VN YE ZM ZW PS");
  const MD_ATV = S("AF DZ AO BD BF MM KH CM CV CF TD CG CI CD DJ EG GQ ER ET GA GM GH GN GW GY IN IR IQ KE LB LS LR LY MW ML MA MZ NA NP NE NG OM PK RW SN SL SO LK SD SS SZ SY UG YE ZM ZW PS");
  const MD_DOCS = ["visa:SCHENGEN", "visa:US", "visa:GB", "visa:CA", "pr:EU", "pr:US", "pr:GB", "pr:CA"];
  const MD_MFA = "https://www.mfa.gov.md/en/node/1289";
  const MD_EV = "https://www.evisa.gov.md";

  const MD = {
    id: "MD", name: "Moldova", flag: "🇲🇩", verified: "2026-12-05",
    links: [
      ["Visa regime for foreigners (MFA)", MD_MFA],
      ["Moldova eVisa (official)", MD_EV]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Issued in the last 10 years and valid at least 3 months after you leave, with a blank page.";
      const tn = "Most governments advise against travel to the Transnistria region, which Moldova's authorities don't control.";
      const doc = ANY_DOC(ctx, MD_DOCS);
      if (nat === "MD") return { status: "citizen", summary: "Enter on your Moldovan passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (MD_FREE.has(nat) ? "You can visit without a visa, but " : "") + (p === "work" ? "work needs a right of stay for work from the General Inspectorate for Migration (IGM). Visa nationals first get a long-stay visa (D)." : "study needs a right of stay for study from the General Inspectorate for Migration (IGM). Visa nationals first get a long-stay visa (D)."),
        auth: { name: p === "work" ? "Long-stay visa (D) + right of stay for work" : "Long-stay visa (D) + right of stay for study", fee: "Visa D €40; IGM fees extra", time: "Varies", url: p === "work" ? "https://igm.gov.md/en/?p=37599" : "https://igm.gov.md/en/?p=151454" },
        checklist: studyWork(p, passport), warn: [tn]
      };
      if (MD_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days in any 180" }),
        summary: "No visa needed." + (nat === "HK" || nat === "MO" ? " You need a SAR passport." : ""),
        checklist: lightChecklist({ purpose: p, passport }), warn: [tn]
      };
      if (!MD_FN2.has(nat) && !MD_NOFN.has(nat)) return {
        status: "check",
        summary: "Your nationality isn't on Moldova's official visa lists. Ask a Moldovan embassy before you travel.",
        checklist: [common.passport(passport)], links: [["Visa regime (MFA)", MD_MFA]]
      };
      if (p === "transit") {
        if (MD_ATV.has(nat)) return {
          status: "visa",
          auth: { name: "Airport transit visa (A)", fee: "€20", time: "Apply at a Moldovan embassy", url: MD_MFA },
          summary: "Your nationality needs an airport transit visa even to change planes in Moldova. The official list doesn't exempt holders of other countries' visas.",
          checklist: [common.passport(passport), item("Onward ticket and visa for your next country", ""), common.photo()]
        };
        return {
          status: "free",
          summary: "You can change planes without a visa. Leaving the airport needs a visa (a transit visa B is available as an eVisa).",
          checklist: [common.passport(passport), item("Onward boarding pass", "Stay in the international transit area.")]
        };
      }
      if (doc && MD_FN2.has(nat)) return {
        status: "resident", stay: "While your visa or permit is valid (up to 90 days in any 180)",
        summary: "No Moldovan visa needed: you hold a valid EU/Schengen, UK, US or Canadian visa or residence permit. Transit visas don't count.",
        checklist: [item("Valid EU/Schengen, UK, US or Canadian visa or residence permit", "Not a transit visa. It must be valid while you're in Moldova."), common.passport(passport), common.ticket()],
        warn: [tn]
      };
      const inv = MD_INV.has(nat) && !doc;
      return {
        status: "evisa", stay: "Up to 90 days in any 180, as on your visa",
        auth: { name: "Moldova eVisa (short stay, type C)", fee: "€40", time: "Up to 10 calendar days (can be extended to 20)", url: MD_EV },
        summary: "Apply online for an eVisa before you travel and print it." + (inv ? " Your nationality also needs an invitation approved by the General Inspectorate for Migration, which your host requests in Moldova." : "")
          + (doc && MD_NOFN.has(nat) ? " Your other visa or permit removes the invitation requirement, but not the Moldovan visa for your nationality." : ""),
        checklist: visitorChecklist({ purpose: p, passport, photo: false,
          insurance: "Mandatory: medical cover of at least €30,000.",
          extra: [item("Printed eVisa", "Show it at the border.", MD_EV), ...(inv ? [item("Invitation approved by the General Inspectorate for Migration", "Your host in Moldova applies for it.")] : []),
            item("Proof of funds", "€30 a day (at least €300 for stays under 10 days).")] }),
        warn: [tn]
      };
    }
  };

  // =====================================================================
  // MONACO
  // Sources (checked 2026-12-05):
  //  https://monservicepublic.gouv.mc/en/thematiques/transports-et-mobilite/voyages/visiter-monaco/sejourner-a-monaco (3 Mar 2023:
  //    French/Schengen rules apply; Schengen visa holders need no further formalities)
  //  https://embassy-to-uk.gouv.mc/en/information-and-services/visiting-monaco and .../settling-in-monaco (residence permit over 3 months)
  //  https://monservicepublic.gouv.mc/en/themes/nationality-and-residency/residency/new-entrants/how-to-apply-for-a-residence-permit
  //  https://monentreprise.gouv.mc/en/themes/employment/general-information/how-to-register-an-application-for-authorisation-to-hire-staff-or-to-amend-renew-a-work-permit
  //    (work permit via the Employment Service, 22 Dec 2025) ; https://france-visas.gouv.fr/en/monaco (long-stay visa for Monaco)
  //  https://www.gov.uk/foreign-travel-advice/monaco/entry-requirements (FCDO: 90 days in 180 counted with Schengen)
  // Short visits reuse France's verified Schengen rules (Monaco has no airport; you arrive through France).
  // =====================================================================
  const MC_RES = "https://monservicepublic.gouv.mc/en/themes/nationality-and-residency/residency/new-entrants/how-to-apply-for-a-residence-permit";

  const MC = {
    id: "MC", name: "Monaco", flag: "🇲🇨", verified: "2026-12-05",
    links: [
      ["Staying in Monaco (Mon Service Public)", "https://monservicepublic.gouv.mc/en/thematiques/transports-et-mobilite/voyages/visiter-monaco/sejourner-a-monaco"],
      ["France-Visas: Monaco", "https://france-visas.gouv.fr/en/monaco"],
      ["Residence permit (Mon Service Public)", MC_RES]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "MC") return { status: "citizen", summary: "Enter on your Monégasque passport or ID card." };
      if (p === "work" || p === "study") {
        const eea = EEA_CH.has(nat);
        return {
          status: "permit",
          summary: (eea ? "You don't need a visa, but " : "You need a long-stay visa for Monaco from the French consulate first. ") + (eea ? "s" : "S") + "taying more than 3 months needs a Monaco residence permit (carte de séjour) from the Police Department."
            + (p === "work" ? " Your employer must also get a work permit for you from Monaco's Employment Service." : ""),
          auth: { name: p === "work" ? "Work permit + Monaco residence permit" : "Monaco residence permit" + (eea ? "" : " (after a French long-stay visa)"), fee: "Set by the Monaco authorities", time: "Varies", url: p === "work" ? "https://monentreprise.gouv.mc/en/themes/employment/general-information/how-to-register-an-application-for-authorisation-to-hire-staff-or-to-amend-renew-a-work-permit" : MC_RES },
          checklist: [common.passport(), item(p === "work" ? "Employment contract approved by the Employment Service" : "School or university enrolment", ""), item("Proof of accommodation in Monaco", ""), item("Proof of means", ""), item("Criminal record certificate", "")]
        };
      }
      const via = "Monaco has no border controls of its own and no airport: you arrive through France, so France's Schengen rules apply. ";
      if (nat === "FR") return { status: "free", summary: via + "As a French citizen you need nothing extra.", checklist: [item("Passport or national ID card", "")] };
      const r = FR.evaluate(nat, ctx);
      return { ...r, summary: via + r.summary };
    }
  };

  // =====================================================================
  // MONGOLIA
  // Sources (checked 2026-12-05):
  //  https://en.consul.mn/visa/c/83 (MFA consular department: visa-exemption agreements and the temporary 34-country tourism
  //    exemption "until end of 2026") ; https://en.consul.mn/visa/c/82 (visa types, transit K6 up to 10 days, embassy visas)
  //  https://immigration.gov.mn/articles/537 (temporary exemption) ; https://immigration.gov.mn/articles/264 (eVisa nationalities)
  //  https://immigration.gov.mn/articles/124 (eVisa: 72 hours, 180-day passport) ; https://immigration.gov.mn/en/visa-total/visa-type/
  //  https://immigration.gov.mn/en/48-cagijn-brtgel/ (48-hour registration by the host)
  //  https://www.gov.uk/foreign-travel-advice/mongolia/entry-requirements (FCDO, 7 Aug 2026: UK visa-free until 31 Dec 2026)
  //  https://travel.gc.ca/destinations/mongolia (9 Oct 2026)
  // No 2027 extension of the temporary exemption or of the Korea exemption was announced as of today. Ukraine (invitation
  // required) and nationalities on no list return "check"; transit for visa nationals returns "check".
  // =====================================================================
  const MN_TEMP = S("AT BE HU GR DK ES IT LV LT LI LU MT NL PL PT SK SI FI FR HR CZ SE EE NO IS CH BG IE CY RO MC GB AU NZ");
  const MN_90 = S("KZ KG US MO BY BR AR CL EC PE PY CO");
  const MN_30 = S("MY IL LA TH JP DE TR CA RU SG UY UZ AE MV VN");
  const MN_EV = S("AL AO AD AG AM NP BB BS BZ BJ BO BA BW BN BI BT VU VA VE VN GA GY GM GH GT GN GW GD DM DJ ZM ZW TL CV KH KE KI CO KM CG CD CR CI CU KW LS MU MR MG MW MH MX FM MZ MD ME MM NA NR NI ZA SS PW PA PG PY RW WS SM ST SC SA SN VC KN LC SB SR SL TW TZ TG TO CF TT TV UG MK FJ HT HN CN GQ SV IN ER SZ ET JM");
  const MN_EVURL = "https://evisa.mn";
  const MN_REG = "Your hotel or host must register you with the Immigration Agency within 48 hours. If you stay independently, register yourself.";
  const MN_END = "This exemption runs until 31 December 2026. No extension for 2027 had been announced on 5 December 2026: check before you book.";

  const MN = {
    id: "MN", name: "Mongolia", flag: "🇲🇳", verified: "2026-12-05",
    links: [
      ["Visa exemptions (MFA consular department)", "https://en.consul.mn/visa/c/83"],
      ["Mongolia eVisa (official)", MN_EVURL],
      ["Immigration Agency of Mongolia", "https://immigration.gov.mn/en/visa-total/visa-type/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive.";
      if (nat === "MN") return { status: "citizen", summary: "Enter on your Mongolian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (p === "work" ? "Work needs a work visa (C category) requested" : "Study needs a student visa (E category) requested") + " by your " + (p === "work" ? "employer" : "school or university") + " through the Immigration Agency. Stays of 180 days or more a year also need a residence permit.",
        auth: { name: p === "work" ? "Work visa (C) + residence permit" : "Student visa (E1 to E5)", fee: "Permission MNT 2,500 (express 5,000) plus the visa fee", time: "3 to 5 working days for the permission", url: "https://immigration.gov.mn/en/visa-total/visa-type/" },
        checklist: studyWork(p, passport), notes: [MN_REG]
      };
      const tempOk = MN_TEMP.has(nat) && p !== "business";
      const krOk = nat === "KR" && p !== "business";
      if (MN_90.has(nat) || MN_30.has(nat) || nat === "PH" || nat === "HK" || tempOk || krOk) {
        const stay = MN_90.has(nat) || krOk ? "Up to 90 days" : nat === "PH" ? "Up to 21 days" : nat === "HK" ? "Up to 14 days" : "Up to 30 days";
        return {
          status: "free", ...(p === "transit" ? {} : { stay }),
          summary: "No visa needed" + (tempOk || krOk ? " for tourism." : "."),
          checklist: lightChecklist({ purpose: p, passport }),
          ...(tempOk || krOk ? { warn: [MN_END] } : {}), notes: [MN_REG]
        };
      }
      if (nat === "UA") return {
        status: "check",
        summary: "Ukraine's 90-day exemption needs an official invitation from Mongolia. Ask the Immigration Agency or a Mongolian embassy.",
        checklist: [common.passport(passport)], links: [["Visa exemptions (MFA)", "https://en.consul.mn/visa/c/83"]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "There's a transit visa (K6, up to 10 days, also as an eVisa), but we couldn't confirm whether you need it to change planes. Ask your airline.",
        checklist: [common.passport(passport), common.ticket()], links: [["Mongolia eVisa (official)", MN_EVURL]]
      };
      if (MN_EV.has(nat) && p !== "business") return {
        status: "evisa", stay: "Up to 30 days (single entry)",
        auth: { name: "Tourist eVisa (K2)", fee: "Shown when you apply", time: "About 3 working days", url: MN_EVURL },
        summary: "Apply online for an eVisa before you travel. It can't be extended. Use only evisa.mn: fake visa agents are common.",
        checklist: lightChecklist({ purpose: p, passport: "Valid at least 180 days.", auth: item("Printed eVisa", "", MN_EVURL) }),
        notes: [MN_REG]
      };
      return {
        status: "visa", stay: "As on your visa (usually up to 30 days)",
        auth: { name: p === "business" ? "Business visa (K1)" : "Tourist visa (K2)", fee: "About US$50 single entry at an embassy", time: "Apply before you travel", url: "https://en.consul.mn/visa/c/82" },
        summary: p === "business" ? "Business visits need a K1 visa. Your Mongolian host requests a visa permission from the Immigration Agency first." + (MN_TEMP.has(nat) || nat === "KR" ? " The visa-free entry for your nationality covers tourism only." : "")
          : "You need a visa from a Mongolian embassy, or a visa permission requested by a host in Mongolia.",
        checklist: visitorChecklist({ purpose: p, passport }), notes: [MN_REG]
      };
    }
  };

  // =====================================================================
  // MONTENEGRO
  // Sources (checked 2026-12-05):
  //  https://www.gov.me/en/article/visas (MFA visa regime, OG 122/20: 90-day list; 30 days with a valid Schengen, AU, BG, JP, CA, NZ,
  //    IE, RO, US or UK visa or residence permit, or until it expires)
  //  https://www.gov.me/en/article/montenegro-fully-aligns-its-visa-policy-with-the-european-union-citizens-of-numerous-countries-can-now-apply-for-a-montenegrin-visa
  //    (27 Jul 2026: visas for BY, CN, RU, SA and TR from 1 Nov 2026) ; https://www.gov.me/en/article/montenegro-continues-to-align-its-visa-policy-with-the-eu (23 Dec 2025)
  //  https://www.sluzbenilist.me/registri/389285/download (Dec 2025 decree: AZ until 15 Jan 2026) ; https://www.sluzbenilist.me/propisi/393788/download (Apr 2026: QA removed)
  //  https://gov.me/en/article/visas-and-visa-regime (visa types A, B, C, D) ; https://gov.me/en/article/registration-and-cancellation-of-residence-for-foreign-nationals-who-do-not-use-the-services-of-the-accommodation-provider
  //  https://psc.gov.me/en/sektorske-informacije/ministarstvo-unutrasnjih-poslova/privremeni-boravak-i-rad-radna-dozvola (work permit)
  //  https://www.gov.uk/foreign-travel-advice/montenegro/entry-requirements (FCDO, 1 Dec 2026)
  // Bahrain's 30-day waiver may have ended on 31 Oct 2026, so BH returns "check". Transit for visa nationals returns "check".
  // =====================================================================
  const ME_90 = S("AL AD AG AR AU AT BS BB BE BA BR BN BG CZ CL DK DM EE FI FR GD GE GT GR NL HN HR IE IS IT IL JP CA CY KI CO KR XK CR LV LI LT LU HU MK MY MT MU MH FM MX MD MC NI NO NZ DE PW PA PY PL PT RO SV WS SM SC SG US SK SI SB RS LC KN VC VA ES SE CH TW TL TO TT TV AE VU GB UA UY VE HK MO");
  const ME_DOCS = ["visa:SCHENGEN", "visa:US", "visa:GB", "visa:CA", "visa:JP", "visa:AU", "visa:NZ", "pr:EU", "pr:US", "pr:GB", "pr:CA", "pr:JP", "pr:AU", "pr:NZ"];
  const ME_GOV = "https://www.gov.me/en/article/visas";
  const ME_REG = "Register your stay with the police or local tourist office within 24 hours of arrival. Hotels do this for you; in private accommodation you must do it yourself. A tourist tax applies.";

  const ME = {
    id: "ME", name: "Montenegro", flag: "🇲🇪", verified: "2026-12-05",
    links: [
      ["Visas (Government of Montenegro)", ME_GOV],
      ["Visa types (Government of Montenegro)", "https://gov.me/en/article/visas-and-visa-regime"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Issued in the last 10 years and valid at least 3 months after you leave.";
      if (nat === "ME") return { status: "citizen", summary: "Enter on your Montenegrin passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (p === "work" ? "Work needs a temporary residence and work permit from the Ministry of Interior." : "Study needs a temporary residence permit for study.") + (ME_90.has(nat) ? " You can enter without a visa and apply." : " You first need a long-stay visa (D)."),
        auth: { name: p === "work" ? "Temporary residence and work permit" : "Temporary residence for study", fee: p === "work" ? "€60 plus small form fees" : "Set by the Ministry of Interior", time: "About 15 days", url: p === "work" ? "https://psc.gov.me/en/sektorske-informacije/ministarstvo-unutrasnjih-poslova/privremeni-boravak-i-rad-radna-dozvola" : "https://www.gov.me/en/article/temporary-residence" },
        checklist: studyWork(p, passport, [item("Health insurance and proof of means", ""), item("Criminal record certificate", "")]), notes: [ME_REG]
      };
      if (ME_90.has(nat) || nat === "PE") return {
        status: "free", ...(p === "transit" ? {} : { stay: nat === "PE" ? "Up to 30 days" : "Up to 90 days in any 180" }),
        summary: "No visa needed.", checklist: lightChecklist({ purpose: p, passport }), notes: [ME_REG]
      };
      if (ANY_DOC(ctx, ME_DOCS)) return {
        status: "resident", stay: "Up to 30 days, or until your visa or permit expires if sooner",
        summary: "No Montenegrin visa needed: you hold a valid Schengen, US, UK, Canadian, Japanese, Australian or New Zealand visa or residence permit (or one from Ireland, Bulgaria or Romania).",
        checklist: [item("Valid visa or residence permit", "It must be valid for your whole stay."), common.passport(passport), common.ticket()], notes: [ME_REG]
      };
      if (nat === "BH") return {
        status: "check",
        summary: "Bahrain's 30-day visa-free entry may have ended on 31 October 2026. Ask a Montenegrin embassy before you travel.",
        checklist: [common.passport(passport)], links: [["Visas (Government of Montenegro)", ME_GOV]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "Montenegro has airport transit (A) and transit (B) visas, but we couldn't confirm which nationalities need one. Ask your airline or a Montenegrin embassy.",
        checklist: [common.passport(passport), common.ticket()], links: [["Visa types (official)", "https://gov.me/en/article/visas-and-visa-regime"]]
      };
      const recent = ["CN", "RU", "BY", "SA", "TR", "AZ", "QA"].includes(nat);
      return {
        status: "visa", stay: "As on your visa (up to 90 days in any 180)",
        auth: { name: "Short-stay visa (C)", fee: "€35 (under 14: €17.50), plus any visa centre fee", time: "At least 2 to 3 weeks", url: ME_GOV },
        summary: "You need a visa from a Montenegrin embassy or visa centre before you travel. There's no eVisa yet." + (recent ? " Montenegro ended visa-free entry for your nationality in 2025 or 2026." : ""),
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Proof of funds", "About €50 a day.")] }), notes: [ME_REG]
      };
    }
  };

  // =====================================================================
  // MOZAMBIQUE
  // Sources (checked 2026-12-05):
  //  https://evisa.gov.mz/Home (SENAMI official portal: visa-exempt countries, 29 "visa-exempt with ETA" countries under Decree
  //    10/2023, eVisa types, countries not eligible for the eVisa) ; https://evisa.gov.mz/faqs.html (about 5 business days)
  //  https://www.mozambiquehighcommission.org.uk/visa-section.html (since 11 Feb 2026 all online requests handled as an ETA;
  //    work and residence visas)
  //  https://www.gov.uk/foreign-travel-advice/mozambique/entry-requirements (FCDO, 20 Aug 2026: ETA about US$47, apply 5 working days ahead)
  //  https://travel.gc.ca/destinations/mozambique (1 Dec 2026: 30 days, extendable once; 90 days a year)
  // No official source confirms a visa on arrival or an eVisa fee. Transit returns "check" for visa nationals.
  // =====================================================================
  const MZ_FREE30 = S("AO CV LS MW MU NA SC SZ UG ZM ZW ST ZA");
  const MZ_FREE90 = S("BW KE RW TZ");
  const MZ_ETA = S("BE CA CN CI DK FI FR DE GH ID IE IL IT JP NL NO PT RU SA SN SG KR ES SE CH UA AE GB US");
  const MZ_NOEV = S("PK BD ET NG NP SO");
  const MZ_EV = "https://evisa.gov.mz";
  const MZ_HC = "https://www.mozambiquehighcommission.org.uk/visa-section.html";

  const MZ = {
    id: "MZ", name: "Mozambique", flag: "🇲🇿", verified: "2026-12-05",
    links: [
      ["Mozambique eVisa and ETA (SENAMI, official)", MZ_EV],
      ["Visas (Mozambique High Commission, London)", MZ_HC]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with 2 blank pages.";
      const yf = item("Yellow fever certificate", "If you arrive from, or transit through, a country with yellow fever risk.");
      const minors = "Children need a full birth certificate. A child travelling alone or with one parent needs a notarised consent letter translated into Portuguese.";
      if (nat === "MZ") return { status: "citizen", summary: "Enter on your Mozambican passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work visa from a Mozambican embassy, with an employment contract approved by the Mozambican authorities." : "Study needs a student visa from a Mozambican embassy before you travel.",
        auth: { name: p === "work" ? "Work visa" : "Student visa", fee: "Set by the embassy", time: "Varies", url: MZ_HC },
        checklist: studyWork(p, passport, p === "work" ? [item("Criminal record and health certificate", "Notarised."), yf] : [yf])
      };
      if (MZ_FREE30.has(nat) || MZ_FREE90.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: MZ_FREE90.has(nat) ? "Up to 90 days" : "Up to 30 days" }),
        summary: "No visa needed.", checklist: lightChecklist({ purpose: p, passport, extra: [yf] }), notes: [minors]
      };
      if (MZ_ETA.has(nat)) return {
        status: "eta", stay: p === "transit" ? "Transit" : "Up to 30 days (extendable once by 30 days in Mozambique)",
        auth: { name: "Electronic Travel Authorisation (ETA)", fee: "About US$47 (US$37 + MZN 650), paid online", time: "Apply at least 5 working days ahead", url: MZ_EV },
        summary: "You don't need a visa, but you must get an ETA online before you travel and carry the printed approval letter.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Printed ETA approval letter and payment receipt", "Show them at check-in and on arrival.", MZ_EV), extra: [yf] }),
        notes: [minors, "Visa-free stays are capped at 90 days a year."]
      };
      if (p === "transit") return {
        status: "check",
        summary: "Mozambique has a 7-day transit visa, but we couldn't confirm whether you need it to change planes. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf], links: [["Visas (official)", MZ_EV]]
      };
      if (MZ_NOEV.has(nat)) return {
        status: "visa", stay: "As on your visa",
        auth: { name: p === "business" ? "Business visa" : "Tourist visa", fee: "Set by the embassy", time: "Apply well ahead", url: MZ_HC },
        summary: "Your nationality can't use the eVisa. Apply for a visa at a Mozambican embassy or high commission before you travel.",
        checklist: visitorChecklist({ purpose: p, passport: "Valid at least 6 months, with 3 blank pages.", extra: [yf] }), notes: [minors]
      };
      return {
        status: "evisa", stay: "Up to 90 days, as on your eVisa",
        auth: { name: p === "business" ? "Business eVisa" : "Tourist eVisa", fee: "Shown when you apply", time: "About 5 working days after payment", url: MZ_EV },
        summary: "Apply online for an eVisa before you travel. It can't be changed: a new travel date needs a new eVisa.",
        checklist: visitorChecklist({ purpose: p, passport, photo: false, extra: [item("Printed eVisa", "", MZ_EV), yf] }), notes: [minors]
      };
    }
  };

  // =====================================================================
  // MYANMAR
  // Sources (checked 2026-12-05):
  //  https://tourism.gov.mm/en/e-visa (Ministry of Hotels and Tourism: tourist eVisa nationalities; ASEAN exemptions)
  //  https://tourism.gov.mm/de/information-pages/visa-on-arrival (US$50 visa on arrival, 30 days; China and India by air; Japan,
  //    Korea and Macao; periods shown end in 2026)
  //  https://myanmarcgla.org/index.php/visa/e-visa (Consulate-General Los Angeles: tourist eVisa US$50 / 28 days; business US$70 / 70 days)
  //  https://www.kln.gov.my/web/mmr_yangon/travel_advisory (Malaysian Embassy: Malaysia visa-free 14 days from 1 Oct 2025)
  //  https://memanila.org/index.php/en/visa/visa-information (embassy visa types: education, employment, transit 24 h)
  //  https://www.gov.uk/foreign-travel-advice/myanmar/entry-requirements (FCDO, 4 Aug 2026: no visa on arrival for UK, 6-month passport)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Burma.html (Do not travel)
  // Vietnam: 30 days (tourism.gov.mm) vs 14 days (older embassy list), so 14 days is shown. The visa-on-arrival renewals to 2027
  // are only in news reports, so those nationalities are shown the eVisa with a note. Business eVisa eligibility and transit return "check".
  // =====================================================================
  const MM_FREE14 = S("BN KH ID LA PH TH VN MY");
  const MM_EV = S("AL DZ AR AU AT BD BY BE BT BO BA BR BN BG KH CM CA CL CN CO CR CI HR CY CZ DK EC EG ER EE FJ FI FR GE DE GH GR GT GN HU IS IN ID IE IL IT JM JP JO KZ KE KP KR KW KG LA LV LT LU MY MV MT MU MX MC MN MA NP NL NZ NO PK PA PE PH PL PT QA RO RU SA RS SG SK SI ZA ES LK SE CH TH TR UG UA GB US UY UZ VE VN TW HK MO");
  const MM_VOA = S("CN IN JP KR MO");
  const MM_EVURL = "https://evisa.moip.gov.mm";
  const MM_WARN = "Several governments, including the US and Australia, advise against all travel to Myanmar because of armed conflict and the risk of arbitrary detention.";

  const MM = {
    id: "MM", name: "Myanmar (Burma)", flag: "🇲🇲", verified: "2026-12-05",
    links: [
      ["Myanmar eVisa (Ministry of Immigration, official)", MM_EVURL],
      ["eVisa nationalities (Ministry of Hotels and Tourism)", "https://tourism.gov.mm/en/e-visa"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive, with a blank page.";
      const notes = ["You must stay in licensed hotels or guesthouses.", "Use only evisa.moip.gov.mm: fake eVisa sites are common."];
      if (nat === "MM") return { status: "citizen", summary: "Enter on your Myanmar passport. Myanmar doesn't recognise dual nationality." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs an employment visa from a Myanmar embassy, with a recommendation from a government agency." : "Study needs an education visa from a Myanmar embassy, with an acceptance letter and a Ministry of Education recommendation.",
        auth: { name: p === "work" ? "Employment visa" : "Education visa", fee: "Set by the embassy", time: "70 days, extendable", url: "https://memanila.org/index.php/en/visa/visa-information" },
        checklist: studyWork(p, passport), warn: [MM_WARN]
      };
      if (p === "transit") return {
        status: "check",
        summary: "Embassies issue a 24-hour transit visa, but we couldn't confirm whether you need one to change planes. Ask your airline.",
        checklist: [common.passport(passport), common.ticket()], links: [["Myanmar eVisa (official)", MM_EVURL]], warn: [MM_WARN]
      };
      if ((MM_FREE14.has(nat) || nat === "SG") && p !== "business") return {
        status: "free", stay: nat === "SG" ? "Up to 30 days" : "Up to 14 days",
        summary: "No visa needed for a tourist visit." + (nat === "SG" ? "" : " Enter and leave through Yangon, Mandalay or Nay Pyi Taw airport."),
        checklist: lightChecklist({ purpose: p, passport }), warn: [MM_WARN], notes
      };
      if (p === "business") return {
        status: "check",
        summary: "There's a business eVisa (US$70, 70 days) and embassy business visas, which need sponsorship by a registered Myanmar company. We couldn't confirm which nationalities can use the business eVisa: check on the official portal.",
        checklist: [common.passport(passport), common.business()], links: [["Myanmar eVisa (official)", MM_EVURL]], warn: [MM_WARN]
      };
      if (MM_EV.has(nat)) return {
        status: "evisa", stay: "Up to 28 days (single entry)",
        auth: { name: "Tourist eVisa", fee: "US$50 (express US$56)", time: "Up to 3 working days (express 24 hours)", url: MM_EVURL },
        summary: "Apply online for an eVisa before you travel. Enter through Yangon, Mandalay or Nay Pyi Taw airport (some land borders also accept it).",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Printed eVisa approval letter", "Valid 90 days from issue.", MM_EVURL) }),
        warn: [MM_WARN],
        notes: [...(MM_VOA.has(nat) ? ["A US$50 visa on arrival (30 days, by air) has also been available to your nationality. News reports say it was extended into 2027, but the official page hasn't been updated, so don't rely on it."] : []), ...notes]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: "Tourist visa", fee: "Set by the embassy", time: "Apply well ahead", url: MM_EVURL },
        summary: "Your nationality can't use the eVisa. Apply for a visa at a Myanmar embassy or consulate.",
        checklist: visitorChecklist({ purpose: p, passport }), warn: [MM_WARN], notes
      };
    }
  };

  // =====================================================================
  // NAMIBIA
  // Sources (checked 2026-12-05):
  //  https://eservices.mhaiss.gov.na/form/FactSheetVisaRequirementstoNamibia.pdf (MHAISS fact sheet v4, 28 May 2025: exempt list, fees
  //    N$1,200 African / N$1,600 others, children 6-11 half, under 6 free; others need an e-visa before travel; 6 months + 3 blank pages)
  //  https://eservices.mhaiss.gov.na/visaonarrival (official visa-on-arrival / e-visa portal and current list)
  //  https://mha.gov.na/countries-exempted (90 days a calendar year) ; https://mha.gov.na/all-permits-general-information (permits)
  //  https://www.gov.uk/foreign-travel-advice/namibia/entry-requirements (FCDO: N$1,600, up to 90 days)
  //  https://travel.gc.ca/destinations/namibia
  // A rise of the manual visa-on-arrival fee to N$2,000 was announced but not gazetted. Transit returns "check" for visa nationals.
  // =====================================================================
  const NA_FREE = S("AO BW BR CU SZ HK ID JM KE LS MO MW MY MU MZ RU SC SG ZA TZ ZM ZW");
  const NA_VOA = S("BJ BF BI CV CM CF TD KM CI DJ GQ ER GA GM GH GN GW LR MG MR NE RW ST SL TG TN UG AR BG KH CL HR CZ EC EE GR HU IL LV LT MX NI PY PE PL RO SK KR VA VE VN TH TR AE UY AM AU AT AZ BY BE CA DK FI FR DE IS IE IT JP KZ KG LI LU MD NL NZ NO PT ES SE CH TJ TM UA GB US UZ AD AG BS BB MC MN ME PS PA SI BO BN CY GE GD HT KI MV VC KN LC SR MK TO TT VU DO");
  const NA_PORTAL = "https://eservices.mhaiss.gov.na/visaonarrival";

  const NA = {
    id: "NA", name: "Namibia", flag: "🇳🇦", verified: "2026-12-05",
    links: [
      ["Visa on arrival and e-visa (MHAISS, official)", NA_PORTAL],
      ["Visa requirements fact sheet (MHAISS)", "https://eservices.mhaiss.gov.na/form/FactSheetVisaRequirementstoNamibia.pdf"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with 3 blank pages.";
      const yf = item("Yellow fever certificate", "If you arrive from, or transit through, a yellow fever country. Report to Port Health first.");
      const minors = "Children need an unabridged birth certificate, and a consent affidavit if not travelling with both parents.";
      const fee = (AFRICA.has(nat) ? "N$1,200" : "N$1,600") + " (age 6 to 11: half; under 6: free)";
      if (nat === "NA") return { status: "citizen", summary: "Enter on your Namibian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs an employment permit (or a short-term employment permit) from the Ministry of Home Affairs before you start." : "Study needs a students' permit from the Ministry of Home Affairs before you start.",
        auth: { name: p === "work" ? "Employment permit" : "Students' permit", fee: p === "work" ? "N$2,600 a year" : "N$1,600 a year (tertiary N$2,200)", time: "Varies", url: "https://mha.gov.na/all-permits-general-information" },
        checklist: studyWork(p, passport, [yf])
      };
      if (NA_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days a calendar year" }),
        summary: "No visa needed.", checklist: lightChecklist({ purpose: p, passport, extra: [yf] }), notes: [minors, "Check that your entry stamp shows the right dates."]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official transit rules for Namibia. Ask your airline. If you route through South Africa, its rules apply there.",
        checklist: [common.passport(passport), common.ticket(), yf], links: [["Visa portal (official)", NA_PORTAL]]
      };
      if (NA_VOA.has(nat)) return {
        status: "voa", stay: "Up to 90 days (multiple entry)",
        auth: { name: "Visa on arrival (or apply online in advance)", fee, time: "At the airport or border, or online before you travel", url: NA_PORTAL },
        summary: "You can get a visa when you arrive, or apply online in advance, which the government recommends to avoid queues.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }), notes: [minors, "Check that your entry stamp shows the right dates."]
      };
      return {
        status: "evisa", stay: "Up to 90 days, for the dates on your visa",
        auth: { name: "e-visa (holiday visa)", fee, time: "Apply online before you travel", url: NA_PORTAL },
        summary: "You need an e-visa before you travel. Apply online from outside Namibia. It also serves as your arrival form.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Printed e-visa", "Signed in front of the immigration officer.", NA_PORTAL), yf] }), notes: [minors]
      };
    }
  };

  // =====================================================================
  // NAURU
  // Sources (checked 2026-12-05):
  //  https://pacliirms.austlii.edu.au/nr/legis/sub_leg/ia2014ir2014385 (Immigration Regulations 2014: visitor's visa before arrival,
  //    reg 12; fee-exempt Schedule 3 nationals may apply on entry; transit within 3 hours not an entry, reg 3 and 21; 3-month passport)
  //  https://pacliirms.austlii.edu.au/nr/other/NRGovGaz/2014/14.pdf (schedules; fees AUD 50 / 150 / 250)
  //  https://pacliirms.austlii.edu.au/nr/other/NRGovGaz/2015/131.pdf (visa waiver: Russia, Spain) ; https://rms.paclii.org/nr/legis/sub_leg/ia2014ir2024s142024494.pdf
  //    (China fee-exempt from 7 May 2024) ; https://pacliirms.paclii.org/nr/other/NRGovGaz/2019/199.pdf (Thailand)
  //  https://paclii.org/nr/legis/sub_leg/ia2014ir2016465.pdf (Australia and NZ need a Nauruan sponsor)
  //  http://www.nauru.gov.nr/about-nauru/visiting-nauru/visa-requirements.aspx ; https://www.gov.uk/foreign-travel-advice/nauru/entry-requirements (19 Mar 2026)
  // Spain is in the 2015 waiver gazette but reportedly still needs a visa, so ES returns "check". Russia's waiver length isn't published.
  // =====================================================================
  const NR_FEEFREE = S("FM FJ IL KI MH PW PG WS SB TH TO TV VU CN");
  const NR_GOV = "http://www.nauru.gov.nr/about-nauru/visiting-nauru/visa-requirements.aspx";
  const NR_REGS = "https://pacliirms.austlii.edu.au/nr/legis/sub_leg/ia2014ir2014385";

  const NR = {
    id: "NR", name: "Nauru", flag: "🇳🇷", verified: "2026-12-05",
    links: [
      ["Visa requirements (Government of Nauru)", NR_GOV],
      ["Immigration Regulations 2014", NR_REGS]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 3 months after you arrive.";
      const notes = ["Officials keep your passport on arrival and return it the same day or the next morning.", "Most flights go through Brisbane: check Australia's transit rules."];
      if (nat === "NR") return { status: "citizen", summary: "Enter on your Nauruan passport." };
      if (p === "transit") return {
        status: "free",
        summary: "No visa needed if your onward flight leaves within 3 hours and you stay in the airport's restricted area. Otherwise you need a visitor's visa.",
        checklist: [common.passport(passport), item("Onward boarding pass", "Departing within 3 hours.")], notes: [notes[1]]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs an employment visa (up to 2 years), sponsored by your employer in Nauru." : "There's no student visa: study needs a business visa (education sub-class).",
        auth: { name: p === "work" ? "Employment visa" : "Business visa (education)", fee: p === "work" ? "AUD 100 to 400" : "AUD 50 (3 months) or AUD 100 (12 months), plus AUD 50 processing", time: "Apply by email before you travel", url: NR_REGS },
        checklist: studyWork(p, passport), notes
      };
      if (nat === "RU") return {
        status: "free", stay: "As set by the visa waiver agreement",
        summary: "No visa needed (visa waiver agreement).", checklist: lightChecklist({ purpose: p, passport }), notes
      };
      if (nat === "ES") return {
        status: "check",
        summary: "Nauru's 2015 gazette lists Spain as a visa waiver country, but Spain's own advice reportedly says a visa is needed. Ask Nauru Immigration before you travel.",
        checklist: [common.passport(passport)], links: [["Visa requirements (official)", NR_GOV]]
      };
      if (NR_FEEFREE.has(nat) && p !== "business") return {
        status: "voa", stay: "Up to 3 months (single entry)",
        auth: { name: "Visitor's visa (free)", fee: "Free", time: "Can be applied for on arrival", url: NR_GOV },
        summary: "You still need a visitor's visa, but it's free and you can apply for it when you arrive.",
        checklist: lightChecklist({ purpose: p, passport }), notes
      };
      const sponsor = nat === "AU" || nat === "NZ";
      return {
        status: "visa", stay: "Up to 3 months (single entry)",
        auth: { name: p === "business" ? "Business visa" : "Visitor's visa", fee: p === "business" ? "Set by the regulations (from AUD 50)" : (NR_FEEFREE.has(nat) ? "Free" : "AUD 50 (1 month), 150 (2 months) or 250 (3 months)"), time: "Apply by email before you travel", url: NR_GOV },
        summary: "You need a visa before you travel. Email the application form and a scan of your passport to Nauru Immigration." + (sponsor ? " Australian and New Zealand citizens also need a sponsorship letter from a Nauruan citizen living in Nauru." : ""),
        checklist: visitorChecklist({ purpose: p, passport, extra: sponsor ? [item("Sponsorship letter", "From a Nauruan citizen living in Nauru.")] : [] }), notes
      };
    }
  };

  // =====================================================================
  // NICARAGUA
  // Sources (checked 2026-12-05):
  //  https://www.mint.gob.ni/migracion/disposicion-n-002-2026-cambio-de-categorias-migratorias-de-visa-para-ingresar-a-nicaragua/
  //    (Disposición Administrativa 002-2026, in force 16 Feb 2026: 69 "libre visado" nationalities and 128 "visa consultada";
  //    category B abolished. The page couldn't be loaded; its lists were read from media reproducing the text, and the
  //    "visa consultada" list from a copy matching the official count of 128)
  //  https://portales.sre.gob.mx/guiadeviaje/103-ficha-de-paises/384-nicaragua (Mexico SRE: visa consultada online, from 16 Feb 2026)
  //  https://www.gov.uk/foreign-travel-advice/nicaragua/entry-requirements (FCDO, 26 Nov 2026: 90 days across CA-4, US$10 tourist card)
  //  https://travel.gc.ca/destinations/nicaragua (4 Dec 2026: 6-month passport, residency visa for work/study)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Nicaragua.html
  // Nationalities on neither list (e.g. TW, MO, XK, SS) return "check". Transit for visa nationals returns "check".
  // =====================================================================
  const NI_A = S("AL DE AO SA DZ AR AU AT BH BY BE BZ BO BR BN BG CA QA CL CY CR DK DM EC SV ES US RU PH FI FR GR GT HN HU IE SB IL IT JP KZ KW LV LU MY MT MD NO HK NL PS PA PY PL PT GB CZ KR DO RO VA SG ZA SE CH TR UY");
  const NI_C = S("AF AD AG AM AZ BS BD BB BJ BA BW BF BI BT CV KH CM TD CN CO KM CG CD KP CI HR CU DJ EG ER SK SI EE SZ ET FJ GA GM GE GH GD GN GW GQ GY HT IN ID IQ IR IS MH MU JM JO KE KG KI LA LS LB LR LY LI LT MK MG MW MV ML MA MR MX FM MC MN ME MZ MM NA NR NP NE NG NZ OM PK PW PG PE RW CF WS KN SM VC LC ST SN RS SC SL SY SO LK SD SR TH TZ TJ TL TG TO TT TN TM TV UA AE UG UZ VU VE VN YE ZM ZW");
  const NI_VC = "https://tramitesconsulares.mint.gob.ni";
  const NI_DISP = "https://www.mint.gob.ni/migracion/disposicion-n-002-2026-cambio-de-categorias-migratorias-de-visa-para-ingresar-a-nicaragua/";

  const NI = {
    id: "NI", name: "Nicaragua", flag: "🇳🇮", verified: "2026-12-05",
    links: [
      ["Visa categories, Disposición 002-2026 (Ministry of the Interior)", NI_DISP],
      ["Visa consultada application (official)", NI_VC],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/nicaragua/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you arrive.";
      const notes = ["A departure tax (about US$35 to US$42) is usually included in your air ticket.", "Nicaragua no longer recognises dual nationality in most cases (since January 2026)."];
      if (nat === "NI") return { status: "citizen", summary: "Enter on your Nicaraguan passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "Work or study needs a temporary residence visa from the Directorate General of Migration (DGME). Canada also advises sending a pre-registration form to the Ministry of the Interior at least 7 days before you travel.",
        auth: { name: "Temporary residence visa", fee: "Set by the DGME", time: "Varies", url: "https://travel.gc.ca/destinations/nicaragua" },
        checklist: studyWork(p, passport)
      };
      if (NI_A.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days (shared with Guatemala, El Salvador and Honduras)" }),
        summary: "No visa needed. You buy a US$10 tourist card in cash when you arrive.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("US$10 in cash", "For the tourist card.")] }),
        warn: ["Several governments warn that Nicaraguan authorities may refuse entry without explanation."], notes
      };
      if (!NI_C.has(nat)) return {
        status: "check",
        summary: "Your nationality isn't on either list in Nicaragua's 2026 visa rules. Ask a Nicaraguan embassy before you travel.",
        checklist: [common.passport(passport)], links: [["Visa categories (official)", NI_DISP]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't confirm Nicaragua's transit rules for your nationality. Ask your airline or a Nicaraguan consulate.",
        checklist: [common.passport(passport), common.ticket()], links: [["Visa categories (official)", NI_DISP]]
      };
      return {
        status: "visa", stay: "As approved",
        auth: { name: "Visa consultada (prior approval)", fee: ["MX", "CU"].includes(nat) ? "Free" : "Payment link sent after review", time: "About 30 days; valid 30 days from approval", url: NI_VC },
        summary: "You need a \"visa consultada\": the Directorate General of Migration must approve it before you travel. Apply online or through a Nicaraguan consulate. It can't be issued on arrival. A visa from another country doesn't exempt you.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Police certificate", "May be requested."), item("Invitation letter", "If someone in Nicaragua is hosting you.")] }),
        notes
      };
    }
  };

  // ---------- Engine ----------
  // ---------- Batch 15 shared groups ----------
  const B15_EU = S("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE");

  // =====================================================================
  // NIGER
  // Sources (checked 2026-12-06):
  //  https://embassyofniger-usa.org/?p=694 (Embassy of Niger, Washington: visa types incl. student and transit, US$155;
  //    visas for US citizens suspended "until further notice" from 28 Aug 2025) ; https://embassyofniger-usa.ne/ (notice 18 Nov 2025)
  //  https://www.ecowas.int/wp-content/uploads/2025/01/FINAL_Press-Statement-_-ECOWAS-_-Withdrawal-BURKINA_MALI_NIGER.pdf
  //    (29 Jan 2025: visa-free movement between ECOWAS and BF/ML/NE continues "until further notice")
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/niger/conseils-aux-voyageurs-entree-sejour (10 Nov 2026: no visa on
  //    arrival at the airport, passport 6 months)
  //  https://www.gov.uk/foreign-travel-advice/niger/entry-requirements (FCDO, 23 Oct 2026: UK applicants use the embassy in Geneva;
  //    yellow fever mandatory) ; https://travel.gc.ca/destinations/niger (15 Oct 2026: 6-month passport)
  // No Niger government immigration site was found online. There's no eVisa. Transit rules, the ECOWAS maximum stay, and
  // work/residence permits couldn't be confirmed officially.
  // =====================================================================
  const NE_FREE = union(ECOWAS, S("BF ML"));
  const NE_EMB = "https://embassyofniger-usa.org/?p=694";
  const NE_WARN = "Most governments advise against all travel to Niger. Passports are sometimes held for days during security checks.";

  const NE = {
    id: "NE", name: "Niger", flag: "🇳🇪", verified: "2026-12-06",
    links: [
      ["Visas (Embassy of Niger, Washington)", NE_EMB],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/niger/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months (Canada and France say 6 months; the UK says for your whole stay).";
      const yf = item("Yellow fever certificate", "Required for every traveller.");
      if (nat === "NE") return { status: "citizen", summary: "Enter on your Nigerien passport or ID card." };
      if (nat === "US") return {
        status: "banned",
        summary: "Niger's embassy in Washington suspended visas for US citizens from 28 August 2025 \"until further notice\". News reports from December 2025 describe a wider entry ban, which we couldn't confirm officially.",
        checklist: [common.passport(passport), yf], links: [["Embassy of Niger, Washington", NE_EMB]], warn: [NE_WARN]
      };
      if (NE_FREE.has(nat)) {
        if (p === "work" || p === "study") return {
          status: "check",
          summary: "You can enter without a visa (ECOWAS free movement continues after Niger left ECOWAS), but we couldn't find official rules on residence for " + (p === "work" ? "work" : "study") + ". Ask a Nigerien embassy.",
          checklist: [common.passport(passport), yf], links: [["Embassy of Niger, Washington", NE_EMB]], warn: [NE_WARN]
        };
        return {
          status: "free", ...(p === "transit" ? {} : { stay: "Not published (usually 90 days under ECOWAS rules)" }),
          summary: "No visa needed. Niger left ECOWAS in January 2025, but visa-free movement continues \"until further notice\".",
          checklist: lightChecklist({ purpose: p, passport: "Passport or national ID card, valid for your whole stay.", extra: [yf] }), warn: [NE_WARN]
        };
      }
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official airside transit rules for Niger. A transit visa exists at Nigerien embassies. Ask your airline.",
        checklist: [common.passport(passport), common.ticket(), yf], links: [["Embassy of Niger, Washington", NE_EMB]], warn: [NE_WARN]
      };
      if (p === "work") return {
        status: "check",
        summary: "You need a visa before you travel. We couldn't find an official page on Niger's work and residence permits. Ask a Nigerien embassy.",
        checklist: studyWork(p, passport, [yf]), links: [["Embassy of Niger, Washington", NE_EMB]], warn: [NE_WARN]
      };
      const geneva = S("GB DE IT NL BE").has(nat);
      return {
        status: p === "study" ? "permit" : "visa", stay: "As on your visa",
        auth: { name: p === "study" ? "Student visa" : (p === "business" ? "Business visa" : "Tourist visa"), fee: "US$155 at the Washington embassy (France quotes €90 single, €150 multiple)", time: "Apply well ahead", url: NE_EMB },
        summary: "You need a visa from a Nigerien embassy before you travel. There's no eVisa and no visa on arrival at the airport."
          + (p === "study" ? " Bring an admission letter from a school in Niger and proof of accommodation and funds." : "")
          + (geneva ? (nat === "GB" ? " The UK government says British applicants should use Niger's embassy in Geneva." : " Since August 2025 your nationality can reportedly apply only at Niger's embassies in Geneva, Ankara or Moscow.") : ""),
        checklist: p === "study" ? studyWork(p, passport, [yf, common.photo()]) : visitorChecklist({ purpose: p, passport, extra: [yf, item("Invitation letter or tour agency contract", "For tourism, the embassy asks for one of these.")] }),
        warn: [NE_WARN]
      };
    }
  };

  // =====================================================================
  // NIGERIA
  // Sources (checked 2026-12-06):
  //  https://immigration.gov.ng/tourism-visa/ (NIS, 30 Mar 2025: F5A tourism e-Visa for all nationalities except ECOWAS and
  //    waiver countries; 6-month passport) ; https://immigration.gov.ng/nigerian-visa/ (visa classes)
  //  https://immigration.gov.ng/wp-content/uploads/2026/04/SERVICE-LEVEL-AGREEMENT-2026_.pdf (NIS SLA, Apr 2026: e-Visa 48 hours,
  //    90-day validity, 30-day single stay; fee table)
  //  https://immigration.gov.ng/visaclass/transit-without-visa-f3a/ (TWOV within 48 hours; "some nationalities may still need a transit visa")
  //  https://immigration.gov.ng/info-center/student-visa-r7a/ ; https://immigration.gov.ng/info-center/category/temporary-residence-visa-trv/
  //  https://rwandainnigeria.gov.rw/actualites/info-details/nigeria-implements-30-day-visa-free-entry-for-rwandan-nationals (16 May 2026)
  //  https://www.ecowas.int/wp-content/uploads/2025/01/FINAL_Press-Statement-_-ECOWAS-_-Withdrawal-BURKINA_MALI_NIGER.pdf
  //  https://lecard.immigration.gov.ng (landing/exit card, mandatory since 1 May 2025)
  //  https://www.gov.uk/foreign-travel-advice/nigeria/entry-requirements (FCDO, Nov 2026: no visa on arrival) ; travel.gc.ca (21 Oct 2026)
  // The e-Visa portal is JavaScript-only. Cameroon and Chad waivers are reported only by news, so they return "check".
  // The transit visa list isn't published, so non-ECOWAS transit returns "check".
  // =====================================================================
  const NG_FREE = union(ECOWAS, S("BF ML NE"));
  const NG_EV = "https://evisa.immigration.gov.ng/";
  const NG_FEE = { US: "US$160", GB: "US$193 single entry", CN: "US$64", IN: "US$253" };

  const NG = {
    id: "NG", name: "Nigeria", flag: "🇳🇬", verified: "2026-12-06",
    links: [
      ["Nigeria e-Visa (official)", NG_EV],
      ["Tourism visa F5A (Nigeria Immigration Service)", "https://immigration.gov.ng/tourism-visa/"],
      ["Landing and exit card (official)", "https://lecard.immigration.gov.ng"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with blank pages.";
      const yf = item("Yellow fever certificate", "Required for travellers from every country.");
      const card = item("Online landing card", "Mandatory for everyone since 1 May 2025. Fill it in before you arrive.", "https://lecard.immigration.gov.ng");
      if (nat === "NG") return { status: "citizen", summary: "Enter on your Nigerian passport. Nigerian dual nationals may be asked to use it." };
      if (NG_FREE.has(nat) && p !== "work" && p !== "study") return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days" }),
        summary: "No visa needed under ECOWAS free movement." + (AES.has(nat) ? " Your country left ECOWAS in 2025, but ECOWAS asked members to keep visa-free entry until further notice." : ""),
        checklist: lightChecklist({ purpose: p, passport: "Passport or ECOWAS travel document.", extra: [yf, card] })
      };
      if (nat === "RW" && p !== "work" && p !== "study") return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 30 days" }),
        summary: "No visa needed. Nigeria introduced 30-day visa-free entry for Rwandans in May 2026.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf, card] })
      };
      if (p === "study" || p === "work") return {
        status: "permit",
        summary: p === "study" ? "Study needs a Student Visa (R7A) from a Nigerian embassy. After you arrive, you regularise it into a 2-year permit and get a CERPAC card." : "Work needs a Subject to Regularisation (STR) visa. Your employer first gets an expatriate quota from the Ministry of Interior. In Nigeria you regularise it and get a CERPAC residence card.",
        auth: { name: p === "study" ? "Student Visa (R7A) + CERPAC" : "STR visa + CERPAC", fee: NG_FEE[nat] && p === "work" ? { US: "US$270", GB: "US$1,053", CN: "US$64", IN: "US$253" }[nat] + " for the visa; CERPAC extra" : "Varies by nationality; CERPAC extra", time: "About 10 days after enrolment", url: p === "study" ? "https://immigration.gov.ng/info-center/student-visa-r7a/" : "https://immigration.gov.ng/info-center/category/temporary-residence-visa-trv/" },
        checklist: studyWork(p, passport, [yf]),
        notes: NG_FREE.has(nat) ? ["As an ECOWAS citizen you can enter without a visa. Ask the Nigeria Immigration Service about residence for " + p + "."] : undefined
      };
      if (nat === "CM" || nat === "TD") return {
        status: "check",
        summary: "News reports say your nationality has a visa-abolition agreement with Nigeria, but we couldn't confirm it on an official page. Check with the Nigeria Immigration Service.",
        checklist: [common.passport(passport), yf], links: [["Nigeria Immigration Service", "https://immigration.gov.ng/nigerian-visa/"]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "You can usually change planes without a visa if you stay airside and leave within 48 hours (Transit Without Visa, F3A). The Immigration Service says some nationalities still need a transit visa but doesn't list them. Ask your airline.",
        checklist: [common.passport(passport), item("Onward ticket leaving within 48 hours", ""), yf],
        links: [["Transit Without Visa (NIS)", "https://immigration.gov.ng/visaclass/transit-without-visa-f3a/"]]
      };
      return {
        status: "evisa", stay: "Up to 30 days (single entry)",
        auth: { name: p === "business" ? "Business e-Visa (F4A)" : "Tourism e-Visa (F5A)", fee: NG_FEE[nat] || "Depends on nationality (shown when you apply)", time: "About 48 hours", url: NG_EV },
        summary: "Apply online for an e-Visa before you travel. Nigeria ended visa on arrival in May 2025. Use only the official immigration.gov.ng portal: fake e-Visa sites exist.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("e-Visa approval", "Emailed to you. Valid 90 days from issue; it can't be extended.", NG_EV),
          extra: [common.photo(), item("Bank statement", "The last 6 months."), yf, card] }),
        notes: ["A health declaration form may also be required before travel."]
      };
    }
  };

  // =====================================================================
  // NORTH KOREA (DPRK)
  // Sources (checked 2026-12-06):
  //  https://www.govinfo.gov/content/pkg/FR-2026-07-20/html/2026-14601.htm (Federal Register 2026-14601: US passports invalid for
  //    travel to, in or through the DPRK from 1 Sep 2026 to 31 Aug 2027 without special validation)
  //  https://travel.state.gov/content/passports/en/country/korea-north.html (special validation, 22 CFR 51.64)
  //  https://www.law.go.kr/LSW/eng/engLsInfoR.do?lsiSeq=283463 (Inter-Korean Exchange and Cooperation Act Enforcement Decree:
  //    South Korean citizens need a Ministry of Unification certificate of visit)
  //  https://www.kdmid.ru/docs/dprk/information-about-the-country/ (Russian MFA: ordinary passports need a visa; Rason entry certificates)
  //  https://travel.gc.ca/destinations/north-korea (15 Oct 2026: avoid all travel; all visas arranged in advance with Pyongyang's
  //    approval; guides at all times; 6-month passport)
  //  https://www.gov.uk/foreign-travel-advice/north-korea (FCDO: all but essential travel; organised tours; 24-hour registration)
  // No visa-free arrangement for ordinary passports could be found. There's no eVisa and no official DPRK immigration site.
  // Whether tourism is open to nationalities other than Russia comes only from tour operators and news.
  // =====================================================================
  const KP_WARN = "Tourism has been very limited since 2020. Tour operators report that in 2026 it's open mainly to Russian citizens. Visitors have been arbitrarily detained.";

  const KP = {
    id: "KP", name: "North Korea", flag: "🇰🇵", verified: "2026-12-06",
    links: [
      ["Travel advice (Government of Canada)", "https://travel.gc.ca/destinations/north-korea"],
      ["Travel advice (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/north-korea"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you leave (Canada's advice; other governments vary).";
      if (nat === "KP") return { status: "citizen", summary: "Enter on your DPRK passport." };
      if (nat === "US") return {
        status: "banned",
        summary: "US passports are invalid for travel to, in or through North Korea until at least 31 August 2027, unless the State Department grants a special validation (very rarely). Using a US passport without one is a federal offence.",
        checklist: [item("US passport special validation", "Apply at a US embassy or consulate. Granted only in the US national interest.", "https://travel.state.gov/content/passports/en/country/korea-north.html")],
        links: [["Federal Register notice 2026-14601", "https://www.govinfo.gov/content/pkg/FR-2026-07-20/html/2026-14601.htm"]]
      };
      if (nat === "KR") return {
        status: "banned",
        summary: "South Korean citizens need prior approval from the Ministry of Unification (a certificate of visit) to go to North Korea. Tourist visits aren't approved, and direct travel across the border isn't allowed.",
        checklist: [item("Ministry of Unification certificate of visit", "Apply at least 7 days before.", "https://www.law.go.kr/LSW/eng/engLsInfoR.do?lsiSeq=283463")]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find official transit rules for North Korea. Most routes go through China, so you'll also need Chinese entry permission.",
        checklist: [common.passport(passport)], links: [["Travel advice (Canada)", "https://travel.gc.ca/destinations/north-korea"]], warn: [KP_WARN]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (p === "work" ? "Work" : "Study") + " needs a visa arranged in advance with approval from Pyongyang, through a DPRK embassy (most are handled in Beijing). We couldn't find an official DPRK page with the requirements.",
        auth: { name: p === "work" ? "DPRK work visa" : "DPRK student visa", fee: "Not published", time: "Approval from Pyongyang needed", url: "https://travel.gc.ca/destinations/north-korea" },
        checklist: [common.passport(passport), item("Sponsor or host organisation in the DPRK", "")], warn: [KP_WARN]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: p === "business" ? "Business visa" : "Tourist visa (organised tour)", fee: "Not published", time: "Approval from Pyongyang needed", url: "https://travel.gc.ca/destinations/north-korea" },
        summary: "You need a visa arranged before you travel, usually through an approved tour operator and a DPRK embassy (most are issued in Beijing). There's no visa on arrival or eVisa. Visitors must stay with an official guide at all times."
          + (nat === "RU" ? " Russian citizens can get tourist visas in a simplified way through the Korean National Tourism Company." : "")
          + (nat === "MY" ? " Malaysia's visa-free deal was cancelled in 2017." : ""),
        checklist: [common.passport(passport), common.photo(), item("Tour booking with an approved operator", "Independent travel needs a sponsor and Foreign Ministry permission."), common.insurance()],
        warn: [KP_WARN, "Satellite phones, GPS devices and some media are confiscated. Don't bring South Korean or US-made goods."],
        notes: ["Your stay must be registered within 24 hours. Hotels usually do this."]
      };
    }
  };

  // =====================================================================
  // NORTH MACEDONIA
  // Sources (checked 2026-12-06):
  //  https://data.consilium.europa.eu/doc/document/ST-15404-2026-ADD-8/en/pdf (European Commission North Macedonia 2026 Report,
  //    4 Nov 2026: visa-free list differs from the EU's only by Türkiye) — visa-free list = EU Annex II (minus Vanuatu) + TR
  //  https://mfa.gov.mk/en-GB/konzularni-uslugi/informacii-za-vlez-vo-rsm (MFA entry info: 15 days per entry for holders of EU/Schengen
  //    residence permits or multiple-entry Schengen C visas; multiple-entry UK/US/Canadian visas 1 Jan–31 Dec 2026; passport 3 months)
  //  https://mfa.gov.mk/en-GB/konzularni-uslugi/vidovi-vizi-za-vlez-vo-rsm (visa types A/C/D, fees €60/€70)
  //  https://mfa.gov.mk/en-GB/konzularni-uslugi/postapka-za-izdavanje-na-viza (apply in person at a mission)
  //  https://mk.china-embassy.gov.cn/lsyw/202602/t20260212_11857540.htm (12 Feb 2026: UK/US/CA visa must be affixed in the passport)
  //  https://mvr.gov.mk/en-GB/prijavi-stranci (registration 12 h by hotels, 48 h by private hosts) ; https://av.gov.mk/employment-of-foreign-citizens.nspx
  //  https://www.boca.gov.tw/sp-foof-countrycp-01-157-c2416-02-1.html (Taiwan 90/180 to 31 Mar 2030)
  //  https://www.gov.uk/foreign-travel-advice/north-macedonia/entry-requirements (FCDO, 26 Nov 2026)
  // The MFA country selector is JavaScript-only. The airport transit visa list isn't published, so transit for visa nationals returns "check".
  // =====================================================================
  const MK_FREE = union(EEA_CH, S("AD AE AG AL AR AU BA BB BN BR BS CA CL CO CR DM FM GB GD GE GT HK HN IL JP KI KN KR LC MC MD ME MH MO MU MX MY NI NR NZ PA PE PW PY RS SB SC SG SM SV TL TO TR TT TV TW UA US UY VA VC VE WS XK"));
  const MK_MFA = "https://mfa.gov.mk/en-GB/konzularni-uslugi/informacii-za-vlez-vo-rsm";
  const MK_REG = "Your hotel registers you with the police. If you stay privately, your host must register you within 48 hours.";

  const MK = {
    id: "MK", name: "North Macedonia", flag: "🇲🇰", verified: "2026-12-06",
    links: [
      ["Entry information (Ministry of Foreign Affairs)", MK_MFA],
      ["Visa types and fees (MFA)", "https://mfa.gov.mk/en-GB/konzularni-uslugi/vidovi-vizi-za-vlez-vo-rsm"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 3 months after your stay ends.";
      if (nat === "MK") return { status: "citizen", summary: "Enter on your North Macedonian passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "You need a temporary residence permit approved by the Ministry of Interior" + (MK_FREE.has(nat) ? "." : ", then a long-stay visa (D) from a North Macedonian embassy.") + (p === "work" ? " Work also needs a work permit from the Employment Service Agency." : ""),
        auth: { name: (MK_FREE.has(nat) ? "" : "Visa D + ") + "Temporary residence" + (p === "work" ? " + work permit" : " (study)"), fee: MK_FREE.has(nat) ? "Set by the Ministry of Interior" : "Visa D €70; permit fees extra", time: "Varies", url: p === "work" ? "https://av.gov.mk/employment-of-foreign-citizens.nspx" : "https://mvr.gov.mk/en-GB/uslugi/upatstvo-i-postapka-za-oddelni-prava-baranja-na-strancite" },
        checklist: studyWork(p, passport)
      };
      if (MK_FREE.has(nat)) return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 90 days in any 180" }),
        summary: "No visa needed." + (EEA_CH.has(nat) ? " You can enter with your national ID card." : "") + (nat === "TW" ? " Your passport must show your ID card number." : ""),
        checklist: lightChecklist({ purpose: p, passport: EEA_CH.has(nat) ? "Passport or national ID card." : passport }), notes: [MK_REG]
      };
      if (has(ctx, "pr:EU") || has(ctx, "visa:SCHENGEN")) return {
        status: "resident", stay: "Up to 15 days per entry (90 in any 180)",
        summary: "No visa needed: you hold an EU/Schengen residence permit or a multiple-entry Schengen visa. A Schengen visa must be multiple-entry (type C) and valid at least 5 days beyond your stay.",
        checklist: [item("EU/Schengen residence permit or multiple-entry Schengen C visa", "Valid at least 5 days after you leave."), common.passport(passport), common.ticket(), common.funds()], notes: [MK_REG]
      };
      if (has(ctx, "visa:US", "visa:GB", "visa:CA")) return {
        status: "resident", stay: "Up to 15 days",
        summary: "No visa needed: you hold a multiple-entry US, UK or Canadian visa. It must be a sticker in your passport (UK eVisas and residence cards don't count) and valid at least 5 days beyond your stay.",
        checklist: [item("Multiple-entry US, UK or Canadian visa in your passport", "Valid at least 5 days after you leave."), common.passport(passport), common.ticket(), common.funds()],
        warn: ["This exemption runs until 31 December 2026. No renewal for 2027 had been announced on 6 December 2026."], notes: [MK_REG]
      };
      if (p === "transit") return {
        status: "check",
        summary: "North Macedonia has an airport transit visa (A), but doesn't publish which nationalities need it. Ask your airline or a North Macedonian embassy.",
        checklist: [common.passport(passport), common.ticket()], links: [["Visa types (MFA)", "https://mfa.gov.mk/en-GB/konzularni-uslugi/vidovi-vizi-za-vlez-vo-rsm"]]
      };
      return {
        status: "visa", stay: "Up to 90 days in any 180, as on your visa",
        auth: { name: "Short-stay visa (C)", fee: "€60", time: "Apply in person 15 days to 6 months before travel", url: "https://mfa.gov.mk/en-GB/konzularni-uslugi/postapka-za-izdavanje-na-viza" },
        summary: "You need a visa from a North Macedonian embassy or consulate before you travel. There's no eVisa or visa on arrival. Holders of an EU/Schengen residence permit, a multiple-entry Schengen visa, or a multiple-entry US, UK or Canadian visa can visit for up to 15 days without one.",
        checklist: visitorChecklist({ purpose: p, passport: passport + " Issued in the last 10 years, with 2 blank pages.", photoSpec: "3.5 × 4.5 cm.", insurance: "Mandatory: medical cover for your whole stay, including repatriation.",
          extra: [item("Notarised invitation or guarantee letter", "From your host in North Macedonia.")] }),
        notes: [MK_REG]
      };
    }
  };

  // =====================================================================
  // PAKISTAN
  // Sources (checked 2026-12-06):
  //  https://dgip.gov.pk/visa/categories.php (Directorate General of Immigration & Passports, modified 14 Sep 2026: visa-free MV 3
  //    months, NP 1 month; tourist VOA with ETA; Qatar VOA; 175-country online visa list; List B (IN, SO); AM/IL/TW "not part of
  //    any list"; work, study and other categories; police registration)
  //  https://dgip.gov.pk/visa/fee.php (fee table; transit visa column)
  //  https://pid.gov.pk/site/press_detail/28775 (PR 279, 24 Apr 2025: SAARC visas for Indians cancelled, except Sikh pilgrims)
  //  https://mofa.gov.pk/washington-visa (online application, 7–10 working days)
  //  https://www.gov.uk/foreign-travel-advice/pakistan/entry-requirements (FCDO, 26 Nov 2026: apply in advance)
  //  https://travel.gc.ca/destinations/pakistan (19 Oct 2026: polio proof for stays over 4 weeks)
  // The official portal visa.nadra.gov.pk couldn't be loaded. News reports say the free 24-hour visa (126 countries) and visa on
  // arrival were suspended on 1 Jan 2026, but DGIP still lists the VOA, so we point everyone to the online visa. Transit rules
  // couldn't be confirmed.
  // =====================================================================
  const PK_ONLINE = S("AL AD AO AG AR AU AT AZ BS BH BD BB BY BE BZ BJ BO BA BW BR BN BG BF BI KH CM CA CV CF CL CN CO KM CG CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT VA HN HU IS ID IR IE IT JM JP JO KZ KE KI KR XK KW KG LA LV LB LS LR LI LT LU MK MG MW MY MV ML MT MH MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NO OM PW PA PG PY PE PH PL PT QA RO RU RW KN LC VC SM ST SA SN RS SC SL SG SK SI SB ZA ES LK SR SE CH TJ TZ TH TL TG TO TT TN TR TM TV AE GB US UG UA UY UZ VU VE VN WS ZM ZW");
  const PK_VOA = S("AO AR AT AZ BS BH BB BW BN CR FI DE GH IS ID IT JP JO KR KW LT LU MY MV MT MC MZ NP NZ OM PY QA RW KN LC SA SG ES LK CH TJ TZ TH TO TT TN TR AE WS ZM");
  const PK_DGIP = "https://dgip.gov.pk/visa/categories.php";
  const PK_EV = "https://visa.nadra.gov.pk";

  const PK = {
    id: "PK", name: "Pakistan", flag: "🇵🇰", verified: "2026-12-06",
    links: [
      ["Visa categories (Directorate General of Immigration & Passports)", PK_DGIP],
      ["Pakistan Online Visa System (official)", PK_EV]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with 2 blank pages.";
      const polio = "If you stay more than 4 weeks, you may have to show proof of a polio vaccine from the last 12 months when you leave.";
      const reg = "If immigration tells you to on arrival, register with the Foreigners Registration Office.";
      const area = "Some regions (parts of Khyber Pakhtunkhwa, Balochistan and Azad Kashmir) need advance permission.";
      if (nat === "PK") return { status: "citizen", summary: "Enter on your Pakistani passport. Holders of NICOP or a Pakistan Origin Card don't need a visa." };
      if (nat === "IN") return {
        status: "check",
        summary: "Pakistan cancelled visas issued to Indian citizens under the SAARC scheme in April 2025 (except for Sikh pilgrims), and Indian applications go through a separate Interior Ministry process. Ask a Pakistani mission whether you can get a visa.",
        checklist: [common.passport(passport)], links: [["Government press release (24 Apr 2025)", "https://pid.gov.pk/site/press_detail/28775"]],
        notes: ["Police registration is always required for Indian citizens."]
      };
      if (nat === "IL" || nat === "AM" || nat === "TW") return {
        status: "check",
        summary: "Pakistan's immigration directorate says your nationality isn't part of any of its visa lists. Ask a Pakistani mission.",
        checklist: [common.passport(passport)], links: [["Visa categories (DGIP)", PK_DGIP]]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a work visa from a Pakistani mission or the online system: up to 3 months at first, then extended for up to 2 years on a Board of Investment recommendation." : "Study needs a student visa (up to 2 years). You need an admission letter, a no-objection certificate from the relevant Pakistani ministry and one from your home country, and security clearance.",
        auth: { name: p === "work" ? "Work visa" : "Student visa", fee: "Depends on nationality", time: "Varies", url: PK_DGIP },
        checklist: studyWork(p, passport, p === "work" ? [item("Employer documents", "Undertaking on company letterhead, company profile and SECP registration.")] : [item("No-objection certificates", "From the Pakistani ministry concerned and from your home country.")]),
        notes: [reg, polio]
      };
      if ((nat === "MV" || nat === "NP") && p !== "business") return {
        status: "free", ...(p === "transit" ? {} : { stay: nat === "MV" ? "Up to 3 months" : "Up to 1 month" }),
        summary: "No visa needed.", checklist: lightChecklist({ purpose: p, passport }), notes: [polio]
      };
      if (p === "transit") return {
        status: "check",
        summary: "Pakistan has a transit visa, but we couldn't confirm official airside transit rules. Ask your airline.",
        checklist: [common.passport(passport), common.ticket()], links: [["Visa categories (DGIP)", PK_DGIP]]
      };
      if (nat === "QA") return {
        status: "voa", stay: "30 days (extendable by 30)",
        summary: "Qatari citizens get a free visa on arrival without an ETA.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("US$1,500 or a credit card", "")] }), notes: [polio]
      };
      if (PK_ONLINE.has(nat)) return {
        status: "evisa", stay: "As on your visa (tourist visas usually up to 3 months)",
        auth: { name: p === "business" ? "Business visa (online)" : "Tourist visa (online)", fee: "Shown when you apply", time: "7 to 10 working days", url: PK_EV },
        summary: "Apply online through the Pakistan Online Visa System before you travel. Use only visa.nadra.gov.pk."
          + (PK_VOA.has(nat) && p !== "business" ? " DGIP also lists a visa on arrival with a pre-approved ETA for your nationality, but news reports say it was suspended in January 2026, so apply online to be safe." : ""),
        checklist: lightChecklist({ purpose: p, passport, auth: item("Printed visa grant", "", PK_EV), extra: [common.photo(), item("Hotel booking or invitation letter", "")] }),
        warn: [area], notes: [reg, polio]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: p === "business" ? "Business visa" : "Tourist visa", fee: "Depends on nationality", time: "Apply well ahead", url: PK_DGIP },
        summary: "Your nationality isn't on Pakistan's online visa list. Apply at a Pakistani embassy or consulate before you travel.",
        checklist: visitorChecklist({ purpose: p, passport }), warn: [area], notes: [reg, polio]
      };
    }
  };

  // =====================================================================
  // PALAU
  // Sources (checked 2026-12-06):
  //  https://bcbp.pw/?page_id=165 (Bureau of Customs and Border Protection, Division of Immigration: US/FM/MH no visa; EU 90/180;
  //    RU 30 days; TW visa-free; 30-day visa on arrival for others, extendable twice by 30 days at US$50; transit up to 24 h; student
  //    visa; work permit after a labor permit; 6-month passport)
  //  https://bcbp.pw/wp-content/uploads/2026/03/Official-Immigration-Public-Notice-with-Letterhead-As-of-11-March-2026.pdf
  //    (Executive Order 499, in force 30 Mar 2026: 12 excluded countries need written pre-clearance)
  //  https://eur-lex.europa.eu/eli/dec/2016/1741/oj/eng (EU–Palau short-stay visa waiver)
  //  https://palautravel.pw (Palau Entry Form, within 72 hours) ; https://pristineparadisepalau.com/travelers-tips/ (Palau Visitors Authority)
  //  https://www.gov.uk/foreign-travel-advice/palau/entry-requirements (FCDO, 2 Dec 2026) ; https://travel.gc.ca/en/destinations/palau
  // The Immigration Regulations 2026 (adopted 16 Nov 2026) are a scanned PDF we couldn't read. Ireland and the non-EU Schengen
  // states aren't clearly covered by the EU agreement, so they get the 30-day visa on arrival.
  // =====================================================================
  const PW_EU = new Set([...B15_EU].filter((c) => c !== "IE"));
  const PW_EXCL = S("BD KH CM GH HT IR MM NG KP KN LK VU");
  const PW_BCBP = "https://bcbp.pw/?page_id=165";
  const PW_NOTE = ["Every traveller must fill in the free Palau Entry Form at palautravel.pw within 72 hours before departure and sign the Palau Pledge on arrival.",
    "The US$100 Pristine Paradise Environmental Fee is included in your airline ticket."];

  const PW = {
    id: "PW", name: "Palau", flag: "🇵🇼", verified: "2026-12-06",
    links: [
      ["Immigration and visas (Bureau of Customs and Border Protection)", PW_BCBP],
      ["Palau Entry Form (official)", "https://palautravel.pw"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months when you arrive.";
      const form = item("Palau Entry Form QR code", "Free. Fill it in within 72 hours before departure.", "https://palautravel.pw");
      const regs = "Palau adopted new Immigration Regulations on 16 November 2026. We couldn't read them yet: check bcbp.pw before you travel.";
      if (nat === "PW") return { status: "citizen", summary: "Enter on your Palauan passport." };
      if (nat === "US" || nat === "FM" || nat === "MH") return {
        status: "free", ...(p === "transit" ? {} : { stay: "Up to 1 year" }),
        summary: (p === "work" || p === "study") ? "Under the Compact of Free Association you don't need a visa or work permit to live, work or study in Palau." : "No visa needed (Compact of Free Association).",
        checklist: lightChecklist({ purpose: p, passport, extra: [form] }), notes: PW_NOTE
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs a labor permit from the Bureau of Labor & Human Resources, then a work permit from the Division of Immigration. You can't work on a tourist visa." : "Study needs a student visa (free, up to 1 year) for full-time students at a Palau school living in school housing.",
        auth: { name: p === "work" ? "Labor permit + work permit" : "Student visa", fee: p === "work" ? "Set by the Bureau of Labor" : "Free", time: "Varies", url: PW_BCBP },
        checklist: studyWork(p, passport, [common.photo(), form]), warn: [regs]
      };
      if (p === "transit" && !PW_EXCL.has(nat)) return {
        status: "free", summary: "No visa needed to transit for up to 24 hours with a confirmed onward flight.",
        checklist: [common.passport(passport), item("Onward flight within 24 hours", ""), form]
      };
      if (PW_EXCL.has(nat)) return {
        status: "visa", stay: "Up to 30 days, or until your return flight",
        auth: { name: "Written pre-clearance", fee: "None stated", time: "Apply at least 5 days before travel", url: "https://bcbp.pw/wp-content/uploads/2026/03/Official-Immigration-Public-Notice-with-Letterhead-As-of-11-March-2026.pdf" },
        summary: "Since 30 March 2026 your nationality can't get a visa on arrival. Email the pre-clearance application to immtravelapproval@bcbp.pw at least 5 days before travel. Airlines won't board you without written clearance.",
        checklist: [common.passport(passport), item("Pre-clearance application form", "Email it to immtravelapproval@bcbp.pw."), form, item("Non-refundable return ticket", ""), common.stay(), common.funds()],
        warn: [regs], notes: PW_NOTE
      };
      if (PW_EU.has(nat) || nat === "RU" || nat === "TW") return {
        status: "free", stay: PW_EU.has(nat) ? "Up to 90 days in any 180 (EU agreement)" : nat === "RU" ? "Up to 30 days" : "Not published",
        summary: "No visa needed. You can't work.",
        checklist: lightChecklist({ purpose: p, passport, extra: [form] }), warn: [regs], notes: PW_NOTE
      };
      return {
        status: "voa", stay: "30 days (extendable twice by 30 days, US$50 each)",
        summary: "You get a free 30-day visa on arrival. You can't work.",
        checklist: lightChecklist({ purpose: p, passport, extra: [form] }), warn: [regs], notes: PW_NOTE
      };
    }
  };

  // =====================================================================
  // PALESTINE (WEST BANK AND GAZA)
  // Sources (checked 2026-12-06):
  //  https://travel.gc.ca/destinations/israel-the-west-bank-and-the-gaza-strip (1 Dec 2026: Palestine doesn't issue its own visas;
  //    entry is through Israeli-controlled crossings under Israeli requirements; avoid all travel except Highway 1 and Route 90)
  //  https://www.gov.uk/foreign-travel-advice/the-occupied-palestinian-territories/entry-requirements (FCDO, 1 Dec 2026: Israel controls
  //    entry; "PA only" stamps; checkpoints) ; .../regional-risks (against all travel to Gaza; Erez closed)
  //  https://www.gov.il/BlobFolder/policy/judeaentry2022/en/... (COGAT procedure for entry and residence of foreigners in Judea and
  //    Samaria, Dec 2022: visit permits up to 3 months at Allenby; study, work, volunteering need advance COGAT permits with a PA
  //    invitation; nationals of JO EG MA BH SS and states without relations with Israel use PA visit permits)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/IsraeltheWestBankandGaza.html
  //    (Israeli citizens barred from Gaza and generally from Area A; ETA-IL needed when travelling to or from the West Bank)
  // Tourist entry reuses Israel's verified rules. Israeli citizens and nationals outside the COGAT procedure return "check".
  // =====================================================================
  const PS_COGAT_EX = S("JO EG MA BH SS");
  const PS_GC = "https://travel.gc.ca/destinations/israel-the-west-bank-and-the-gaza-strip";
  const PS_GAZA = "Gaza: entry for visitors isn't possible in practice. Governments advise against all travel, and the crossings are closed or tightly restricted.";

  const PS = {
    id: "PS", name: "Palestine", flag: "🇵🇸", verified: "2026-12-06",
    links: [
      ["Travel advice: Israel, the West Bank and Gaza (Canada)", PS_GC],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/the-occupied-palestinian-territories/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const via = "Palestine doesn't issue its own visas. You enter the West Bank through Israeli-controlled crossings (Ben Gurion airport or the Allenby Bridge from Jordan), so Israel's rules apply. ";
      if (nat === "PS") return {
        status: "citizen",
        summary: "Palestinian ID holders generally enter and leave the West Bank through the Allenby Bridge, not Ben Gurion airport. Israel controls the crossing and limits numbers.",
        warn: [PS_GAZA]
      };
      if (nat === "IL") return {
        status: "check",
        summary: "Israeli citizens are barred from Gaza and generally from Palestinian Authority Area A (including Bethlehem and Jericho city), under Israeli military orders. Check the current rules before you go.",
        checklist: [], links: [["US State Department country page", "https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/IsraeltheWestBankandGaza.html"]]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "Working, studying, teaching or volunteering in the West Bank needs a permit from COGAT, the Israeli body that controls entry, applied for in advance with an invitation from the Palestinian Authority." + (p === "study" ? " Students apply by 1 April for the academic year; permits run a year at a time." : " Apply at least 60 days ahead; permits run up to a year at a time."),
        auth: { name: p === "study" ? "COGAT student permit" : "COGAT employment permit", fee: "A bank guarantee may be required", time: p === "study" ? "Apply by 1 April" : "At least 60 days", url: "https://www.gov.il/en/departments/policies/judeaentry2022" },
        checklist: studyWork(p, "Valid at least 6 months.", [item("Invitation from the Palestinian Authority", "")]), warn: [PS_GAZA]
      };
      if (PS_COGAT_EX.has(nat)) return {
        status: "check",
        summary: via + "Your nationality can't use the standard Israeli visit permit for the West Bank. You need a visit permit arranged through the Palestinian Authority. Ask the Palestinian Ministry of Foreign Affairs.",
        checklist: [common.passport("Valid at least 6 months.")], links: [["Travel advice (Canada)", PS_GC]], warn: [PS_GAZA]
      };
      const r = IL.evaluate(nat, ctx);
      return {
        ...r, summary: via + r.summary,
        warn: [...(r.warn || []), "At the border you may be given a permit stamped \"Palestinian Authority only\" or \"Judea and Samaria only\". Keep your entry slip: you need it at checkpoints.", PS_GAZA]
      };
    }
  };

  // =====================================================================
  // PANAMA
  // Sources (checked 2026-12-06):
  //  https://embassyofpanama.org/visas-1 (Embassy of Panama, Washington: no-visa, stamped-visa and authorised-visa lists; Decree 196
  //    note; transit visa list under SNM Resolutions 16024 and 24430 of 2023)
  //  https://embassyofpanamaincanada.com/visas (Decreto Ejecutivo 521 of 2018 as amended by DE 196 of 28 Oct 2024: holders of a valid
  //    visa or residence from US, CA, AU, KR, JP, GB, SG or the EU enter without a Panamanian visa for 30 days; prior use no longer needed)
  //  https://www.gacetaoficial.gob.pa/pdfTemp/30149_D/GacetaNo_30149d_20241028.pdf (Gaceta Oficial 30149-D: DE 196 title)
  //  https://www.migracion.gob.pa/wp-content/uploads/2026/09/Decreto-Ejecutivo-No.-12-de-30-6-26.pdf (DE 12 of 30 Jun 2026: stamped
  //    visa for Dominicans repealed) ; https://gacetaoficial.gob.pa/storage/gacetas/2026/08/30590/GacetaNo_30590_20260814.pdf (DE 15:
  //    Cuba transit visa extended)
  //  https://www.migracion.gob.pa/preguntas-frecuentes/ (3-month passport, US$500, onward ticket) ; https://www.migracion.gob.pa/permisosmigratorios/
  //  https://travel.state.gov (20 Aug 2026: US citizens 180 days) ; https://travel.gc.ca/destinations/panama (2 Dec 2026)
  //  https://www.gov.uk/foreign-travel-advice/panama/entry-requirements (FCDO, 9 Oct 2026)
  // Mauritius and São Tomé conflict between official lists, and nationalities on no list (e.g. SS, HK, MO) return "check".
  // =====================================================================
  const PA_FREE = S("AD AG AR AM AU AT BS BB BE BZ BT BY BO BA BW BR BN BG KH CA CL CO KM CR HR CY CZ DK DM EC SV EE FJ FI FR DE GD GR GT GY HN HU IS IE IL IT JM JP KI KW LI LT LU MK MG MY MV MT MH MX FM MD MC MN ME NA NR NL NZ NI NO PW PG PY PE PL PT QA RO RU KN LC SM WS SA RS SC SG SK SI SB ZA KR ES VC SE CH TW TH TO TT TR TV UA AE GB US UY VU VA VN LV DO");
  const PA_STAMP = S("CM CF CU GH IN MW PH CN CG SZ TG VE ZW");
  const PA_AUTH = S("AF AL DZ AO AZ BH BD BJ BF BI TD CV CI CD DJ EG GQ ER ET GA GM GE GN GW HT ID IR IQ JO KZ KE XK KG LA LB LS LR LY ML MR MA MZ MM NP NE NG OM PK PS KP RW SN SL SO LK SD SR SY TJ TZ TN TM UG UZ YE ZM");
  const PA_TRANSIT = S("AF AO DZ AZ BD BJ BF BI CV CM CG CI TD EG ER ET GA GM GE GH GN GW GQ IN KZ KE KG ML MR MZ NP NE NG PK CD LK SN SL SO SD TJ TM TG UZ DJ CU HT");
  const PA_DOCS = ["visa:US", "visa:CA", "visa:GB", "visa:SCHENGEN", "visa:AU", "visa:JP", "visa:KR", "visa:SG", "pr:US", "pr:CA", "pr:GB", "pr:EU", "pr:AU", "pr:JP", "pr:KR", "pr:SG"];
  const PA_EMB = "https://embassyofpanama.org/visas-1";

  const PA = {
    id: "PA", name: "Panama", flag: "🇵🇦", verified: "2026-12-06",
    links: [
      ["Visas (Embassy of Panama, Washington)", PA_EMB],
      ["Servicio Nacional de Migración", "https://www.migracion.gob.pa/preguntas-frecuentes/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 3 months when you arrive (the UK advises 6 months).";
      const entry = [item("Proof of funds", "At least US$500."), item("Onward or return ticket", "Strictly enforced.")];
      const doc = ANY_DOC(ctx, PA_DOCS);
      if (nat === "PA") return { status: "citizen", summary: "Enter on your Panamanian passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "study" ? "Study needs a temporary residence permit for education from the National Migration Service, filed through a Panamanian lawyer." : "Work needs a residence permit from the National Migration Service and a work permit from the Ministry of Labour (MITRADEL), usually filed through a Panamanian lawyer.",
        auth: { name: p === "study" ? "Temporary residence (education)" : "Residence permit + MITRADEL work permit", fee: p === "study" ? "B/.250 plus other fees" : "Varies", time: "Varies", url: "https://www.migracion.gob.pa/permisosmigratorios/" },
        checklist: studyWork(p, passport, [item("Criminal record certificate", ""), item("Health certificate", "")])
      };
      if (p === "transit") {
        if (PA_TRANSIT.has(nat) && !doc) return {
          status: "visa",
          auth: { name: "Transit visa", fee: nat === "HT" ? "US$60" : "Varies", time: nat === "HT" ? "Apply at least 15 business days ahead" : "Apply before travel", url: PA_EMB },
          summary: "Your nationality needs a transit visa even to change planes in Panama, unless you hold a valid visa or residence from the US, Canada, UK, EU, Australia, Japan, South Korea or Singapore, or a visa for your final destination.",
          checklist: [common.passport(passport), item("Onward ticket and visa for your next country", "")]
        };
        return {
          status: "free", summary: "No visa needed to change planes if you continue within 12 hours.",
          checklist: [common.passport(passport), item("Onward boarding pass", "")]
        };
      }
      if (PA_FREE.has(nat)) return {
        status: "free", stay: nat === "US" || nat === "CA" ? "Up to 180 days" : "Up to 90 days",
        summary: "No visa needed." + (nat === "DO" ? " Panama dropped the visa for Dominicans in June 2026." : ""),
        checklist: lightChecklist({ purpose: p, passport, extra: entry })
      };
      if (!PA_STAMP.has(nat) && !PA_AUTH.has(nat)) return {
        status: "check",
        summary: nat === "MU" || nat === "ST" ? "Official Panamanian lists disagree about your nationality. Ask a Panamanian embassy." : "Your nationality isn't on Panama's published visa lists. Ask a Panamanian embassy.",
        checklist: [common.passport(passport)], links: [["Visas (Embassy of Panama)", PA_EMB]]
      };
      if (doc) return {
        status: "resident", stay: "Up to 30 days",
        summary: "No Panamanian visa needed: you hold a valid visa or residence from the US, Canada, UK, EU, Australia, Japan, South Korea or Singapore (Executive Decree 196 of 2024). Since 2024 it no longer has to have been used before.",
        checklist: [item("Valid visa or residence permit from one of those countries", "Some official pages still say it must be multiple-entry and valid 6 months: bring one that is, if you can."), common.passport(passport), ...entry]
      };
      const stamp = PA_STAMP.has(nat);
      return {
        status: "visa", stay: "Up to 90 days, as on your visa",
        auth: { name: stamp ? "Stamped visa (visa estampada)" : "Authorised visa (visa autorizada)", fee: stamp ? "Consular fee (shown when you apply)" : "US$50 + US$90", time: stamp ? "Up to 30 business days" : "Up to 60 business days", url: stamp ? "https://www.migracion.gob.pa/enlaces-de-interes/visas_autorizadas/" : PA_EMB },
        summary: stamp ? "You need a visa stamped by a Panamanian consulate before you travel." : "You need a visa authorised in advance by Panama's National Migration Service. Apply through a Panamanian consulate.",
        checklist: visitorChecklist({ purpose: p, passport, extra: entry }),
        notes: ["You don't need this visa if you hold a valid visa or residence from the US, Canada, UK, EU, Australia, Japan, South Korea or Singapore (30-day stay)."]
      };
    }
  };

  // =====================================================================
  // PAPUA NEW GUINEA
  // Sources (checked 2026-12-06):
  //  https://ica.gov.pg/visa-information/visa-on-arrival (Immigration & Citizenship Service Authority: VOA list; "Mainland New Zealand,
  //    French and United States of America are not eligible for VOA") ; site moving to icsa.gov.pg from 30 Oct 2026
  //  https://ica.gov.pg/uploads/media/post_file_3195072-visa-information-booklet-2025.pdf (ICSA booklet 2025: all visitors need a
  //    visa; Easy Visitor Permit fee nil; transit under 7 hours; student visa US$40) ; https://ica.gov.pg/uploads/media/press_release_pdf_1368051-pr-201223-png-announces-voa-for-pacific-countries.pdf
  //  https://pngcanberra.org/wp-content/uploads/2023/10/Visa-on-arrival-for-eligible-passport-holders.pdf (CN ordinary passports VOA
  //    only on organised tours)
  //  https://evisa.ica.gov.pg/evisa/global/disclaimer (eVisa: US$50 online lodgement fee) ; https://ica.gov.pg/visa/visit/visitor (60 days)
  //  https://ica.gov.pg/visa/study/student ; https://ica.gov.pg/visa/work/employment (Sponsor Portal; work permit merged)
  //  https://ica.gov.pg/public-notices/2026/mandatory-completion-of-png-digital-arrival-card (6 Aug 2026)
  //  https://www.gov.uk/foreign-travel-advice/papua-new-guinea/entry-requirements (FCDO, 2 Dec 2026)
  // =====================================================================
  const PG_VOA60 = S("FJ FM KI MH NR PW WS SB TO TV VU JP IL");
  const PG_VOA = union(PG_VOA60, S("CA GB SG ID AE"));
  const PG_EV = "https://evisa.ica.gov.pg/evisa/";

  const PG = {
    id: "PG", name: "Papua New Guinea", flag: "🇵🇬", verified: "2026-12-06",
    links: [
      ["Visa on arrival (Immigration & Citizenship Service Authority)", "https://ica.gov.pg/visa-information/visa-on-arrival"],
      ["PNG eVisa (official)", PG_EV],
      ["PNG Digital Arrival Card (official)", "https://pngdac.ica.gov.pg"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months when you arrive.";
      const dac = item("PNG Digital Arrival Card", "Mandatory and free. Complete it before check-in.", "https://pngdac.ica.gov.pg");
      if (nat === "PG") return { status: "citizen", summary: "Enter on your PNG passport. You still need the Digital Arrival Card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "Work needs an employment visa. Your employer applies through the ICSA Sponsor Portal; the work permit and visa are now a single application." : "Study needs a student visa, lodged as a paper application with an acceptance letter and a sponsor letter.",
        auth: { name: p === "work" ? "Employment visa (Sponsor Portal)" : "Student visa", fee: p === "work" ? "Set by ICSA" : "US$40", time: p === "work" ? "About 52 working days (priority available)" : "Varies", url: p === "work" ? "https://ica.gov.pg/visa/work/employment" : "https://ica.gov.pg/visa/study/student" },
        checklist: studyWork(p, passport, p === "work" ? [item("Police clearance and medical report with X-ray", "")] : [item("Sponsor letter", "")])
      };
      if (p === "transit") return {
        status: "free", summary: "No visa needed if your transit is under 7 hours. Longer transits need a visitor visa.",
        checklist: [common.passport(passport), common.ticket(), dac]
      };
      if (PG_VOA.has(nat)) return {
        status: "voa", stay: PG_VOA60.has(nat) ? "Up to 60 days" : "30 or 60 days, as granted",
        summary: "You can get a visa on arrival (Easy Visitor Permit) at Jacksons International Airport, Port Moresby. There's no migration fee. You can also apply online in advance.",
        checklist: lightChecklist({ purpose: p, passport, extra: [dac] })
      };
      return {
        status: "evisa", stay: "Up to 60 days (extendable)",
        auth: { name: p === "business" ? "Short-term business visa (eVisa)" : "Visitor visa (eVisa)", fee: "US$50 online lodgement fee (migration fee often nil)", time: "Up to 10 working days", url: PG_EV },
        summary: "Apply online for an eVisa before you travel. Use only the official ica.gov.pg portal: fake eVisa sites exist."
          + (nat === "US" || nat === "NZ" || nat === "FR" ? " Your nationality is specifically excluded from visa on arrival." : "")
          + (nat === "CN" ? " Chinese ordinary passports can get a free 30-day visa on arrival only as part of an organised tour with a PNG-registered operator." : ""),
        checklist: lightChecklist({ purpose: p, passport, auth: item("eVisa grant", "", PG_EV), extra: [dac, item("Request letter and financial guarantee", "Part of the online application.")] })
      };
    }
  };

  // =====================================================================
  // PARAGUAY
  // Sources (checked 2026-12-06):
  //  https://migraciones.gov.py/informacion-sobre-visas/ (Dirección Nacional de Migraciones, modified 9 Jan 2026: visa-suppression
  //    table by country and stay)
  //  https://www.mre.gov.py/congralpar-buenos-aires/index.php/tramites-y-servicios/visas (consular fees US$65/100; countries needing
  //    prior MRE authorisation under Resolución 210 of 15 Mar 2023)
  //  https://www.mre.gov.py/visasenlinea (online visa application, then consular interview)
  //  https://www.mre.gov.py/wp-content/uploads/2026/01/DECRETO-5219-2025-FILIPINAS.pdf ; .../DECRETO-5220-2025-MALASIA.pdf ;
  //    .../DECRETO-N°-5287-SINGAPUR.pdf (PH, MY, SG 30 days)
  //  https://www.mre.gov.py/wp-content/uploads/documentacion-visas/d10033.pdf (Decreto 10033/2012: airside transit needs no visa)
  //  https://www.bacn.gov.py/leyes-paraguayas/10973/ley-n-6984-de-migraciones (Ley 6984: 90 days extendable once; residence)
  //  https://www.mre.gov.py/embapar-canada/index.php/consular-services/Requerimientos-Migratorios-de-Ingreso-y-Salida-del-Paraguay
  //    (MERCOSUR national ID accepted) ; https://www.ip.gov.py/ip/?p=580020 (residence fees, 4 May 2026)
  //  https://www.gov.uk/foreign-travel-advice/paraguay/entry-requirements (FCDO, 3 Nov 2026) ; https://travel.gc.ca/en/destinations/paraguay
  // Venezuela appears with conflicting entries, and nationalities missing from the DNM table (e.g. AD, XK, HK, MO, FJ) return "check".
  // =====================================================================
  const PY_MERCOSUR = S("AR BO BR CL CO EC PE UY");
  const PY_90 = union(PY_MERCOSUR, EEA_CH, S("US CA CR SV GT HN MX BS NI PA KN TT MC GB RU UA TW AE GE IL JP TR ZA AU NZ"));
  const PY_30 = S("KR MN SG PH MY");
  const PY_AUTH = S("AF SA BH BD IN KP IQ IR KW PS PK SY LK YE CN VN JO LB OM QA AO DZ BJ BW BF BI CV CM TD KM CI ER ET GA GM GH GN GW GQ KE LS LR LY MG MW ML MA MU MR MZ NA NE NG CG CD RW SN SC SL SO SD TZ TG TN UG ZM ZW ST SZ EG DJ CF");
  const PY_VISA = S("AG BB BZ CU DM GD GY HT JM VC LC SR AL AZ BY BA MK MD ME RS SM VA AM MM BN BT KH ID KZ KG LA MV NP TH TJ TL TM UZ SS");
  const PY_DNM = "https://migraciones.gov.py/informacion-sobre-visas/";
  const PY_ONLINE = "https://www.mre.gov.py/visasenlinea";

  const PY = {
    id: "PY", name: "Paraguay", flag: "🇵🇾", verified: "2026-12-06",
    links: [
      ["Visa information (Dirección Nacional de Migraciones)", PY_DNM],
      ["Online visa application (Ministry of Foreign Affairs)", PY_ONLINE]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months (Canada's advice and the consular rule for visas).";
      const yf = "A yellow fever certificate is needed if you arrive from, or transited through, a country with yellow fever risk (e.g. Brazil, Bolivia, Peru, Venezuela).";
      if (nat === "PY") return { status: "citizen", summary: "Enter on your Paraguayan passport or ID card." };
      if (p === "transit") return {
        status: "free", summary: "No visa needed if you stay in the international transit area.",
        checklist: [common.passport(passport), item("Onward boarding pass", "")]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (PY_MERCOSUR.has(nat) ? "As a MERCOSUR national you can apply for 2-year MERCOSUR residence at the Dirección Nacional de Migraciones." : "You need temporary residence (up to 2 years, renewable) from the Dirección Nacional de Migraciones.")
          + ((PY_AUTH.has(nat) || PY_VISA.has(nat)) ? " Your nationality first needs a consular visa." : " You can apply in person after entering."),
        auth: { name: PY_MERCOSUR.has(nat) ? "MERCOSUR residence" : "Temporary residence", fee: PY_MERCOSUR.has(nat) ? "Gs. 2,230,040" : "Gs. 2,787,550", time: "Varies", url: "https://www2.mre.gov.py/la/index.php/e/procedures-and-services/residence-foreign-nationals-paraguay" },
        checklist: studyWork(p, passport, [item("Apostilled criminal record certificate", ""), item("Birth certificate", "")])
      };
      if (PY_90.has(nat) || PY_30.has(nat) || nat === "DO") return {
        status: "free", stay: PY_30.has(nat) ? "Up to 30 days" : nat === "DO" ? "Up to 60 days" : "Up to 90 days (extendable once)",
        summary: "No visa needed." + (PY_MERCOSUR.has(nat) ? " You can enter with your national ID card." : ""),
        checklist: lightChecklist({ purpose: p, passport: PY_MERCOSUR.has(nat) ? "Passport or national ID card." : passport }),
        notes: [yf, ...(S("US CA AU NZ").has(nat) ? ["Visa-free entry for your nationality is set by law until 13 August 2027."] : [])]
      };
      if (!PY_AUTH.has(nat) && !PY_VISA.has(nat)) return {
        status: "check",
        summary: nat === "VE" ? "Paraguay's official visa table shows conflicting entries for Venezuela. Ask a Paraguayan consulate." : "Your nationality isn't in Paraguay's official visa table. Ask a Paraguayan consulate.",
        checklist: [common.passport(passport)], links: [["Visa information (DNM)", PY_DNM]]
      };
      const auth = PY_AUTH.has(nat);
      return {
        status: "visa", stay: "Up to 90 days, as on your visa",
        auth: { name: "Consular visa (non-resident)", fee: "US$65 single entry, US$100 multiple entry", time: auth ? "About a month (needs Foreign Ministry approval)" : "Apply at least 30 days ahead", url: PY_ONLINE },
        summary: "You need a visa before you travel. Apply online, then attend an interview at a Paraguayan consulate." + (auth ? " Your nationality also needs prior approval from the Foreign Ministry, which takes about a month." : ""),
        checklist: visitorChecklist({ purpose: p, passport }), notes: [yf, "Paraguay doesn't exempt holders of US, Schengen or other visas."]
      };
    }
  };

  // =====================================================================
  // RUSSIA
  // Sources (checked 2026-12-07):
  //  https://www.kdmid.ru/cons/visas/conditions-of-entry-foreign-citizens-in-russian-federation/ (MFA Consular Department,
  //    "as of November 2026": visa-free countries and stays, ID-card entry, unified e-visa country list, e-visa stay up to 30 days)
  //  https://www.kdmid.ru/cons/visas/ (passport valid 6 months after the visa ends, 2 blank pages; 90 days in 180 on visas)
  //  https://washington.mid.ru/en/consular-services/citizens-usa/visa-to-russia/e_visas/ (e-visa portal, fee about US$52,
  //    apply at least 4 days before entry) ; https://washington.mid.ru/en/consular-services/citizens-usa/visa-to-russia/prepare_documents_for_a_visa/transit-visa
  //  https://norway.mid.ru/en/consular-services/viza_v_rossiyu/transit_visa (airside transit under 24 hours needs no visa)
  //  https://norway.mid.ru/en/consular-services/viza_v_rossiyu/visa_for_work_and_ for_study (MVD invitation, HIV certificate)
  //  https://eec.eaeunion.org/comission/department/migration/faq/work_migration.php (EAEU workers need no work permit)
  //  https://eec.eaeunion.org/upload/medialibrary/61a/1hnru9lkimrgrmexwbb1gu3ft2f31ogn/Informatsionno_spravochnye-materialy-MVD-Rossii-po-voprosam-vstupleniya-v-silu-Postanovleniya-Pravitelstva-RF-ot-27-aprelya-2026-g.-_-468.pdf
  //    (MVD on Decree 468: ruID entry application for visa-free entrants; missing it is not grounds to refuse entry)
  //  https://www.gov.uk/foreign-travel-advice/russia/entry-requirements (FCDO, 1 Dec 2026: migration card, registration within
  //    7 working days, biometrics on arrival, Russia/Belarus mutual visa recognition)
  // Ukraine is listed as visa-free but returns "check" (wartime entry restrictions). The e-visa fee and processing time on
  // evisa.kdmid.ru couldn't be read; the fee comes from an embassy page older than August 2025.
  // =====================================================================
  const RU_NOLIMIT = S("AM AZ BY GE KZ KG MD TJ UZ");
  const RU_ID = S("BY KZ KG");
  const RU_90 = S("AD AG AR BZ BO BR VU VE GY GT HN GD DM IL QA CO CR CU MV NI AE PA PY PE SV VC KN SR UY FJ CL EC ZA JM NA SA");
  const RU_60 = S("DO CV KR MU WS");
  const RU_30 = S("JO LA MN MM PW SC TH BW ME VN CN OM RS MO");
  const RU_14 = S("BN NR HK");
  const RU_EVISA = S("AT BB BH BE BG BT VA HU VN DE GR DK ZW IN ID JO IR IE IS ES IT KH KE CY CN TW KP KW LV LT LI LU MY MT MX MC MM NL NO OM PG PL PT RO SM SA MK LC SG SK SI TO TT TM TR PH FI FR HR CZ CH SE SZ EE JP");
  const RU_EAEU = S("AM BY KZ KG");
  const RU_KDMID = "https://www.kdmid.ru/cons/visas/conditions-of-entry-foreign-citizens-in-russian-federation/";
  const RU_EV = "https://evisa.kdmid.ru";
  const RU_REG = "Fill in a migration card at the border and keep your half. You must be registered within 7 working days: hotels do it, otherwise your host does.";
  const RU_WARN = "The UK, US and other governments advise against all travel to Russia. Card payments from abroad generally don't work.";

  function ruFreeStay(nat) {
    if (nat === "BY") return "No time limit (Union State)";
    if (RU_NOLIMIT.has(nat)) return "No limit set on the Foreign Ministry list (general rule: 90 days in any 180)";
    if (RU_90.has(nat)) return "Up to 90 days";
    if (RU_60.has(nat)) return "Up to 60 days";
    if (nat === "BA") return "Up to 30 days in any 60";
    if (nat === "OM") return "30 days per visit, up to 90 days a year";
    if (RU_30.has(nat)) return "Up to 30 days";
    if (RU_14.has(nat)) return "Up to 14 days";
    return null;
  }

  const RU = {
    id: "RU", name: "Russia", flag: "🇷🇺", verified: "2026-12-07",
    links: [
      ["Entry conditions by country (MFA Consular Department)", RU_KDMID],
      ["Unified e-visa (official)", RU_EV],
      ["Visa application form (official)", "https://visa.kdmid.ru/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after your visa ends, with 2 blank pages (visa-free visitors: valid for the whole stay).";
      if (nat === "RU") return { status: "citizen", summary: "Enter on your Russian passport." };
      if (nat === "UA") return {
        status: "check",
        summary: "Russia's Foreign Ministry still lists Ukraine as visa-free, but entry for Ukrainian citizens is restricted in practice during the war. Ask a Russian consulate before you travel.",
        checklist: [common.passport()], links: [["Entry conditions (MFA)", RU_KDMID]]
      };
      const stay = ruFreeStay(nat);
      const ruid = "Visa-free travellers are asked to file an entry application in the ruID app at least 72 hours before arrival. Not filing it isn't grounds to refuse entry.";
      if (p === "transit") {
        if (stay) return { status: "free", stay, summary: "Your nationality doesn't need a visa for Russia, so transit is visa-free.", checklist: lightChecklist({ passport }), notes: [ruid] };
        return {
          status: "free", summary: "No visa needed if you stay in the airport transit zone and leave within 24 hours. A longer layover or a change of airport needs a transit visa (up to 3 days by air).",
          checklist: [common.passport(passport), item("Onward boarding pass", "Connecting within 24 hours, same airport.")], warn: [RU_WARN]
        };
      }
      if (p === "work" && RU_EAEU.has(nat)) return {
        status: "free", summary: "As an EAEU citizen you can work in Russia without a work permit or patent. Register with the migration authorities on arrival.",
        checklist: [common.passport(RU_ID.has(nat) ? "Passport or internal ID card." : "Valid passport."), item("Employment contract", "")],
        notes: [RU_REG, "Stays over 30 days need fingerprinting, a photo and a medical exam (Belarusian citizens are exempt from the fingerprinting and photo)."]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: stay
          ? (p === "work" ? "You can enter without a visa, but you need a work patent (or a work permit) from the Ministry of Internal Affairs (MVD) before you start work." : "You can enter without a visa. Your university handles your enrolment and registration.")
          : "Your employer or university must first get an official invitation from the Ministry of Internal Affairs (MVD). You then apply for a " + (p === "work" ? "work" : "study") + " visa at a Russian consulate. The first visa is single entry for up to 90 days and is extended inside Russia.",
        auth: { name: p === "work" ? "Work visa + work permit (or patent)" : "Study visa (MVD invitation)", fee: "Set by reciprocity", time: "Varies", url: "https://www.kdmid.ru/cons/visas/" },
        checklist: [common.passport("Valid at least 18 months beyond your visa."), item(p === "work" ? "MVD invitation and work permit" : "MVD invitation from the university", ""), item("HIV test certificate", "No more than 3 months old."), item("Health insurance", "")],
        notes: ["Stays over 30 days need fingerprinting, a photo and a medical exam.", RU_REG], warn: [RU_WARN]
      };
      if (stay) return {
        status: "free", stay,
        summary: "No visa needed." + (RU_ID.has(nat) ? " You can enter with your internal ID card." : "") + (nat === "RS" ? " Only biometric passports qualify." : "") + (S("HK MO").has(nat) ? " Only SAR passports of permanent residents qualify." : "") + (nat === "CN" ? " This applies until 31 December 2027." : nat === "VN" ? " This applies until 15 October 2027." : ""),
        checklist: lightChecklist({ purpose: p, passport }),
        notes: [ruid, RU_REG], warn: [RU_WARN]
      };
      if (RU_EVISA.has(nat)) return {
        status: "evisa", stay: "Up to 30 days, single entry",
        auth: { name: "Unified e-visa", fee: "About US$52", time: "Apply at least 4 days before entry", url: RU_EV },
        summary: "Apply for Russia's unified e-visa online. It covers tourism, business, visits and sport, single entry for up to 30 days.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Unified e-visa", "Print it or keep it on your phone. Enter only through a checkpoint that accepts e-visas.", RU_EV), extra: [common.insurance("Medical insurance valid in Russia is required.")] }),
        notes: [RU_REG, "Fingerprints and a photo are taken on arrival."], warn: [RU_WARN]
      };
      return {
        status: "visa", stay: "As on your visa (max 90 days in 180)",
        auth: { name: p === "business" ? "Business visa (needs an invitation)" : "Tourist visa (needs a tour-operator confirmation)", fee: "Set by reciprocity for your nationality", time: "Varies by consulate", url: "https://visa.kdmid.ru/" },
        summary: "You need a visa from a Russian consulate or visa centre. Tourist visas need a confirmation from a registered Russian tour operator; business visas need an invitation.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("Online visa application form", "Print and sign it.", "https://visa.kdmid.ru/"), insurance: "Medical insurance valid in Russia is required." }),
        notes: [RU_REG, "A valid Russian visa also lets you enter Belarus at designated crossings."], warn: [RU_WARN]
      };
    }
  };

  // =====================================================================
  // RWANDA
  // Sources (checked 2026-12-07):
  //  https://www.migration.gov.rw/visa-on-arrival (DGIE: visa on arrival for all nationalities; free 90 days for the listed
  //    countries; AU, Commonwealth and La Francophonie members get the visa on arrival free for 30 days; EAC 6 months)
  //  https://www.migration.gov.rw/visa/visitors-visa ; https://support.irembo.gov.rw/en/support/solutions/articles/47001269408-rwandan-visas-on-arrival
  //    (V1 US$50 30 days single, US$70 90 days multiple; East Africa Tourist Visa US$100) ; https://migration.gov.rw/visa/transit-visa (VT US$30, 72 h)
  //  https://migration.gov.rw/index.php?id=11 (passport 6 months, EATV) ; https://www.migration.gov.rw/our-services/permit/study-research
  //  https://migration.gov.rw/our-services/permit/employment ; https://migration.gov.rw/our-services/permit/general-information (EAC no fee)
  //  https://travel.gc.ca/destinations/Rwanda (19 Nov 2026: Canadians 30 days without a visa; yellow fever)
  // AU, Commonwealth and Francophonie membership lists are the organisations' own (not printed on the DGIE page).
  // =====================================================================
  const RW_EAC = S("BI KE SS TZ UG CD SO");
  const RW_90 = S("AO BJ CF TD CI CD KN GH GN ID HT MU PH SN SC SL ST SG QA");
  const RW_AU = S("DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW");
  const RW_CW = S("AG AU BS BD BB BZ BN CA CY DM FJ GD GY IN JM KI MY MV MT NR NZ PK PG KN LC VC WS SG SB LK TO TT TV GB VU");
  const RW_OIF = S("AL AD AM BE BG KH CA CY DM FR GR HT LA LB LU MK MD MC RO LC CH VU VN");
  const RW_WAIVE = union(RW_AU, RW_CW, RW_OIF);
  const RW_VOA = "https://www.migration.gov.rw/visa-on-arrival";
  const RW_IREMBO = "https://irembo.gov.rw";

  const RW = {
    id: "RW", name: "Rwanda", flag: "🇷🇼", verified: "2026-12-07",
    links: [
      ["Visa on arrival (Directorate General of Immigration)", RW_VOA],
      ["Apply online (Irembo)", RW_IREMBO],
      ["Residence permits (DGIE)", "https://migration.gov.rw/our-services/permit/employment"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const yf = item("Yellow fever certificate", "Needed if you arrive from a country with yellow fever risk.");
      if (nat === "RW") return { status: "citizen", summary: "Enter on your Rwandan passport or ID." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (p === "work" ? "You need a work permit (residence permit for employment) from the Directorate General of Immigration and Emigration." : "You need a student permit (class U1) from the Directorate General of Immigration and Emigration.") + " Apply on Irembo." + (RW_EAC.has(nat) ? " EAC citizens pay no permit fee." : ""),
        auth: { name: p === "work" ? "Work permit" : "Student permit (U1)", fee: RW_EAC.has(nat) ? "Free for EAC citizens" : (p === "work" ? "RWF 150,000 (most classes)" : "RWF 20,000"), time: "Varies", url: p === "work" ? "https://migration.gov.rw/our-services/permit/employment" : "https://www.migration.gov.rw/our-services/permit/study-research" },
        checklist: studyWork(p, passport, [yf]),
        notes: p === "work" ? ["A 90-day job-search visa (V4) also exists."] : []
      };
      const freeStay = RW_EAC.has(nat) ? "Up to 6 months" : RW_90.has(nat) ? "Up to 90 days" : RW_WAIVE.has(nat) ? "Up to 30 days" : null;
      if (freeStay) return {
        status: "free", stay: freeStay,
        summary: RW_EAC.has(nat) ? "As an East African Community citizen you get a free 6-month pass on arrival." : RW_90.has(nat) ? "No visa fee: you get a free 90-day visa on arrival." : "Your country is in the African Union, the Commonwealth or La Francophonie, so the visa on arrival is free for up to 30 days.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (p === "transit") return {
        status: "voa", stay: "Up to 72 hours",
        auth: { name: "Transit visa (VT)", fee: "US$30", time: "On arrival or online", url: "https://migration.gov.rw/visa/transit-visa" },
        summary: "Get a 72-hour transit visa on arrival or online on Irembo.",
        checklist: [common.passport(passport), item("Onward ticket", ""), yf]
      };
      return {
        status: "voa", stay: "30 days (single entry) or 90 days (multiple entry)",
        auth: { name: "Visa on arrival or online (Irembo)", fee: "US$50 single entry / US$70 multiple entry", time: "On arrival, or apply online before you fly", url: RW_IREMBO },
        summary: "Every nationality can get a visa on arrival at Kigali airport or a land border. You can also apply and pay online on Irembo before you fly.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }),
        notes: ["The East Africa Tourist Visa (US$100, 90 days, multiple entry) covers Rwanda, Kenya and Uganda. Enter first through the country that issued it.", "No agent is authorised to apply for you: use Irembo or the border."]
      };
    }
  };

  // =====================================================================
  // SAINT KITTS AND NEVIS
  // Sources (checked 2026-12-07):
  //  https://www.sknis.gov.kn/?p=95346 (government information service: eTA mandatory since 26 May 2025; US$17 since 1 Sep 2025;
  //    OECS citizens exempt but must fill in the ED form; no fee for CARICOM nationals, children under 2, transit passengers)
  //  https://www.knatravelform.kn/en (official eTA and ED form portal)
  //  https://travel.state.gov/content/passports/en/country/st-kitts-nevis.html (20 Aug 2026: US citizens 90 days, passport 6 months)
  //  https://www.gov.uk/foreign-travel-advice/st-kitts-and-nevis/entry-requirements (5 Jan 2026: UK citizens 6 months)
  //  https://www.gov.kn/in-skn-work-visa-procurement/ (work permits)
  // The official visa-required list (mofa.gov.kn) couldn't be read, so every other nationality returns "check".
  // =====================================================================
  const KN_OECS = S("AG DM GD LC VC");
  const KN_CARICOM = S("BS BB BZ GY JM SR TT");
  const KN_ETA = "https://www.knatravelform.kn/en";

  const KN = {
    id: "KN", name: "Saint Kitts and Nevis", flag: "🇰🇳", verified: "2026-12-07",
    links: [
      ["eTA and ED form (official portal)", KN_ETA],
      ["eTA rules (SKN Information Service)", "https://www.sknis.gov.kn/?p=95346"],
      ["Visa-required countries (Ministry of Foreign Affairs)", "https://www.mofa.gov.kn/visa-required-countries-for-entry-2/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your arrival.";
      const ed = item("Online immigration and customs (ED) form", "Free, at the official portal.", KN_ETA);
      if (nat === "KN") return { status: "citizen", summary: "Enter on your St Kitts and Nevis passport." };
      if (KN_OECS.has(nat)) return {
        status: "free", summary: "As an OECS citizen you don't need a visa or eTA. You still fill in the free online ED form.",
        checklist: [common.passport("Valid passport."), ed]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need a work permit, handled by the Ministry of National Security, before you start work." : "Ask your school and the Immigration Department about permission to study. We couldn't find an official student permit page.",
        auth: { name: p === "work" ? "Work permit" : "Study permission", fee: "Set by the government", time: "Varies", url: p === "work" ? "https://www.gov.kn/in-skn-work-visa-procurement/" : "https://www.sknis.gov.kn/?p=95346" },
        checklist: studyWork(p, passport, [ed])
      };
      const eta = { name: "Electronic Travel Authorization (eTA)", fee: KN_CARICOM.has(nat) || p === "transit" ? "Free" : "US$17", time: "Apply up to 90 days before travel; approved electronically", url: KN_ETA };
      if (nat === "US" || nat === "GB" || KN_CARICOM.has(nat)) return {
        status: "eta", stay: nat === "US" ? "Up to 90 days" : nat === "GB" ? "Up to 6 months" : "Set by the immigration officer",
        auth: eta,
        summary: "No visa needed, but every visitor needs an approved eTA before departure." + (KN_CARICOM.has(nat) ? " CARICOM nationals pay no eTA fee." : ""),
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eTA", "Valid 90 days or until your passport expires.", KN_ETA) }),
        notes: ["Departure tax is usually included in your air ticket."]
      };
      return {
        status: "check",
        summary: "Every visitor needs an eTA (US$17). We couldn't read the official list of nationalities that also need a visa, so check the Foreign Ministry list before you apply.",
        auth: eta, checklist: [common.passport(passport), item("Approved eTA", "", KN_ETA)],
        links: [["Visa-required countries (MOFA)", "https://www.mofa.gov.kn/visa-required-countries-for-entry-2/"]]
      };
    }
  };

  // =====================================================================
  // SAINT LUCIA
  // Sources (checked 2026-12-07):
  //  https://stluciaconsulate.ca/wp-content/uploads/forms/Saint-Lucia-Visa-Requirements-by-Country-of-Citizenship.pdf (Department of
  //    External Affairs table, last updated 2018: visa required / visa at port of entry / no visa)
  //  https://externalaffairs.govt.lc/services/apply-for-saint-lucia-non-immigrant-visa (EC$125 single, EC$190 multiple; 5 working days)
  //  https://travelslu.govt.lc/en (mandatory online immigration form) ; https://www.govt.lc/news/saint-lucia-introduces-a-more-seamless-entry-process-with-online-ed-form
  //  https://www.gov.uk/foreign-travel-advice/st-lucia/entry-requirements (10 Dec 2025: UK citizens 6 weeks)
  //  https://www.govt.lc/news/work-permit-requirement-for-employment-of-foreign-nationals-mandatory (Labour Act work permit)
  // The govt.lc visa list PDF couldn't be read; the newest official table found is from 2018, so every result carries a warning.
  // =====================================================================
  const LC_VISA = S("AF AL DZ AO AM AZ BH BD CF TD CO CD CG DO EG ER ID IR IQ JO KZ KP LA LB LR LY MK MD MA MM NP NE NG OM PK PS QA RW SA RS SO LK SY TJ TN TM UA AE UZ YE");
  const LC_VOA = S("BJ BT BO BF BI KH CM CV KM DJ EC SV GQ ET GA GM GH GT GN GW HN IN CI KE KG MO MG MY ML MR MN MZ NI PW PG PY PE PH ST SN SL SD TH TL TG UG VN ZW");
  const LC_APPLY = "https://externalaffairs.govt.lc/services/apply-for-saint-lucia-non-immigrant-visa";
  const LC_ED = item("Online immigration form", "Fill it in within 3 days before arrival (one per family). Free.", "https://travelslu.govt.lc/en");
  const LC_STALE = "Saint Lucia's newest official visa table we could read dates from 2018. Confirm with the Department of External Affairs before you book.";

  const LC = {
    id: "LC", name: "Saint Lucia", flag: "🇱🇨", verified: "2026-12-07",
    links: [
      ["Apply for a visa (Department of External Affairs)", LC_APPLY],
      ["Online immigration form (official)", "https://travelslu.govt.lc/en"],
      ["Visa requirements by country (2018 table)", "https://stluciaconsulate.ca/wp-content/uploads/forms/Saint-Lucia-Visa-Requirements-by-Country-of-Citizenship.pdf"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay.";
      if (nat === "LC") return { status: "citizen", summary: "Enter on your Saint Lucian passport." };
      if (p === "work") return {
        status: "permit", summary: "You need a work permit from the Department of Labour (Work Permit Unit) before you start work." + (LC_VISA.has(nat) ? " Your nationality also needs a visa." : ""),
        auth: { name: "Work permit", fee: "Set by the Department of Labour", time: "Varies", url: "https://www.govt.lc/news/work-permit-requirement-for-employment-of-foreign-nationals-mandatory" },
        checklist: studyWork(p, passport, [LC_ED]), warn: [LC_STALE]
      };
      const v = { name: "Non-immigrant visa", fee: "EC$125 single entry (3 months) / EC$190 multiple entry (1 year)", time: "5 working days; apply at least 2 weeks ahead", url: LC_APPLY };
      if (LC_VISA.has(nat)) return {
        status: "visa", auth: v,
        summary: "You need a visa before you travel. Email the form to the visa office of the Department of External Affairs.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("Visa application form", "", "https://www.govt.lc/media.govt.lc/externalaffairs/resources/forms/SaintLuciaVisaApplicationForm.pdf"), extra: [LC_ED] }),
        warn: [LC_STALE]
      };
      if (LC_VOA.has(nat)) return {
        status: "voa", auth: { ...v, time: "On arrival (may be refused); applying in advance is safer" },
        summary: "The official table says you can get a visa at the port of entry. Applying in advance avoids the risk of refusal on arrival.",
        checklist: lightChecklist({ purpose: p, passport, extra: [LC_ED] }), warn: [LC_STALE]
      };
      return {
        status: "free", stay: nat === "GB" ? "Up to 6 weeks" : "Set by the immigration officer on arrival",
        summary: "No visa needed. Fill in the free online immigration form before you arrive." + (p === "study" ? " For study, ask your school about permission to stay." : ""),
        checklist: lightChecklist({ purpose: p, passport, extra: [LC_ED] }), warn: nat === "GB" ? [] : [LC_STALE]
      };
    }
  };

  // =====================================================================
  // SAINT VINCENT AND THE GRENADINES
  // Sources (checked 2026-12-07):
  //  https://www.gov.vc/index.php/visitors/23-visitors/visa-requirements and https://svgconsulate.vc/non-nationals.php (visa needed
  //    for AF CM CN DO HT IR IQ LB NG SY; everyone else visa-free; work permits; passport 6 months)
  //  https://foreign.gov.vc/foreign/index.php/visas/types-of-visa (EC$200; 1 month for most visitors, 6 months CARICOM and British,
  //    90/180 for EU/Schengen; transit, student visas) ; https://foreign.gov.vc/foreign/index.php/33-foreign-policy-section/foreign-policy/54-visa-criteria
  //    (adds BD and NP: they conflict with the other two pages, so they return "check")
  //  https://foreign.gov.vc/foreign/index.php/csme-free-movement (full free movement for BB, BZ, DM from 1 Oct 2025)
  //  https://vctedcard.caricomimpacs.org/ (mandatory online immigration and customs form)
  //  https://www.gov.uk/foreign-travel-advice/st-vincent-and-the-grenadines/entry-requirements (23 Apr 2026)
  // =====================================================================
  const VC_VISA = S("AF CM CN DO HT IR IQ LB NG SY");
  const VC_OECS = S("AG DM GD KN LC");
  const VC_CARICOM = S("BS BB BZ GY JM SR TT HT");
  const VC_FREEMOVE = S("BB BZ DM");
  const VC_TYPES = "https://foreign.gov.vc/foreign/index.php/visas/types-of-visa";
  const VC_ED = item("Online immigration and customs form", "Opens 72 hours before arrival. Keep the receipt.", "https://vctedcard.caricomimpacs.org/");

  const VC = {
    id: "VC", name: "Saint Vincent and the Grenadines", flag: "🇻🇨", verified: "2026-12-07",
    links: [
      ["Visa requirements (Government of SVG)", "https://www.gov.vc/index.php/visitors/23-visitors/visa-requirements"],
      ["Types of visa (Ministry of Foreign Affairs)", VC_TYPES],
      ["Online immigration form (official)", "https://vctedcard.caricomimpacs.org/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your arrival.";
      if (nat === "VC") return { status: "citizen", summary: "Enter on your SVG passport." };
      if (VC_OECS.has(nat) || (p === "work" && VC_FREEMOVE.has(nat))) return {
        status: "free", stay: "No time limit",
        summary: VC_OECS.has(nat) ? "As an OECS citizen you can live and work in SVG without a visa or permit." : "Under full CARICOM free movement (since 1 October 2025) you can live and work in SVG without a work permit. Register on arrival.",
        checklist: [common.passport("Valid passport."), VC_ED]
      };
      if (S("BD NP").has(nat)) return {
        status: "check", summary: "SVG's official pages disagree on whether your nationality needs a visa. Ask the Ministry of Foreign Affairs before you travel.",
        checklist: [common.passport(passport)], links: [["Types of visa (MFA)", VC_TYPES]]
      };
      const needs = VC_VISA.has(nat);
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (p === "work" ? "You need a work permit from the Ministry of National Security (Immigration)." : "You need a student visa from the Ministry of Foreign Affairs.") + (needs && p === "work" ? " Your nationality also needs a visa to enter." : ""),
        auth: { name: p === "work" ? "Work permit" : "Student visa", fee: p === "study" ? "EC$200" : "Set by the government", time: "Varies", url: p === "work" ? "https://svgconsulate.vc/non-nationals.php" : VC_TYPES },
        checklist: studyWork(p, passport, [VC_ED])
      };
      if (needs) return {
        status: "visa", auth: { name: p === "transit" ? "Transit visa" : "Short-stay visa", fee: "EC$200", time: "Apply well ahead", url: VC_TYPES },
        summary: "You need a visa before you travel" + (p === "transit" ? ", including for transit" : "") + ". Apply to the Ministry of Foreign Affairs.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [VC_ED] })
      };
      const stay = VC_CARICOM.has(nat) || nat === "GB" ? "Up to 6 months" : union(EU, S("IS LI NO CH")).has(nat) ? "Up to 90 days in any 180" : "Up to 1 month (extendable)";
      return {
        status: "free", stay,
        summary: "No visa needed. Fill in the online immigration and customs form before you arrive.",
        checklist: lightChecklist({ purpose: p, passport, extra: [VC_ED] })
      };
    }
  };

  // =====================================================================
  // SAMOA
  // Sources (checked 2026-12-07):
  //  https://samoa.org.nz/visa-passport/ (Samoa High Commission NZ: free visitor permit on arrival for all foreign passports,
  //    90 days; passport 6 months; onward ticket, funds, accommodation) ; https://www.samoaembassyjapan.jp/?p=57 (90 days; temporary
  //    residence permit MPMC100 for longer stays, work and study; business visitor permit)
  //  https://www.gov.uk/foreign-travel-advice/samoa/entry-requirements (FCDO, 2 Dec 2026: 60 days) ; https://travel.gc.ca/destinations/samoa (60 days)
  //  https://paclii.org/ws/legis/consol_act_2023/ia2020138.pdf (Immigration Act 2020 s.30: transit passengers are cleared)
  //  https://www.mcil.gov.ws/?p=2821 and https://mcil.gov.ws/wp-content/uploads/2025/06/3.-FEEP-Checklist-and-Form.pdf (Foreign Employee
  //    Employment Permit, up to 2 years)
  // Samoan missions say 90 days, foreign advisories say 60 days; we show 60 and mention 90. mpmc.gov.ws couldn't be read.
  // =====================================================================
  const WS_MPMC = "https://mpmc.gov.ws/divisions/immigration/permits-2/";

  const WS = {
    id: "WS", name: "Samoa", flag: "🇼🇸", verified: "2026-12-07",
    links: [
      ["Immigration permits (Ministry of the Prime Minister and Cabinet)", WS_MPMC],
      ["Visa and passport (Samoa High Commission, NZ)", "https://samoa.org.nz/visa-passport/"],
      ["Foreign Employee Employment Permit (MCIL)", "https://www.mcil.gov.ws/?p=2821"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your departure.";
      if (nat === "WS") return { status: "citizen", summary: "Enter on your Samoan passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need a temporary residence permit from the Immigration Division (MPMC) and a Foreign Employee Employment Permit from the Ministry of Commerce, Industry and Labour. Your employer supports both." : "You need a temporary residence permit for study from the Immigration Division (MPMC).",
        auth: { name: p === "work" ? "Temporary residence permit + FEEP" : "Temporary residence permit (study)", fee: "Set by the government", time: "Varies", url: p === "work" ? "https://www.mcil.gov.ws/?p=2821" : WS_MPMC },
        checklist: studyWork(p, passport, p === "work" ? [item("Medical clearance", "No older than 6 months."), item("Police clearance", "No older than 12 months.")] : [])
      };
      return {
        status: "free", stay: "60 days (Samoan missions say 90)",
        summary: p === "transit" ? "Transit passengers go through immigration and get the free visitor permit." : "No visa needed. You get a free visitor permit on arrival.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Arrival card", "Handed out on the flight.")] }),
        notes: ["You can't work on a visitor permit.", "Business visitors paid from abroad get a business visitor permit."]
      };
    }
  };

  // =====================================================================
  // SAN MARINO
  // Sources (checked 2026-12-07):
  //  https://esteri.sm/pub1/EsteriSM/en/Servizi-per-utenza/Permessi-di-Soggiorno-e-Residenze.html (Foreign Ministry: San Marino
  //    doesn't issue entry visas; stays over 30 days need a stay or residence permit; Decreto Delegato 177/2024)
  //  Law 118 of 28 Jun 2010 (esteri.sm PDF): Schengen visa where needed; permit types; work permit needs Labour Office clearance;
  //    study permit; hosts report guests to the Gendarmeria within 24 hours
  //  https://www.gov.uk/foreign-travel-advice/san-marino/entry-requirements (FCDO: no border controls; Schengen 90/180 applies)
  // Short visits reuse Italy's verified Schengen rules (you can only arrive through Italy).
  // =====================================================================
  const SM_ESTERI = "https://esteri.sm/pub1/EsteriSM/en/Servizi-per-utenza/Permessi-di-Soggiorno-e-Residenze.html";

  const SM = {
    id: "SM", name: "San Marino", flag: "🇸🇲", verified: "2026-12-07",
    links: [
      ["Stay and residence permits (Foreign Ministry)", SM_ESTERI],
      ["Italy visa finder (official)", "https://vistoperitalia.esteri.it/"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/san-marino/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      if (nat === "SM") return { status: "citizen", summary: "Enter on your Sammarinese passport or ID card." };
      const via = "San Marino has no border controls and issues no visas: you arrive through Italy, so Italy's Schengen rules apply. ";
      if (p === "work" || p === "study") {
        const r = IT.evaluate(nat, { ...ctx, purpose: "tourism" });
        return {
          status: "permit",
          summary: (p === "work" ? "You need a San Marino work permit: the Labour Office must clear the job first, then the Gendarmeria (Foreigners Office) issues the permit." : "You need a San Marino study permit from the Gendarmeria (Foreigners Office), valid for your course.")
            + (r.status === "visa" ? " To get there you also need any Schengen visa your nationality requires." : ""),
          auth: { name: p === "work" ? "Work permit (permesso di soggiorno per lavoro)" : "Study permit", fee: "Set by the San Marino authorities", time: "Varies", url: SM_ESTERI },
          checklist: studyWork(p, null, [item("Health insurance", "")])
        };
      }
      if (nat === "IT") return { status: "free", summary: via + "As an Italian citizen you need nothing extra.", checklist: [item("Passport or national ID card", "")] };
      const r = IT.evaluate(nat, ctx);
      return { ...r, summary: via + r.summary, notes: [...(r.notes || []), "Stays over 30 days need a San Marino stay permit. Your hotel or host reports you to the Gendarmeria within 24 hours."] };
    }
  };

  // =====================================================================
  // SÃO TOMÉ AND PRÍNCIPE
  // Sources (checked 2026-12-07):
  //  https://travel.gc.ca/destinations/sao-tome-and-principe (26 May 2026: Canadians need no visa under 15 days; e-VisaST portal;
  //    yellow fever; passport 6 months)
  //  https://mfa.gov.rs/en/citizens/travel-abroad/visas-and-states-travel-advisory/sao-tome-and-principe (Serbian citizens need a visa)
  //  https://www.smf.st/evisa/index.php (official e-visa portal) ; https://minsaude.st/informacao-para-viajante/ (yellow fever)
  // The SMF exemption notice (smf.st idnews=20) couldn't be read. The reported EU/US/CPLP 15-day exemption and the US/Schengen
  // visa-holder exemption are only in news, so every nationality except CA and RS returns "check".
  // =====================================================================
  const ST_EV = "https://www.smf.st/evisa/index.php";

  const ST = {
    id: "ST", name: "São Tomé and Príncipe", flag: "🇸🇹", verified: "2026-12-07",
    links: [
      ["e-VisaST (Serviço de Migração e Fronteiras)", ST_EV],
      ["Visa exemptions (SMF notice)", "https://www.smf.st/noticiaSingle.php?idnews=20"],
      ["Travel advice (Government of Canada)", "https://travel.gc.ca/destinations/sao-tome-and-principe"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const yf = item("Yellow fever certificate", "Required if you come from, or transit through, a country with yellow fever risk. Vaccinate at least 10 days before arrival.");
      if (nat === "ST") return { status: "citizen", summary: "Enter on your São Tomé and Príncipe passport." };
      if (nat === "CA" && (p === "tourism" || p === "business")) return {
        status: "free", stay: "Under 15 days",
        summary: "No visa needed for stays under 15 days. For 15 days or more, apply for a visa before you travel.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (nat === "RS" && (p === "tourism" || p === "business")) return {
        status: "evisa", auth: { name: "e-VisaST", fee: "Shown when you apply", time: "Apply well ahead", url: ST_EV },
        summary: "You need a visa. Apply online on the official e-VisaST portal.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("e-VisaST approval", "", ST_EV), extra: [yf] })
      };
      return {
        status: "check",
        summary: p === "work" || p === "study" ? "You need a visa for work or study. We couldn't confirm the permit types from an official source: ask the Serviço de Migração e Fronteiras."
          : "Some nationalities (reportedly EU, US and Portuguese-speaking countries) can stay up to 15 days without a visa, and everyone else applies on e-VisaST. We couldn't read the official exemption list, so check it before you travel.",
        checklist: [common.passport(passport), yf], links: [["e-VisaST (official)", ST_EV]]
      };
    }
  };

  // =====================================================================
  // SENEGAL
  // Sources (checked 2026-12-07):
  //  https://ambassadesenegal.be/services/visa/ (Embassy of Senegal, Brussels, © 2026: visa-exempt list for stays under 3 months;
  //    everyone else needs a visa; documents)
  //  Ministry of Foreign Affairs communiqué, 16–17 Apr 2026 (relayed at https://fr.allafrica.com/stories/202604170650.html): no paid
  //    online visa procedure in force, no application fee; SENEVISA.COM is fraudulent
  //  https://www.gov.uk/foreign-travel-advice/senegal/entry-requirements (FCDO, 26 Nov 2026) ; https://voyage.gc.ca/destinations/senegal
  //    (15 Oct 2026: 90 days; foreigner ID card for longer stays) ; diplomatie.gouv.fr Senegal advice (25 Nov 2026: carte de résident fees)
  // DZ IR LY UG GA TR (bilateral lists, may be diplomatic passports only) and CH NO IS LI AU NZ ZA IL (missing from the Brussels list but
  // shown as exempt elsewhere) return "check". Transit returns "check" (no official rule found).
  // =====================================================================
  const SN_FREE = S("BJ BF CV CG CI DJ GM GH GW GN KE LR ML MA MR NE NG CF RW SL TG TN AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE GB BR CA CN KR AE US MU IN JP MY SG");
  const SN_UNSURE = S("DZ IR LY UG GA TR CH NO IS LI AU NZ ZA IL");
  const SN_EMB = "https://ambassadesenegal.be/services/visa/";

  const SN = {
    id: "SN", name: "Senegal", flag: "🇸🇳", verified: "2026-12-07",
    links: [
      ["Visa information (Embassy of Senegal, Brussels)", SN_EMB],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/senegal/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months beyond your stay.";
      const yf = item("Yellow fever certificate", "Only if you arrive from, or transit through, a country with yellow fever risk.");
      const fraud = "There is no official paid online visa. Sites like SENEVISA.COM are not official.";
      if (nat === "SN") return { status: "citizen", summary: "Enter on your Senegalese passport or ID card." };
      if (SN_UNSURE.has(nat) || p === "transit") return {
        status: "check",
        summary: p === "transit" ? "We couldn't find Senegal's official transit rule. Ask a Senegalese embassy or your airline." : "Official sources disagree on whether your nationality needs a visa for Senegal. Ask a Senegalese embassy before you travel.",
        checklist: [common.passport(passport), yf], links: [["Visa information (Embassy of Senegal)", SN_EMB]], warn: [fraud]
      };
      const free = SN_FREE.has(nat);
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: (free ? "You can enter without a visa. " : "Get a visa from a Senegalese embassy first. ") + "To stay beyond 90 days, apply for a foreigner's identity card (carte de résident) from the police for foreigners (DPETV) in Senegal before the 90 days end.",
        auth: { name: "Foreigner's identity card (carte de résident)", fee: "15,000 FCFA (card) + 10,000 FCFA (annual visa)", time: "Varies", url: SN_EMB },
        checklist: studyWork(p, passport, [yf])
      };
      if (free) return {
        status: "free", stay: "Up to 90 days",
        summary: "No visa needed for stays up to 3 months.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] }), warn: [fraud]
      };
      return {
        status: "visa", stay: "As on your visa",
        auth: { name: "Visa (embassy or consulate)", fee: "No application fee (Foreign Ministry, April 2026)", time: "Ask the embassy", url: SN_EMB },
        summary: "You need a visa from a Senegalese embassy or consulate before you travel.",
        checklist: visitorChecklist({ purpose: p, passport, insurance: "Travel insurance is on the embassy's document list.", extra: [yf] }), warn: [fraud]
      };
    }
  };

  // =====================================================================
  // SERBIA
  // Sources (checked 2026-12-07):
  //  https://www.mfa.gov.rs/en/citizens/travel-serbia/visa-requirements (MFA: holders of valid Schengen, EU, UK or US visas, or
  //    Schengen/EU/US residence permits, 90 days in 180 within the visa's validity; not for work; e-visa)
  //  https://www.mfa.gov.rs/en/citizens/frequently-asked-questions (EU/EEA/CH ID cards; UK residence permits; China visa-free)
  //  MFA country pages (https://mfa.gov.rs/en/citizens/travel-serbia/visa-regime/<country>): US, CA, AU, JP, TR, BA, AL, AM, IE, AE
  //    90 days in 180; RU 30 days; ID 30 days a year; IN and BI need a visa (BI: €50 a day, €20,000 insurance)
  //  https://www.mfa.gov.rs/en/citizens/travel-serbia/general-entry-requirements (€50 a day; transit needs the next country's visa)
  //  https://welcometoserbia.gov.rs/media/stranica-pomoc/visa-c-eng.pdf (e-visa €90) ; https://welcometoserbia.gov.rs/information-about-the-single-permit
  //  https://www.gov.uk/foreign-travel-advice/serbia/entry-requirements (FCDO, 1 Dec 2026: UK 90 days in 180; 24-hour police
  //    registration; passport 90 days beyond departure; Kosovo entry stamps)
  // The full MFA visa table couldn't be read, so nationalities without a confirmed country page return "check".
  // =====================================================================
  const RS_90 = union(EEA_CH, S("GB US CA AU JP TR BA AL AM AE"));
  const RS_ID = union(EEA_CH, S("BA AL"));
  const RS_VISA = S("IN BI");
  const RS_MFA = "https://www.mfa.gov.rs/en/citizens/travel-serbia/visa-requirements";
  const RS_REG = "Register with the police within 24 hours of arrival. Hotels do this for you.";

  const RS = {
    id: "RS", name: "Serbia", flag: "🇷🇸", verified: "2026-12-07",
    links: [
      ["Visa requirements (Ministry of Foreign Affairs)", RS_MFA],
      ["Visa regime by country (MFA)", "https://mfa.gov.rs/en/citizens/travel-serbia/visa-regime"],
      ["e-Visa and permits (Welcome to Serbia)", "https://welcometoserbia.gov.rs/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 90 days beyond your departure.";
      if (nat === "RS") return { status: "citizen", summary: "Enter on your Serbian passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need a single permit (work and residence in one card, up to 3 years). If your nationality needs a visa, get a D visa for employment first; visa-free nationals apply in Serbia." : "You need temporary residence for study, applied for in Serbia. If your nationality needs a visa, get a D visa first.",
        auth: { name: p === "work" ? "Single permit" : "Temporary residence (study)", fee: "Set by the government", time: p === "work" ? "Decision within 15 days" : "Varies", url: p === "work" ? "https://welcometoserbia.gov.rs/information-about-the-single-permit" : "https://welcometoserbia.gov.rs/temporary-residence" },
        checklist: studyWork(p, passport), notes: ["The visa-holder exemption can't be used to enter for work."]
      };
      const free = RS_90.has(nat) || nat === "RU" || nat === "ID" || nat === "CN";
      if (free) return {
        status: "free", stay: RS_90.has(nat) ? "Up to 90 days in any 180" : nat === "RU" ? "Up to 30 days" : nat === "ID" ? "Up to 30 days a year" : "Visa-free (stay set by the Serbia–China agreement)",
        summary: "No visa needed." + (RS_ID.has(nat) ? " You can enter with your national ID card." : ""),
        checklist: lightChecklist({ purpose: p, passport }), notes: [RS_REG]
      };
      if (has(ctx, "visa:SCHENGEN", "visa:GB", "visa:US", "pr:EU", "pr:US", "pr:GB")) return {
        status: "resident", stay: "Up to 90 days in any 180, within your visa or permit's validity",
        summary: "Your valid Schengen, UK or US visa, or EU, UK or US residence permit, lets you enter Serbia without a Serbian visa.",
        checklist: [common.passport(passport), item("Your valid visa or residence permit", "A separate permit card must be shown with your passport."), common.ticket(), common.funds()],
        notes: [RS_REG, "Only national passports qualify, not emergency or convention travel documents."]
      };
      if (RS_VISA.has(nat)) return {
        status: "visa", stay: "Up to 90 days in 180 (type C)",
        auth: { name: "Type C visa (embassy or e-visa)", fee: "€90 on the e-visa portal", time: "Usually 15 days, up to 30", url: "https://welcometoserbia.gov.rs/" },
        summary: "You need a visa (type C). Apply at a Serbian embassy, or online on the e-visa portal if your nationality is eligible.",
        checklist: visitorChecklist({ purpose: p, passport, insurance: "Health insurance of at least €20,000 is recommended." }),
        notes: [RS_REG, "You may be asked to show €50 per day of stay." + (nat === "BI" ? " Burundian citizens must show it." : "")]
      };
      return {
        status: "check",
        summary: "We couldn't confirm Serbia's rule for your nationality from the Foreign Ministry's country pages. A valid Schengen, UK or US visa or residence permit would let you enter without a Serbian visa.",
        checklist: [common.passport(passport)], links: [["Visa regime by country (MFA)", "https://mfa.gov.rs/en/citizens/travel-serbia/visa-regime"]]
      };
    }
  };

  // =====================================================================
  // SEYCHELLES
  // Sources (checked 2026-12-08):
  //  https://ics.gov.sc/visa-and-travel/visiting-seychelles (Immigration and Civil Status: no visa needed for any passport;
  //    Visitor's Permit on arrival; return ticket, confirmed accommodation, funds of at least US$150 a day)
  //  https://www.ics.gov.sc/permits/visitors-permit (up to 3 months, extendable by 3 months to 12; SCR 5,000 per extension;
  //    travel authorisation mandatory for all travellers at seychelles.govtas.com or the e-Border app)
  //  https://tourism.gov.sc/?p=7643 (7 Feb 2024: authorisation fee €10, beware lookalike sites) ; https://tourism.gov.sc/?p=8181 (sea arrivals)
  //  https://ics.gov.sc/permits/student-permit (SCR 1,000 processing + SCR 1,500 a year) ; https://ics.gov.sc/about/department/work-permit-section (GOP)
  //  https://www.gov.uk/foreign-travel-advice/seychelles/entry-requirements (26 Nov 2026: DR Congo Ebola rule, apply up to 30 days ahead)
  //  https://travel.gc.ca/destinations/seychelles (9 Jun 2026: up to 90 days)
  // News reports a €12.06 total fee in 2026; not on an official page, so we show the official €10.
  // =====================================================================
  const SC_TA = "https://seychelles.govtas.com";

  const SC = {
    id: "SC", name: "Seychelles", flag: "🇸🇨", verified: "2026-12-08",
    links: [
      ["Travel authorisation (official portal)", SC_TA],
      ["Visitor's Permit (Immigration and Civil Status)", "https://www.ics.gov.sc/permits/visitors-permit"],
      ["Visiting Seychelles (ICS)", "https://ics.gov.sc/visa-and-travel/visiting-seychelles"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay.";
      const yf = item("Yellow fever certificate", "Only if you arrive from a country with yellow fever risk.");
      const ebola = "Anyone who has been in or transited through DR Congo in the last 21 days may be refused entry (Ebola rule, late 2026).";
      if (nat === "SC") return { status: "citizen", summary: "Enter on your Seychelles passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need a Gainful Occupation Permit (GOP) from Immigration and Civil Status before you start any work, paid or unpaid." : "You need a Student's Permit from Immigration and Civil Status. It does not allow you to work.",
        auth: { name: p === "work" ? "Gainful Occupation Permit (GOP)" : "Student's Permit", fee: p === "work" ? "Set by ICS" : "SCR 1,000 processing + SCR 1,500 a year", time: "Varies", url: p === "work" ? "https://ics.gov.sc/about/department/work-permit-section" : "https://ics.gov.sc/permits/student-permit" },
        checklist: studyWork(p, passport, [yf])
      };
      if (p === "transit") return {
        status: "check",
        summary: "No visa is needed, but we couldn't confirm from an official page whether transit passengers also need the travel authorisation. Check before you fly.",
        checklist: [common.passport(passport), item("Onward ticket", "")],
        links: [["Travel authorisation (official portal)", SC_TA]]
      };
      return {
        status: "eta", stay: "Up to 3 months (extendable to 12)",
        auth: { name: "Seychelles Travel Authorisation", fee: "€10 (express option costs more)", time: "Apply up to 30 days before you travel", url: SC_TA },
        summary: "No visa is needed for any nationality. You get a free Visitor's Permit on arrival, but you must get a travel authorisation online before you fly.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved travel authorisation", "Use only the official portal or the Seychelles e-Border app.", SC_TA), extra: [item("Proof of funds", "At least US$150 per day of your stay."), yf] }),
        notes: ["Extensions cost SCR 5,000 per 3 months, applied for at permits.ics.gov.sc.", "Cruise and yacht arrivals need a Maritime Travel Authorisation."],
        warn: [ebola]
      };
    }
  };

  // =====================================================================
  // SIERRA LEONE
  // Sources (checked 2026-12-08):
  //  https://slid.gov.sl/ (Immigration Department: names https://www.evisa.sl as the official eVisa portal; links the unified permit portal)
  //  https://ecowas.int/wp-content/uploads/2024/08/PROTOCOL-RELATING-TO-FREE-MOVEMENT-OF-PERSONS.pdf (ECOWAS citizens: no visa, 90 days)
  //  https://www.ecowas.int/wp-content/uploads/2025/01/FINAL_Press-Statement-_-ECOWAS-_-Withdrawal-BURKINA_MALI_NIGER.pdf (29 Jan 2025)
  //  https://www.gov.uk/foreign-travel-advice/sierra-leone/entry-requirements (26 Nov 2026: visa on arrival US$80 cash for visits/business;
  //    eVisa single entry 90 days / multiple 365 days, 30 days per visit; passport 6 months; yellow fever; health declaration)
  //  https://travel.gc.ca/destinations/sierra-leone (1 Dec 2026: eVisa or visa on arrival for tourism/business; yellow fever all countries)
  //  https://www.smartraveller.gov.au/destinations/sierra-leone (US$25 airport security fee)
  // eVisa fees, transit, permit fees, and BF/ML/NE after leaving ECOWAS couldn't be confirmed: those return "check" or say so.
  // =====================================================================
  const SL_AES = S("BF ML NE");
  const SL_EVISA = "https://www.evisa.sl";
  const SL_HEALTH = "https://poep.npha.gov.sl/";

  const SL = {
    id: "SL", name: "Sierra Leone", flag: "🇸🇱", verified: "2026-12-08",
    links: [
      ["Official eVisa portal", SL_EVISA],
      ["Sierra Leone Immigration Department", "https://slid.gov.sl/"],
      ["Health travel declaration (NPHA)", SL_HEALTH]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const yf = item("Yellow fever certificate", "Required for all travellers.");
      const decl = item("Health travel declaration", "Fill in within 72 hours before travel and keep the QR code.", SL_HEALTH);
      const fee = "A US$25 airport security fee applies on arrival and departure.";
      if (nat === "SL") return { status: "citizen", summary: "Enter on your Sierra Leone passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "You need a work or residence permit through the government's Unified Permit portal. Fees and steps couldn't be read from an official page, so confirm them there." + (ECOWAS.has(nat) ? " ECOWAS citizens enter without a visa but still need a permit to work." : ""),
        auth: { name: p === "work" ? "Work permit" : "Residence / non-citizen registration", fee: "Set by the Work Permit (Fees) Regulations 2024", time: "Varies", url: "https://unifiedpermit.gov.sl" },
        checklist: studyWork(p, passport, [yf, decl])
      };
      if (ECOWAS.has(nat)) return {
        status: "free", stay: "Up to 90 days",
        summary: "As an ECOWAS citizen you don't need a visa.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf, decl] }), notes: [fee]
      };
      if (SL_AES.has(nat)) return {
        status: "check",
        summary: "Your country left ECOWAS in January 2025. ECOWAS asked members to keep free movement for now, but we couldn't confirm how Sierra Leone applies this. Check with the Immigration Department.",
        checklist: [common.passport(passport), yf, decl], links: [["Sierra Leone Immigration Department", "https://slid.gov.sl/"]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find an official transit rule. Check with the Immigration Department or apply for an eVisa to be safe.",
        checklist: [common.passport(passport), yf, decl], links: [["Official eVisa portal", SL_EVISA]]
      };
      return {
        status: "evisa", stay: "Up to 30 days per visit",
        auth: { name: "eVisa (single or multiple entry)", fee: "Shown on the portal", time: "Apply before you travel", url: SL_EVISA },
        summary: "You need a visa. Apply online at the official eVisa portal (evisa.sl). Tourists and business visitors can instead get a visa on arrival for US$80 in cash.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "Single entry is valid 90 days, multiple entry 365 days.", SL_EVISA), extra: [yf, decl] }),
        notes: [fee, "Other purposes and multiple-entry visas must be arranged before arrival."],
        warn: ["Only use evisa.sl. The Immigration Department has warned about fake visa websites."]
      };
    }
  };

  // =====================================================================
  // SOLOMON ISLANDS
  // Sources (checked 2026-12-08):
  //  https://solomons.gov.sb/?p=70302 (6 Sep 2026: Electronic Visa System; anyone needing a visa applies online before travel)
  //  https://immigration.gov.sb/visas/ (Immigration Division: eVisa portal, transit under 24 h without visa, student US$150,
  //    short-term employment US$300, long-term US$450; "Mutual Visa" for China and EU passports)
  //  https://solomons.gov.sb/?p=903 and https://commerce.gov.sb/short-term-visa/ (tourist US$100, conflicting on a US$50 online fee;
  //    Melanesian Spearhead Group visa for FJ, PG, VU, 60 days, no visa fee)
  //  https://solomons.gov.sb/?p=68575 (Hong Kong visa-free 30 days from 26 Aug 2026)
  //  https://pacliirms.austlii.edu.au/sb/legis/sub_leg/ia2012noceacl1282025655.pdf (LN 128/2025 concessional entry countries)
  //  https://travel.state.gov/content/passports/en/country/solomon-islands.html (15 Oct 2026: all visitors apply online)
  //  https://www.gov.uk/foreign-travel-advice/solomon-islands/entry-requirements (12 Oct 2026: UK needs the US$100 tourist visa)
  //  https://travel.gc.ca/destinations/solomon-islands (15 Oct 2026: tourist visa required; no business visa up to 30 days)
  //  https://www.smartraveller.gov.au/destinations/pacific/solomon-islands (still describes a 30-day border visa on arrival)
  // Concessional-list countries other than US, GB, CA conflict (border visa vs eVisa), so they return "check".
  // =====================================================================
  const SB_CONCESSION = S("AU FM FJ KI MH NR NZ PW PG WS TO TV VU BN IL JP KW MY MV CN SG KR TH " +
    "AD AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT MC NL NO PL PT RO SM SK SI ES SE CH GB " +
    "AG BS BB DM DO GD KN LC VC TT AR BR BZ CA US");
  const SB_MSG = S("FJ PG VU");
  const SB_MUTUAL = union(EU, S("CN IN ID AE"));
  const SB_EVISA = "https://immigration.sig.gov.sb/evisa/account/login";

  const SB = {
    id: "SB", name: "Solomon Islands", flag: "🇸🇧", verified: "2026-12-08",
    links: [
      ["Official eVisa portal", SB_EVISA],
      ["Visas (Immigration Division)", "https://immigration.gov.sb/visas/"],
      ["Short-term visas and fees (MCILI)", "https://commerce.gov.sb/short-term-visa/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with 2 blank pages.";
      const yf = item("Yellow fever certificate", "Only if you arrive from a country with yellow fever risk.");
      if (nat === "SB") return { status: "citizen", summary: "Enter on your Solomon Islands passport." };
      if (p === "transit") return {
        status: "free", stay: "Under 24 hours",
        summary: "No visa is needed to transit on a commercial flight in under 24 hours, but you pass through immigration before your connecting flight.",
        checklist: [common.passport(passport), item("Onward ticket", "Departing within 24 hours.")]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need an employment visa from the Immigration Division. Long-term jobs also need a work permit from the Commissioner of Labour." : "You need a student visa from the Immigration Division.",
        auth: { name: p === "work" ? "Employment visa (+ work permit)" : "Student visa", fee: p === "work" ? "US$300 (short term) / US$450 (long term)" : "US$150", time: "Allow 30 working days", url: SB_EVISA },
        checklist: studyWork(p, passport, [yf])
      };
      if (nat === "HK") return {
        status: "free", stay: "Up to 30 days",
        summary: "Hong Kong SAR passport holders don't need a visa for up to 30 days (since 26 August 2026).",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (nat === "CA" && p === "business") return {
        status: "free", stay: "Up to 30 days",
        summary: "Canada's official advice says Canadians don't need a business visa for stays up to 30 days.",
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (SB_MSG.has(nat)) return {
        status: "check",
        summary: "As a Melanesian Spearhead Group country you can get an MSG visa (60 days, no visa fee). We couldn't confirm whether it must be applied for online first.",
        checklist: [common.passport(passport), yf], links: [["Short-term visas (MCILI)", "https://commerce.gov.sb/short-term-visa/"]]
      };
      if (SB_MUTUAL.has(nat)) return {
        status: "check",
        summary: "Your country has a visa exemption or 'Mutual Visa' arrangement (up to 90 days), but official pages disagree on whether it covers ordinary passports and whether you must apply first.",
        checklist: [common.passport(passport), yf], links: [["Visas (Immigration Division)", "https://immigration.gov.sb/visas/"]]
      };
      if (SB_CONCESSION.has(nat) && !["US", "GB", "CA"].includes(nat)) return {
        status: "check",
        summary: "Since the eVisa launched in September 2026, official sources disagree for your passport: some say you can get a 30-day visa on arrival, others say you must apply online. Apply online to be safe.",
        checklist: [common.passport(passport), yf], links: [["Official eVisa portal", SB_EVISA]]
      };
      return {
        status: "evisa", stay: "Usually up to 90 days",
        auth: { name: p === "business" ? "Business visa" : "Tourist visa", fee: p === "business" ? "US$450 (plus a US$50 online fee on some official pages)" : "US$100 (some official pages add a US$50 online fee)", time: "Apply well ahead: follow-ups after 30 working days", url: SB_EVISA },
        summary: "Apply and pay online for a visa before you travel through the official Solomon Islands eVisa portal.",
        checklist: visitorChecklist({ purpose: p, passport, photo: false, extra: [item("Cover letter and itinerary", "Uploaded with your application."), yf] }),
        notes: ["Some arrivals must show measles vaccination proof, depending on where they come from."],
        warn: nat === "US" || nat === "GB" ? ["A visa on arrival may still be possible but is not guaranteed. Get the eVisa first."] : []
      };
    }
  };

  // =====================================================================
  // SOMALIA (Federal Republic)
  // Sources (checked 2026-12-08):
  //  https://immigration.gov.so/news/somalia-launches-e-visa-etas-system (Immigration and Citizenship Agency, 1 Sep 2025: eTAS for all foreigners)
  //  https://aip.scaa.gov.so/eAIP/HC-GEN-1.3-en-GB.html (AIP GEN 1.3, 27 Nov 2025: eTA for all arrivals, online only, no visa on arrival;
  //    no visa when staying on the same flight or transferring at the same airport; passport 6 months)
  //  https://mzv.gov.cz/jnp/cz/encyklopedie_statu/afrika/somalsko/cestovani/visa.html (Czech MFA: US$64, 30 days, ~7 days)
  //  https://www.gov.uk/foreign-travel-advice/somalia/entry-requirements (4 Jun 2026: data breach warning, invitation letter)
  //  https://travel.gc.ca/destinations/somalia (15 Oct 2026) ; https://www.govsomaliland.org/uploads/files/2025/09/2025-09-13-07-37-55-1195-1757749075.pdf (Somaliland)
  // etas.gov.so itself couldn't be read, so the fee comes from the Czech Foreign Ministry only. Work and study permits: no official detail.
  // =====================================================================
  const SO_ETAS = "https://etas.gov.so";

  const SO = {
    id: "SO", name: "Somalia", flag: "🇸🇴", verified: "2026-12-08",
    links: [
      ["Official eTAS portal", SO_ETAS],
      ["Immigration and Citizenship Agency", "https://immigration.gov.so"],
      ["Entry rules (Somali AIP GEN 1.3)", "https://aip.scaa.gov.so/eAIP/HC-GEN-1.3-en-GB.html"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const warn = ["Most governments advise against all travel to Somalia.", "The eVisa system had a data breach in 2026 that exposed applicants' data."];
      const land = "Somaliland (Hargeisa, Berbera) runs its own visa on arrival and does not accept the Somali eTAS. Puntland may not recognise it either.";
      if (nat === "SO") return { status: "citizen", summary: "Enter on your Somali passport." };
      if (p === "transit") return {
        status: "free",
        summary: "No visa is needed if you stay on the same flight or transfer at the same airport without entering Somalia.",
        checklist: [common.passport(passport), item("Onward ticket", "")], warn
      };
      if (p === "work" || p === "study") return {
        status: "check",
        summary: "Work and residence permits are issued by the Immigration and Citizenship Agency, but we couldn't find official details. You still need an eTAS to enter.",
        checklist: studyWork(p, passport), links: [["Immigration and Citizenship Agency", "https://immigration.gov.so"]], warn
      };
      return {
        status: "evisa", stay: "Up to 30 days",
        auth: { name: "eTAS (electronic travel authorisation / eVisa)", fee: "About US$64 (confirm on the portal)", time: "About 7 days", url: SO_ETAS },
        summary: "Every foreign national needs an eTAS from the official portal before travel. Visa on arrival has ended.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eTAS", "Use only etas.gov.so.", SO_ETAS), extra: [item("Letter of invitation", "From your host or sponsor in Somalia. You may be refused entry without one.")] }),
        notes: [land], warn
      };
    }
  };

  // =====================================================================
  // SOUTH SUDAN
  // Sources (checked 2026-12-08):
  //  https://evisa.gov.ss and https://evisa.gov.ss/eligibility (official eVisa portal; PDF within 72 hours; no fees shown)
  //  https://ssembassydc.org/visa-services (Embassy in Washington: fee bands, EAC and Egypt no fee; says e-visa "temporarily suspended", undated)
  //  https://www.gov.uk/foreign-travel-advice/south-sudan/entry-requirements (26 Nov 2026: visa to enter or transit; 6 months; 2 blank pages;
  //    yellow fever; police registration after 5 days; work permit from the Ministry of Labour)
  //  https://travel.gc.ca/destinations/south-sudan (27 Nov 2026: e-visa for tourist, business, student and transit; yellow fever all countries)
  //  https://www.smartraveller.gov.au/destinations/africa/south-sudan (no visa on arrival; photography permit)
  // EAC visa-free entry is reported only in news, so EAC nationals return "check". No official permit fees found.
  // =====================================================================
  const SS_EAC = S("KE UG TZ RW BI CD SO");
  const SS_EVISA = "https://evisa.gov.ss";

  const SS = {
    id: "SS", name: "South Sudan", flag: "🇸🇸", verified: "2026-12-08",
    links: [
      ["Official eVisa portal", SS_EVISA],
      ["Visa services (Embassy in Washington)", "https://ssembassydc.org/visa-services"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months on arrival, with 2 blank pages.";
      const yf = item("Yellow fever certificate", "Required for all travellers.");
      const warn = ["Most governments advise against all travel to South Sudan. Ebola screening is in place at Juba airport."];
      const notes = ["Register at a local police station if you stay 5 days or more.", "Taking photos (even with a phone) needs a permit from the Ministry of Information."];
      if (nat === "SS") return { status: "citizen", summary: "Enter on your South Sudanese passport or Origin Card." };
      if (SS_EAC.has(nat)) return {
        status: "check",
        summary: "East African Community citizens are reported to enter without a visa, but we couldn't confirm this on an official South Sudan page. Check with the embassy or apply for an eVisa.",
        checklist: [common.passport(passport), yf], links: [["Official eVisa portal", SS_EVISA]], warn
      };
      const work = p === "work" || p === "study";
      return {
        status: "evisa",
        auth: { name: work ? (p === "work" ? "Visa + work permit (Ministry of Labour)" : "Student visa") : p === "transit" ? "Transit visa" : "eVisa", fee: nat === "EG" ? "No visa fee for Egyptian passports (embassy rate)" : "Not published on the portal", time: "Usually within 72 hours", url: SS_EVISA },
        summary: (work ? (p === "work" ? "Get a visa online before you travel, then a work permit from the Ministry of Labour." : "Get a student visa online before you travel.") : p === "transit" ? "You need a visa even to transit. Apply online before you travel." : "You need a visa before you travel. Apply online at the official eVisa portal. There is no visa on arrival."),
        checklist: work ? studyWork(p, passport, [yf]) : lightChecklist({ purpose: p, passport, auth: item("Approved eVisa (printed)", "", SS_EVISA), extra: [yf] }),
        notes, warn
      };
    }
  };

  // =====================================================================
  // SUDAN
  // Sources (checked 2026-12-08):
  //  https://sudanembassy.org/entry-visa/ (Embassy in Washington, modified Mar 2026: business/work/humanitarian visas, US$154,
  //    up to 10 working days, sponsor letter from Sudan; no tourist category listed)
  //  https://www.gov.uk/foreign-travel-advice/sudan (still current 6 Dec 2026: against all travel; aliens registration within 3 days;
  //    exit visa; Israeli stamps refused; yellow fever "required")
  //  https://travel.gc.ca/destinations/sudan (13 Oct 2026: apply 2 months ahead; transit visa required; Port Sudan main airport)
  //  https://www.smartraveller.gov.au/destinations/africa/sudan
  //  https://www.mofa.gov.ae/en/mediahub/news/2019/2016/8/18/1882016-sudan (UAE MFA, 2016: UAE citizens exempt; not confirmed by Sudan)
  // No Sudanese eVisa portal exists (only lookalike commercial sites). AE, EG and IL return "check".
  // =====================================================================
  const SD_EMB = "https://sudanembassy.org/entry-visa/";

  const SD = {
    id: "SD", name: "Sudan", flag: "🇸🇩", verified: "2026-12-08",
    links: [
      ["Entry visa (Embassy of Sudan, Washington)", SD_EMB],
      ["UK travel advice for Sudan", "https://www.gov.uk/foreign-travel-advice/sudan/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const warn = ["Sudan is at war. All governments we checked advise against all travel. Airports at Port Sudan and Khartoum can close without notice."];
      const notes = ["Register with the Aliens Department of the Ministry of Interior within 3 days of arrival.", "Single-entry visa holders may need an exit visa.", "Yellow fever: official sources disagree, so carry a certificate if you have one."];
      if (nat === "SD") return { status: "citizen", summary: "Enter on your Sudanese passport." };
      if (nat === "AE" || nat === "EG" || nat === "IL") return {
        status: "check",
        summary: nat === "AE" ? "The UAE announced in 2016 that its citizens are exempt from Sudan's prior visa, but we couldn't confirm this on a Sudanese source." : nat === "EG" ? "Egyptians have had special entry arrangements, but we couldn't confirm what applies now from an official source." : "Anyone with Israeli stamps or visas is refused entry. We couldn't confirm the rule for Israeli citizens.",
        checklist: [common.passport(passport)], links: [["Entry visa (Embassy of Sudan)", SD_EMB]], warn
      };
      const kind = p === "work" ? "Work visa" : p === "study" ? "Student visa" : p === "transit" ? "Transit visa" : p === "business" ? "Business visa" : "Entry visa";
      return {
        status: p === "work" || p === "study" ? "permit" : "visa",
        auth: { name: kind + " (from a Sudanese embassy)", fee: "US$154 at the Washington embassy; other embassies set their own", time: "At least 10 working days; apply 2 months ahead", url: SD_EMB },
        summary: "You need a visa from a Sudanese embassy before you travel. There is no eVisa and no visa on arrival." + (p === "tourism" ? " Tourist visas may not be issued at the moment." : ""),
        checklist: visitorChecklist({ purpose: p, passport, form: item("Visa application form", "From the embassy.", SD_EMB), extra: [item("Sponsor letter from Sudan", "From the company or organisation inviting you.")] }),
        notes, warn: [...warn, "Israeli stamps or visas in your passport mean refused entry."]
      };
    }
  };

  // =====================================================================
  // SURINAME
  // Sources (checked 2026-12-08):
  //  https://icf.sr/icf-requirements/ (2 Jun 2025: e-Visa for 21 nationalities; Entry Fee for all others; no fee for CARICOM and Vatican passports)
  //  https://gov.sr/wp-content/uploads/2025/04/Bekendmaking-2023.05.01.pdf (21 countries also need an invitation letter and paid hotel;
  //    passport 6 months; funds; yellow fever from risk areas)
  //  https://gov.sr/wp-content/uploads/2023/12/2023.12.27-ANNOUNCEMENT-Entry-Fee.pdf (Entry Fee prepaid since 15 Jan 2024, checked at check-in)
  //  https://gov.sr/wp-content/uploads/2024/12/2024.03.27-Announcement-Entry-Fee-Adjustment.pdf (USD/EUR 50 from 15 May 2024)
  //  https://gov.sr/wp-content/uploads/2025/06/Guide-For-Immigrants.pdf (3 months; 6 months for CARICOM; FR/BR multiple-entry fee; permits)
  //  https://www.gov.uk/foreign-travel-advice/suriname/entry-requirements (10 Dec 2025: 90 days, fee quoted as US$54)
  //  https://travel.gc.ca/destinations/Suriname (13 Nov 2026: tourist card single entry, 90 days) ; https://www.nederlandwereldwijd.nl/reisadvies/suriname
  // Haiti (CARICOM, but reportedly refused) and transit return "check".
  // =====================================================================
  const SR_CARICOM = S("AG BS BB BZ DM GD GY JM KN LC VC TT");
  const SR_EVISA = S("AF AO BD CU DO EG ER GH IN CM KE NP NG PK SO LK SY TN VE ZM ZA");
  const SR_VFS = "https://suriname.vfsevisa.com/suriname/online/home/index";

  const SR = {
    id: "SR", name: "Suriname", flag: "🇸🇷", verified: "2026-12-08",
    links: [
      ["Entry Fee and e-Visa (official VFS portal)", SR_VFS],
      ["Entry requirements (ICF)", "https://icf.sr/icf-requirements/"],
      ["Guide for immigrants (Government of Suriname)", "https://gov.sr/wp-content/uploads/2025/06/Guide-For-Immigrants.pdf"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const yf = item("Yellow fever certificate", "If you arrive within 6 days of being in or transiting a risk country.");
      const icf = item("Immigration & Customs Form (ICF)", "Fill in online before arrival and before departure (adults).", "https://icf.sr/icf-requirements/");
      if (nat === "SR") return { status: "citizen", summary: "Enter on your Surinamese passport." };
      if (nat === "HT") return {
        status: "check",
        summary: "Haiti is a CARICOM member, but Haitian nationals have reportedly been refused entry. We couldn't confirm the rule from an official source.",
        checklist: [common.passport(passport), icf], links: [["Entry requirements (ICF)", "https://icf.sr/icf-requirements/"]]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need a residence permit and a work permit (tewerkstellingsvergunning), which your employer applies for." + (SR_CARICOM.has(nat) ? " Skilled CARICOM nationals are exempt from the work permit." : "") : "You need a residence permit for study. Stays over 3 months need an MKV (temporary stay authorisation) from a Surinamese embassy before you travel.",
        auth: { name: p === "work" ? "Residence + work permit" : "Residence permit (study)", fee: "Not published", time: "Varies", url: "https://gov.sr/wp-content/uploads/2025/06/Guide-For-Immigrants.pdf" },
        checklist: studyWork(p, passport, [icf, yf])
      };
      if (p === "transit") return {
        status: "check",
        summary: "We couldn't find an official transit rule for Suriname. Check with your airline or a Surinamese embassy.",
        checklist: [common.passport(passport)], links: [["Entry requirements (ICF)", "https://icf.sr/icf-requirements/"]]
      };
      if (SR_CARICOM.has(nat) || nat === "VA") return {
        status: "free", stay: SR_CARICOM.has(nat) ? "Up to 6 months" : "Up to 3 months",
        summary: "No visa and no Entry Fee for your passport. You still fill in the online ICF form.",
        checklist: lightChecklist({ purpose: p, passport, extra: [icf, yf] })
      };
      if (SR_EVISA.has(nat)) return {
        status: "evisa",
        auth: { name: "e-Visa", fee: "Shown on the portal", time: "Apply before you travel", url: SR_VFS },
        summary: "You need an e-Visa before you travel. You also need an invitation letter from a registered company or a person in Suriname, and a paid hotel booking for your whole stay.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [item("Invitation or guarantee letter", "From a company registered with the Chamber of Commerce or a person in Suriname."), item("Paid hotel reservation", "For your whole stay."), icf, yf] })
      };
      return {
        status: "eta", stay: "Up to 90 days",
        auth: { name: "Entry Fee (e-tourist card)", fee: "US$50 / €50", time: "Pay online before you fly; checked at check-in", url: SR_VFS },
        summary: "No visa needed, but you must pay the Entry Fee online before travel. Airlines check the voucher at check-in.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Entry Fee voucher", "Paid on the official VFS portal or the VFS SurinameEvisa app.", SR_VFS), extra: [icf, yf] }),
        notes: (nat === "FR" || nat === "BR" ? ["French and Brazilian citizens can pay a multiple-entry fee valid for 6 months."] : []).concat(["The UK government quotes US$54, which may include a service charge."])
      };
    }
  };

  // =====================================================================
  // SYRIA
  // Sources (checked 2026-12-08):
  //  https://www.gov.uk/foreign-travel-advice/syria/entry-requirements (18 Nov 2026: visa required, eVisa at evisa.sy, 5-7 days;
  //    Israeli and Iranian citizens cannot enter; Israeli travel evidence may mean refusal)
  //  https://travel.state.gov/en/international-travel/travel-advisories/syria.html (7 Aug 2026: Level 4; US tourist visa on arrival US$200, 30 days)
  //  https://travel.gc.ca/destinations/syria (23 Jul 2026: non-Arab nationals can't get a visa at the border; register within 14 days)
  //  https://www.smartraveller.gov.au/destinations/middle-east/syria ; https://mofaex.gov.sy/brussels-embassy/en/pages906/Condition-of-visa (2024)
  //  https://sana.sy/en/syria/2313146/ (27 Apr 2026: entry rules issued only via Interior Ministry channels)
  // Official sources disagree for most nationalities (eVisa vs visa on arrival vs embassy), so only GB (eVisa, per its own government)
  // and IL/IR (no entry) are definite. Everyone else returns "check". Nov 2026 prior-approval rules were reported only in news.
  // =====================================================================
  const SY_BANNED = S("IL IR");
  const SY_EVISA = "https://www.evisa.sy/home-content";

  const SY = {
    id: "SY", name: "Syria", flag: "🇸🇾", verified: "2026-12-08",
    links: [
      ["Syrian eVisa portal", SY_EVISA],
      ["UK travel advice: entry requirements", "https://www.gov.uk/foreign-travel-advice/syria/entry-requirements"],
      ["US travel advisory for Syria", "https://travel.state.gov/en/international-travel/travel-advisories/syria.html"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with a blank page.";
      const warn = ["Most governments advise against all travel to Syria.", "Evidence of travel to Israel can mean refused entry."];
      const notes = ["Register with the Immigration and Passports Office within 14 days of arrival."];
      if (nat === "SY") return { status: "citizen", summary: "Enter on your Syrian passport or ID." };
      if (SY_BANNED.has(nat)) return {
        status: "banned",
        summary: "Citizens of this country cannot enter Syria.",
        notes: ["If you hold another nationality, check results for that passport."], links: [["UK travel advice: entry requirements", "https://www.gov.uk/foreign-travel-advice/syria/entry-requirements"]]
      };
      if (nat === "GB" && (p === "tourism" || p === "business")) return {
        status: "evisa", stay: "Set by the visa",
        auth: { name: "Syrian eVisa", fee: "Shown on the portal", time: "About 5 to 7 days", url: SY_EVISA },
        summary: "You need a visa. The UK government says to apply online through the Syrian eVisa portal before you travel.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "", SY_EVISA) }), notes, warn
      };
      return {
        status: "check",
        summary: nat === "US" && p === "tourism" ? "The US government says US citizens can get a 30-day tourist visa on arrival (about US$200), but Canada says non-Arab nationals can't get a visa at the border and the UK points to the eVisa. Check before you travel." : "Syria's visa rules have changed several times since 2024 and official sources disagree. Check the eVisa portal or a Syrian embassy before you travel.",
        checklist: [common.passport(passport)], links: [["Syrian eVisa portal", SY_EVISA]], notes, warn
      };
    }
  };

  // =====================================================================
  // TAJIKISTAN
  // Sources (checked 2026-12-08):
  //  https://consular.tj/en/pages/entry-rules/ (MFA Consular Department: visa-free table by passport type, unilateral regime since 2022)
  //  https://www.mfa.tj/en/paris/view/9124/tajikistan-introduces-visa-free-regime-for-52-nations-across-the-globe (17 Nov 2021, 30 days)
  //  https://consular.tj/en/pages/e-visa/ and https://consular.tj/en/consular-fees/ (eVisa US$30 single / US$50 multiple, 60 days,
  //    valid 90 days; GBAO permit US$20; Resolution No. 476 of 8 Sep 2025)
  //  https://consular.tj/en/pages/visa-on-arrival/ (Dushanbe airport only, conditional) ; https://consular.tj/en/pages/visa/ (visa types)
  //  https://consular.tj/en/pages/registration-procedure/ (register within 10 working days; eVisa holders exempt)
  //  https://mfa.tj/en/berlin/consular-issues/consular-services/standard-visa (26 Dec 2019: eVisa eligible countries, 112 listed)
  //  https://www.gov.uk/foreign-travel-advice/tajikistan/entry-requirements (19 Aug 2026) ; https://travel.gc.ca/destinations/tajikistan (14 Oct 2026)
  // The current eVisa list (126 countries) couldn't be read: nationalities not on the 2019 list return "check".
  // The "visa free up to 14 days (over 55 y.o.)" countries and Türkiye (sources conflict) return "check".
  // =====================================================================
  const TJ_UNLIMITED = S("BY GE KZ KP KG MD RU UA");
  const TJ_90 = S("AM AZ GD SR");
  const TJ_30 = S("AD AT BA BE BG CH CY CZ DE DK EE ES FI FR GR HR HU IE IS IT LI LT LU LV MC ME MT NL NO PL PT RO RS SE SI SK SM VA " +
    "AG AR BR BS CA CL CR CU DO EC JM KN LC MX US VC AE AU BH BN FM ID IR JO JP KR KW LK MH MN MV MY NZ OM PH QA SA SB SG TH UZ");
  const TJ_55 = S("AL BB CN DM DZ FJ LA LB MA MG MK NI TN VN VU");
  const TJ_EVISA = S("ZA GB VE GY GT EG IL IN MU PK PY PG PE SC SN TT TM UY CO SV");
  const TJ_PORTAL = "https://www.evisa.tj";

  const TJ = {
    id: "TJ", name: "Tajikistan", flag: "🇹🇯", verified: "2026-12-08",
    links: [
      ["Entry rules (MFA Consular Department)", "https://consular.tj/en/pages/entry-rules/"],
      ["Official eVisa portal", TJ_PORTAL],
      ["eVisa rules (MFA Consular Department)", "https://consular.tj/en/pages/e-visa/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with 2 blank pages.";
      const reg = "Register with the internal affairs authorities within 10 working days of arrival, unless you leave sooner or hold an eVisa.";
      const gbao = "Travel to the Gorno-Badakhshan region (GBAO, Pamir Highway) needs a separate permit (US$20, chosen on the eVisa form). It is sometimes suspended for tourists.";
      if (nat === "TJ") return { status: "citizen", summary: "Enter on your Tajik passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need a work visa (type M) and permission to work. We couldn't confirm which body issues work permits or the fees, so ask a Tajik embassy." : "You need a study visa (type O1 or O2) from a Tajik embassy or the MFA.",
        auth: { name: p === "work" ? "Work visa (M)" : "Study visa (O1/O2)", fee: "Set by the consular fee schedule", time: "Varies", url: "https://consular.tj/en/pages/visa/" },
        checklist: studyWork(p, passport), notes: [reg]
      };
      if (p === "transit" && !TJ_UNLIMITED.has(nat) && !TJ_90.has(nat) && !TJ_30.has(nat)) return {
        status: "check",
        summary: "A 3-day transit visa (US$15) exists, but we couldn't confirm an official rule for airside transit without a visa.",
        checklist: [common.passport(passport), item("Onward ticket", "")], links: [["Visa types (MFA Consular Department)", "https://consular.tj/en/pages/visa/"]]
      };
      const freeStay = TJ_UNLIMITED.has(nat) ? "No fixed limit" : TJ_90.has(nat) ? "Up to 90 days" : TJ_30.has(nat) ? (nat === "PA" ? "Up to 14 days" : "Up to 30 days") : nat === "PA" ? "Up to 14 days" : null;
      if (freeStay) return {
        status: "free", stay: freeStay,
        summary: "No visa needed for your passport." + (TJ_30.has(nat) ? " Tajikistan opened 30-day visa-free entry for your country under its unilateral regime." : ""),
        checklist: lightChecklist({ purpose: p, passport }),
        notes: [reg, gbao]
      };
      if (TJ_55.has(nat) || nat === "TR") return {
        status: "check",
        summary: nat === "TR" ? "Official sources disagree on whether Turkish ordinary passports are visa-free. Check before you travel; the eVisa is an option." : "The official table lists your country as 'visa free up to 14 days (over 55 y.o.)' without explaining it. If you don't meet that condition, apply for an eVisa.",
        checklist: [common.passport(passport)], links: [["Entry rules (MFA Consular Department)", "https://consular.tj/en/pages/entry-rules/"], ["Official eVisa portal", TJ_PORTAL]]
      };
      if (TJ_EVISA.has(nat)) return {
        status: "evisa", stay: "Up to 60 days",
        auth: { name: "eVisa", fee: "US$30 single entry / US$50 multiple entry (+US$20 for the GBAO permit)", time: "Allow at least 2 weeks", url: TJ_PORTAL },
        summary: "You need a visa. Apply online for an eVisa: it is valid 90 days and allows stays up to 60 days. eVisa holders don't need to register.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Printed eVisa", "Can't be extended.", TJ_PORTAL) }),
        notes: [gbao]
      };
      return {
        status: "check",
        summary: "You need a visa, but we couldn't confirm whether your country is on the current eVisa list. Try the eVisa portal, or apply at a Tajik embassy.",
        checklist: [common.passport(passport)], links: [["Official eVisa portal", TJ_PORTAL], ["Visa on arrival rules (MFA)", "https://consular.tj/en/pages/visa-on-arrival/"]]
      };
    }
  };

  // =====================================================================
  // TIMOR-LESTE
  // Sources (checked 2026-12-08):
  //  https://migracao.gov.tl/wp/visa-exemptions/ (Migration Service, 10 Jun 2026: Schengen list 90/180 days, excludes GB and IE;
  //    ID MY SG TH 30 days, tourism only)
  //  https://migracao.gov.tl/wp/tourist-visa/ (13 Nov 2026: visa on arrival US$30 cash, 30 days, single entry; extension US$40;
  //    funds US$100 + US$50 a day; passport 6 months)
  //  https://migracao.gov.tl/wp/transit-visa/ (US$20, 72 h) ; https://migracao.gov.tl/wp/business-visa/ (not on arrival)
  //  https://migracao.gov.tl/wp/working-visa/ (US$100, SEFOPE) ; https://migracao.gov.tl/wp/temporary-stay-visa/ (study, US$50)
  //  https://www.gov.uk/foreign-travel-advice/timor-leste/entry-requirements (26 Nov 2026) ; https://www.smartraveller.gov.au/destinations/asia/timor-leste
  // The exemption page lists Cyprus and omits Bulgaria; we follow it as written.
  // =====================================================================
  const TL_SCHENGEN = S("AT BE HR CY CZ DK EE FI FR DE GR HU IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH");
  const TL_ASEAN = S("ID MY SG TH");
  const TL_MIG = "https://migracao.gov.tl/wp/visas-permits/";

  const TL = {
    id: "TL", name: "Timor-Leste", flag: "🇹🇱", verified: "2026-12-08",
    links: [
      ["Visas and permits (Migration Service)", TL_MIG],
      ["Visa exemptions (Migration Service)", "https://migracao.gov.tl/wp/visa-exemptions/"],
      ["Tourist visa on arrival (Migration Service)", "https://migracao.gov.tl/wp/tourist-visa/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months on arrival.";
      const funds = item("Proof of funds", "US$100 per entry plus US$50 per day, or a sponsorship undertaking.");
      const land = "Arriving overland from West Timor: Australia's advice says you need a visa in advance, so check before using a land border.";
      if (nat === "TL") return { status: "citizen", summary: "Enter on your Timor-Leste passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need a Working Visa. SEFOPE certifies the job first, then the Migration Service issues the visa. Apply in Dili or at an embassy." : "You need a Temporary Stay Visa for study from the Migration Service or an embassy.",
        auth: { name: p === "work" ? "Working Visa" : "Temporary Stay Visa (study)", fee: p === "work" ? "US$100" : "US$50", time: p === "work" ? "Up to 30 working days" : "Varies", url: p === "work" ? "https://migracao.gov.tl/wp/working-visa/" : "https://migracao.gov.tl/wp/temporary-stay-visa/" },
        checklist: studyWork(p, passport, p === "study" ? [item("Medical certificate and criminal record", "")] : [])
      };
      if (TL_SCHENGEN.has(nat)) return {
        status: "free", stay: "90 days in any 180",
        summary: "No visa needed for Schengen-country citizens. Paid work is not allowed.",
        checklist: lightChecklist({ purpose: p, passport })
      };
      if (TL_ASEAN.has(nat) && (p === "tourism" || p === "transit")) return {
        status: "free", stay: "Up to 30 days",
        summary: "No visa needed for tourism.",
        checklist: lightChecklist({ purpose: p, passport })
      };
      if (p === "transit") return {
        status: "voa", stay: "Up to 72 hours",
        auth: { name: "Transit visa", fee: "US$20 (cash)", time: "On arrival", url: "https://migracao.gov.tl/wp/transit-visa/" },
        summary: "Get a 72-hour transit visa on arrival.",
        checklist: [common.passport(passport), item("Onward ticket", ""), funds]
      };
      if (p === "business") return {
        status: "visa",
        auth: { name: "Business Visa (Class 1)", fee: "US$100 (up to 60 days)", time: "Apply in advance", url: "https://migracao.gov.tl/wp/business-visa/" },
        summary: "Business visas are not issued on arrival. Apply in advance at a Timor-Leste embassy or the Migration Service in Dili.",
        checklist: visitorChecklist({ purpose: p, passport })
      };
      return {
        status: "voa", stay: "30 days (extendable once by 30 days)",
        auth: { name: "Tourist visa on arrival", fee: "US$30, cash in US dollars", time: "On arrival", url: "https://migracao.gov.tl/wp/tourist-visa/" },
        summary: "Get a 30-day tourist visa on arrival at Dili airport or seaport. Bring US dollars in cash.",
        checklist: lightChecklist({ purpose: p, passport, extra: [funds] }),
        notes: ["You can extend once for 30 days (US$40) at the Migration Service in Dili.", "People previously refused or removed must get a visa in advance.", land]
      };
    }
  };

  // =====================================================================
  // TOGO
  // Sources (checked 2026-12-09):
  //  https://voyage.gouv.tg/ (official eVisa and travel declaration portal, named by FCDO, France and the Togo High Commission London;
  //    JavaScript only, content unreadable)
  //  "About e-VISA of TOGO" (Togo Voyage, 2024, hosted by WHO): ECOWAS exempt list, eVisa fee table, immigration visa 31-90 days 65,000 XOF
  //    https://espen.afro.who.int/sites/default/files/content/attachments/2025-04-06/About%20e%20VISA%20of%20TOGO.pdf
  //  https://www.gov.uk/foreign-travel-advice/togo/entry-requirements (FCDO, 4 Nov 2026: no visa on arrival, transit needs a visa,
  //    travel declaration before arrival and departure, yellow fever)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Togo.html (31 Jul 2025)
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/togo/conseils-aux-voyageurs-entree-sejour (15 Sep 2026: 6-month passport)
  //  https://travel.gc.ca/destinations/Togo.html (13 Oct 2026)
  // The May 2026 visa exemption for all African Union nationals is reported only in news (KOACI, Togo First), so non-ECOWAS
  // African nationals get "check".
  // =====================================================================
  const TG_ECOWAS = S("BJ BF CV GM GH GN GW CI LR ML NE NG SN SL");
  const TG_AU_OTHER = S("DZ AO BW BI CM CF TD KM CG CD DJ EG GQ ER SZ ET GA KE LS LY MG MW MR MU MA MZ NA RW ST SC SO ZA SS SD TZ TN UG ZM ZW");
  const TG_PORTAL = "https://voyage.gouv.tg/";

  const TG = {
    id: "TG", name: "Togo", flag: "🇹🇬", verified: "2026-12-09",
    links: [
      ["Official eVisa and travel declaration (Togo Voyage)", TG_PORTAL],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/togo/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you leave (France and Canada; the UK and US say 3 months), with 2 blank pages.";
      const yf = item("Yellow fever vaccination certificate", "Required for all travellers.");
      const decl = item("Online travel declaration", "Fill it in on voyage.gouv.tg before arrival and again before departure.", TG_PORTAL);
      if (nat === "TG") return { status: "citizen", summary: "Enter on your Togolese passport." };
      if (p === "work" || p === "study") {
        if (TG_ECOWAS.has(nat)) return {
          status: "check",
          summary: "ECOWAS citizens can enter without a visa, but we couldn't confirm the residence formalities for work or study. Ask the passport and foreigners service in Lomé.",
          checklist: [common.passport(passport), yf, decl], links: [["Public services (residence permits)", "https://service-public.gouv.tg"]]
        };
        return {
          status: "permit",
          summary: "Apply online for an immigration visa (31 to 90 days, covers work, study and internships), then apply for a residence permit after you arrive.",
          auth: { name: "Immigration visa", fee: "65,000 XOF", time: "Up to 5 working days", url: TG_PORTAL },
          checklist: studyWork(p, passport, [yf, decl]),
          notes: ["Residence permits: service-public.gouv.tg."]
        };
      }
      if (TG_ECOWAS.has(nat)) return {
        status: "free", stay: "Stay set at the border",
        summary: "No visa needed for ECOWAS citizens. You still need the online travel declaration and a yellow fever certificate.",
        checklist: [common.passport(passport), decl, yf, common.ticket()]
      };
      if (TG_AU_OTHER.has(nat)) return {
        status: "check",
        summary: "Togo announced visa-free entry for up to 30 days for all African Union nationals from 18 May 2026, with a travel declaration on voyage.gouv.tg at least 24 hours before arrival. We couldn't confirm it on an official page, so check before you travel.",
        checklist: [common.passport(passport), decl, yf], links: [["Togo Voyage", TG_PORTAL]]
      };
      if (p === "transit") return {
        status: "check",
        summary: "The UK says transit through Togo needs a visa. We couldn't confirm an official rule for airside transit, so check with your airline.",
        checklist: [common.passport(passport), yf], links: [["Togo Voyage", TG_PORTAL]]
      };
      return {
        status: "evisa", stay: "15, 30 or 90 days, depending on the visa",
        auth: { name: "eVisa", fee: "25,000 XOF (15 days, single entry); 35,000 / 45,000 / 65,000 XOF for longer multiple-entry visas", time: "Up to 5 working days; apply at least 6 days ahead", url: TG_PORTAL },
        summary: "You need a visa. Apply online at voyage.gouv.tg before you travel. There is no visa on arrival.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Printed eVisa", "", TG_PORTAL), extra: [decl, yf] }),
        notes: ["Late applications cost more.", "Togolese-born travellers with a foreign passport don't need a visa if they show proof of Togolese origin."]
      };
    }
  };

  // =====================================================================
  // TONGA
  // Sources (checked 2026-12-09):
  //  https://tongaembassycn.gov.to/en/going-to-tonga-en/visas-en (Tonga Embassy in China: visa waiver list, free visitor's visa
  //    on arrival 31 days extendable to 6 months; Schengen countries 90 days; others need a letter of authority first)
  //  EU-Tonga short-stay visa waiver agreement (Council Decision (EU) 2015/2226, OJ L 317, 3.12.2015): citizens of all EU states
  //    except Ireland, 90 days in any 180 ; https://eur-lex.europa.eu/eli/dec/2015/2226/oj/eng/pdf
  //  https://www.gov.uk/foreign-travel-advice/tonga/entry-requirements (FCDO, 2 Dec 2026: free visa on arrival, 30 days, 6-month passport)
  //  https://travel.gc.ca/destinations/tonga (23 Nov 2026: student visas in advance)
  //  https://paclii.org/to/legis/sub_leg/iair2010465 (Immigration (Amendment) Regulations 2010: employment permit TOP 200, business TOP 300)
  // UAE 60-day exemption is reported only on Wikipedia: "check".
  // =====================================================================
  const TO_90 = new Set([...EU, "IS", "LI", "NO", "CH"].filter((c) => c !== "IE"));
  const TO_WAIVER = S("AU BS BB BR BN CA CN CY DM FM FJ HK IE IL JP KI KR MO MY MH MC NR NZ PW PG PT RU WS SC SG SB KN LC VC TR TV UA GB US VU");
  const TO_FCDO = "https://www.gov.uk/foreign-travel-advice/tonga/entry-requirements";
  const TO_EMB = "https://tongaembassycn.gov.to/en/going-to-tonga-en/visas-en";

  const TO = {
    id: "TO", name: "Tonga", flag: "🇹🇴", verified: "2026-12-09",
    links: [
      ["Visas (Tonga Embassy)", TO_EMB],
      ["Entry requirements (UK FCDO)", TO_FCDO]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months on arrival, with a blank page.";
      if (nat === "TO") return { status: "citizen", summary: "Enter on your Tongan passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need an employment permit from the Immigration Division in Nuku'alofa before you start work." : "You need a student permit, arranged before you travel.",
        auth: { name: p === "work" ? "Employment permit" : "Student permit", fee: p === "work" ? "TOP 200 a year" : "Set by the Immigration Regulations", time: "Varies", url: TO_FCDO },
        checklist: studyWork(p, passport)
      };
      if (TO_90.has(nat)) return {
        status: "free", stay: "90 days in any 180",
        summary: "No visa needed under the EU (and Schengen) visa waiver with Tonga. Paid work is not allowed.",
        checklist: lightChecklist({ purpose: p, passport })
      };
      if (TO_WAIVER.has(nat)) return {
        status: "voa", stay: "31 days (UK advice says 30), extendable up to 6 months",
        auth: { name: "Visitor's visa on arrival", fee: "Free", time: "On arrival", url: TO_EMB },
        summary: "You get a free visitor's visa on arrival. Show a return or onward ticket.",
        checklist: lightChecklist({ purpose: p, passport }),
        notes: ["Extensions are handled by the Immigration Division in Nuku'alofa."]
      };
      if (nat === "AE" || p === "transit") return {
        status: "check",
        summary: nat === "AE" ? "UAE citizens are reported to be visa-free for 60 days, but we couldn't confirm it on an official page." : "We couldn't confirm an official transit rule for your nationality.",
        checklist: [common.passport(passport)], links: [["Visas (Tonga Embassy)", TO_EMB]]
      };
      return {
        status: "visa", stay: "31 days on arrival, once approved",
        auth: { name: "Letter of authority (prior approval)", fee: "Ask the embassy", time: "Apply before travel", url: TO_EMB },
        summary: "You need prior approval (a letter of authority) from a Tongan embassy or the Principal Immigration Officer before you travel. You then get the visitor's visa on arrival.",
        checklist: visitorChecklist({ purpose: p, passport, photo: false })
      };
    }
  };

  // =====================================================================
  // TRINIDAD AND TOBAGO
  // Sources (checked 2026-12-09):
  //  https://homelandsecurity.gov.tt/divisions/immigrationdivision/evisa-online/ (Immigration Division, eVisa portal link)
  //  https://homelandsecurity.gov.tt/wp-content/uploads/2024/09/List-of-Countries-Whose-Citizens-Do-Not-Require-Entry-Visas-for-TT.pdf
  //  https://tntairports.com/travel/before-you-fly/visa-requirements/ (Airports Authority, 9 Dec 2024: CARICOM except HT, EU 90/180
  //    (list omits IE), IS LI NO CH, Commonwealth except AU CM FJ MZ NG NZ PG ZA LK TZ UG)
  //  https://papers.ttparliament.org/wp-content/uploads/2026/01/The-Immigration-Amendment-No.-2-Regulations-2025.pdf
  //    (LN 493, from 1 Jan 2026: visa / visa waiver TTD 800, extension TTD 200, student permit TTD 400, work permit fees)
  //  https://foreign.gov.tt/documents/1854/Public_Advisory-_New_Online_Arrival_Departure_Card_Platform.pdf (online card from 17 Mar 2026)
  //  https://www.gov.uk/foreign-travel-advice/trinidad-and-tobago/entry-requirements (FCDO, 2 Dec 2026: 90 days)
  //  https://travel.gc.ca/destinations/trinidad-and-tobago (26 Nov 2026) ; https://www.smartraveller.gov.au/destinations/americas/trinidad-and-tobago
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/TrinidadandTobago.html (2018)
  //  https://ttconnect.gov.tt/work-permit
  // India (on India's MEA list, not on the T&T list), Ireland (missing from the EU list) and Commonwealth states not on the T&T
  // list (GA, RW, TG) are "check".
  // =====================================================================
  const TT_LIST = S("AG BS BD BB BZ BW BN CA DM SZ GM GH GD GY HK JM KE KI LS MW MY MV MU NA NR PK KN LC VC WS SC SL SG SB SR TO TV GB VU ZM ZW");
  const TT_FREE = union(TT_LIST, new Set([...EU].filter((c) => c !== "IE")), S("IS LI NO CH US"));
  const TT_CHECK = S("IN IE GA RW TG");
  const TT_EVISA = "https://evisa.ttservices.online/tt-evisa-entitlement-online-ui/";

  const TT = {
    id: "TT", name: "Trinidad and Tobago", flag: "🇹🇹", verified: "2026-12-09",
    links: [
      ["eVisa (Immigration Division)", "https://homelandsecurity.gov.tt/divisions/immigrationdivision/evisa-online/"],
      ["Online arrival and departure card", "https://travel.gov.tt"],
      ["Visa requirements (Airports Authority)", "https://tntairports.com/travel/before-you-fly/visa-requirements/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months on arrival.";
      const card = item("Online arrival and departure card", "Mandatory since 17 March 2026. Submit at travel.gov.tt up to 72 hours before you arrive.", "https://travel.gov.tt");
      if (nat === "TT") return { status: "citizen", summary: "Enter on your Trinidad and Tobago passport." };
      if (p === "work") return {
        status: "permit",
        summary: "You need a work permit, applied for online through TTBizLink (usually by the employer). Stays of 30 days or less in 12 months don't need one.",
        auth: { name: "Work permit", fee: "TTD 1,200 application + TTD 900 per month (minimum TTD 2,700)", time: "Varies", url: "https://ttconnect.gov.tt/work-permit" },
        checklist: studyWork(p, passport, [card])
      };
      if (p === "study") return {
        status: "permit",
        summary: "You need a Student Permit from the Immigration Division, applied for on the eVisa portal.",
        auth: { name: "Student Permit", fee: "TTD 400 (half for CARICOM nationals)", time: "Varies", url: TT_EVISA },
        checklist: studyWork(p, "Valid at least 12 months.", [card])
      };
      if (TT_FREE.has(nat)) return {
        status: "free", stay: "Usually up to 90 days",
        summary: "No visa needed. The immigration officer sets your stay on arrival.",
        checklist: lightChecklist({ purpose: p, passport, extra: [card] }),
        notes: ["Extensions cost TTD 200: book at least 2 weeks before your stay ends."]
      };
      if (TT_CHECK.has(nat) || p === "transit") return {
        status: "check",
        summary: p === "transit" && !TT_CHECK.has(nat) ? "We couldn't confirm an official rule for airside transit. Cruise passengers in transit under 24 hours don't need a visa." : "Official sources disagree on whether your nationality needs a visa (it is not on the Immigration Division's list). Check with the Immigration Division before you travel.",
        checklist: [common.passport(passport), card], links: [["eVisa (Immigration Division)", "https://homelandsecurity.gov.tt/divisions/immigrationdivision/evisa-online/"]]
      };
      if (nat === "AU") return {
        status: "voa", stay: "Up to 90 days",
        auth: { name: "Visa waiver", fee: "TTD 800, cash", time: "On arrival", url: "https://www.smartraveller.gov.au/destinations/americas/trinidad-and-tobago" },
        summary: "Get a visa waiver at the airport on arrival (cash only).",
        checklist: lightChecklist({ purpose: p, passport, extra: [card] })
      };
      return {
        status: "evisa", stay: "Set on arrival",
        auth: { name: "eVisa (multiple entry)", fee: "TTD 800", time: "Apply at least 10 working days ahead (4 weeks for some nationalities)", url: TT_EVISA },
        summary: "You need a visa. Apply online for a multiple-entry eVisa before you travel. Holding a US or Canadian visa doesn't exempt you.",
        checklist: visitorChecklist({ purpose: p, passport, form: card })
      };
    }
  };

  // =====================================================================
  // TUNISIA
  // Sources (checked 2026-12-09). The Foreign Ministry (diplomatie.gov.tn) could not be reached, so only nationalities confirmed
  // by official sources are coded; everyone else gets "check".
  //  https://www.gov.uk/foreign-travel-advice/tunisia/entry-requirements (FCDO, 26 Nov 2026: GB 90 days, hotel tax)
  //  https://travel.gc.ca/destinations/Tunisia (26 May 2026: CA 90 days)
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/tunisie/conseils-aux-voyageurs-entree-sejour (1 Dec 2026: FR 3 months)
  //  https://travel.state.gov/content/travel/en/international-travel/International-Travel-Country-Information-Pages/Tunisia.html (US 90 days)
  //  https://www.auswaertiges-amt.de/de/service/laender/tunesien-node/tunesiensicherheit-219024 (9 Dec 2026: DE 120 days)
  //  https://www.viaggiaresicuri.it/schede_paese/pdf/TUN.pdf (29 Sep 2026: IT 90 days)
  //  https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Tunez (22 Apr 2026: ES 90 days)
  //  https://www.anzen.mofa.go.jp/info/pcsafetymeasure_113.html (3 Aug 2026: JP 3 months)
  //  https://www.mofa.gov.ae/Missions/Tunis/UAE-Relationships/Visit-Country (AE 3 months)
  //  https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2004/decreto/D5169.htm (BR 90 days) ; https://www.kdmid.ru/docs/tunisia/ (RU 90 days)
  //  http://tn.china-embassy.gov.cn/lsfw/lsbhyxz/202310/t20231007_11157169.htm (CN visa-free with hotel voucher and return ticket)
  //  https://mfa.gov.rs/en/citizens/travel-abroad/visas-and-states-travel-advisory/tunisia (RS visa required)
  //  https://www.tunisianembassy.org/visa-services (Embassy Washington: US$90 single / US$180 multiple, up to 21 business days)
  // =====================================================================
  const TN_STAY = { GB: "Up to 90 days", CA: "Up to 90 days", US: "Up to 90 days", IT: "Up to 90 days", ES: "Up to 90 days", BR: "Up to 90 days",
    RU: "Up to 90 days", FR: "Up to 3 months", JP: "Up to 3 months", AE: "Up to 3 months", DE: "Up to 120 days" };
  const TN_MFA = "https://www.diplomatie.gov.tn/";

  const TN = {
    id: "TN", name: "Tunisia", flag: "🇹🇳", verified: "2026-12-09",
    links: [
      ["Ministry of Foreign Affairs", TN_MFA],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/tunisia/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay; at least 6 months is safest (official advice ranges from 3 to 6 months).";
      const notes = ["Hotels charge a tourist tax of 8 to 12 TND per night (up to 10 nights).", "Tunisian dinars can't be taken in or out of the country."];
      if (nat === "TN") return { status: "citizen", summary: "Enter on your Tunisian passport. Dual nationals must use it." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "Stays over 3 months need a visa from a Tunisian embassy and then a residence card (carte de séjour) from the Ministry of the Interior. Work also needs an approved employment contract.",
        auth: { name: p === "work" ? "Visa + residence card (work)" : "Visa + residence card (study)", fee: "Ask the embassy", time: "Varies", url: TN_MFA },
        checklist: studyWork(p, passport)
      };
      if (TN_STAY[nat]) return {
        status: "free", stay: TN_STAY[nat],
        summary: "No visa needed for your passport.",
        checklist: lightChecklist({ purpose: p, passport }), notes
      };
      if (nat === "CN" && p !== "business") return {
        status: "free", stay: "Not stated officially",
        summary: "Chinese tourists don't need a visa if they hold a prepaid hotel booking and a return ticket matching the stay.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Prepaid hotel voucher", "Covering your whole stay.")] }), notes
      };
      if (nat === "RS") return {
        status: "visa",
        auth: { name: "Visa", fee: "Ask the embassy", time: "Apply in advance", url: "https://mfa.gov.rs/en/citizens/travel-abroad/visas-and-states-travel-advisory/tunisia" },
        summary: "You need a visa from a Tunisian embassy. Organised tour groups with a prepaid hotel voucher can get a visa on arrival.",
        checklist: visitorChecklist({ purpose: p, passport })
      };
      return {
        status: "check",
        summary: "We couldn't confirm Tunisia's rule for your nationality from an official source. Ask a Tunisian embassy. There is no official eVisa: ignore sites that offer one.",
        checklist: [common.passport(passport)], links: [["Ministry of Foreign Affairs", TN_MFA]]
      };
    }
  };

  // =====================================================================
  // TURKMENISTAN
  // Sources (checked 2026-12-09):
  //  https://www.gov.uk/foreign-travel-advice/turkmenistan/entry-requirements (FCDO, 26 Nov 2026: eVisa since 1 Oct 2026 for tourists and
  //    government-backed events, applied for by a tour agency or organiser; LOI for other purposes; US$50 surcharge on arrival;
  //    airside transit needs no visa; overland transit visa via State Migration Service; migration fee US$14; tourism tax US$2/day;
  //    registration after 3 working days)
  //  https://evisa.migration.gov.tm/web/ (official eVisa portal, State Migration Service; JavaScript only)
  //  https://usa.tmembassy.gov.tm/en/visa (Embassy in the USA: LOI, visa fee table)
  //  https://travel.gc.ca/destinations/turkmenistan (14 Oct 2026: migration card, HIV test for stays over 3 months, border zones)
  // =====================================================================
  const TM_MIG = "https://migration.gov.tm/";
  const TM_FCDO = "https://www.gov.uk/foreign-travel-advice/turkmenistan/entry-requirements";

  const TM = {
    id: "TM", name: "Turkmenistan", flag: "🇹🇲", verified: "2026-12-09",
    links: [
      ["Official eVisa portal (State Migration Service)", "https://evisa.migration.gov.tm/web/"],
      ["Visa information (Embassy in the USA)", "https://usa.tmembassy.gov.tm/en/visa"],
      ["Entry requirements (UK FCDO)", TM_FCDO]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months after you leave.";
      const notes = ["Pay a US$14 migration fee on arrival and a tourism tax of US$2 a day (usually through your hotel).",
        "If you stay more than 3 working days, you must be registered with the State Migration Service within 3 days (your hotel or sponsor usually does it).",
        "Border areas (including Dashoguz) need a separate permit."];
      if (nat === "TM") return { status: "citizen", summary: "Enter on your Turkmen passport." };
      if (p === "transit") return {
        status: "free",
        summary: "Airside transit doesn't need a visa. To cross Turkmenistan overland you need a transit visa (up to 5 days) on a letter of invitation from the State Migration Service, arranged before you travel.",
        checklist: [common.passport(passport), item("Onward ticket", "")]
      };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "You need a letter of invitation sponsored by your employer or university and approved by the State Migration Service, then a visa. We couldn't confirm the permit names and fees.",
        auth: { name: p === "work" ? "Work visa (on an LOI)" : "Student visa (on an LOI)", fee: "Ask the embassy", time: "Up to a month", url: TM_MIG },
        checklist: studyWork(p, passport, [item("HIV test certificate", "Required for stays over 3 months.")]), notes
      };
      if (p === "tourism") return {
        status: "evisa", stay: "Set by your eVisa",
        auth: { name: "eVisa (through a licensed tour agency)", fee: "Calculated in the portal and paid by the agency", time: "Allow several weeks", url: "https://evisa.migration.gov.tm/web/" },
        summary: "You need a visa. Since 1 October 2026 tourists get an eVisa, but you can't apply yourself: a licensed Turkmen tour agency applies and pays as your sponsor.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "Printed or on your phone.") }), notes
      };
      return {
        status: "visa",
        auth: { name: "Visa on a letter of invitation (LOI)", fee: "From US$35 (10 days); US$50 more if issued on arrival", time: "Up to a month for the LOI", url: "https://usa.tmembassy.gov.tm/en/visa" },
        summary: "You need a letter of invitation from a host, approved by the State Migration Service. Then collect the visa at an embassy or on arrival at Ashgabat airport.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("Letter of invitation (LOI)", "Valid 3 months.") }), notes
      };
    }
  };

  // =====================================================================
  // TUVALU
  // Sources (checked 2026-12-09):
  //  https://paclii.org/tv/legis/sub_leg/iair2014385 (Immigration Regulations 2014: Visitor Permit on arrival 30 days, $100 unless
  //    Schedule 1; business endorsement $100; extension; work permit $600/$1,200; student permit $300)
  //  https://eur-lex.europa.eu/eli/agree_internation/2016/1342/oj/eng (EU-Tuvalu visa waiver: EU except IE, 90 days in any 180)
  //  https://www.mfa.gov.rs/en/citizens/travel-abroad/visas-and-states-travel-advisory/tuvalu (Serbia visa-free)
  //  https://www.gov.uk/foreign-travel-advice/tuvalu/entry-requirements (FCDO, 2 Dec 2026) ; https://travel.gc.ca/destinations/tuvalu (13 Oct 2026)
  //  https://dfa.ie/travel/travel-advice/a-z-list-of-countries/tuvalu/ (fee in AUD)
  // China: Tuvalu has no relations with the PRC, so treatment of PRC passports is "check".
  // =====================================================================
  const TV_FREE = union(new Set([...EU].filter((c) => c !== "IE")), S("RS"));
  const TV_SCHED1 = S("AG BS BZ FJ GM HK IS JM KE KI KR LS MW MY MV MU NR NO WS KN LC VC CH TZ TO TT UG GB VU ZM");
  const TV_REG = "https://paclii.org/tv/legis/sub_leg/iair2014385";

  const TV = {
    id: "TV", name: "Tuvalu", flag: "🇹🇻", verified: "2026-12-09",
    links: [
      ["Immigration Regulations 2014 (PacLII)", TV_REG],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/tuvalu/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const extra = [item("Proof of accommodation", "")];
      if (nat === "TV") return { status: "citizen", summary: "Enter on your Tuvaluan passport." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: p === "work" ? "You need a work permit (Permit to Enter and Reside), sponsored by your employer, from the Department of Immigration in Funafuti." : "You need a student permit from the Department of Immigration in Funafuti.",
        auth: { name: p === "work" ? "Work permit" : "Student permit", fee: p === "work" ? "AUD 600 if lodged outside Tuvalu (AUD 1,200 inside)" : "AUD 300", time: "Varies", url: TV_REG },
        checklist: studyWork(p, passport)
      };
      if (TV_FREE.has(nat)) return {
        status: "free", stay: "90 days in any 180",
        summary: "No visa needed. Paid work is not allowed.",
        checklist: lightChecklist({ purpose: p, passport, extra })
      };
      if (nat === "CN") return {
        status: "check",
        summary: "The regulations give everyone a Visitor Permit on arrival, but Tuvalu has no relations with the People's Republic of China, so check before you travel.",
        checklist: [common.passport(passport)], links: [["Immigration Regulations 2014 (PacLII)", TV_REG]]
      };
      const free = TV_SCHED1.has(nat);
      return {
        status: "voa", stay: "Up to 30 days (extendable by 30 days)",
        auth: { name: "Visitor Permit on arrival", fee: (free ? "Free" : "AUD 100") + (p === "business" ? ", plus AUD 100 for a business endorsement" : ""), time: "On arrival", url: TV_REG },
        summary: "You get a Visitor Permit on arrival in Funafuti." + (free ? " It's free for your nationality." : ""),
        checklist: lightChecklist({ purpose: p, passport, extra }),
        notes: ["Extensions are granted by the Department of Immigration in Funafuti.", "Flights only connect through Fiji."]
      };
    }
  };

  // =====================================================================
  // UGANDA
  // Sources (checked 2026-12-09):
  //  https://www.immigration.go.ug/node/194 (NCIC: visa-exempt countries)
  //  https://immigration.go.ug/mandatory-online-visa-applications-all-visa-prone-travellers-uganda (14 Oct 2021: no visas on arrival)
  //  https://www.immigration.go.ug/services/tourist-visa (US$50 single; multiple-entry US$100-200; 6-month passport)
  //  https://immigration.go.ug/services/transit-visas (US$50, up to 7 days)
  //  https://immigration.go.ug/index.php/node/63 (entry permits) ; https://www.immigration.go.ug/node/64 (student pass US$100)
  //  https://immigration.go.ug/node/254 (2 Oct 2026: yellow fever no longer mandatory)
  //  https://visas.immigration.go.ug/ (official portal, confirmed by https://washington.mofa.go.ug/node/18, also East Africa Tourist Visa)
  //  https://www.gov.ls/government/uganda-announced-visa-free-entry-for-lesotho-citizens/ (13 Mar 2026: up to 3 months)
  //  https://www.gov.uk/foreign-travel-advice/uganda/entry-requirements (FCDO, 26 Nov 2026: DRC border closed)
  // =====================================================================
  const UG_FREE = S("AG BS BB BZ BW BI KM CY CD ER FJ GM GH GD IE JM KE LS MG MW MY MT MU MZ RW SC SL SG SB SS VC SZ TO TT TZ AE VU ZM ZW HK");
  const UG_PORTAL = "https://visas.immigration.go.ug/";

  const UG = {
    id: "UG", name: "Uganda", flag: "🇺🇬", verified: "2026-12-09",
    links: [
      ["Official eVisa portal", UG_PORTAL],
      ["Visa-exempt countries (Immigration)", "https://www.immigration.go.ug/node/194"],
      ["Tourist visa (Immigration)", "https://www.immigration.go.ug/services/tourist-visa"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with a blank page.";
      const notes = ["The land border with DR Congo has been closed since 27 May 2026 (Ebola), with limited exceptions."];
      if (nat === "UG") return { status: "citizen", summary: "Enter on your Ugandan passport." };
      if (p === "work") return {
        status: "permit",
        summary: "You need an entry permit (class G2 for employees; other classes for investors, volunteers and retirees), applied for online." + (nat === "KE" || nat === "RW" ? " Kenyan and Rwandan citizens pay no fee." : ""),
        auth: { name: "Entry permit (work)", fee: "Shown on the portal", time: "Varies", url: UG_PORTAL },
        checklist: studyWork(p, passport), notes
      };
      if (p === "study") return {
        status: "permit",
        summary: "You need a Student Pass, applied for online.",
        auth: { name: "Student Pass", fee: "US$100 (East African nationals exempt)", time: "Varies", url: UG_PORTAL },
        checklist: studyWork(p, passport), notes
      };
      if (UG_FREE.has(nat)) return {
        status: "free", stay: "Up to 3 months (reported; the official list states none)",
        summary: "No visa needed for your passport.",
        checklist: lightChecklist({ purpose: p, passport }), notes
      };
      if (p === "transit") return {
        status: "evisa", stay: "Up to 7 days",
        auth: { name: "Transit visa", fee: "US$50", time: "Usually 2 to 3 days", url: UG_PORTAL },
        summary: "Apply online for a transit visa if you will pass through Uganda. No visas are issued on arrival without online approval.",
        checklist: [common.passport(passport), item("Letter explaining your transit", ""), item("Visa or permission for your next country", "")], notes
      };
      return {
        status: "evisa", stay: "Up to 3 months",
        auth: { name: "eVisa", fee: "US$50 single entry, or US$100 for the East Africa Tourist Visa (Kenya, Rwanda, Uganda)", time: "Usually 2 to 3 days; apply at least 10 days ahead", url: UG_PORTAL },
        summary: "You need a visa. Apply online before travel: Uganda issues no visas on arrival without online approval. The approval is valid 90 days.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("eVisa approval letter", "Biometrics are taken on arrival.", UG_PORTAL) }),
        notes: [...notes, "Yellow fever vaccination is no longer mandatory for entry (notice of 2 October 2026)."]
      };
    }
  };

  // =====================================================================
  // UKRAINE
  // Sources (checked 2026-12-09). mfa.gov.ua and evisa.mfa.gov.ua could not be reached, so only confirmed nationalities are coded.
  //  https://www.gov.uk/foreign-travel-advice/ukraine/entry-requirements (FCDO, 3 Dec 2026: GB visa-free 90/180 until 30 Jan 2027;
  //    borders with Russia and Belarus closed)
  //  https://www.diplomatie.gouv.fr/fr/information-par-pays/ukraine/conseils-aux-voyageurs-entree-sejour (8 Dec 2026: EU nationals 90/180)
  //  https://www.auswaertiges-amt.de/de/service/laender/ukraine-node/ukrainesicherheit-201946 (9 Dec 2026: DE 90/180, health insurance required)
  //  https://dfa.ie/travel/travel-advice/a-z-list-of-countries/ukraine/ (IE 90 days)
  //  https://travel.state.gov (Ukraine page, 28 Mar 2023: US 90/180, health insurance) ; https://travel.gc.ca/destinations/ukraine (26 May 2026)
  //  https://www.smartraveller.gov.au/destinations/europe/ukraine (AU visa-free)
  //  https://www.kmu.gov.ua/en/news/denis-shmigal-z-1-lipnya-rosiyani-ne-zmozhut-potrapiti-v-ukrayinu-bez-otrimannya-vizi (RU visa from 1 Jul 2022)
  //  https://visa.vfsglobal.com/one-pager/Ukraine/India/english/ and /China/english/ (type C visa via VFS)
  //  https://kyivcity.gov.ua/for_foreigners/work_permit/... (work permit) ; https://dmsu.gov.ua/en-home/services/documenting-foreigners/issuance-of-temporary-residence-permit.html
  //  https://www.tourism.gov.ua/en/eng-blogs/life-and-health-insurance-for-foreign-tourists (says insurance not mandatory: conflict)
  // =====================================================================
  const UA_FREE = union(EU, S("US CA AU GB"));
  const UA_MFA = "https://mfa.gov.ua/en/consular-affairs/entry-and-stay-foreigners-ukraine/entry-regime-ukraine-foreign-citizens";
  const UA_WARN = ["Ukraine is under martial law and its airspace is closed. Enter overland from Poland, Slovakia, Hungary, Romania or Moldova. Many governments advise against all travel to parts of the country.",
    "Entering via occupied territory (Crimea and parts of Donetsk, Luhansk, Kherson and Zaporizhzhia) is illegal."];

  const UA = {
    id: "UA", name: "Ukraine", flag: "🇺🇦", verified: "2026-12-09",
    links: [
      ["Entry regime for foreigners (MFA)", UA_MFA],
      ["Official e-visa portal (MFA)", "https://evisa.mfa.gov.ua/"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/ukraine/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay; 6 months is safest (Canada asks for 6 months).";
      const ins = item("Health insurance valid in Ukraine", "US and German advice say it's required; Ukraine's tourism agency says it isn't. Carry a policy that covers Ukraine.");
      if (nat === "UA") return { status: "citizen", summary: "Enter on your Ukrainian passport. Men aged 18 to 60 may not be allowed to leave." };
      if (nat === "RU") return {
        status: "banned", warn: UA_WARN,
        summary: "Russian citizens have needed a visa since 1 July 2022, the land border with Russia is closed, and entry is at the border guards' discretion.",
        links: [["Entry regime for foreigners (MFA)", UA_MFA]]
      };
      if (p === "work" || p === "study") return {
        status: "permit", warn: UA_WARN,
        summary: p === "work" ? "Your employer gets a work permit from the State Employment Service. Then get a type D visa at a Ukrainian embassy and a temporary residence permit from the State Migration Service." : "Get a type D visa on your university's invitation, then a temporary residence permit from the State Migration Service.",
        auth: { name: p === "work" ? "Work permit + type D visa" : "Type D visa (study)", fee: p === "work" ? "Work permit UAH 6,400; residence permit about UAH 1,140" : "Residence permit about UAH 1,140", time: p === "work" ? "Work permit decision within 7 working days" : "Varies", url: "https://dmsu.gov.ua/en-home/services/documenting-foreigners/issuance-of-temporary-residence-permit.html" },
        checklist: studyWork(p, passport, [ins])
      };
      if (p === "transit") return {
        status: "check", warn: UA_WARN,
        summary: "Ukraine's airspace is closed, so there is no air transit. We couldn't confirm the overland transit rules.",
        checklist: [common.passport(passport)], links: [["Entry regime for foreigners (MFA)", UA_MFA]]
      };
      if (UA_FREE.has(nat)) return {
        status: "free", stay: "90 days in any 180", warn: UA_WARN,
        summary: "No visa needed." + (nat === "GB" ? " British citizens' visa-free regime runs until 30 January 2027." : ""),
        checklist: lightChecklist({ purpose: p, passport, extra: [ins] }),
        notes: ["Border guards may ask for proof of funds and fingerprints."]
      };
      if (nat === "IN" || nat === "CN") return {
        status: "visa", warn: UA_WARN, stay: "Up to 90 days (type C)",
        auth: { name: "Type C visa (embassy, through VFS)", fee: "From US$65", time: nat === "IN" ? "10 working days (urgent 5)" : "14 working days", url: "https://visa.vfsglobal.com/one-pager/Ukraine/" + (nat === "IN" ? "India" : "China") + "/english/" },
        summary: "You need a visa. Apply through the Ukrainian embassy's VFS centre. You may also be eligible for the 30-day e-visa: check the MFA portal.",
        checklist: visitorChecklist({ purpose: p, passport, extra: [ins] })
      };
      return {
        status: "check", warn: UA_WARN,
        summary: "We couldn't confirm Ukraine's rule for your nationality because the Foreign Ministry's lists couldn't be read. Check the MFA visa-free list and the e-visa portal (30 days).",
        checklist: [common.passport(passport), ins], links: [["Entry regime for foreigners (MFA)", UA_MFA], ["Official e-visa portal (MFA)", "https://evisa.mfa.gov.ua/"]]
      };
    }
  };

  // =====================================================================
  // URUGUAY
  // Sources (checked 2026-12-09):
  //  https://www.gub.uy/ministerio-interior/comunicacion/publicaciones/regimen-visas-admision (Ministerio del Interior, 19 Aug 2025:
  //    visa-free and visa-required lists, footnotes 2, 4, 6, 9, 10, 11, 12)
  //  https://www.gub.uy/ministerio-relaciones-exteriores/embajada-republica-oriental-del-uruguay-peru/tramites-consulares/visa-turismo
  //    (90 days + 90 extension; visa valid 180 days)
  //  https://www.gub.uy/ministerio-relaciones-exteriores/comunicacion/publicaciones/regimen-de-visas-por-pais-1 (US$42, 2019)
  //  https://www.gub.uy/ministerio-relaciones-exteriores/consulado-general-guangzhou/tramites-servicios/visas (US$54)
  //  https://www.gub.uy/tramites/residencia-legal (DNM residency) ; https://www.gub.uy/tramites/prorroga-permanencia-temporaria (15 Jul 2026)
  //  https://www.gov.uk/foreign-travel-advice/uruguay/entry-requirements ; https://travel.gc.ca/destinations/uruguay (13 Oct 2026)
  // A June 2026 announcement of visa-free entry for Chinese citizens is not reflected in any official Uruguayan source found.
  // =====================================================================
  const UY_FREE = S("AD AR AM AU AT BS BB BE BZ BO BR BG CA CZ CL CY CO KR CR HR DK DM EC SV AE SK SI ES US EE FI FR GE GB GD GR GT GY HN HK HU IE IS IL IT " +
    "JM JP LV LI LT LU MO MY MT MX MC MN ME NI NO NZ NL PA PY PE PL PT QA RO RU KN SM VC VA RS SG ZA SE CH TT TR UA VE");
  const UY_TOURISM_ONLY = S("KR DM GY LV RU VC");
  const UY_VISA = S("AF AL AO AG SA DZ AZ BH BD BY BJ BT BA BW BN BF BI CV KH CM CF TD CN KM CG CD KP CI DJ EG ER ET FJ PH GA GM GH GN GW GQ HT " +
    "IN ID IQ IR JO KZ KE KI KW KG LA LS LB LR LY MK MG MW MV ML MA MH MU MR FM MD MZ MM NA NR NP NE NG OM PW PG PK DO " +
    "RW SB WS LC ST SN SL SY SO LK SD SR SZ TW TJ TZ TH TG TO TN TM TV UG UZ VU VN YE ZM ZW PS");
  const UY_REG = "https://www.gub.uy/ministerio-interior/comunicacion/publicaciones/regimen-visas-admision";

  const UY = {
    id: "UY", name: "Uruguay", flag: "🇺🇾", verified: "2026-12-09",
    links: [
      ["Visa regime (Ministerio del Interior)", UY_REG],
      ["Visas to enter Uruguay (Foreign Ministry)", "https://www.gub.uy/ministerio-relaciones-exteriores/comunicacion/publicaciones/visas-para-ingresar-uruguay"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid for your whole stay (the Foreign Ministry asks for 6 months).";
      if (nat === "UY") return { status: "citizen", summary: "Enter on your Uruguayan passport or ID card." };
      if (p === "work" || p === "study") return {
        status: "permit",
        summary: "Stays for work or study need legal residence from the Dirección Nacional de Migración (temporary residence, or Mercosur residence for Mercosur and associated states). " + (UY_FREE.has(nat) ? "You can enter visa-free and apply in Uruguay." : "You need a visa to enter first."),
        auth: { name: "Residencia legal temporaria", fee: "Not published", time: "Varies", url: "https://www.gub.uy/tramites/residencia-legal" },
        checklist: studyWork(p, passport),
        notes: ["A provisional identity card lets you work for 180 days while the residence is processed."]
      };
      if (UY_FREE.has(nat) && !(UY_TOURISM_ONLY.has(nat) && p === "business")) return {
        status: "free", stay: nat === "MY" ? "Up to 30 days" : "90 days, extendable by 90",
        summary: "No visa needed." + (S("AR BR PY").has(nat) ? " You can also enter with your national ID card." : "") + (nat === "HK" ? " Only HKSAR passports qualify." : ""),
        checklist: lightChecklist({ purpose: p, passport }),
        notes: ["Extend your stay at the Dirección Nacional de Migración at least 15 days before it ends."]
      };
      const viaVisa = (nat === "CN" && has(ctx, "visa:US", "visa:CA", "visa:GB", "visa:SCHENGEN")) ||
        (nat === "IN" && ["tourism", "business"].includes(p) && has(ctx, "visa:US", "visa:CA", "visa:GB", "visa:SCHENGEN")) ||
        (nat === "DO" && has(ctx, "visa:US", "visa:GB"));
      if (viaVisa) return {
        status: "resident", stay: "90 days",
        summary: "Your valid " + (nat === "DO" ? "US or UK" : "US, Canadian, UK or Schengen") + " visa exempts you from a Uruguayan visa." + (nat === "DO" ? " It must be valid at least 6 more months." : " Your first entry must be through Carrasco airport, Montevideo, Colonia or Laguna del Sauce."),
        checklist: [common.passport(nat === "IN" ? "Chip-enabled (e-passport)." : passport), item("Your valid visa", ""), common.ticket(), common.funds()]
      };
      if (UY_VISA.has(nat) || UY_TOURISM_ONLY.has(nat)) return {
        status: "visa", stay: "90 days, extendable by 90",
        auth: { name: "Consular visa", fee: "US$42 to US$54 (official pages differ)", time: "Apply about 2 months ahead (DNM must authorise it)", url: "https://www.gub.uy/tramites/inicio-solicitud-visas" },
        summary: UY_TOURISM_ONLY.has(nat) ? "Your visa exemption covers tourism only. For business, apply for a consular visa or ask the consulate." : "You need a visa from a Uruguayan consulate. The Dirección Nacional de Migración must authorise it first.",
        checklist: visitorChecklist({ purpose: p, passport }),
        notes: nat === "CN" ? ["Uruguay announced in June 2026 that it would drop visas for Chinese citizens, but the official list still requires one."] : nat === "PS" ? ["Visas are granted after prior consultation."] : []
      };
      return {
        status: "check",
        summary: "Your nationality isn't on Uruguay's official visa lists. Ask a Uruguayan consulate.",
        checklist: [common.passport(passport)], links: [["Visa regime (Ministerio del Interior)", UY_REG]]
      };
    }
  };

  // =====================================================================
  // VANUATU
  // Sources (checked 2026-12-09):
  //  https://immigration.gov.vu/visa-exempted-countries/ (DIPS: exempt list and visa-required list; BH MC TR RW appear on both,
  //    IS and LY are unclear, so those are "check")
  //  https://immigration.gov.vu/tourist-visa/ (tourist visa on arrival up to 120 days, tourism only, funds VT 60,000/month)
  //  https://immigration.gov.vu/?p=5112 (fees: tourist visa VT 5,150; visitor visa VT 7,420; transit VT 1,855)
  //  https://evisa.gov.vu (official eVisa portal) ; https://immigration.gov.vu/work/ ; https://immigration.gov.vu/student-visa/
  //  https://dol.gov.vu/index.php/blog-dynamic/42-work-permit (Labour work permit)
  //  https://vhc-au.gov.vu/index.php/consular-services/visa-categories (High Commission, 15 Jul 2024: A1 visa on arrival)
  //  https://www.gov.uk/foreign-travel-advice/vanuatu/entry-requirements (19 Mar 2026) ; https://travel.gc.ca/destinations/vanuatu (13 Oct 2026: 30 days)
  // =====================================================================
  const VU_EXEMPT = S("AG AR BS BB BZ BR CA CL CU DM GD GY JM MX PE KN LC TT UY VC US MU CY MT GB AD AT BE DK FI FR DE GR IE IT LI LU NL NO PT RO ES SE CH VA " +
    "BD BN CN IN IL JP KW MY MV OM PK PH QA SA SC SG KR LK TW TH TN AE HK AU FJ FM KI MH NR NZ PW PG WS SB TO TV " +
    "AZ BY BW BG HR CZ EE GH HU KE LV LS LT MW NA MA NG PL RU SM RS SL SK SI ZA SZ TZ GM UG UA ZM ZW");
  const VU_VISA = S("BO CO KM CR DO EC SV GT GW HT HN MR NI PA PY ST SR VE TL AF DZ BT KH EG ID IQ IR JO LA LB MG MM NP KP SY VN YE " +
    "AL AO AM BJ BA BF BI CM CV CF TD CG CD CI DJ GQ ER ET GA GE GN KZ XK LR ML ME MZ NE SN SO SS SD TJ TG TM UZ");
  const VU_PORTAL = "https://evisa.gov.vu";

  const VU = {
    id: "VU", name: "Vanuatu", flag: "🇻🇺", verified: "2026-12-09",
    links: [
      ["Visa-exempt countries (Immigration)", "https://immigration.gov.vu/visa-exempted-countries/"],
      ["Official eVisa portal", VU_PORTAL],
      ["Tourist visa (Immigration)", "https://immigration.gov.vu/tourist-visa/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const funds = item("Proof of funds", "VT 60,000 per month of stay, or support from family or friends in Vanuatu.");
      if (nat === "VU") return { status: "citizen", summary: "Enter on your Vanuatu passport." };
      if (p === "work") return {
        status: "permit",
        summary: "Your employer gets a work permit from the Department of Labour, then you apply for an employment visa from Immigration.",
        auth: { name: "Work permit + employment visa", fee: "Employment visa VT 257,500 (12 months)", time: "Varies", url: "https://immigration.gov.vu/work/" },
        checklist: studyWork(p, passport)
      };
      if (p === "study") return {
        status: "permit",
        summary: "Apply online for a student visa before you travel.",
        auth: { name: "Student visa", fee: "VT 15,450 (VT 5,150 under 18)", time: "Varies", url: VU_PORTAL },
        checklist: studyWork(p, passport, [item("Medical examination", "For applicants 18 and over.")])
      };
      if (VU_EXEMPT.has(nat) && p !== "business") return {
        status: "voa", stay: "Up to 120 days (Canada's advice says 30)",
        auth: { name: "Tourist visa on arrival", fee: "Free", time: "On arrival", url: "https://immigration.gov.vu/tourist-visa/" },
        summary: "You get a tourist visa on arrival. It is for tourism and visits only, can't be extended and can't be changed to another visa.",
        checklist: lightChecklist({ purpose: p, passport, extra: [funds] })
      };
      if (VU_EXEMPT.has(nat)) return {
        status: "visa",
        auth: { name: "Business visa", fee: "See the eVisa portal", time: "Apply before travel", url: VU_PORTAL },
        summary: "The tourist visa on arrival doesn't allow business. Apply online for a business visa before you travel.",
        checklist: visitorChecklist({ purpose: p, passport })
      };
      if (VU_VISA.has(nat)) return {
        status: "evisa", stay: p === "transit" ? "Up to 24 hours airside" : "Up to 120 days (tourist) or 30 days (visitor)",
        auth: p === "transit" ? { name: "Transit visa", fee: "VT 1,855", time: "Apply before travel", url: VU_PORTAL }
          : { name: "Tourist or visitor visa", fee: "VT 5,150 (tourist) / VT 7,420 (visitor)", time: "Not published", url: VU_PORTAL },
        summary: p === "transit" ? "You need a transit visa, valid 24 hours in the airport area. Leaving the airport needs another visa." : "You need a visa. Apply online before you travel.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "", VU_PORTAL), extra: [funds] })
      };
      return {
        status: "check",
        summary: "Vanuatu's official list is unclear for your nationality (listed twice or not at all). Ask the Department of Immigration before you travel.",
        checklist: [common.passport(passport)], links: [["Visa-exempt countries (Immigration)", "https://immigration.gov.vu/visa-exempted-countries/"]]
      };
    }
  };

  // =====================================================================
  // VENEZUELA
  // Sources (checked 2026-12-10). mppre.gob.ve's visa pages and Cancillería Digital could not be read, so only nationalities
  // confirmed by an official page are coded; everyone else gets "check".
  //  https://mppre.gob.ve/archivos/cancilleria_digital/1780672073_MANUAL-VISA-DE-TURISTA.pdf (MPPRE, June 2026: tourist visa applied
  //    for online through Cancillería Digital; passport valid 6 months; about 72 hours; no fee stated)
  //  https://www.gov.uk/foreign-travel-advice/venezuela/entry-requirements (FCDO, 26 Nov 2026: GB tourist card on arrival by air, 90 days,
  //    +90 at SAIME; overland may need a visa; passport 6 months; yellow fever if arriving from Brazil)
  //  https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=venezuela (Spain, 17 Sep 2026: ES 90 days)
  //  https://www.smartraveller.gov.au/destinations/venezuela (AU: "in most cases" no visa under 90 days)
  //  https://travel.state.gov/en/international-travel/travel-advisories/venezuela.html (27 Jun 2026: US visa required via e-Visa, none on arrival; Level 3)
  //  https://voyage.gc.ca/destinations/venezuela (13 Oct 2026: CA visa required, none on arrival; avoid all travel)
  //  https://en.nia.gov.cn/n147418/n147463/c181470/content.html (China NIA: exemption covers diplomatic/service passports only)
  //  https://venezuela.or.jp/en/transit_visa/ (Embassy in Japan, 2023: V-T transit visa 72 h, US$50) ; https://venezuela.or.jp/?p=516 (TR-E student visa US$60)
  //  Gaceta Oficial Nº 5.427 Ext. (5 Jan 2000), Resolución Conjunta 364/165/0530: visa classes T, TR-N, TR-E, TR-L, V-T
  // =====================================================================
  const VE_FREE = S("GB ES AU");
  const VE_VISA = S("US CA CN");
  const VE_MANUAL = "https://mppre.gob.ve/archivos/cancilleria_digital/1780672073_MANUAL-VISA-DE-TURISTA.pdf";
  const VE_WARN = ["Many governments advise against travel to all or parts of Venezuela (US Level 3 with Level 4 areas near the Colombian border and in several states; Canada and Australia say avoid all travel). Flights into Caracas may be disrupted after the June 2026 earthquakes."];

  const VE = {
    id: "VE", name: "Venezuela", flag: "🇻🇪", verified: "2026-12-10",
    links: [
      ["Tourist visa guide, Cancillería Digital (MPPRE)", VE_MANUAL],
      ["Foreign Ministry (MPPRE)", "https://mppre.gob.ve/"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/venezuela/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months.";
      const yf = item("Yellow fever certificate", "Only if you arrive from Brazil.");
      if (nat === "VE") return { status: "citizen", summary: "Enter on your Venezuelan passport. Dual nationals must enter and leave on it." };
      if (p === "work" || p === "study") return {
        status: "permit", warn: VE_WARN,
        summary: p === "work" ? "You need a work visa (TR-L) from the Foreign Ministry before you travel." : "You need a student visa (TR-E) from a Venezuelan consulate before you travel.",
        auth: { name: p === "work" ? "Visa TR-L (work)" : "Visa TR-E (student)", fee: p === "study" ? "US$60 (Embassy in Japan)" : "Not published", time: "Varies", url: p === "study" ? "https://venezuela.or.jp/?p=516" : "https://mppre.gob.ve/" },
        checklist: studyWork(p, passport, p === "study" ? [item("Health certificate and police record", "")] : [])
      };
      if (p === "transit") return {
        status: "check", warn: VE_WARN,
        summary: "We couldn't confirm Venezuela's airside transit rule. Leaving the airport for up to 72 hours needs a transit visa (V-T, US$50) if you aren't visa-free.",
        checklist: [common.passport(passport)], links: [["Transit visa (Embassy in Japan)", "https://venezuela.or.jp/en/transit_visa/"]]
      };
      if (VE_FREE.has(nat) && p === "tourism") return {
        status: "free", stay: "Up to 90 days, extendable by 90 at SAIME", warn: VE_WARN,
        summary: "No visa needed if you arrive by air: you get a tourist card on arrival." + (nat === "GB" ? " Arriving overland or by sea, you may need a visa in advance." : "") + (nat === "AU" ? " Australia's advice says this applies \"in most cases\"." : ""),
        checklist: lightChecklist({ purpose: p, passport, extra: [yf] })
      };
      if (VE_VISA.has(nat)) return {
        status: "evisa", warn: VE_WARN, stay: "Set on your visa",
        auth: { name: p === "business" ? "Visa TR-N (business)" : "Visa T (tourist)", fee: "Not published officially", time: "About 72 hours after a complete application", url: VE_MANUAL },
        summary: "You need a visa before you travel. Apply online through the Foreign Ministry's Cancillería Digital system. Visas are not issued on arrival.",
        checklist: visitorChecklist({ purpose: p, passport, form: item("Signed request letter", "Uploaded with the online application, with a photo on a white background."), extra: [yf] }),
        notes: nat === "CN" ? ["China's visa waiver with Venezuela covers diplomatic and service passports only."] : []
      };
      return {
        status: "check", warn: VE_WARN,
        summary: "We couldn't confirm Venezuela's rule for your nationality because the Foreign Ministry's visa lists couldn't be read. Check with a Venezuelan consulate or Cancillería Digital.",
        checklist: [common.passport(passport)], links: [["Tourist visa guide (MPPRE)", VE_MANUAL], ["Foreign Ministry (MPPRE)", "https://mppre.gob.ve/"]]
      };
    }
  };

  // =====================================================================
  // YEMEN
  // Sources (checked 2026-12-10):
  //  https://www.yemenembassy.org/visa/ (Embassy in Washington, modified 29 Mar 2023: not issuing tourist visas; invitation from the
  //    Immigration Department needed; US$65; medical certificate; listed nationalities need a visa, incl. BH KW OM QA SA)
  //  https://yemenembassy.co.uk/visa (Embassy in London: visa approval must come from inside Yemen)
  //  https://travel.state.gov/en/international-travel/travel-advisories/yemen.html (Level 4, 23 Oct 2026: visa from embassies abroad; 6-month passport)
  //  https://travel.gc.ca/destinations/yemen (13 Oct 2026: no visas at ports of entry; register after 14 days; Israeli stamps may mean refusal)
  //  https://www.gov.uk/foreign-travel-advice/yemen/entry-requirements (FCDO, 10 Dec 2026) ; https://www.smartraveller.gov.au/destinations/middle-east/yemen
  //  https://www.auswaertiges-amt.de/de/reiseundsicherheit/jemensicherheit-202260 (4 Dec 2026: visa required, not a yellow fever area)
  // A June 2025 eVisa launch is reported in news only; its portal could not be confirmed as official, so it is not linked.
  // =====================================================================
  const YE_VISA = union(EU, S("AD AU BH BN CA KW HK IS JP LI MC NZ NO OM QA RO SM SA SC SG KR CH GB VA US"));
  const YE_EMB = "https://www.yemenembassy.org/visa/";
  const YE_WARN = ["The US, UK, Canada, Australia and Germany all advise against all travel to Yemen, including Socotra. Foreigners, including dual nationals, have been detained in Houthi-controlled areas. Flights are few and often cancelled.",
    "Entry may be refused if your passport shows an Israeli visa or stamp, or an Egyptian or Jordanian stamp from a crossing with Israel."];

  const YE = {
    id: "YE", name: "Yemen", flag: "🇾🇪", verified: "2026-12-10",
    links: [
      ["Visa requirements (Embassy in Washington)", YE_EMB],
      ["Visa (Embassy in London)", "https://yemenembassy.co.uk/visa"],
      ["Entry requirements (UK FCDO)", "https://www.gov.uk/foreign-travel-advice/yemen/entry-requirements"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months (Canada says beyond your departure date).";
      if (nat === "YE") return { status: "citizen", summary: "Enter on your Yemeni passport or ID. Yemen does not recognise dual citizenship." };
      if (!YE_VISA.has(nat) || p === "transit" || p === "work") return {
        status: "check", warn: YE_WARN,
        summary: (p === "transit" || p === "work") && YE_VISA.has(nat)
          ? "We couldn't find official " + (p === "work" ? "work" : "transit") + " rules for Yemen. Ask a Yemeni embassy. No visas are issued on arrival."
          : "Yemen requires most foreigners to get a visa from an embassy, with no visa on arrival, but we couldn't confirm the rule for your nationality. Ask a Yemeni embassy.",
        checklist: [common.passport(passport)], links: [["Visa requirements (Embassy in Washington)", YE_EMB]]
      };
      return {
        status: "visa", warn: YE_WARN,
        auth: { name: p === "study" ? "Student visa" : p === "business" ? "Business visa" : "Visit visa", fee: nat === "US" ? "US$65" : "Set by the embassy", time: "Needs prior approval from the Immigration Department in Yemen", url: YE_EMB },
        summary: "You need a visa before you travel, from a Yemeni embassy, after approval from the Immigration Department in Yemen. No visas are issued on arrival." + (nat === "US" ? " The embassy in Washington is not issuing tourist visas at present." : ""),
        checklist: visitorChecklist({ purpose: p, passport, photoSpec: "Two passport photos.", extra: [
          item("Invitation or approval from the Immigration Department", "Arranged by your sponsor in Yemen."),
          item("Medical certificate", "A doctor's letter saying you have no contagious disease."),
          ...(p === "study" ? [item("Acceptance letter", "From a Yemeni institution.")] : [])] }),
        notes: ["Register your passport with immigration if you stay more than 14 days.", "A Socotra visa sold by private companies abroad may not be valid: get it from the Yemeni government."]
      };
    }
  };

  // =====================================================================
  // ZAMBIA
  // Sources (checked 2026-12-10):
  //  https://www.zambiaimmigration.gov.zm/nationals-who-dont-require-visa/ (visa-free list, incl. the 53 countries waived from 1 Jan 2025
  //    under SI 78 of 2024; "Serbia and Montenegro" listed jointly, so RS and ME are "check")
  //  https://www.zambiaimmigration.gov.zm/nationals-who-require-visa/ (visa on arrival, at missions or online)
  //  https://www.zambiaimmigration.gov.zm/nationals-requiring-visa-prior-to-travel/ (approval letter before travel)
  //  https://www.zambiaimmigration.gov.zm/for-visitors/ (90 free days in 12 months; 6-month passport; 3 blank pages)
  //  https://www.zambiaimmigration.gov.zm/arriving-departing-zambia/ (direct air transit needs no clearance; overland transit visa up to 7 days)
  //  SI No. 99 of 2025 (in force 1 Jan 2026): single US$50, double US$80, multiple US$80 (the immigration site still shows the 2024 fees)
  //  https://www.zambiaimmigration.gov.zm/kaza-univisa/ (US$50, 30 days, Zambia + Zimbabwe)
  //  https://www.zambiaimmigration.gov.zm/permit-types/ and the Aug 2024 Public Notice (permit fees)
  //  https://www.gov.uk/foreign-travel-advice/zambia/entry-requirements (FCDO, 1 Jun 2026: business visitors 30 days)
  // =====================================================================
  const ZM_FREE = S("AL AD AO AG AR AU AT BS BH BB BE BZ BT BA BW BN BG CA CV CN KM CR HR CY CZ DK DM DO EE FJ FI FR DE GR GD GT GY HN HK HU " +
    "IS IQ IE IL IT JM JP KE KI KW LA LV LS LR LI LT LU MK MG MW MY MV MT MH MU FM MD MC MA MZ NA NR NL NZ NO OM PW PA PG PL PT QA RO " +
    "KN LC VC WS SM ST SA SC SG SK SI SB ZA KR ES SR SZ SE CH TZ TO TT TR TV UG UA AE GB US VU VA ZW");
  const ZM_VOA = S("BY BO BR BI CL CO CD CG CU DJ EC SV ER GE GH HT KZ MX MN MM NI PY PE RU RW TH UY VE");
  const ZM_PRIOR = S("AF DZ AM AZ BD BJ BF KH CM CF TD EG GQ ET GA GM GW GN IN ID IR CI JO KP KG LB LY MO ML MR NP NE NG PK PS PH " +
    "SN SL SO SS LK SD SY TJ TL TG TN TM UZ VN YE");
  const ZM_PORTAL = "https://eservices.zambiaimmigration.gov.zm";
  const ZM_FEE = "Single US$50, double US$80, multiple US$80 (from 1 Jan 2026)";

  const ZM = {
    id: "ZM", name: "Zambia", flag: "🇿🇲", verified: "2026-12-10",
    links: [
      ["Official eServices portal (eVisa)", ZM_PORTAL],
      ["Nationals who don't need a visa (Immigration)", "https://www.zambiaimmigration.gov.zm/nationals-who-dont-require-visa/"],
      ["For visitors (Immigration)", "https://www.zambiaimmigration.gov.zm/for-visitors/"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months from entry, with 3 blank pages.";
      const kaza = "The KAZA UniVisa (US$50, 30 days) covers Zambia and Zimbabwe for eligible nationalities.";
      if (nat === "ZM") return { status: "citizen", summary: "Enter on your Zambian passport." };
      if (p === "work") return {
        status: "permit",
        summary: "You need an Employment Permit, applied for online by your employer or agent. You must stay outside Zambia until it is approved. Business visits over 30 days need a Temporary Employment Permit.",
        auth: { name: "Employment Permit", fee: "ZMW 24,000 (private sector)", time: "Varies", url: "https://www.zambiaimmigration.gov.zm/permit-types/" },
        checklist: studyWork(p, passport)
      };
      if (p === "study") return {
        status: "permit",
        summary: "You need a Study Permit, applied for online.",
        auth: { name: "Study Permit", fee: "ZMW 9,000 (private) or ZMW 4,667 (government institution)", time: "Varies", url: "https://www.zambiaimmigration.gov.zm/permit-types/" },
        checklist: studyWork(p, passport, [item("Medical report", "From a Zambian government health facility."), item("Sponsor's letter and proof of funds", "")])
      };
      if (p === "transit" && (ZM_FREE.has(nat) || ZM_VOA.has(nat) || ZM_PRIOR.has(nat))) return {
        status: "free", stay: "Airside only",
        summary: "Direct air transit inside the airport needs no immigration clearance." + (ZM_FREE.has(nat) ? "" : " Transit overland needs a transit visa (up to 7 days)."),
        checklist: [common.passport(passport), item("Onward ticket", "")]
      };
      if (ZM_FREE.has(nat)) return {
        status: "free", stay: p === "business" ? "30 days for business (UK advice)" : "90 days in any 12 months",
        summary: "No visa needed.",
        checklist: lightChecklist({ purpose: p, passport }),
        notes: ["Arriving by air you need a return ticket; by land or water, enough funds for your stay."]
      };
      if (ZM_VOA.has(nat)) return {
        status: "voa", stay: "Visa valid 90 days",
        auth: { name: "Visa on arrival (or eVisa)", fee: ZM_FEE, time: "On arrival, or apply online ahead", url: ZM_PORTAL },
        summary: "You can get a visa on arrival at any port of entry, or apply online in advance.",
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Host details and physical address in Zambia", "")] }),
        notes: [kaza]
      };
      if (ZM_PRIOR.has(nat)) return {
        status: "evisa", stay: "Visa valid 90 days",
        auth: { name: "eVisa (prior approval)", fee: ZM_FEE, time: "Not published; apply well ahead", url: ZM_PORTAL },
        summary: "You need a visa approved before you travel. Apply online; you'll get an approval letter by email, valid 90 days. Show it with your payment receipt on arrival.",
        checklist: lightChecklist({ purpose: p, passport, auth: item("eVisa approval letter", "", ZM_PORTAL), extra: [item("Cover letter to the Director General of Immigration", "Signed, with your hotel booking and return ticket.")] })
      };
      return {
        status: "check",
        summary: "Your nationality isn't on Zambia's official visa lists" + (nat === "RS" || nat === "ME" ? " (it lists \"Serbia and Montenegro\" as visa-free)" : "") + ". Check with the Department of Immigration before you travel.",
        checklist: [common.passport(passport)], links: [["Nationals who don't need a visa (Immigration)", "https://www.zambiaimmigration.gov.zm/nationals-who-dont-require-visa/"], ["Official eServices portal", ZM_PORTAL]]
      };
    }
  };

  // =====================================================================
  // ZIMBABWE
  // Sources (checked 2026-12-10):
  //  https://www.zimimmigration.gov.zw/?p=7176 (Category A, no visa; modified 10 Jun 2025; no stay stated)
  //  https://www.zimimmigration.gov.zw/?p=7186 (Category B, visa at port of entry or online; modified 10 Jun 2025)
  //  https://www.zimimmigration.gov.zw/?p=7196&preview=true (Category C, visa online before travel; 10 Jun 2025)
  //  Not on any list (so "check"): e.g. FR, FI, DM, LI, SL, SO, XK, TL.
  //  https://www.zimimmigration.gov.zw/?page_id=6958 (fees: ordinary single US$30, multiple US$55, British single US$55 / double US$70,
  //    Chinese single US$60; temporary employment permit US$500; students' permit US$200)
  //  https://www.evisa.gov.zw/faq.html (about 7 working days; apply 3 weeks ahead; multiple entry on arrival for UK, US, Canada only)
  //  https://zimembassydc.org/?p=168 (Embassy in Washington: single $30, double $45, multiple $55)
  //  https://www.gov.uk/foreign-travel-advice/zimbabwe/entry-requirements (26 Nov 2026: KAZA US$50, 30 days; 6-month passport, 3 blank pages)
  //  https://travel.gc.ca/destinations/zimbabwe (1 Dec 2026) ; https://www.smartraveller.gov.au/destinations/africa/zimbabwe (30 days, extendable to 90)
  // =====================================================================
  const ZW_A = S("AG AO BS BB BZ BW CD CY FJ GH GD HK JM KE KI LS MG MY MW MV MT MU MZ NA NR WS SC SG SB ZA KN LC VC SZ TZ TO TT TV UG VU ZM");
  const ZW_B = S("AL DZ AD AR AM AU AT AZ BH BY BE BT BO BA BR GB BN BG BI CA CV CL CN KM CR HR CU CZ DK DO EC EG SV GQ EE ET GE DE GR GT GY HT HN " +
    "HU IS IN ID IR IE IL IT JP KZ KW KG LV LT LU MO MK MH MX FM MD MC NL NZ NI NO PW PS PA PG PY PE PL PT RO RU RW SM ST SN RS SK SI KR SS ES SR SE " +
    "CH TJ TR TM AE UA UY US UZ VA VE");
  const ZW_C = S("AF BD BJ BF KH CM CF TD DJ ER GA GM GN GW LA LR MR CO CG ME CI IQ JO KP LB LY PK ML MN LK MA MM NP NE NG OM SA PH QA SD SY TW TH TG TN VN YE");
  const ZW_PORTAL = "https://www.evisa.gov.zw/";
  const ZW_FEES = "https://www.zimimmigration.gov.zw/?page_id=6958";

  const ZW = {
    id: "ZW", name: "Zimbabwe", flag: "🇿🇼", verified: "2026-12-10",
    links: [
      ["Official eVisa portal", ZW_PORTAL],
      ["Visa categories and fees (Immigration)", ZW_FEES],
      ["Category A: no visa (Immigration)", "https://www.zimimmigration.gov.zw/?p=7176"]
    ],
    evaluate(nat, ctx) {
      const p = ctx.purpose;
      const passport = "Valid at least 6 months, with 3 blank pages (some advice says 2).";
      const kaza = "The KAZA UniVisa (US$50, 30 days) covers Zimbabwe and Zambia, with day trips to Botswana, at Harare, Bulawayo and Victoria Falls airports and the Victoria Falls and Kazungula borders.";
      const fee = nat === "GB" ? "US$55 single, US$70 double (British rate)" : nat === "CN" ? "US$60 single (Chinese rate)" : nat === "CA" || nat === "IE" ? "Not published for your nationality; ask at the border or on the portal" : "US$30 single, US$55 multiple";
      if (nat === "ZW") return { status: "citizen", summary: "Enter on your Zimbabwean passport." };
      if (p === "work") return {
        status: "permit",
        summary: "You need a Temporary Employment Permit, applied for through the immigration e-permits system. Volunteer and missionary work also needs a permit.",
        auth: { name: "Temporary Employment Permit", fee: "US$500", time: "Varies; hard to arrange after arrival", url: ZW_FEES },
        checklist: studyWork(p, passport)
      };
      if (p === "study") return {
        status: "permit",
        summary: "You need a Students' Permit (form IF5), ideally applied for before travel.",
        auth: { name: "Students' Permit", fee: "US$200", time: "Varies", url: ZW_FEES },
        checklist: studyWork(p, passport)
      };
      if (p === "transit" && !ZW_A.has(nat)) return {
        status: "check",
        summary: "We couldn't find Zimbabwe's official transit rules. Check the eVisa portal or ask an embassy.",
        checklist: [common.passport(passport)], links: [["Official eVisa portal", ZW_PORTAL]]
      };
      if (ZW_A.has(nat)) return {
        status: "free", stay: "Not stated on the official list (usually set on arrival)",
        summary: "No visa needed for your passport (Category A).",
        checklist: lightChecklist({ purpose: p, passport }),
        notes: ["Fill in the Zimbabwe Entry Declaration Form before you travel."]
      };
      if (ZW_B.has(nat)) return {
        status: "voa", stay: "30 days per entry, extendable to 90",
        auth: { name: "Visa on arrival (or eVisa)", fee, time: "On arrival, or about 7 working days online", url: ZW_PORTAL },
        summary: "You need a visa, but you can get it on arrival (Category B) or apply online ahead." + (S("GB US CA").has(nat) ? " Multiple-entry visas are available on arrival for your nationality." : ""),
        checklist: lightChecklist({ purpose: p, passport, extra: [item("Visa fee in US dollars", "Cash is safest.")] }),
        notes: [kaza, "Leaving with more than US$2,000 in cash is illegal unless you declared it on arrival."]
      };
      if (ZW_C.has(nat)) return {
        status: "evisa", stay: "30 days per entry, extendable to 90",
        auth: { name: "eVisa (before travel)", fee: "From US$30 single (the exact cost is in your approval)", time: "About 7 working days; apply 3 weeks ahead", url: ZW_PORTAL },
        summary: "You must apply and pay online and get your visa before you travel (Category C).",
        checklist: lightChecklist({ purpose: p, passport, auth: item("Approved eVisa", "", ZW_PORTAL) })
      };
      return {
        status: "check",
        summary: "Your nationality isn't on Zimbabwe's official visa category lists. Check with the Department of Immigration or an embassy before you travel.",
        checklist: [common.passport(passport)], links: [["Visa categories and fees (Immigration)", ZW_FEES], ["Official eVisa portal", ZW_PORTAL]]
      };
    }
  };

  const DESTINATIONS = [US, CA, GB, FR, DE, IT, ES, NL, PT, GR, CH, AU, JP, AE, MX, BH, IN, TH, IE, NZ, TR, SG, KR, CN, SA,
    BR, AT, BE, CZ, PL, HU, HR, DK, SE, NO,
    FI, IS, MT, LU, SI, SK, EE, LV, LT, RO,
    BG, LI, VN, ID, MY, PH, EG, MA, ZA, QA,
    IL, AR, CO, PE, CL, CR, DO, JM, CU, KE,
    TZ, LK, MV, NP, KH, TW, HK, MO, JO, OM,
    KW, GE, AM, AZ, KZ, UZ, CY, BS, BB, AF,
    AL, DZ, AD, AO, AG, BD, BY, BZ, BJ, BT,
    BO, BA, BW, BN, BF, BI, CV, CM, CF, TD,
    KM, CD, CG, CI, DJ, DM, EC, SV, GQ, ER,
    SZ, ET, FJ, GA, GM, GH, GD, GT, GN, GW,
    GY, HT, VA, HN, IR, IQ, KI, XK, KG, LA,
    LB, LS, LR, LY, MG, MW, ML, MH, MR, MU,
    FM, MD, MC, MN, ME, MZ, MM, NA, NR, NI,
    NE, NG, KP, MK, PK, PW, PS, PA, PG, PY,
    RU, RW, KN, LC, VC, WS, SM, ST, SN, RS,
    SC, SL, SB, SO, SS, SD, SR, SY, TJ, TL,
    TG, TO, TT, TN, TM, TV, UG, UA, UY, VU,
    VE, YE, ZM, ZW];

  function evaluateTrip({ nationalities, destination, purpose, docs }) {
    const dest = DESTINATIONS.find((d) => d.id === destination);
    const ctx = { purpose, docs: new Set(docs || []) };
    const perPassport = nationalities.map((n) => {
      const r = dest.evaluate(n, ctx);
      return { nationality: n, ...r, meta: STATUS[r.status] };
    });
    perPassport.sort((a, b) => a.meta.rank - b.meta.rank);
    return { dest, best: perPassport[0], perPassport };
  }

  window.VISA = { DESTINATIONS, DOCS, STATUS, evaluateTrip, LAST_VERIFIED: "November 2026" };
})();
