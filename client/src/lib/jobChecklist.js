/**
 * Gov Ops Lead Checklist (Feb 2025) is the source of truth.
 * `avenue` means the Prejob Questionnaire already asks this.
 * Items with no avenue are answered on the Job Checklist tab.
 */
export const JOB_CHECKLIST = [
  { phase: "Pre-job", id: "calendar", label: "Personnel and dates", avenue: "Dates, Inspection Dates, Ops Lead, Operators" },
  { phase: "Pre-job", id: "calendarConfirmed", label: "Gov Ops Calendar confirmed accurate" },
  { phase: "Pre-job", id: "salesforce", label: "Salesforce personnel and dates confirmed, and checked with BD if unsure" },
  { phase: "Pre-job", id: "inspChannel", label: "Inspection Slack channel", avenue: "Inspection channel" },
  { phase: "Pre-job", id: "navyAll", label: "Navy.All added to the inspection channel" },
  { phase: "Pre-job", id: "dailyUpdates", label: "Two field updates a day, plus ad hoc updates" },
  { phase: "Pre-job", id: "crewChannel", label: "Crew Slack channel", avenue: "Crew channel" },
  { phase: "Pre-job", id: "forecast", label: "Forecast components from Weston's SOP, with ship-specific notes" },
  { phase: "Pre-job", id: "pocBd", label: "Contractor POC from BD" },
  { phase: "Pre-job", id: "confirmedFromPoc", label: "Site access, dates, and scope confirmed by the POC" },
  { phase: "Pre-job", id: "checkInCall", label: "Check-in call set 2–4 weeks before start" },
  { phase: "Pre-job", id: "drawings", label: "Construction drawings and U1s", avenue: "Drawings" },
  { phase: "Pre-job", id: "pictures", label: "Pictures of the asset", avenue: "Photos of the area" },
  { phase: "Pre-job", id: "mapsPin", label: "Location pinned in Maps" },
  { phase: "Pre-job", id: "pier", label: "Site and pier", avenue: "Location, Pier, Parking" },
  { phase: "Pre-job", id: "reportTimeline", label: "Report delivery timeline", avenue: "Report Generation, Post-Inspection Dates" },
  { phase: "Pre-job", id: "damageMechanism", label: "Expected damage mechanism" },
  { phase: "Pre-job", id: "expectedRepair", label: "Expected repair: square feet, material, and money" },
  { phase: "Pre-job", id: "customerProblem", label: "What the customer is solving, including the PM/PE plan, square footage, and region" },
  { phase: "Pre-job", id: "preGeckoPlan", label: "Repair plan before Gecko" },
  { phase: "Pre-job", id: "dataUsers", label: "Who is doing what with the data" },
  { phase: "Pre-job", id: "mostHelpful", label: "What would help the customer most" },
  { phase: "Pre-job", id: "productStrategists", label: "Product Strategists connected" },
  { phase: "Pre-job", id: "thickness", label: "Thickness", avenue: "Nominal thickness" },
  { phase: "Pre-job", id: "coating", label: "Coating and coating thickness", avenue: "Coating type, Expected Coatings" },
  { phase: "Pre-job", id: "temperature", label: "Temperature" },
  { phase: "Pre-job", id: "surfaceCondition", label: "Surface condition" },
  { phase: "Pre-job", id: "inspectAccess", label: "Access for the inspection" },
  { phase: "Pre-job", id: "nonMagnetic", label: "Non-magnetic areas" },
  { phase: "Pre-job", id: "obstructions", label: "Obstructions and limitations", avenue: "Nearby work" },
  { phase: "Pre-job", id: "water", label: "Water connections and location" },
  { phase: "Pre-job", id: "waterPressure", label: "Water pressure and flow" },
  { phase: "Pre-job", id: "power", label: "Power connections and location", avenue: "Power access" },
  { phase: "Pre-job", id: "ppe", label: "PPE and safety requirements", avenue: "PPE Requirements, Safety Protocols" },
  { phase: "Pre-job", id: "certCrew", label: "Crew certifications met, including individual certs such as UTT Level 2 and ISQ" },
  { phase: "Pre-job", id: "certCompany", label: "Company certifications met" },
  { phase: "Pre-job", id: "badging", label: "Badging and gate information" },
  { phase: "Pre-job", id: "craneAccess", label: "Crane or conveyor access so cases are not hand-carried" },
  { phase: "Pre-job", id: "weekends", label: "Working weekends verified" },
  { phase: "Pre-job", id: "shiftHours", label: "Shift hours", avenue: "Work days/hours" },
  { phase: "Pre-job", id: "shiftContacts", label: "Local support and emergency contacts for each shift" },
  { phase: "Pre-job", id: "prejobMeeting", label: "Internal prejob meeting about 2 weeks before start" },
  { phase: "Pre-job", id: "scanPlanMeeting", label: "Scan plan", avenue: "Scan Plan" },
  { phase: "Pre-job", id: "confluenceLogs", label: "Daily logs created in Confluence for each system" },
  { phase: "Pre-job", id: "fiveWs", label: "5 W's still outstanding or unknown" },
  { phase: "Pre-job", id: "shipWindow", label: "Equipment ships 3–7 days before start", avenue: "Shipment Date, Shipping Details" },
  { phase: "Pre-job", id: "greenTag", label: "Green tagging", avenue: "Green Tagging Dates" },
  { phase: "Pre-job", id: "calibration", label: "Calibration verified and on hand" },
  { phase: "Pre-job", id: "releaseCriteria", label: "System updates and release criteria completed", avenue: "KDT version, Operator laptops" },
  { phase: "Pre-job", id: "fourEyes", label: "Packing checked with 4 eyes" },
  { phase: "Pre-job", id: "stayGo", label: "Stay / Go list updated" },
  { phase: "Pre-job", id: "shipmentTracking", label: "Rob and Anna tracking the shipment" },
  { phase: "Pre-job", id: "ehsTold", label: "Personnel schedule sent to EHS, and EHS requirements told to the team" },
  { phase: "Pre-job", id: "vehicles", label: "Vehicles organized" },
  { phase: "Pre-job", id: "ppePacked", label: "PPE packed for the job" },

  { phase: "In the field", id: "walkdown", label: "Scope and inspection details checked with the POC on site, including a walkthrough" },
  { phase: "In the field", id: "drawingsVsReal", label: "Drawings compared to the ship. Discrepancies noted" },
  { phase: "In the field", id: "expectations", label: "Expectations reset with the customer if the scope changed" },
  { phase: "In the field", id: "gearReceived", label: "Stay / Go list used to confirm everything that left the office arrived" },
  { phase: "In the field", id: "fastField", label: "Asset rollout completed in FastField when it applies" },
  { phase: "In the field", id: "safetyBrief", label: "Daily safety brief, including points from the rolling AAR" },
  { phase: "In the field", id: "photoCapture", label: "Context photos captured the way Product Strategists asked" },
  { phase: "In the field", id: "dataQuality", label: "Data quality held through the inspection. Issues flagged and documented" },
  { phase: "In the field", id: "safetyIssues", label: "Safety issues flagged and sent to the site contact and Gecko EHS" },
  { phase: "In the field", id: "robotFailures", label: "Robot failures documented in the right Slack channels" },
  { phase: "In the field", id: "scopePhotos", label: "Job scope documented with photos" },
  { phase: "In the field", id: "inspectProblems", label: "Adjustments or problems inspecting the asset" },
  { phase: "In the field", id: "robotImages", label: "Robot images are being captured" },
  { phase: "In the field", id: "coverage", label: "Data coverage is enough" },
  { phase: "In the field", id: "customerCadence", label: "Customer POCs updated on the cadence they asked for" },
  { phase: "In the field", id: "eod", label: "End of day posted in Salesforce and the inspection Slack channel" },
  { phase: "In the field", id: "dailyUpload", label: "Data uploaded daily" },
  { phase: "In the field", id: "dailyCustomer", label: "Daily customer contact by phone or in person, then an email" },
  { phase: "In the field", id: "scopeComplete", label: "Scope of work verified complete" },
  { phase: "In the field", id: "finalDebrief", label: "Final debrief with the customer before leaving, or a stakeholder email" },
  { phase: "In the field", id: "liveSchedule", label: "Schedule changed for weather, outages, or site constraints" },
  { phase: "In the field", id: "permitsJsa", label: "Permits and JSA completed and filed" },

  { phase: "Post-job", id: "pocScopeDone", label: "POC confirmed the scope is complete" },
  { phase: "Post-job", id: "pocDeliverableDates", label: "POC dates for deliverables confirmed" },
  { phase: "Post-job", id: "channelTimeline", label: "Inspection channel updated with the deliverable timeline and the right people tagged" },
  { phase: "Post-job", id: "retro", label: "Miro retro / AAR run, and lessons learned compiled" },
  { phase: "Post-job", id: "compilePhotos", label: "Photos compiled" },
  { phase: "Post-job", id: "expenses", label: "Expenses submitted" },
  { phase: "Post-job", id: "returns", label: "Return dates and equipment turnaround confirmed with Rob and Anna", avenue: "Equipment Turnaround" },
  { phase: "Post-job", id: "criticalGreenTag", label: "Green tagging of critical gear, with engineers tagged on system failures" },
  { phase: "Post-job", id: "deliverReports", label: "Reports delivered to the customer", avenue: "Report Generation" },

  { phase: "Walkdown", id: "walkdownCall", label: "Basic ship information confirmed before the walkdown" },
  { phase: "Walkdown", id: "frames", label: "Frames confirmed and photographed. Frames are often hard to see" },
  { phase: "Walkdown", id: "grid", label: "Possible grid locations identified, with a photo overlay for the field team" },
  { phase: "Walkdown", id: "steelType", label: "Steel type" },
  { phase: "Walkdown", id: "ageRepairs", label: "Age and known repair details" },
  { phase: "Walkdown", id: "alterations", label: "Upgrades and alterations, including undocumented work, captured in photo or video" },
  { phase: "Walkdown", id: "nonskid", label: "Non-skid type, condition, and problem areas" },
  { phase: "Walkdown", id: "undulation", label: "Surface undulation that could trouble the robots" },
  { phase: "Walkdown", id: "belowDeck", label: "What is below deck, including a visual walkdown if possible" },
  { phase: "Walkdown", id: "interference", label: "Electrical interference, and how much is too much" },
  { phase: "Walkdown", id: "thicknessVariance", label: "Thickness variances and obvious reasons for loss of signal" },
  { phase: "Walkdown", id: "testKit", label: "Deck thickness and coating thickness measured with a test kit" },
  { phase: "Walkdown", id: "labeledPhotos", label: "Labeled photos of areas of interest" },
  { phase: "Walkdown", id: "videoWalk", label: "Video of the full scope area" },
  { phase: "Walkdown", id: "nearbyContractors", label: "Nearby contractors" },
  { phase: "Walkdown", id: "clearance", label: "Obstructions, and who clears the work area" },
  { phase: "Walkdown", id: "electricalAccess", label: "Electrical access, at least 120 V" },
  { phase: "Walkdown", id: "degaussing", label: "Degaussing or other electrical interference" },
  { phase: "Walkdown", id: "specialAuth", label: "Special authorization required to enter the area" },
  { phase: "Walkdown", id: "waterHookup", label: "Water access and hookups" },
  { phase: "Walkdown", id: "waterMitigation", label: "Water mitigation and sump pumps" },
];

export function emptyJobChecklist() {
  return {
    items: Object.fromEntries(JOB_CHECKLIST.map((item) => [item.id, { done: false, comment: "" }])),
    phases: Object.fromEntries([...new Set(JOB_CHECKLIST.map((item) => item.phase))].map((phase) => [phase, ""])),
  };
}

export function normalizeJobChecklist(saved) {
  const base = emptyJobChecklist();
  if (!saved || typeof saved !== "object") return base;

  if (saved.items && typeof saved.items === "object") {
    for (const item of JOB_CHECKLIST) {
      const current = saved.items[item.id];
      if (!current || typeof current !== "object") continue;
      base.items[item.id] = {
        done: Boolean(current.done),
        comment: String(current.comment || ""),
      };
    }
    for (const phase of Object.keys(base.phases)) {
      base.phases[phase] = String(saved.phases?.[phase] || "");
    }
    return base;
  }

  for (const item of JOB_CHECKLIST) {
    if (typeof saved[item.id] === "string") {
      base.items[item.id] = { done: saved[item.id].trim().length > 0, comment: saved[item.id] };
    }
  }
  return base;
}
