---
name: qa-test-checklist
description: QA test checklist for UI refactoring validation
type: project
---

# QA Test Checklist for GINDEV UI Refactoring

## Test Scope
- Dashboard (/)
- Providers (/providers)
- Test API (/test)
- Audit (/audit)

## 1. Visual Consistency Tests

### Colors
- [ ] Primary blue (#4a9eff) used consistently for active states
- [ ] Success green (#4ade80) for positive actions/status
- [ ] Danger red (#f87171) for destructive actions/errors
- [ ] Background gradient matches across pages
- [ ] Card backgrounds use same rgba values
- [ ] Text colors consistent (#fff for headings, #e4e4e4 body, #888 muted)

### Typography
- [ ] Same font-family stack on all pages
- [ ] Heading sizes consistent (card-title: 18px/600)
- [ ] Body text size consistent (14px)
- [ ] Code/mono font consistent

### Spacing
- [ ] Container padding matches (20px)
- [ ] Card padding matches (24px)
- [ ] Nav padding matches (16px 20px)
- [ ] Form gap spacing matches (16px)
- [ ] Button padding consistent

### Components
- [ ] Navigation identical across all pages
- [ ] Card styling identical
- [ ] Button shapes/sizes identical
- [ ] Form inputs identical styling
- [ ] Table styling identical
- [ ] Badge styling identical

## 2. Responsive Design Tests

### Viewport Sizes
- [ ] Desktop (1920px)
- [ ] Desktop small (1366px)
- [ ] Tablet (768px) - stats-grid wraps to 2 columns
- [ ] Mobile (480px) - nav wraps properly
- [ ] Mobile small (320px) - no horizontal overflow

### Layout Checks
- [ ] No horizontal scroll at any viewport
- [ ] Stats grid collapses properly
- [ ] Nav wraps without breaking
- [ ] Tables scroll horizontally on mobile
- [ ] Forms stack vertically on mobile
- [ ] Modals fit viewport on mobile

## 3. Accessibility Tests

### Color Contrast (WCAG 2.1 AA)
- [ ] Headings vs background: minimum 4.5:1 ratio
- [ ] Body text vs background: minimum 4.5:1 ratio
- [ ] Muted text (#888) vs dark bg: verify ratio
- [ ] Primary buttons: text vs bg contrast
- [ ] Success badges: text vs bg contrast
- [ ] Links: distinguishable from surrounding text

### Interactive Elements
- [ ] All buttons have visible focus states
- [ ] Form inputs have visible focus states
- [ ] Nav links have visible focus states
- [ ] Touch targets minimum 44x44px
- [ ] No keyboard traps

### Semantic HTML
- [ ] Proper heading hierarchy (h1, h2, etc)
- [ ] Nav uses semantic nav element
- [ ] Tables have proper th/td structure
- [ ] Forms have labels associated with inputs
- [ ] Buttons use button element (not divs)

## 4. Functional Correctness Tests

### Navigation
- [ ] All nav links navigate to correct pages
- [ ] Active state shows correctly on each page
- [ ] Hover effects work on nav items

### Dashboard
- [ ] Status bar shows correct port/active profile
- [ ] Stats cards display metrics
- [ ] Chart renders without errors
- [ ] Recent requests table populates
- [ ] Auto-refresh works (30s interval)

### Providers
- [ ] Provider list displays all profiles
- [ ] Add provider modal opens
- [ ] Add provider form submits correctly
- [ ] Edit provider modal opens with correct data
- [ ] Edit saves changes
- [ ] Delete confirmation modal shows
- [ ] Activate button switches active provider
- [ ] Toast notifications appear after actions

### Test API
- [ ] Saved configs buttons load preset values
- [ ] Form inputs accept values
- [ ] Tool addition/removal works
- [ ] Send request button triggers API call
- [ ] Response displays in formatted view
- [ ] Response tabs switch correctly
- [ ] Copy as cURL generates valid command
- [ ] Stats row shows latency/tokens after request

### Audit
- [ ] Audit entries display correctly
- [ ] Entry click opens detail modal
- [ ] Modal shows request/response JSON
- [ ] Clear all button works with confirmation
- [ ] Modal close on X click
- [ ] Modal close on outside click

## 5. Performance Tests

### Loading
- [ ] Initial page load < 2s
- [ ] No layout shifts during load
- [ ] Scripts load without blocking

### Interactions
- [ ] Button hover transitions smooth (0.2s)
- [ ] Modal opens smoothly
- [ ] No flicker on state changes
- [ ] Table scroll smooth
- [ ] Response area scroll smooth

### Memory/CPU
- [ ] No memory leaks (test with repeated actions)
- [ ] Canvas chart redraws efficiently
- [ ] No excessive DOM updates

## Test Tools
- Browser DevTools (Inspector, Console, Network)
- Browser responsive design mode
- Color contrast checker (WebAIM or similar)
- Lighthouse accessibility audit
- Manual keyboard navigation testing

## Report Format
For each finding, document:
1. Issue description
2. Severity (Critical/High/Medium/Low)
3. Location (page, element)
4. Screenshot if applicable
5. Recommended fix