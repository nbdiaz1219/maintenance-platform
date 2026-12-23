import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../api/client.js";
import FormField from "../components/FormField.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { emptyPrejobQuestionnaire, formatPrejobQuestionnaire } from "../lib/prejobQuestionnaire.js";
import JobChecklistPanel from "./JobChecklistPanel.jsx";

const STORAGE_KEY = "emat.opsLead.prejobQuestionnaire";

function loadForm() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object") return emptyPrejobQuestionnaire();
    return { ...emptyPrejobQuestionnaire(), ...saved };
  } catch {
    return emptyPrejobQuestionnaire();
  }
}

function Section({ title, children }) {
  return (
    <section className="rounded border border-stone-200 bg-white p-5 shadow-[0_2px_2px_0_rgba(0,0,0,0.1)]">
      <h3 className="text-lg font-semibold">{title}</h3>
      <div className="mt-4 grid gap-4">{children}</div>
    </section>
  );
}

function RowList({ rows, onChange, fields, addLabel }) {
  function update(index, name, value) {
    onChange(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, [name]: value } : row)));
  }

  function add() {
    onChange([...rows, Object.fromEntries(fields.map((field) => [field.name, ""]))]);
  }

  function remove(index) {
    const next = rows.filter((_, rowIndex) => rowIndex !== index);
    onChange(next.length ? next : [Object.fromEntries(fields.map((field) => [field.name, ""]))]);
  }

  return (
    <div className="grid gap-3">
      {rows.map((row, index) => (
        <div key={index} className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          {fields.map((field) => (
            <FormField
              key={field.name}
              label={field.label}
              name={`${field.name}-${index}`}
              as={field.as || "input"}
              value={row[field.name] || ""}
              onChange={(event) => update(index, field.name, event.target.value)}
            />
          ))}
          <button
            type="button"
            onClick={() => remove(index)}
            className="rounded border border-[#c9c9c9] bg-white px-3 py-2 text-[13px] text-[#181818] hover:bg-[#f3f3f3]"
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={add}
        className="w-fit rounded border border-[#c9c9c9] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#181818] hover:bg-[#f3f3f3]"
      >
        {addLabel}
      </button>
    </div>
  );
}

export default function OpsLeadJobPage() {
  const [tab, setTab] = useState("prejob");
  const [form, setForm] = useState(loadForm);
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [docUrl, setDocUrl] = useState("");
  const [generateError, setGenerateError] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
  }, [form]);

  function setField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
    setCopied(false);
    setDocUrl("");
    setGenerateError("");
  }

  function field(name) {
    return (event) => setField(name, event.target.value);
  }

  async function copyFormatted() {
    const text = formatPrejobQuestionnaire(form);
    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  async function generateDoc() {
    setGenerating(true);
    setGenerateError("");
    setDocUrl("");
    try {
      const response = await api.post("/api/ops-lead/prejob-document", form);
      setDocUrl(response.data.url);
    } catch (err) {
      setGenerateError(getErrorMessage(err, "Unable to create the Google Doc"));
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div>
      <PageHeader title="Ops Lead Job 1-Stop" />

      <div className="mb-4 flex gap-2 border-b border-[#e5e5e5]" role="tablist" aria-label="Ops Lead Job">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "prejob"}
          onClick={() => setTab("prejob")}
          className={
            tab === "prejob"
              ? "border-b-2 border-[#0176d3] px-3 py-2 text-[13px] font-bold text-[#0176d3]"
              : "border-b-2 border-transparent px-3 py-2 text-[13px] text-[#181818]"
          }
        >
          Prejob Questionnaire
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "checklist"}
          onClick={() => setTab("checklist")}
          className={
            tab === "checklist"
              ? "border-b-2 border-[#0176d3] px-3 py-2 text-[13px] font-bold text-[#0176d3]"
              : "border-b-2 border-transparent px-3 py-2 text-[13px] text-[#181818]"
          }
        >
          Job Checklist
        </button>
      </div>

      {tab === "checklist" ? <JobChecklistPanel /> : null}

      {tab === "prejob" ? (
        <form className="grid gap-4" onSubmit={(event) => event.preventDefault()}>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={generateDoc}
              disabled={generating}
              className="rounded bg-[#0176d3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {generating ? "Creating Google Doc..." : "Generate Google Doc"}
            </button>
            <button
              type="button"
              onClick={copyFormatted}
              className="rounded border border-[#c9c9c9] bg-white px-4 py-2 text-sm font-semibold text-[#181818] hover:bg-[#f3f3f3]"
            >
              Copy formatted document
            </button>
            <button
              type="button"
              onClick={() => {
                setForm(emptyPrejobQuestionnaire());
                setCopied(false);
                setDocUrl("");
                setGenerateError("");
              }}
              className="rounded border border-[#c9c9c9] bg-white px-4 py-2 text-sm font-semibold text-[#181818] hover:bg-[#f3f3f3]"
            >
              Clear blanks
            </button>
            {copied ? <span className="text-sm text-stone-600">Copied in the pre-job layout.</span> : null}
            {docUrl ? (
              <a href={docUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[#0176d3]">
                Open Google Doc
              </a>
            ) : null}
            {generateError ? <span className="text-sm text-rose-700">{generateError}</span> : null}
          </div>

          <Section title="1. Overview">
            <FormField label="Project Name" name="projectName" value={form.projectName} onChange={field("projectName")} />
            <FormField label="Location" name="location" value={form.location} onChange={field("location")} />
            <FormField label="Dates" name="dates" value={form.dates} onChange={field("dates")} />
            <FormField label="Objective" name="objective" as="textarea" value={form.objective} onChange={field("objective")} />
            <FormField label="Job Code" name="jobCode" value={form.jobCode} onChange={field("jobCode")} />
            <FormField label="Inspection Slug" name="inspectionSlug" value={form.inspectionSlug} onChange={field("inspectionSlug")} />
            <FormField label="SOP" name="sop" value={form.sop} onChange={field("sop")} />
            <FormField label="Drive Folder" name="driveFolder" value={form.driveFolder} onChange={field("driveFolder")} />
            <FormField label="ODISHL" name="odishl" value={form.odishl} onChange={field("odishl")} />
          </Section>

          <Section title="2. Attendees">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Ops Lead" name="opsLeadName" value={form.opsLeadName} onChange={field("opsLeadName")} />
              <FormField label="Ops Lead phone" name="opsLeadPhone" value={form.opsLeadPhone} onChange={field("opsLeadPhone")} />
            </div>
            <p className="text-sm font-semibold text-stone-700">Operators</p>
            <RowList
              rows={form.operators}
              onChange={(operators) => setField("operators", operators)}
              addLabel="Add operator"
              fields={[
                { name: "name", label: "Operator" },
                { name: "phone", label: "Phone" },
              ]}
            />
            <p className="text-sm font-semibold text-stone-700">Site contacts</p>
            <RowList
              rows={form.siteContacts}
              onChange={(siteContacts) => setField("siteContacts", siteContacts)}
              addLabel="Add site contact"
              fields={[
                { name: "name", label: "Site contact" },
                { name: "phone", label: "Phone" },
              ]}
            />
          </Section>

          <Section title="3. Timeline">
            <RowList
              rows={form.timeline}
              onChange={(timeline) => setField("timeline", timeline)}
              addLabel="Add timeline row"
              fields={[
                { name: "date", label: "Date" },
                { name: "actions", label: "Actions" },
              ]}
            />
            <FormField label="Green Tagging Dates" name="greenTaggingDates" value={form.greenTaggingDates} onChange={field("greenTaggingDates")} />
            <FormField label="Shipment Date" name="shipmentDate" value={form.shipmentDate} onChange={field("shipmentDate")} />
            <FormField label="Inspection Dates" name="inspectionDates" value={form.inspectionDates} onChange={field("inspectionDates")} />
            <FormField label="FARO Processing Plan" name="faroProcessingPlan" as="textarea" value={form.faroProcessingPlan} onChange={field("faroProcessingPlan")} />
            <FormField label="Post-Inspection Dates" name="postInspectionDates" value={form.postInspectionDates} onChange={field("postInspectionDates")} />
          </Section>

          <Section title="4. Logistics">
            <FormField label="Airport" name="airport" value={form.airport} onChange={field("airport")} />
            <FormField label="Hotel" name="hotel" value={form.hotel} onChange={field("hotel")} />
            <FormField label="Transportation" name="transportation" as="textarea" value={form.transportation} onChange={field("transportation")} />
            <FormField label="Site Location" name="siteLocation" as="textarea" value={form.siteLocation} onChange={field("siteLocation")} />
            <FormField label="Parking" name="parking" value={form.parking} onChange={field("parking")} />
          </Section>

          <Section title="5. Equipment">
            <FormField label="Equipment list (one per line)" name="equipmentList" as="textarea" value={form.equipmentList} onChange={field("equipmentList")} />
            <FormField label="Tire Loadout" name="tireLoadout" value={form.tireLoadout} onChange={field("tireLoadout")} />
            <FormField label="OPS systems on the job (one per line)" name="opsSystems" as="textarea" value={form.opsSystems} onChange={field("opsSystems")} />
            <FormField label="Is OPS field/Acceptance Testing occurring?" name="acceptanceTesting" as="textarea" value={form.acceptanceTesting} onChange={field("acceptanceTesting")} />
            <FormField label="Shipping Details" name="shippingDetails" value={form.shippingDetails} onChange={field("shippingDetails")} />
          </Section>

          <Section title="6. Safety and PPE Requirements">
            <FormField label="PPE Requirements (one per line)" name="ppe" as="textarea" value={form.ppe} onChange={field("ppe")} />
            <FormField label="Safety Protocols (one per line)" name="safetyProtocols" as="textarea" value={form.safetyProtocols} onChange={field("safetyProtocols")} />
          </Section>

          <Section title="7. Communication">
            <FormField label="Slack Channels" name="slackChannels" value={form.slackChannels} onChange={field("slackChannels")} />
            <FormField label="Inspection channel" name="inspectionChannel" value={form.inspectionChannel} onChange={field("inspectionChannel")} />
            <FormField label="Crew channel" name="crewChannel" value={form.crewChannel} onChange={field("crewChannel")} />
            <FormField label="On-call Engineering Support" name="onCallSupport" value={form.onCallSupport} onChange={field("onCallSupport")} />
            <FormField label="Primary contact method" name="contactPrimary" value={form.contactPrimary} onChange={field("contactPrimary")} />
            <FormField label="Secondary contact method" name="contactSecondary" value={form.contactSecondary} onChange={field("contactSecondary")} />
          </Section>

          <Section title="8. Action Items">
            <FormField label="KDT version for the job" name="kdtVersion" value={form.kdtVersion} onChange={field("kdtVersion")} />
            <FormField label="Operator laptops on the correct KDT version" name="laptopKdt" as="textarea" value={form.laptopKdt} onChange={field("laptopKdt")} />
            <FormField label="Gov Cantilever Access" name="cantileverAccess" as="textarea" value={form.cantileverAccess} onChange={field("cantileverAccess")} />
            <FormField label="Dongle IP" name="dongleIp" value={form.dongleIp} onChange={field("dongleIp")} />
            <FormField label="Dongle subnet mask" name="dongleSubnet" value={form.dongleSubnet} onChange={field("dongleSubnet")} />
            <FormField label="During job — OPS" name="duringOps" as="textarea" value={form.duringOps} onChange={field("duringOps")} />
            <FormField label="During job — FARO Processing" name="duringFaro" value={form.duringFaro} onChange={field("duringFaro")} />
            <FormField label="During job — Data Validation" name="duringValidation" value={form.duringValidation} onChange={field("duringValidation")} />
            <FormField label="Post-job — Report Generation" name="reportGeneration" as="textarea" value={form.reportGeneration} onChange={field("reportGeneration")} />
            <FormField label="Post-job — Equipment Turnaround" name="equipmentTurnaround" value={form.equipmentTurnaround} onChange={field("equipmentTurnaround")} />
          </Section>

          <Section title="9. Additional Notes">
            <FormField label="Weather Considerations" name="weather" as="textarea" value={form.weather} onChange={field("weather")} />
            <FormField label="Hospital Information" name="hospital" as="textarea" value={form.hospital} onChange={field("hospital")} />
          </Section>

          <Section title="10. Scan Plan">
            <FormField label="Inspection Area" name="inspectionArea" value={form.inspectionArea} onChange={field("inspectionArea")} />
            <FormField label="Expected Coatings" name="expectedCoatings" as="textarea" value={form.expectedCoatings} onChange={field("expectedCoatings")} />
            <p className="text-sm font-semibold text-stone-700">Systems on the deck</p>
            <RowList
              rows={form.deckAssignments}
              onChange={(deckAssignments) => setField("deckAssignments", deckAssignments)}
              addLabel="Add person"
              fields={[
                { name: "person", label: "Person" },
                { name: "systems", label: "Systems (one per line)", as: "textarea" },
              ]}
            />
            <p className="text-sm font-semibold text-stone-700">Who will be running each system</p>
            <RowList
              rows={form.systemRunners}
              onChange={(systemRunners) => setField("systemRunners", systemRunners)}
              addLabel="Add side"
              fields={[
                { name: "side", label: "Side" },
                { name: "person", label: "Person" },
              ]}
            />
          </Section>

          <Section title="Site questions">
            <FormField label="Location, Pier, Parking?" name="pierParking" as="textarea" value={form.pierParking} onChange={field("pierParking")} />
            <FormField label="Work days/hours?" name="workDaysHours" value={form.workDaysHours} onChange={field("workDaysHours")} />
            <FormField label="Scope" name="scope" value={form.scope} onChange={field("scope")} />
            <FormField label="Security POC? Ship access?" name="securityPoc" as="textarea" value={form.securityPoc} onChange={field("securityPoc")} />
            <FormField label="Who needs daily/progress updates?" name="progressUpdates" value={form.progressUpdates} onChange={field("progressUpdates")} />
            <FormField label="Coating type? Underlayment?" name="coatingUnderlayment" as="textarea" value={form.coatingUnderlayment} onChange={field("coatingUnderlayment")} />
            <FormField label="Nominal thickness" name="nominalThickness" value={form.nominalThickness} onChange={field("nominalThickness")} />
            <FormField label="Drawings? DFS paperwork? General Arrangement Drawings?" name="drawings" as="textarea" value={form.drawings} onChange={field("drawings")} />
            <FormField label="Any nearby work? Any obstructions?" name="nearbyWork" as="textarea" value={form.nearbyWork} onChange={field("nearbyWork")} />
            <FormField label="Photos of the area?" name="areaPhotos" value={form.areaPhotos} onChange={field("areaPhotos")} />
            <FormField label="Equipment Storage on deck?" name="equipmentStorage" as="textarea" value={form.equipmentStorage} onChange={field("equipmentStorage")} />
            <FormField label="Power access?" name="powerAccess" value={form.powerAccess} onChange={field("powerAccess")} />
            <FormField label="Other notes" name="otherNotes" as="textarea" value={form.otherNotes} onChange={field("otherNotes")} />
          </Section>
        </form>
      ) : null}
    </div>
  );
}
