/** Nomuda Case A work instructions. Steps arrive one at a time; append, do not invent. */

export const CASE_A_STEPS = [
  {
    n: 1,
    image: "/greentag/case-a-step-1-pelican.png",
    alt: "Closed Pelican case",
    checks: [
      {
        kind: "Attention",
        text: "Go to Salesforce and search the case that you are greentagging. Check for any FCO work orders.",
      },
      {
        kind: "Visual check",
        text: "Look for any damage to the Pelican case. Check the clips, wheels, handles, and foam.",
      },
    ],
  },
  {
    n: 2,
    image: "/greentag/case-a-step-2-tsa-lock.png",
    alt: "TSA lock with cable",
    checks: [
      {
        kind: "Visual check",
        text: "Look for a TSA lock. Ensure proper operation and that the red pin is still depressed. This would have needed to be removed prior to green tagging. If the code is unknown, ask OPS leadership.",
      },
    ],
  },
  {
    n: 3,
    image: "/greentag/case-a-step-3-open-case.png",
    alt: "Open Pelican case with NAVIC and tether in the foam",
    checks: [
      {
        kind: "Open",
        text: "Open the Pelican case, ensuring all latches function properly in the process.",
      },
      {
        kind: "Visual check",
        text: "Check all case foam and ensure no damage preventing safe, proper stowing of equipment.",
      },
      { kind: "Visual check", text: "Look for the NAVIC/Backpack assembly." },
      { kind: "Visual check", text: "Look for the tether." },
    ],
  },
  {
    n: 4,
    image: "/greentag/case-a-step-4-tether.png",
    alt: "Tether connector and jumper cable",
    checks: [
      { kind: "Remove", text: "Remove the tether from the A case." },
      {
        kind: "Visual check",
        text: "Look for a jumper cable and ensure it is attached to the tether.",
      },
      { kind: "Visual check", text: "Look for a spare jumper cable." },
    ],
  },
  {
    n: 5,
    image: "/greentag/case-a-step-5-navic.png",
    alt: "NAVIC and LiDAR assembly placed upside down on foam",
    checks: [
      {
        kind: "Remove",
        text: "Remove the NAVIC/Backpack and LiDAR assembly from the A case, keeping the LiDAR protective foam on, and place it upside down.",
      },
      {
        kind: "Clean",
        text: "Blow and wipe off any magnetic particulate from the NAVIC wheels.",
      },
      {
        kind: "Attention",
        text: "Wear safety glasses when blowing or wiping off the wheels.",
      },
      {
        kind: "Visual check",
        text: "Check that the drive module cables are not damaged and do not have debris in them. These can be best viewed while the NAVIC is upside down.",
      },
    ],
  },
  {
    n: 6,
    image: "/greentag/case-a-step-6-wheels.png",
    alt: "NAVIC wheels and backpack bracket bolts",
    checks: [
      { kind: "Ensure", text: "The wheels are tightly secured to the NAVIC." },
      { kind: "Ensure", text: "The NAVIC to backpack bracket mount is tightly secured." },
    ],
  },
  {
    n: 7,
    image: "/greentag/case-a-step-7-cables.png",
    alt: "Drive module cables on the upside-down NAVIC",
    checks: [
      {
        kind: "Visual check",
        text: "Check that the drive module cables are not damaged and do not have debris in them. These can be best viewed while the NAVIC is upside down.",
      },
    ],
  },
  {
    n: 8,
    image: "/greentag/case-a-step-8-upright.png",
    alt: "NAVIC upright beside the removed LiDAR foam",
    checks: [
      { kind: "Place", text: "Place the NAVIC upright on a flat surface." },
      { kind: "Remove", text: "Remove the LiDAR unit protective foam." },
    ],
  },
  {
    n: 9,
    image: "/greentag/case-a-step-9-ports.png",
    alt: "Probe cable and actuator ports on the side of the backpack",
    checks: [
      {
        kind: "Visual check",
        text: "Check the probe cable and actuator connections on the side of the backpack. Make sure no debris is inside, and there is no damage.",
      },
      { kind: "Clean", text: "Blow off any dust or debris in the connections." },
    ],
  },
  {
    n: 10,
    image: "/greentag/case-a-step-10-encoder.png",
    alt: "Idle encoder between the NAVIC wheels",
    checks: [
      { kind: "Rotate", text: "Rotate the NAVIC/Backpack to the other side." },
      {
        kind: "Check",
        text: "Check the idle encoder. Ensure it spins freely and maintains proper spring activation.",
      },
    ],
  },
  {
    n: 11,
    image: "/greentag/case-a-step-11-plate.png",
    alt: "NAVIC connection plate, ports, and handle hardware",
    checks: [
      { kind: "Visual check", text: "Check the connection plate for any damage." },
      { kind: "Visual check", text: "Check that no LEDs are cracked or damaged (Status, Fault, COM)." },
      { kind: "Ensure", text: "The Xbox controller cable cap is present and functional." },
      { kind: "Check", text: "The tether cap is present and functional." },
      { kind: "Remove", text: "Remove the tether and Xbox controller port caps." },
      { kind: "Clean", text: "Blow off any dust or debris in the connections." },
      { kind: "Ensure", text: "The backpack power button mechanically functions properly." },
      { kind: "Visual check", text: "Check that the jumper cable connection is free of debris and not damaged." },
      { kind: "Visual check", text: "Look for the tether cable strain relief clamp." },
      {
        kind: "Ensure",
        text: "All fastening hardware for the handle is present, not loose, and properly tightened.",
      },
    ],
  },
  {
    n: 12,
    image: "/greentag/case-a-step-12-mounts.png",
    alt: "NAVIC mounts, orange clamp lever, and thumb brakes",
    checks: [
      { kind: "Ensure", text: "The mounts are not damaged." },
      { kind: "Clean", text: "Blow off any dust or debris on the clamping mechanisms." },
      { kind: "Ensure", text: "The thumb brakes on the left and right side are functioning properly." },
      { kind: "Ensure", text: "The orange lever is able to loosen, tighten, and clamp properly." },
      {
        kind: "Ensure",
        text: "All fastening hardware for the mounts is present and properly secured and tightened.",
      },
    ],
  },
  {
    n: 13,
    image: "/greentag/case-a-step-13-sleeve.png",
    alt: "Coiled tether in its protective sleeve",
    checks: [
      { kind: "Visual check", text: "Check the tether protective sleeve for any damage." },
      { kind: "Clean", text: "Wipe down the tether sleeve." },
    ],
  },
  {
    n: 14,
    image: "/greentag/case-a-step-14-fiber.png",
    alt: "Tether connector block and fiber lines",
    checks: [
      {
        kind: "Visual check",
        text: "Check for any damage to the tether connections on both ends of the tether. Ensure that none of the pins or connections are damaged.",
      },
      { kind: "Clean", text: "Clean each fiber line using a fiber cleaning pen or tool." },
      {
        kind: "Test",
        text: "Test the fiber connections using a fiber testing laser. Ensure both ends light and the fiber lines shine.",
      },
      {
        kind: "Check",
        text: "Check that the threads on the mounting fastener and the NAVIC mount secure to each other properly.",
      },
      { kind: "Visual check", text: "Check that both fiber line caps are present." },
    ],
  },
  {
    n: 15,
    image: "/greentag/case-a-step-15-fastener.png",
    alt: "Tether mounting fastener and lever friction brake on the NAVIC",
    checks: [
      {
        kind: "Check",
        text: "Check that the threads on the mounting fastener and the NAVIC mount secure to each other properly.",
      },
      { kind: "Ensure", text: "The lever friction brake is working properly." },
    ],
  },
  {
    n: 16,
    image: "/greentag/case-a-step-16-exterior.png",
    alt: "Closed Pelican case exterior",
    checks: [
      { kind: "Clean", text: "Blow off any dust and debris from the exterior of the case." },
      { kind: "Clean", text: "Wipe down the exterior of the case." },
    ],
  },
  {
    n: 17,
    image: "/greentag/case-a-step-17-close.png",
    alt: "Empty open A-case ready to close",
    checks: [
      {
        kind: "Clean",
        text: "Clean any dirt and debris from the A-case after the NAVIC and tether have been removed.",
      },
      { kind: "Clean", text: "Blow off any remaining dust and debris from the interior of the case." },
      { kind: "Close out", text: "Lock the case when complete." },
    ],
  },
];

export function caseACheckLabel(step, check) {
  return `Step ${step.n} · ${check.kind}: ${check.text}`;
}

export function isCaseA(title) {
  return /^case\s*a\b/i.test(String(title || "").trim());
}

export function caseADirectionsText() {
  return CASE_A_STEPS.map((step) => {
    const lines = step.checks.map((check) => `${check.kind}: ${check.text}`);
    return `Step ${step.n}\n${lines.join("\n")}`;
  }).join("\n\n");
}
