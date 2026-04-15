---
name: UI Style Guide
description: Comprehensive design system for GINDEV dark theme UI
type: reference
---

# GINDEV UI Style Guide

A modern dark theme design system inspired by Linear, Vercel, and Raycast.

## 1. Color Palette

### Primary Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--color-primary` | `#5E6AD2` | Primary actions, links, focus states |
| `--color-primary-hover` | `#6E7AE2` | Primary button hover |
| `--color-primary-subtle` | `rgba(94, 106, 210, 0.15)` | Primary background subtle |
| `--color-primary-border` | `rgba(94, 106, 210, 0.3)` | Primary border |

### Secondary/Accent Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--color-success` | `#4ADE80` | Success states, active indicators |
| `--color-success-subtle` | `rgba(74, 222, 128, 0.15)` | Success backgrounds |
| `--color-warning` | `#FBBF24` | Warning states |
| `--color-warning-subtle` | `rgba(251, 191, 36, 0.15)` | Warning backgrounds |
| `--color-error` | `#F87171` | Error states, destructive actions |
| `--color-error-subtle` | `rgba(248, 113, 113, 0.15)` | Error backgrounds |
| `--color-error-hover` | `#EF4444` | Error button hover |

### Background Colors (Layered System)

| Token | Value | Usage |
|-------|-------|-------|
| `--bg-base` | `#0D0D12` | Page background (deepest layer) |
| `--bg-elevated` | `#141419` | Card backgrounds, elevated surfaces |
| `--bg-surface` | `#1A1A21` | Table rows, nested containers |
| `--bg-surface-hover` | `#1F1F26` | Hover state for surface elements |
| `--bg-muted` | `rgba(255, 255, 255, 0.03)` | Subtle backgrounds, dividers |
| `--bg-muted-hover` | `rgba(255, 255, 255, 0.05)` | Hover for muted elements |

### Text Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--text-primary` | `#F5F5F5` | Primary text, headings |
| `--text-secondary` | `#A1A1AA` | Secondary text, descriptions |
| `--text-muted` | `#71717A` | Muted text, placeholders, hints |
| `--text-disabled` | `#52525B` | Disabled text |
| `--text-link` | `#5E6AD2` | Links |
| `--text-link-hover` | `#6E7AE2` | Link hover |

### Border Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--border-default` | `rgba(255, 255, 255, 0.08)` | Default borders |
| `--border-subtle` | `rgba(255, 255, 255, 0.05)` | Subtle borders, separators |
| `--border-strong` | `rgba(255, 255, 255, 0.12)` | Strong borders, focus rings |
| `--border-focus` | `#5E6AD2` | Focus ring color |

---

## 2. Typography

### Font Family

```css
--font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
--font-mono: 'SF Mono', 'Fira Code', Monaco, 'Courier New', monospace;
```

**Recommendation:** Add Inter font for a more polished look. Inter is used by Linear and Vercel.

### Font Sizes

| Token | Value | Usage |
|-------|-------|-------|
| `--text-xs` | `11px` | Badges, tiny labels, timestamps |
| `--text-sm` | `13px` | Small text, table cells, form labels |
| `--text-base` | `14px` | Body text, inputs, buttons |
| `--text-md` | `16px` | Emphasized body text |
| `--text-lg` | `18px` | Card titles, section headers |
| `--text-xl` | `20px` | Page titles |
| `--text-2xl` | `24px` | Large headings |
| `--text-3xl` | `32px` | Hero text, large stats |

### Font Weights

| Token | Value | Usage |
|-------|-------|-------|
| `--weight-normal` | `400` | Body text |
| `--weight-medium` | `500` | Labels, buttons, nav links |
| `--weight-semibold` | `600` | Card titles, table headers |
| `--weight-bold` | `700` | Stats values, emphasized headings |

### Line Heights

| Token | Value |
|-------|-------|
| `--leading-tight` | `1.25` |
| `--leading-normal` | `1.5` |
| `--leading-relaxed` | `1.625` |

---

## 3. Spacing System

Based on a 4px base unit (Linear/Vercel style).

| Token | Value | Usage |
|-------|-------|-------|
| `--space-0` | `0` | No spacing |
| `--space-1` | `4px` | Tight gaps, inline spacing |
| `--space-2` | `8px` | Small gaps, icon spacing |
| `--space-3` | `12px` | Button padding, small margins |
| `--space-4` | `16px` | Standard padding, card gaps |
| `--space-5` | `20px` | Medium padding |
| `--space-6` | `24px` | Card padding, section margins |
| `--space-8` | `32px` | Large gaps, section separators |
| `--space-10` | `40px` | Extra large spacing |
| `--space-12` | `48px` | Hero spacing |
| `--space-16` | `64px` | Page sections |

### Container Widths

| Token | Value | Usage |
|-------|-------|-------|
| `--container-sm` | `640px` | Narrow content |
| `--container-md` | `900px` | Standard pages |
| `--container-lg` | `1200px` | Wide content, dashboard |
| `--container-xl` | `1400px` | Extra wide, audit logs |

---

## 4. Component Specifications

### Cards

