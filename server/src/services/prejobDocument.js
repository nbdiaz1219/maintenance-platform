function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function text(value) {
  return esc(String(value ?? "").trim());
}

function lines(value) {
  return String(value ?? "")
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function item(label, value) {
  return `<li><b>${esc(label)}:</b> ${text(value)}</li>`;
}

function bulletList(value) {
  const items = lines(value);
  if (!items.length) return "<ul><li></li></ul>";
  return `<ul>${items.map((entry) => `<li>${esc(entry)}</li>`).join("")}</ul>`;
}

function block(value) {
  const body = text(value).replace(/\n/g, "<br>");
  return `<p>${body}</p>`;
}

function people(rows, role) {
  const filled = (rows || []).filter((row) => row?.name || row?.phone);
  if (!filled.length) return `<li><b>${esc(role)}:</b></li>`;
  return filled
    .map((row) => {
      const detail = [row.name, row.phone].map((part) => String(part || "").trim()).filter(Boolean).join(" - ");
      return `<li><b>${esc(role)}:</b> ${esc(detail)}</li>`;
    })
    .join("");
}

function contactItems(rows) {
  const filled = (rows || []).filter((row) => row?.name || row?.phone);
  if (!filled.length) return "<li></li>";
  return filled
    .map((row) => {
      const detail = [row.name, row.phone].map((part) => String(part || "").trim()).filter(Boolean).join(" - ");
      return `<li>${esc(detail)}</li>`;
    })
    .join("");
}

function question(label, value) {
  return `<h2>${esc(label)}</h2>${block(value)}`;
}

function buildPrejobHtml(form = {}) {
  const projectName = String(form.projectName || "").trim() || "Project";
  const title = `${projectName} Pre-Job Internal Document`;
  const timeline = (form.timeline || []).filter((row) => row?.date || row?.actions);
  const timelineRows = (timeline.length ? timeline : [{ date: "", actions: "" }])
    .map((row) => `<tr><td>${text(row.date)}</td><td>${text(row.actions)}</td></tr>`)
    .join("");
  const deck = (form.deckAssignments || []).filter((row) => row?.person || row?.systems);
  const deckHtml = (deck.length ? deck : [{ person: "", systems: "" }])
    .map((row) => `<li><b>${text(row.person)}:</b>${bulletList(row.systems)}</li>`)
    .join("");
  const runners = (form.systemRunners || []).filter((row) => row?.side || row?.person);
  const runnerHtml = (runners.length ? runners : [{ side: "", person: "" }])
    .map((row) => `<li>${text(row.side)} - ${text(row.person)}</li>`)
    .join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${esc(title)}</title></head>
<body>
<h1>${esc(title)}</h1>
<h2>1. Overview</h2>
<ul>
${item("Project Name", form.projectName)}
${item("Location", form.location)}
${item("Dates", form.dates)}
${item("Objective", form.objective)}
${item("Job Code", form.jobCode)}
${item("Inspection Slug", form.inspectionSlug)}
${item("SOP", form.sop)}
${item("Drive Folder", form.driveFolder)}
${item("ODISHL", form.odishl)}
</ul>
<h2>2. Attendees</h2>
<p><b>Team Members:</b></p>
<ul>
<li><b>Ops Lead:</b> ${esc([form.opsLeadName, form.opsLeadPhone].map((part) => String(part || "").trim()).filter(Boolean).join(" - "))}</li>
${people(form.operators, "Operator")}
</ul>
<p><b>Site Contacts:</b></p>
<ul>${contactItems(form.siteContacts)}</ul>
<h2>3. Timeline</h2>
<p><b>Detailed job timeline</b></p>
<table>
<tr><td><b>Date</b></td><td><b>Actions</b></td></tr>
${timelineRows}
</table>
<p><b>Preparation Dates:</b></p>
<ul>
${item("Green Tagging Dates", form.greenTaggingDates)}
${item("Shipment Date", form.shipmentDate)}
</ul>
<ul>
${item("Inspection Dates", form.inspectionDates)}
</ul>
<p><b>FARO Processing Plan:</b></p>
${block(form.faroProcessingPlan)}
<p><b>Post-Inspection Dates:</b></p>
${block(form.postInspectionDates)}
<h2>4. Logistics</h2>
<p><b>Travel Information:</b></p>
<ul>
${item("Airport", form.airport)}
${item("Hotel", form.hotel)}
${item("Transportation", form.transportation)}
</ul>
<ul>
${item("Site Location", form.siteLocation)}
${item("Parking", form.parking)}
</ul>
<h2>5. Equipment</h2>
<p><b>List of Equipment:</b></p>
${bulletList(form.equipmentList)}
<ul>
${item("Tire Loadout", form.tireLoadout)}
</ul>
<p><b>Which OPS systems will be on the job</b></p>
${bulletList(form.opsSystems)}
<p><b>Is OPS field/Acceptance Testing occurring?</b></p>
${block(form.acceptanceTesting)}
<ul>${item("Shipping Details", form.shippingDetails)}</ul>
<h2>6. Safety and PPE Requirements</h2>
<p><b>PPE Requirements:</b></p>
${bulletList(form.ppe)}
<p><b>Safety Protocols:</b></p>
${bulletList(form.safetyProtocols)}
<h2>7. Communication</h2>
<p><b>Slack Channels:</b></p>
${block(form.slackChannels)}
<ul>
${item("Inspection channel", form.inspectionChannel)}
${item("Crew channel", form.crewChannel)}
</ul>
<ul>${item("On-call Engineering Support", form.onCallSupport)}</ul>
<p><b>Contact Methods:</b></p>
<ul>
${item("Primary", form.contactPrimary)}
${item("Secondary", form.contactSecondary)}
</ul>
<h2>8. Action Items</h2>
<p><b>Pre-Job:</b></p>
<ul>
<li><b>Establish KDT version for job</b>
<ul>
<li><b>Pre-job greentagging</b>
<ul><li><b>Version for the job:</b> ${text(form.kdtVersion)}</li></ul>
</li>
<li><b>Ensure EACH operator laptop has the correct KDT version</b>
${block(form.laptopKdt)}
</li>
</ul>
</li>
<li><b>Verify Gov Cantilever Access</b>${block(form.cantileverAccess)}</li>
<li><b>Confirm each operators dongle is configured</b>
<ul>
<li>IP = ${text(form.dongleIp)}</li>
<li>Subnet mask = ${text(form.dongleSubnet)}</li>
</ul>
</li>
</ul>
<p><b>During Job:</b></p>
<ul>
${item("OPS", form.duringOps)}
${item("FARO Processing", form.duringFaro)}
<li><b>Data Validation During Job:</b>${block(form.duringValidation)}</li>
</ul>
<p><b>Post-Job:</b></p>
<ul>
${item("Report Generation", form.reportGeneration)}
${item("Equipment Turnaround", form.equipmentTurnaround)}
</ul>
<h2>9. Additional Notes</h2>
<ul>
${item("Weather Considerations", form.weather)}
${item("Hospital Information", form.hospital)}
</ul>
<h2>10. Scan Plan</h2>
<ul>
${item("Inspection Area", form.inspectionArea)}
${item("Expected Coatings", form.expectedCoatings)}
</ul>
<p><b>What systems will be located where on the deck?</b></p>
<ul>${deckHtml}</ul>
<p><b>Who will be running each system?</b></p>
<ul>${runnerHtml}</ul>
<h2>Equipment List</h2>
${bulletList(form.equipmentList)}
${question("Location, Pier, Parking?", form.pierParking)}
${question("Work days/hours?", form.workDaysHours)}
${question("Scope", form.scope)}
${question("Security POC? Ship access?", form.securityPoc)}
${question("Who needs daily/progress updates?", form.progressUpdates)}
${question("Coating type? Underlayment?", form.coatingUnderlayment)}
${question("Nominal thickness", form.nominalThickness)}
${question("Drawings? DFS paperwork? General Arrangement Drawings?", form.drawings)}
${question("Any nearby work? Any obstructions?", form.nearbyWork)}
${question("Photos of the area?", form.areaPhotos)}
${question("Equipment Storage on deck?", form.equipmentStorage)}
${question("Power access?", form.powerAccess)}
${block(form.otherNotes)}
</body>
</html>`;
}

function prejobTitle(form = {}) {
  const projectName = String(form.projectName || "").trim() || "Project";
  return `${projectName} Pre-Job Internal Document`;
}

module.exports = { buildPrejobHtml, prejobTitle };
