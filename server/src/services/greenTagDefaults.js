/** Standard greentagging process cases (Case A–W). */
const GREEN_TAG_CASE_LETTERS = ["A", "B", "C", "D", "W"];

/** Default process cases seeded when an assignment is created without explicit cases. */
const CASE_A_DIRECTIONS = [
  "Step 1",
  "Attention: Go to Salesforce and search the case that you are greentagging. Check for any FCO work orders.",
  "Visual check: Look for any damage to the Pelican case. Check the clips, wheels, handles, and foam.",
  "",
  "Step 2",
  "Visual check: Look for a TSA lock. Ensure proper operation and that the red pin is still depressed. This would have needed to be removed prior to green tagging. If the code is unknown, ask OPS leadership.",
  "",
  "Step 3",
  "Open: Open the Pelican case, ensuring all latches function properly in the process.",
  "Visual check: Check all case foam and ensure no damage preventing safe, proper stowing of equipment.",
  "Visual check: Look for the NAVIC/Backpack assembly.",
  "Visual check: Look for the tether.",
  "",
  "Step 4",
  "Remove: Remove the tether from the A case.",
  "Visual check: Look for a jumper cable and ensure it is attached to the tether.",
  "Visual check: Look for a spare jumper cable.",
  "",
  "Step 5",
  "Remove: Remove the NAVIC/Backpack and LiDAR assembly from the A case, keeping the LiDAR protective foam on, and place it upside down.",
  "Clean: Blow and wipe off any magnetic particulate from the NAVIC wheels.",
  "Attention: Wear safety glasses when blowing or wiping off the wheels.",
  "Visual check: Check that the drive module cables are not damaged and do not have debris in them. These can be best viewed while the NAVIC is upside down.",
  "",
  "Step 6",
  "Ensure: The wheels are tightly secured to the NAVIC.",
  "Ensure: The NAVIC to backpack bracket mount is tightly secured.",
  "",
  "Step 7",
  "Visual check: Check that the drive module cables are not damaged and do not have debris in them. These can be best viewed while the NAVIC is upside down.",
  "",
  "Step 8",
  "Place: Place the NAVIC upright on a flat surface.",
  "Remove: Remove the LiDAR unit protective foam.",
  "",
  "Step 9",
  "Visual check: Check the probe cable and actuator connections on the side of the backpack. Make sure no debris is inside, and there is no damage.",
  "Clean: Blow off any dust or debris in the connections.",
  "",
  "Step 10",
  "Rotate: Rotate the NAVIC/Backpack to the other side.",
  "Check: Check the idle encoder. Ensure it spins freely and maintains proper spring activation.",
  "",
  "Step 11",
  "Visual check: Check the connection plate for any damage.",
  "Visual check: Check that no LEDs are cracked or damaged (Status, Fault, COM).",
  "Ensure: The Xbox controller cable cap is present and functional.",
  "Check: The tether cap is present and functional.",
  "Remove: Remove the tether and Xbox controller port caps.",
  "Clean: Blow off any dust or debris in the connections.",
  "Ensure: The backpack power button mechanically functions properly.",
  "Visual check: Check that the jumper cable connection is free of debris and not damaged.",
  "Visual check: Look for the tether cable strain relief clamp.",
  "Ensure: All fastening hardware for the handle is present, not loose, and properly tightened.",
  "",
  "Step 12",
  "Ensure: The mounts are not damaged.",
  "Clean: Blow off any dust or debris on the clamping mechanisms.",
  "Ensure: The thumb brakes on the left and right side are functioning properly.",
  "Ensure: The orange lever is able to loosen, tighten, and clamp properly.",
  "Ensure: All fastening hardware for the mounts is present and properly secured and tightened.",
  "",
  "Step 13",
  "Visual check: Check the tether protective sleeve for any damage.",
  "Clean: Wipe down the tether sleeve.",
  "",
  "Step 14",
  "Visual check: Check for any damage to the tether connections on both ends of the tether. Ensure that none of the pins or connections are damaged.",
  "Clean: Clean each fiber line using a fiber cleaning pen or tool.",
  "Test: Test the fiber connections using a fiber testing laser. Ensure both ends light and the fiber lines shine.",
  "Check: Check that the threads on the mounting fastener and the NAVIC mount secure to each other properly.",
  "Visual check: Check that both fiber line caps are present.",
  "",
  "Step 15",
  "Check: Check that the threads on the mounting fastener and the NAVIC mount secure to each other properly.",
  "Ensure: The lever friction brake is working properly.",
  "",
  "Step 16",
  "Clean: Blow off any dust and debris from the exterior of the case.",
  "Clean: Wipe down the exterior of the case.",
  "",
  "Step 17",
  "Clean: Clean any dirt and debris from the A-case after the NAVIC and tether have been removed.",
  "Clean: Blow off any remaining dust and debris from the interior of the case.",
  "Close out: Lock the case when complete.",
].join("\n");