```css
.card {
  background: var(--bg-elevated);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  border: 1px solid var(--border-default);
  /* Optional subtle glow for important cards */
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.02);
}

.card-title {
  font-size: var(--text-lg);
  font-weight: var(--weight-semibold);
  color: var(--text-primary);
  margin-bottom: var(--space-4);
  display: flex;
  align-items: center;
  gap: var(--space-2);
}
```

### Buttons

**Primary Button:**
```css
.btn-primary {
  padding: var(--space-3) var(--space-5);
  background: var(--color-primary);
  color: #fff;
  border-radius: var(--radius-md);
  font-size: var(--text-base);
  font-weight: var(--weight-medium);
  border: none;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-primary:hover {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
}
```

**Secondary/Ghost Button:**
```css
.btn-ghost {
  padding: var(--space-3) var(--space-5);
  background: var(--bg-muted);
  color: var(--text-secondary);
  border-radius: var(--radius-md);
  font-size: var(--text-base);
  font-weight: var(--weight-medium);
  border: 1px solid var(--border-default);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-ghost:hover {
  background: var(--bg-muted-hover);
  color: var(--text-primary);
  border-color: var(--border-strong);
}
```

**Danger Button:**
```css
.btn-danger {
  padding: var(--space-3) var(--space-5);
  background: var(--color-error-subtle);
  color: var(--color-error);
  border-radius: var(--radius-md);
  font-size: var(--text-base);
  font-weight: var(--weight-medium);
  border: 1px solid rgba(248, 113, 113, 0.2);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-danger:hover {
  background: var(--color-error);
  color: #fff;
}
```

**Button Sizes:**
```css
.btn-sm { padding: 6px 12px; font-size: 12px; border-radius: 6px; }
.btn-md { padding: 10px 20px; font-size: 14px; border-radius: 8px; }
.btn-lg { padding: 14px 28px; font-size: 16px; border-radius: 10px; }
```

### Form Inputs

```css
.form-label {
  display: block;
  margin-bottom: var(--space-2);
  font-weight: var(--weight-medium);
  color: var(--text-secondary);
  font-size: var(--text-sm);
}

.form-input {
  width: 100%;
  padding: var(--space-3) var(--space-4);
  background: var(--bg-surface);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  color: var(--text-primary);
  font-size: var(--text-base);
  font-family: var(--font-sans);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.form-input:hover {
  border-color: var(--border-strong);
}

.form-input:focus {
  outline: none;
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px rgba(94, 106, 210, 0.15);
}

.form-input::placeholder {
  color: var(--text-muted);
}

/* Disabled state */
.form-input:disabled {
  background: var(--bg-muted);
  color: var(--text-disabled);
  cursor: not-allowed;
}
```

### Tables

```css
.table-container {
  overflow-x: auto;
  border-radius: var(--radius-md);
}

table {
  width: 100%;
  border-collapse: collapse;
}

thead {
  background: var(--bg-muted);
}

th {
  padding: var(--space-3) var(--space-4);
  text-align: left;
  font-weight: var(--weight-semibold);
  font-size: var(--text-xs);
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  border-bottom: 1px solid var(--border-default);
}

td {
  padding: var(--space-3) var(--space-4);
  font-size: var(--text-sm);
  color: var(--text-primary);
  border-bottom: 1px solid var(--border-subtle);
}

tbody tr:hover {
  background: var(--bg-surface-hover);
}

/* Last row no border */
tbody tr:last-child td {
  border-bottom: none;
}
```

### Badges

```css
.badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: 20px;
  font-size: var(--text-xs);
  font-weight: var(--weight-medium);
  gap: 4px;
}

.badge-success {
  background: var(--color-success-subtle);
  color: var(--color-success);
}

.badge-info {
  background: var(--color-primary-subtle);
  color: var(--color-primary);
}

.badge-error {
  background: var(--color-error-subtle);
  color: var(--color-error);
}

.badge-warning {
  background: var(--color-warning-subtle);
  color: var(--color-warning);
}
```

### Navigation

```css
.nav {
  display: flex;
  gap: var(--space-2);
  padding: var(--space-4) var(--space-5);
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-default);
  margin-bottom: var(--space-4);
}

.nav-link {
  padding: var(--space-3) var(--space-5);
  background: transparent;
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  text-decoration: none;
  font-weight: var(--weight-medium);
  font-size: var(--text-base);
  transition: all 0.15s ease;
}

.nav-link:hover {
  background: var(--bg-muted-hover);
  color: var(--text-primary);
}

.nav-link.active {
  background: var(--color-primary-subtle);
  color: var(--color-primary);
}
```

### Modal

```css
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: var(--space-4);
}

.modal {
  background: var(--bg-elevated);
  border-radius: var(--radius-xl);
  padding: var(--space-6);
  max-width: 500px;
  width: 100%;
  border: 1px solid var(--border-default);
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.4);
}

.modal-title {
  font-size: var(--text-lg);
  font-weight: var(--weight-semibold);
  margin-bottom: var(--space-4);
  color: var(--text-primary);
}

.modal-close {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-muted);
  border-radius: var(--radius-md);
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.15s ease;
}

.modal-close:hover {
  background: var(--bg-muted-hover);
  color: var(--text-primary);
}
```

