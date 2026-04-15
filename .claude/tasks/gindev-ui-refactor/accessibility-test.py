#!/usr/bin/env python3
"""
WCAG 2.1 Accessibility Contrast Checker for GINDEV UI
Tests all color combinations used in the UI against WCAG AA requirements
"""

def contrast_ratio(l1, l2):
    """Calculate WCAG contrast ratio between two luminances"""
    lighter = max(l1, l2)
    darker = min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)

def hex_to_luminance(hex_color):
    """Convert hex color to relative luminance"""
    hex_color = hex_color.lstrip('#')
    r = int(hex_color[0:2], 16) / 255
    g = int(hex_color[2:4], 16) / 255
    b = int(hex_color[4:6], 16) / 255

    def adjust(c):
        if c <= 0.03928:
            return c / 12.92
        return pow((c + 0.055) / 1.055, 2.4)

    r, g, b = adjust(r), adjust(g), adjust(b)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

def test_contrast(name, fg, bg, requirement="normal"):
    """Test a color combination against WCAG requirements"""
    fg_lum = hex_to_luminance(fg)
    bg_lum = hex_to_luminance(bg)
    ratio = contrast_ratio(fg_lum, bg_lum)

    thresholds = {
        "normal": 4.5,  # WCAG AA for normal text
        "large": 3.0,   # WCAG AA for large text (18pt+ or 14pt bold)
        "ui": 3.0,      # WCAG AA for UI components
    }

    threshold = thresholds.get(requirement, 4.5)
    passed = ratio >= threshold

    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"{name}: {ratio:.2f}:1 {status} (need {threshold}:1)")

    return passed, ratio

def main():
    print("=" * 60)
    print("GINDEV UI Accessibility Contrast Test")
    print("=" * 60)
    print()

    results = []

    # Background colors
    bg_dark = "#1a1a2e"
    bg_dark2 = "#16213e"

    print("### TEXT COLORS ###")
    results.append(test_contrast("White text (#fff)", "#ffffff", bg_dark, "normal"))
    results.append(test_contrast("Body text (#e4e4e4)", "#e4e4e4", bg_dark, "normal"))
    results.append(test_contrast("Muted text (#888)", "#888888", bg_dark, "normal"))
    results.append(test_contrast("Light muted (#aaa)", "#aaaaaa", bg_dark, "normal"))
    print()

    print("### BUTTON COLORS ###")
    # Primary button: white text on blue
    results.append(test_contrast("Primary button (#fff on #4a9eff)", "#ffffff", "#4a9eff", "normal"))
    results.append(test_contrast("Primary hover (#fff on #3b8bdb)", "#ffffff", "#3b8bdb", "normal"))

    # Success button: black text on green
    results.append(test_contrast("Success button (#000 on #4ade80)", "#000000", "#4ade80", "normal"))
    results.append(test_contrast("Success hover (#000 on #22c55e)", "#000000", "#22c55e", "normal"))

    # Danger button: white text on red
    results.append(test_contrast("Danger button (#fff on #f87171)", "#ffffff", "#f87171", "normal"))
    results.append(test_contrast("Danger hover (#fff on #ef4444)", "#ffffff", "#ef4444", "normal"))
    print()

    print("### BADGE COLORS (Large Text - 3:1 threshold) ###")
    results.append(test_contrast("Success badge (#4ade80)", "#4ade80", bg_dark, "large"))
    results.append(test_contrast("Info badge (#4a9eff)", "#4a9eff", bg_dark, "large"))
    results.append(test_contrast("Error badge (#f87171)", "#f87171", bg_dark, "large"))
    print()

    print("### NAV LINK COLORS ###")
    results.append(test_contrast("Nav link (#aaa)", "#aaaaaa", bg_dark, "normal"))
    results.append(test_contrast("Nav active (#fff on #4a9eff)", "#ffffff", "#4a9eff", "normal"))
    print()

    print("=" * 60)
    passed_count = sum(1 for r in results if r[0])
    total_count = len(results)
    print(f"SUMMARY: {passed_count}/{total_count} tests passed")

    if passed_count < total_count:
        print()
        print("FAILING TESTS - Recommendations:")
        print("- Darken primary blue from #4a9eff to #3b8bdb")
        print("- Darken danger red from #f87171 to #dc2626")
        print("- Or use black/dark text on light buttons")

    return passed_count == total_count

if __name__ == "__main__":
    main()