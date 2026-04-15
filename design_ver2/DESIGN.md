```markdown
# Design System Specification: Cyber-Industrial Mainframe

## 1. Overview & Creative North Star

### The Creative North Star: "The Sovereign Terminal"
This design system is a deliberate departure from the soft, rounded abstractions of modern SaaS. It is an homage to the era of absolute machine control—the 1980s mainframe—reimagined for high-performance proxy management. The "Sovereign Terminal" philosophy rejects the hidden "magic" of modern UI in favor of raw data visibility, structural rigidity, and industrial intentionality. 

To achieve a "high-end editorial" feel rather than a cheap retro-cliché, we utilize **intentional asymmetry** within a strict mathematical grid. Large-scale display typography should feel like a system printout header, while telemetry data is treated with the precision of a Swiss architectural drawing. Every pixel must feel earned.

---

## 2. Colors

The palette is a focused, high-contrast monochrome set designed to minimize ocular fatigue while maximizing status visibility.

- **Primary (`#ffffff`):** Reserved for active state text and high-priority borders.
- **Surface & Background (`#131313`):** The "Deep Void." All interfaces originate from this absolute base.
- **The "High-Contrast structural" Rule:** Unlike modern systems that use soft shadows, this system uses the `outline` (`#919191`) and `outline_variant` (`#474747`) tokens to create physical containment.
- **Surface Hierarchy & Nesting:**
    - Use `surface_container_lowest` (`#0e0e0e`) for the most "embedded" data fields.
    - Use `surface_bright` (`#393939`) only for active-state backgrounds or momentary highlights.
- **The "Glass & Texture" Rule:** To provide a premium finish, apply a 2% opacity "Digital Grain" noise overlay across the entire UI. Floating command pallets should use `surface_container_high` with a 90% opacity and a `12px` backdrop blur to suggest a high-end cathode-ray tube (CRT) glass screen.

---

## 3. Typography

The typography scale is built on **Space Grotesk**, a monospaced-adjacent typeface that balances 80s technicality with modern readability.

- **Display (LG/MD):** Used for brand identifiers (e.g., **GINDEV**) and primary system status. Should be tracked out (letter-spacing: 0.1em) to mimic terminal headers.
- **Headline & Title:** Used for module names (e.g., "RESOURCE MATRIX"). These are the anchors of the grid.
- **Body & Labels:** All technical data—IP addresses, latency metrics, and logs—must use `body-sm` or `label-sm`. This creates the "dense telemetry" look essential to the brand’s identity.

*Editorial Note: Use all-caps for labels and headers to reinforce the authoritative, industrial nature of the system.*

---

## 4. Elevation & Depth

In this system, depth is not achieved through light and shadow, but through **Structural Layering and Tonal Stepping.**

- **The Layering Principle:** 
    - Level 0: `background` (#131313) - The primary canvas.
    - Level 1: `surface_container` (#1f1f1f) - Secondary information modules.
    - Level 2: `surface_container_highest` (#353535) - Active focus or modal overlays.
- **The Industrial Border:** Use the `outline_variant` (`#474747`) for all standard dividers. For secondary "ghost" containers, use the `outline` token at 20% opacity. 
- **The "Hard Edge" Rule:** Roundedness is strictly `0px` across the entire system. Any curve is a failure of the aesthetic. 
- **Telemetry Glow:** For critical status updates, use a "Glow" effect by applying a very small (2px-4px) blur of the `primary` or `error` color behind the text, simulating the phosphor bleed of an old monitor.

---

## 5. Components

### Buttons
- **Primary:** Solid `primary` (#ffffff) background with `on_primary` (#1a1c1c) text. Sharp 0px corners.
- **Secondary:** Transparent background, `primary` border (1px), `primary` text.
- **Tertiary:** Underlined text using `title-sm` typography, no background.

### Telemetry & Data Viz
- **Status Grids:** Use a matrix of 12x12px squares. `surface_container_highest` for inactive, `primary` for active, and `error` for failure states.
- **Line Graphs:** 1px stroke using `primary`. No fill under the line. The grid behind the graph should use `outline_variant` at 30% opacity.

### Input Fields
- **Default State:** A simple bottom-border (1px) using `outline`. 
- **Focus State:** Full container stroke (1px) using `primary` with a blinking underscore cursor (`_`) instead of a standard bar.

### Cards & Lists
- **The "Header-Bar" Card:** Cards must have a 24px top header area defined by `surface_container_high`. The title of the card should be left-aligned in `label-md`. 
- **Forbid Dividers in Lists:** Use `surface_container_low` and `surface_container_lowest` in an alternating "zebra-stripe" pattern to separate long rows of proxy data.

---

## 6. Do’s and Don’ts

### Do:
- **Use Vertical Text:** Rotate labels 90 degrees for Y-axis data viz to maximize the "technical manual" feel.
- **Embrace Density:** High-end mainframe interfaces are information-dense. Do not be afraid of a crowded UI, provided it is perfectly aligned to the 8px grid.
- **Use Mono-spacing for Numbers:** Ensure all numerical data uses tabular lining so that decimals align vertically in lists.

### Don't:
- **No Border Radius:** Never use rounded corners. Everything is a hard edge.
- **No Soft Shadows:** Avoid traditional drop shadows. Use 1px offsets or color shifts to show elevation.
- **No Illustrations:** Use ASCII-style characters or geometric icons only. Photography or soft vector illustrations will break the industrial immersion.
- **No Smooth Transitions:** UI states should be "instant" or use a "terminal flicker" effect. Avoid 300ms ease-in-out animations. Use 50ms steps.

---

## 7. Signature Brand Component: The "Status Ribbon"
Every page must feature a persistent 20px ribbon at the very top and bottom of the viewport. These ribbons should contain live telemetry: system time, active proxy count, and bandwidth throughput in a single line of `label-sm` text. This anchors the experience in a "constant monitoring" state.```