### Toast Notifications

```css
.toast {
  position: fixed;
  bottom: var(--space-5);
  right: var(--space-5);
  padding: var(--space-3) var(--space-5);
  background: var(--bg-elevated);
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  font-size: var(--text-sm);
  color: var(--text-primary);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
  animation: toast-slide-in 0.3s ease;
}

.toast-success { border-color: var(--color-success); }
.toast-error { border-color: var(--color-error); }

@keyframes toast-slide-in {
  from { transform: translateY(20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
```

---

## 5. Visual Effects

### Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `--radius-sm` | `4px` | Small elements, inline badges |
| `--radius-md` | `8px` | Buttons, inputs, nav links |
| `--radius-lg` | `12px` | Cards, modals |
| `--radius-xl` | `16px` | Large modals, hero sections |
| `--radius-full` | `9999px` | Pills, circular avatars |

### Shadows

```css
/* Subtle elevation */
--shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.1);

/* Card shadow */
--shadow-md: 0 4px 12px rgba(0, 0, 0, 0.15);

/* Elevated elements */
--shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.2);

/* Modals */
--shadow-xl: 0 16px 48px rgba(0, 0, 0, 0.4);

/* Glow effects for focus */
--shadow-focus: 0 0 0 3px rgba(94, 106, 210, 0.15);

/* Primary glow (for special elements) */
--shadow-glow: 0 0 20px rgba(94, 106, 210, 0.25);
```

### Gradients

**Background Gradient (Page):**
```css
background: radial-gradient(ellipse at top, #141419 0%, #0D0D12 100%);
```

**Card Gradient (Optional, for emphasis):**
```css
background: linear-gradient(135deg, var(--bg-elevated) 0%, var(--bg-surface) 100%);
```

**Stat Card Gradient:**
```css
background: linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%);
```

### Transitions

```css
/* Fast interactions */
--transition-fast: 0.1s ease;

/* Standard transitions */
--transition-base: 0.15s ease;

/* Smooth animations */
--transition-smooth: 0.2s ease;

/* Slow animations (modals, etc) */
--transition-slow: 0.3s ease;
```

### Animations

**Fade In:**
```css
@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
```

**Slide Up (for modals/toasts):**
```css
@keyframes slide-up {
  from { transform: translateY(10px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
```

**Scale In (for modals):**
```css
@keyframes scale-in {
  from { transform: scale(0.95); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
```

---

## 6. Icon Guidelines

- Use emoji icons for simplicity (current approach) OR
- Consider switching to Lucide icons for a more professional look
- Icon size: 16px for inline, 20px for buttons, 24px for card titles
- Icon color: inherit from parent text color

---

## 7. Implementation Notes

### CSS Variable Block (Add to each page)

```css
:root {
  /* Colors */
  --color-primary: #5E6AD2;
  --color-primary-hover: #6E7AE2;
  --color-primary-subtle: rgba(94, 106, 210, 0.15);
  --color-success: #4ADE80;
  --color-success-subtle: rgba(74, 222, 128, 0.15);
  --color-error: #F87171;
  --color-error-subtle: rgba(248, 113, 113, 0.15);
  --color-warning: #FBBF24;
  
  /* Backgrounds */
  --bg-base: #0D0D12;
  --bg-elevated: #141419;
  --bg-surface: #1A1A21;
  --bg-surface-hover: #1F1F26;
  --bg-muted: rgba(255, 255, 255, 0.03);
  --bg-muted-hover: rgba(255, 255, 255, 0.05);
  
  /* Text */
  --text-primary: #F5F5F5;
  --text-secondary: #A1A1AA;
  --text-muted: #71717A;
  
  /* Borders */
  --border-default: rgba(255, 255, 255, 0.08);
  --border-subtle: rgba(255, 255, 255, 0.05);
  --border-strong: rgba(255, 255, 255, 0.12);
  
  /* Radius */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  
  /* Spacing */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  
  /* Typography */
  --text-xs: 11px;
  --text-sm: 13px;
  --text-base: 14px;
  --text-lg: 18px;
  --weight-normal: 400;
  --weight-medium: 500;
  --weight-semibold: 600;
  
  /* Transitions */
  --transition-base: 0.15s ease;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: radial-gradient(ellipse at top, var(--bg-elevated) 0%, var(--bg-base) 100%);
  color: var(--text-primary);
  min-height: 100vh;
  line-height: 1.5;
}
```

### Key Changes from Current Design

1. **Primary color changed:** `#4a9eff` → `#5E6AD2` (Linear-style purple/blue)
2. **Background refined:** Remove gradient texture, use clean layered system
3. **Border consistency:** Use consistent opacity values
4. **Typography:** Add Inter font recommendation, standardize sizes
5. **Spacing:** Use 4px-based system for consistency
6. **Buttons:** Add subtle hover transforms, better ghost button styling
7. **Modals:** Add backdrop blur, better shadows
8. **Focus states:** Add proper focus rings with glow effect