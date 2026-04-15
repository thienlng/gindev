# GINDEV UI Style Guide

Modern dark theme design inspired by Linear, Vercel, and Raycast.

## Colors

### Backgrounds
```css
--bg-primary: #0a0a0b;      /* Body background */
--bg-secondary: #111113;    /* Cards, elevated surfaces */
--bg-tertiary: #18181b;     /* Inputs, hover states */
--bg-hover: rgba(255,255,255,0.05); /* Hover overlay */
```

### Borders
```css
--border-subtle: rgba(255,255,255,0.08);
--border-default: rgba(255,255,255,0.12);
--border-focus: #6366f1;    /* Focus ring */
```

### Text
```css
--text-primary: #e4e4e7;    /* Headings, primary text */
--text-secondary: #a1a1aa;  /* Secondary text, descriptions */
--text-muted: #71717a;      /* Labels, hints */
--text-inverse: #0a0a0b;    /* Text on accent backgrounds */
```

### Accent Colors
```css
--accent-primary: #6366f1;  /* Indigo - primary actions */
--accent-secondary: #3b82f6; /* Blue - secondary actions */
--accent-success: #22c55e;  /* Green - success states */
--accent-warning: #f59e0b;  /* Amber - warnings */
--accent-error: #ef4444;    /* Red - errors */
```

### Gradients
```css
/* Body background gradient */
background: radial-gradient(ellipse at top, #18181b 0%, #0a0a0b 50%);
```

## Typography

### Font Stack
```css
font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
```

### Scale
| Name | Size | Weight | Use |
|------|------|--------|-----|
| Display | 32px | 700 | Page titles |
| Heading | 20px | 600 | Card titles, section headers |
| Body | 14px | 400 | Regular text |
| Small | 12px | 500 | Labels, badges, metadata |
| Tiny | 11px | 500 | Badges, timestamps |

### Line Heights
```css
--lh-tight: 1.2;   /* Headings */
--lh-normal: 1.5;  /* Body text */
--lh-relaxed: 1.75; /* Long descriptions */
```

## Spacing

### Scale (8px base)
```css
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 20px;
--space-6: 24px;
--space-7: 32px;
--space-8: 40px;
```

### Usage
- Component padding: 16px (space-4)
- Card padding: 24px (space-6)
- Section gaps: 32px (space-7)
- Page margins: 20px

## Components

### Cards
```css
.card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  padding: 24px;
}
```

### Buttons
```css
/* Primary */
.btn-primary {
  background: var(--accent-primary);
  color: white;
  border-radius: 8px;
  padding: 10px 20px;
  font-weight: 500;
  transition: all 150ms ease;
}
.btn-primary:hover {
  background: #4f46e5;
  box-shadow: 0 0 20px rgba(99, 102, 241, 0.3);
}

/* Secondary */
.btn-secondary {
  background: var(--bg-tertiary);
  color: var(--text-primary);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 10px 20px;
}
.btn-secondary:hover {
  background: var(--bg-hover);
  border-color: var(--border-default);
}

/* Ghost */
.btn-ghost {
  background: transparent;
  color: var(--text-secondary);
  border-radius: 8px;
  padding: 8px 16px;
}
.btn-ghost:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}
```

### Inputs
```css
.input {
  background: var(--bg-tertiary);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 10px 14px;
  color: var(--text-primary);
  transition: all 150ms ease;
}
.input:focus {
  outline: none;
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}
```

### Badges
```css
.badge {
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 500;
}
.badge-success { background: rgba(34, 197, 94, 0.15); color: #22c55e; }
.badge-error { background: rgba(239, 68, 68, 0.15); color: #ef4444; }
.badge-info { background: rgba(99, 102, 241, 0.15); color: #6366f1; }
```

### Tables
```css
th {
  background: var(--bg-tertiary);
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-subtle);
}
td {
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-subtle);
}
tr:hover td {
  background: var(--bg-hover);
}
```

## Effects

### Transitions
```css
transition: all 150ms ease;  /* Default */
transition: all 200ms ease;  /* Buttons, interactive */
transition: opacity 300ms ease; /* Modals, overlays */
```

### Shadows
```css
/* Subtle lift */
box-shadow: 0 4px 12px rgba(0,0,0,0.1);

/* Focus glow */
box-shadow: 0 0 20px rgba(99, 102, 241, 0.2);

/* Dropdown/modal */
box-shadow: 0 8px 32px rgba(0,0,0,0.3);
```

### Glass Effect (optional)
```css
background: rgba(255,255,255,0.03);
backdrop-filter: blur(8px);
```

## Navigation

### Tabs
```css
.nav-link {
  padding: 10px 20px;
  color: var(--text-secondary);
  border-radius: 8px;
  transition: all 150ms ease;
}
.nav-link:hover {
  color: var(--text-primary);
  background: var(--bg-hover);
}
.nav-link.active {
  color: white;
  background: var(--accent-primary);
}
```

## Icons

Use emoji for simplicity, or consider:
- Heroicons (https://heroicons.com)
- Lucide (https://lucide.dev)

## Responsive

```css
/* Mobile */
@media (max-width: 640px) {
  .container { padding: 16px; }
  .stats-grid { grid-template-columns: 1fr; }
}

/* Tablet */
@media (max-width: 900px) {
  .code-container { grid-template-columns: 1fr; }
}
```

## Implementation Notes

1. Keep CSS inline in HTML templates (no external files)
2. Use consistent naming: `.card`, `.btn-primary`, `.badge-success`
3. Avoid deep nesting, prefer flat selectors
4. Use `gap` for flex/grid spacing instead of margins
5. Add `cursor: pointer` to interactive elements