const DEFAULT_GREEN_TAG_CASES = GREEN_TAG_CASE_LETTERS.map((letter, index) => ({
  title: `Case ${letter}`,
  sortOrder: index,
  directions:
    letter === "A"
      ? CASE_A_DIRECTIONS
      : `Directions for greentagging Case ${letter}.\n\n1. Confirm this is the correct case type for the work.\n2. Follow local Case ${letter} procedure.\n3. Capture photos / evidence as required.\n4. Mark this case complete when finished.`,
}));

/** Default overall checklist items seeded with new assignments. */
const DEFAULT_GREEN_TAG_CHECKLIST = [
  { label: "Confirm asset identity (name / serial)", sortOrder: 0 },
  { label: "Gather greentags, markers, and required PPE", sortOrder: 1 },
  { label: "Complete required cases (A, B, C, D, and/or W)", sortOrder: 2 },
  { label: "Photograph or document completed tags", sortOrder: 3 },
  { label: "Notify ops lead / release asset to operations", sortOrder: 4 },
];

function applyStatusCompletedAt(existingStatus, nextStatus, existingCompletedAt) {
  if (nextStatus === "COMPLETED" && existingStatus !== "COMPLETED") {
    return new Date();
  }
  if (nextStatus && nextStatus !== "COMPLETED") {
    return null;
  }
  return existingCompletedAt === undefined ? undefined : existingCompletedAt;
}

function missingStandardCases(existingCases = []) {
  const titles = new Set(existingCases.map((item) => String(item.title || "").trim().toUpperCase()));
  return DEFAULT_GREEN_TAG_CASES.filter((item) => !titles.has(item.title.toUpperCase()));
}

function isCaseATitle(title) {
  return /^case\s*a\b/i.test(String(title || "").trim());
}

/** One checklist row per Case A check. Labels match the client guide. */
function caseAChecklistItems() {
  const items = [];
  let step = null;
  let sortOrder = 100;
  for (const raw of CASE_A_DIRECTIONS.split("\n")) {
    const line = raw.trim();
    const stepMatch = line.match(/^Step (\d+)$/);
    if (stepMatch) {
      step = stepMatch[1];
      continue;
    }
    if (!line || !step) continue;
    items.push({ label: `Step ${step} · ${line}`, sortOrder });
    sortOrder += 1;
  }
  return items;
}

function checklistForCases(cases) {
  const items = DEFAULT_GREEN_TAG_CHECKLIST.map((item) => ({
    label: item.label,
    sortOrder: item.sortOrder,
  }));
  if ((cases || []).some((item) => isCaseATitle(item.title))) {
    items.push(...caseAChecklistItems());
  }
  return items;
}

module.exports = {
  GREEN_TAG_CASE_LETTERS,
  DEFAULT_GREEN_TAG_CASES,
  DEFAULT_GREEN_TAG_CHECKLIST,
  applyStatusCompletedAt,
  missingStandardCases,
  isCaseATitle,
  caseAChecklistItems,
  checklistForCases,
};
