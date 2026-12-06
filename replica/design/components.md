# ToolsKit components

Source: the component table in `replica/recon.md` plus the screenshots in
`replica/screens/`. Values come from `tokens.json` through Tailwind classes
(`bg-surface`, `text-muted`, `rounded-lg`), never raw hex. The code lives in
`src/components/ui/` and every component is shown on `/design`.

What changed from the original on purpose:
- **No hard offset "brutalist" shadow or thick black outline** on primary buttons
  and the hero card. That look is Jellykit's signature. Ours: a flat accent fill
  and a soft `raised` shadow.
- **Accent is a placeholder teal** (`#0e6b5c`). Their brand blue is recorded as a role only.
  `/replica-brand` sets the final value.
- **New category colours**, open fonts (Inter, JetBrains Mono), Lucide icons
  (ISC licence), and every label and empty state written fresh.

Focus rule for everything interactive: `focus-visible` shows a 2px `focus`
ring with a 2px offset in the background colour. No focus style shows on mouse click.
Motion uses `motion.fast` for hover and colour, `motion.base` for overlays, and
`prefers-reduced-motion: reduce` turns transitions off.

---

```
Button
  variants  primary (bg accent, text on-accent), secondary (bg surface, 1px border-strong, text text),
            ghost (transparent, text secondary, hover surface-2), danger (bg danger, text white-equivalent on-accent)
  sizes     sm 32px (px-3, text-sm/600), md 40px (px-4, text-sm/600), lg 48px (px-5, text-base/600)
  states    default, hover (accent-hover / surface-2), active (translateY 1px), focus-visible ring,
            disabled (opacity .5, no pointer), loading (spinner left of label, aria-busy, label kept)
  tokens    radius md, shadow raised on primary only
  a11y      real <button type="button"> unless it submits. Loading keeps the label for screen readers.
            Icon-only uses IconButton.
  used on   S02 S06a S06b S10 S11 S15
```

```
IconButton
  variants  ghost, secondary
  sizes     sm 32, md 40 (square)
  states    as Button
  a11y      aria-label is required (enforced by the TypeScript props)
  used on   S01 (menu, theme), S06a queue (remove, move up/down)
```

```
LinkButton
  Button styles on a Next <Link>. Used for "Browse all tools", "All PDF tools" and the 404 links.
```

```
Chip (Continue in)
  variants  link chip (outlined, text-sm/500, trailing arrow icon), filter chip (toggle, aria-pressed)
  sizes     28px
  states    default, hover (border-strong), focus-visible, pressed (accent-soft bg, accent text)
  a11y      a link when it navigates and a button when it toggles. The arrow icon is aria-hidden.
  used on   S06a S06b (Continue in row), S04 (category filter)
```

```
Kbd
  shows a key: ⌘K / Ctrl K (picked by platform after mount), Esc, Enter
  tokens    bg surface-2, border, radius sm, font mono xs
  a11y      <kbd>
  used on   S01 search box, S03 footer
```

```
Badge
  variants  neutral (surface-2 / text-muted), success (success-soft / success),
            accent (accent-soft / accent), danger (danger-soft / danger), count (plain muted number)
  size      22px, text-xs/600, radius pill
  used on   S01 privacy badge "On-device · nothing uploaded" (success), sidebar counts (count),
            S06b status (success / danger)
```

```
Input / Textarea / Select
  sizes     md 40px. Textarea starts at 8 rows. CodeTextarea uses the mono font, wrap off, tab-size 2.
  states    default (1px border-input), hover (border-strong), focus-visible (ring + border accent),
            invalid (border danger, aria-invalid, message below in danger with an icon),
            disabled, read-only (surface-2 bg, used for output panes)
  a11y      always a <label>, visually hidden if the design hides it. Errors are linked with aria-describedby.
  used on   S03 (search input), S06b (panes, operation select), S11 (form)
```

```
Slider (range with value)
  native <input type=range> styled with accent-color, an output with the value, and min/max hints
  states    default, focus-visible, disabled
  a11y      label + <output for>. Arrow keys and PageUp/PageDown work natively.
  used on   S06a image compressor (quality), resizer
```

```
Card
  variants  plain (surface, 1px border, radius lg), interactive (hover border-strong + shadow card, whole card is the link),
            sunken (surface-2, no border)
  used on   everywhere
```

```
DropZone
  variants  universal (home: lists accepted types in mono, offers Choose, Paste and Search),
            single (one file), multi (several files, "add more")
  states    idle (2px dashed border-strong, radius lg), drag-over (dashed accent, accent-soft bg, text "Drop to open"),
            rejected (dashed danger, danger-soft, "That file type isn't supported here" + list),
            disabled (while a job runs)
  content   upload icon (accent), title, accepted-types line, primary "Choose file(s)",
            secondary "Use a sample", privacy note (success) "Runs on your device · 0 bytes sent"
  a11y      the visible Choose button opens a hidden <input type=file>, so the whole zone works
            by keyboard without drag. Drop results are announced in a polite live region
            ("3 files added").
  used on   S02 S06a
```

