# Polar layout

Interactive mark-out sheet for SDA cones, silo sections, pitched roofs, and constant-diameter circles such as vessel headers. It follows the polar procedure in GR-TOKA-006-WI and the SDA cone notes by Jack Meadows.

Coverage is calculated on the **wide** circumference, in feet. The tape spacing is calculated on the **marking** circumference, in inches. The angle is a whole number of degrees that divides 360.

## Run it

```bash
npm install
npm test
npm run dev
```

Open the URL printed by the dev server. Two examples are built in: a cone whose angle walks from 11° down to 10°, and an 8 ft header whose angle walks from 27° down to 24°.

## What it calculates

| Symbol | Meaning | Rule |
| --- | --- | --- |
| Cw | Circumference at the widest diameter | π × wide diameter, in feet |
| W | Payload width | Feet. 2 ft unless you enter a different width |
| N | Runs for full coverage | Cw ÷ W, rounded **up**. An exact whole number stays as it is |
| θ | Angle per run | 360 ÷ N, dropped to a whole degree, then dropped further until 360 ÷ θ is a whole number |
| n | Layout lines | 360 ÷ θ. Spacing uses n, which is often a few lines more than N |
| Cn | Circumference where you mark | π × marking diameter, in inches |
| L | Arc between lines | Cn ÷ n, in inches |

Stations are measured from the 0° line at plant north. Each tape reading is that exact distance rounded to the nearest 1/16 in. A tie rounds away from zero. Adding the rounded spacing over and over is shown because that drift is real; the sheet tells you to mark from zero.

Inside, facing the wall, X increases from right to left. Outside, facing the surface, X increases from left to right. Both directions are counterclockwise when viewed from above. On the scan, the layout line bisects the robot.

A completely flat roof is called out and left uncalculated. This procedure does not cover it.

## Cone example

Wide diameter 19 ft 6 in, marking diameter 12 ft, payload 2 ft:

- Cw = 61.261057 ft
- N = 31 runs
- θ = 10° (11° does not divide 360)
- n = 36 lines
- L = 12.566371 in
- Wide-end spacing = 20.420352 in, so the 24 in payload overlaps by 3.579648 in

`npm test` locks these values and the angle rule for every run count from 1 through 720.