```
FileRow (queue item)
  content   file-type icon, name (truncates in the middle), size, page count / dimensions when known,
            status, actions
  states    ready, working (progress bar + percent), done (success icon), error (danger icon + message + "Remove")
  actions   move up, move down, remove (IconButtons). Drag handle on pointer devices.
  a11y      <li> in an <ol>, because order matters for merge. Moving announces "file.pdf moved to position 2".
  used on   S06a
```

```
ProgressBar
  determinate (value 0..1), indeterminate (striped animation, static if reduced motion)
  a11y      role=progressbar, aria-valuenow / min / max, aria-label
  used on   S06a FileRow, tool loading
```

```
Spinner
  16 / 20px, currentColor, aria-hidden (the parent carries aria-busy or text)
```

```
ToolCard
  content   tool name (text-base/600), one-line description (text-sm, muted, clamped to 2 lines),
            optional category dot, optional favorite star
  variants  default (launchpad / hub), compact (related tools, recents)
  states    default, hover (border-strong + shadow card), focus-visible (ring on the card), favorited (filled star)
  a11y      one link per card. The name is the link text and the description is aria-describedby.
  used on   S02 S04 S05 S07 S08 S09 S15
```

```
CategoryCard
  content   4px top bar in the cat-* colour, name, tool count, description
  states    as ToolCard
  used on   S02
```

```
CategoryDot
  8px rounded square in a cat-* colour, aria-hidden (the name is always next to it)
  used on   S01 sidebar, ToolCard, CategoryCard
```

```
NavItem (sidebar)
  variants  link, category (dot + name + count)
  states    default (text secondary), hover (surface-2), active (nav-active-bg pill, on-nav-active text,
            aria-current="page"), focus-visible
  size      40px, radius md
  used on   S01
```

```
Breadcrumb
  links separated by "/" (aria-hidden), last item aria-current="page", text-sm, muted then text
  <nav aria-label="Breadcrumb"><ol>
  used on   S01 top bar
```

```
SaveToggle (favorite)
  secondary Button with a star icon: "Save" / "Saved" (filled star, accent)
  a11y      aria-pressed, label changes with state, toast "Added to favorites"
  used on   S06 header
```

```
SearchTrigger
  variants  field (sidebar: looks like an input showing "Search tools…" and Kbd), button (top bar, icon + "Search")
  a11y      a button that opens CommandPalette, not a real input
  used on   S01 S02
```

```
CommandPalette (Dialog)
  Radix Dialog: overlay (text 40% alpha), panel (surface, radius xl, shadow pop, max-w 640, top 12vh)
  content   search input, results list (ToolCard compact rows with a category dot), footer hints (↑↓ Enter Esc)
  states    empty query (featured + recents), results, no results ("No tool matches 'x'. Ask for it" -> /contact),
            keyboard-highlighted row (surface-2)
  a11y      combobox pattern: input role=combobox, aria-controls the listbox, aria-activedescendant.
            Focus is trapped, Esc closes and focus returns to the trigger.
  used on   S03
```

```
Dialog (confirm)
  Radix Dialog, max-w 420. Title, body, actions (secondary Cancel, primary/danger Confirm).
  a11y      role=alertdialog for destructive actions. Initial focus on Cancel.
  used on   S10 (Clear local data)
```

```
Toast
  variants  success, error, info
  placement bottom-center on mobile, bottom-right from lg. Auto-dismiss after 4s unless hovered or focused.
  a11y      role=status (polite). Errors use role=alert. There is a dismiss button.
  used on   copy, download, favorite, clear data
```

```
StatusBar
  one line under the panes: icon + message + metrics ("Valid JSON · 620 B · 14 lines")
  variants  neutral (surface-2), success, error ("Line 4, column 12: unexpected comma")
  a11y      aria-live=polite, debounced so it doesn't chatter while typing
  used on   S06b
```

```
Accordion (FAQ)
  native <details>/<summary>, chevron rotates, one or more open
  a11y      works with no JS
  used on   S05 S07
```

```
InfoCard
  left 4px accent bar, surface bg, body text + meta line (muted xs)
  used on   S07 tool summary
```

```
EmptyState
  icon (muted, 24px), title (text-base/600), one line of help, optional action
  copy      Favorites: "Nothing saved yet" / "Tap Save on any tool to keep it here."
            Recents: "No tools opened yet" / "Tools you open show up here, on this device only."
  used on   S08 S09 S03 (no results) S15
```

```
SettingsRow
  label (text-base/600), description (text-sm muted), control on the right (stacks below on mobile)
  used on   S10
```

```
SpecTable
  two columns, row headers <th scope=row>, zebra surface-2. Scrolls horizontally on mobile.
  used on   S07
```

```
Layout parts (built in /replica-build, specced here)
  Sidebar     248px, surface bg, border-right. Logo, SearchTrigger, nav, categories, footer links. Scrolls on its own.
  TopBar      56px, bg, border-bottom. Breadcrumb, privacy Badge, language, Search, theme IconButton.
  MobileMenu  under lg: a TopBar "Menu" button opens the Sidebar in a Radix Dialog drawer from the left.
  Footer      4 link columns stacking to 1, text-sm.
  Content     max-w 1040, padding 28px (16px on mobile).
```
