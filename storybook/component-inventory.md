# Reusable Component Inventory

This is the curated list of UI building blocks that should be preferred before creating new components.

## Foundations

| Purpose | Component or file | Use it for |
| --- | --- | --- |
| Semantic colors and theme variables | `src/app/globals.css` | All colors, surfaces, radii, theme tokens |
| Tailwind token mapping | `tailwind.config.ts` | Color names, radius mapping, typography tokens |

## UI primitives

| Purpose | Path | Notes |
| --- | --- | --- |
| Buttons | `src/components/ui/button.tsx` | Use variants and sizes before introducing new button classes |
| Cards | `src/components/ui/card.tsx` | Base for most surfaced containers |
| Badges | `src/components/ui/badge.tsx` | Generic categorical or supporting labels. Use `size="xs"` (16px, 10px text) only in dense contexts such as table cells or timeline labels; never override badge height/padding/text size at the call site |
| Tabs | `src/components/ui/tabs.tsx` | Base primitive for detail and tool tabs |
| Tables | `src/components/ui/table.tsx` | Canonical data table styling |
| Form primitives | `src/components/ui/input.tsx`, `src/components/ui/textarea.tsx`, `src/components/ui/select.tsx`, `src/components/ui/checkbox.tsx`, `src/components/ui/switch.tsx`, `src/components/ui/form.tsx` | Start here for all form controls |
| Overlays | `src/components/ui/dialog.tsx`, `src/components/ui/alert-dialog.tsx`, `src/components/ui/drawer.tsx`, `src/components/ui/sheet.tsx`, `src/components/ui/popover.tsx`, `src/components/ui/dropdown-menu.tsx`, `src/components/ui/tooltip.tsx` | Use these instead of custom overlay wrappers |
| Alerts | `src/components/ui/alert.tsx` | Inline warnings, errors, and guidance |
| Scrolling content | `src/components/ui/scroll-area.tsx` | PEM, JSON, long side panels |
| Breadcrumbs | `src/components/ui/breadcrumb.tsx`, `src/components/ui/breadcrumbs.tsx` | Navigation trails |

## Shared layout and page chrome

| Purpose | Path | Use instead of |
| --- | --- | --- |
| Page scaffold with breadcrumb | `src/components/shared/BreadcrumbPage.tsx` | Ad hoc breadcrumb wrappers; wrap every page (including loading/error states) so the breadcrumb bar is always at the top |
| Detail hero | `src/components/shared/DetailHero.tsx` | Hand-built detail headers. `DetailHero` (title + status badges, copyable ID row with meta badges, actions, optional borderless tinted `icon`/custom `leading`), `DetailHeroStat` cells for the divided summary strip, `DetailHeroActionsMenu` for the outline "Actions" dropdown |
| Certificate hero stats | `src/components/shared/CertificateHeroStats.tsx` | `IssuerStat` (DN chips + View CA link) and `ValidityStat` (progress, remaining days, issued/expires) for certificate and CA heroes |
| Main area plus side panel | `src/components/shared/SplitPanelLayout.tsx` | Hand-rolled desktop/sidebar/mobile drawer layouts |
| Resizable side sheet | `src/components/shared/ResizableSheetContent.tsx` | Plain `SheetContent` for left/right drawers. Drop-in replacement inside `<Sheet>` that adds a draggable, keyboard-operable (←/→, Shift for larger steps, Home/End) edge handle. Props: `storageKey` (required, unique per drawer: the resized width is saved in `localStorage` as `resizable-sheet:<storageKey>`), `minWidth?` (default 320px), `maxWidth?` (default 90% of the viewport). The width is always clamped to the viewport minus an 80px gutter, including on window resize. Below the `sm` breakpoint (640px) the handle is hidden and the caller's width classes apply (e.g. full width on phones); the stored width returns on wider viewports. Set the default width with `data-[side=right]:` / `data-[side=left]:` width classes (or `style.width`); avoid `!important` width classes, which override the dragged width |
| Detail info rows | `src/components/shared/DetailInfoRows.tsx` | Repeating label/value row groups inside detail cards |
| Section header | `src/components/shared/FormComponents.tsx` | One-off icon/title/description headers |
| Switch row field | `src/components/shared/FormComponents.tsx` | Locally styled switch rows |
| Step indicator | `src/components/shared/Stepper.tsx` | Rebuilding multi-step flow indicators |

## Shared data and status display

| Purpose | Path | Use instead of |
| --- | --- | --- |
| API status badge | `src/components/shared/ApiStatusBadge.tsx` | Custom active/revoked/expired pills |
| Crypto engine renderer | `src/components/shared/CryptoEngineViewer.tsx` | Manually pairing engine icons and names |
| Identifier display | `src/components/shared/IdentifierDisplay.tsx` | Repeating copyable or mode-aware ID rendering |
| Date formatting | `src/components/shared/DateDisplay.tsx` | Rewriting relative/absolute date display logic |
| Device icon | `src/components/shared/DeviceIcon.tsx` | Hand-rolled tinted device icon tiles. `DeviceIcon` renders a Lucide icon by name with `iconColor`/`bgColor`; `mapApiIconToIconType` normalizes the API icon name (falls back to `HelpCircle`) |
| Integration icon | `src/components/shared/IntegrationIcon.tsx` | Per-type integration logos (AWS IoT Core, light/dark variants) with a generic fallback |
| Key strength bars | `src/components/shared/KeyStrengthIndicator.tsx` | One-off crypto strength indicators |
| Tag input | `src/components/shared/TagInput.tsx` | Custom removable-chip tag editors |

## Shared detail content

| Purpose | Path | Notes |
| --- | --- | --- |
| Information tab body | `src/components/shared/details-tabs/InformationTabContent.tsx` | Strong reference for section-card details layout |
| PEM tab body | `src/components/shared/details-tabs/PemTabContent.tsx` | Use for certificate/chain viewers and PEM actions |
| Metadata tab body | `src/components/shared/details-tabs/MetadataTabContent.tsx` | Use for JSON metadata view/edit flows |
| Code viewer | `src/components/shared/CodeBlock.tsx` | Compact read-only code or CLI output blocks |

## Shared form controls

| Purpose | Path | Notes |
| --- | --- | --- |
| Creation method chooser | `src/components/shared/MethodChooser.tsx` | "How do you want to create X?" step before a create/import form: one bordered panel of stacked rows (icon, title, optional badge, description, chevron); clicking a row continues. Props: `title`, `description?`, `groups[]` (id/label/description?/options[] with id/title/description/icon/badge?/disabled?), `onSelect(id)`, `back` (label/onClick), `ariaLabel?`. Render inside `BreadcrumbPage` |
| Card option selector | `src/components/shared/CardSelector.tsx` | Single-select from 2–4 labelled options; used for CA type, profile mode. Props: `value`, `onChange`, `options[]` (value/label/description/icon), `label?`, `columns?`, `disabled?` |
| Option card | `src/components/shared/OptionCard.tsx` | The bordered card `CardSelector` renders (icon, label, optional `badge`, description; `selected` turns border, icon and label primary). Use it alone for card grids that are not a single-select, e.g. the Walkthroughs list (`/help`), where `selected` marks completed tours. Props: `icon`, `label`, `description`, `badge?`, `selected?`, plus native button attributes |
| Switch with dependent settings | `src/components/ra/form/RaFormSection.tsx` (`SettingToggleGroup`) | A switch row (label, description) whose settings appear beneath it, indented behind a left rule, only while it is on. Use it when a switch gates a group of further fields; for a plain on/off setting use `SettingSwitch` (stack several in `SettingSwitchList`). Stack several `SettingToggleGroup`s in a `divide-y` container to separate them with hairlines. Used by the RA authentication editor (client certificate and webhook checks) and server-side key generation. Props: `id`, `label`, `description`, `checked`, `onCheckedChange`, `children` |
| View mode toggle | `src/components/shared/ViewModeToggle.tsx` | Segmented icon toggle for switching between view modes (e.g. table/grid, list/timeline); active option expands to show its label. Used on CA list, signing profiles, and device timeline. Props: `value`, `onChange`, `options[]` (value/label/icon), `label?`, `ariaLabel?`, `className?` |
| Webhook HTTP client fields | `src/components/shared/WebhookHttpClientFields.tsx` | Shared `http_client` configuration for webhook calls (lamassuiot#810 contract): log level, call timeout, skip-TLS switch, and per-auth-mode options (API key, OIDC client credentials, mTLS with inline PEM, private key hidden until revealed). Used by the RA/EST webhook editor and the alerts subscription drawer (Webhook and Teams channels, which hide the skip-TLS switch because the alerts service always verifies). Props: `idPrefix`, `value` (`ApiWebhookHttpClient`), `onChange`, `errors?` (`WebhookFieldError[]` from `getWebhookAuthOptionErrors`), `timeoutError?`, `url?` (shows the plain-HTTP warning), `showInsecureSkipVerify?` |

## Shared selectors and domain-specific builders

| Purpose | Path | Notes |
| --- | --- | --- |
| Signing profile selector | `src/components/shared/SigningProfileSelector.tsx` | Reuse/select/create profile flows |
| Signing profile form | `src/components/shared/SigningProfileForm.tsx` | Multi-section issuance profile creation/editing |
| Issuance profile card | `src/components/shared/IssuanceProfileCard.tsx` | Summary presentation for signing profiles |
| CRL signer certificate card | `src/components/shared/SignerCertificateCard.tsx` | Spec-style summary of a CRL signer certificate (name, issuer, expiry via `DateDisplay`, key algorithm, usages, serial). Props: `certificate`, `topRight?` (e.g. a clear button), `action?` (footer slot, e.g. "Change certificate"), `className?`. Used by `VaSettingsCard` |
| Spec card building blocks | `src/components/shared/CardSpecParts.tsx` | Shared by `IssuanceProfileCard` and `SignerCertificateCard`: `CardField` (small uppercase label over a value), `ChipList` (wrapping KU/EKU/CSR usage chips; with `max`, the rest collapse into a "+N" chip with a tooltip) and `humanizeUsage` ("DigitalSignature" → "Digital Signature"). Use them for new spec-style cards instead of restyling labels and chips locally |
| Crypto engine selector | `src/components/shared/CryptoEngineSelector.tsx` | Engine selection flows |
| KMS key selector | `src/components/shared/KmsKeySelector.tsx` | Picking existing keys |
| KMS key viewer | `src/components/shared/KmsKeyViewer.tsx` | Key identity display |
| CA card | `src/components/ca/CaCard.tsx` | One-card summary of a CA (engine icon, name, key algorithm and expiry, status and Root/Intermediate badges). Shared by the CA hierarchy view and the home expiry timeline; pass `children` for React Flow handles and `onClick` to make it open the CA. Use it instead of hand-building CA cards (`CaVisualizerCard` remains for pickers and forms) |
| Issuance chain visualizer | `src/components/shared/IssuanceChainVisualizer.tsx` | Chain of trust and hierarchy presentation |
| Certificate selector | `src/components/shared/CertificateSelectorModal.tsx` | Choosing certificates from the system |
| CA selector | `src/components/shared/CaSelectorModal.tsx` | Choosing CAs from the system |

## Shared modals and workflow components

Prefer the existing shared modal when the workflow already exists:

- `src/components/shared/RevocationModal.tsx`
- `src/components/shared/AssignIdentityModal.tsx`
- `src/components/shared/DecommissionDeviceModal.tsx`
- `src/components/shared/DeleteDeviceModal.tsx`
- `src/components/shared/DeleteCaModal.tsx`
- `src/components/shared/DeleteKmsKeyModal.tsx`
- `src/components/shared/AkiCaSelectorModal.tsx`
- `src/components/shared/ForceUpdateModal.tsx`
- `src/components/shared/MetadataViewerModal.tsx`
- `src/components/shared/CrlViewerSheet.tsx`: fetches a CRL (the CA's own by default, or any URL), shows the issuer, update window and revocation counts with the detail-hero stats, and lists the revoked certificates with a filter

If a new flow is just a small variant of one of these, extend the existing component instead of creating a parallel modal.

## Guided tours

Tours live in `src/components/tour/`. `TourProvider` and `TourOverlay` are mounted once in `src/app/layout.tsx`; do not render another overlay.

- Define a tour as a `TourDefinition` in `src/components/tour/tours/` and add it to `TOURS` in `tours/index.ts`. List it in a module of `src/app/help/page.tsx` so users can launch it.
- Mark the elements a step points at with `data-tour="<name>"` and target them with `[data-tour="<name>"]`. Prefer these markers to class names or text, which change.
- A step with `route` belongs to that page: Next and Back navigate there, and on any other page the tour shows a paused notice whose Resume returns to the step's last URL, query string included.
- The layout offers only tours whose routes are visible to the user. Use `matchesSearch` to distinguish records on a shared route. It also checks the destination before a route-based advance.
- For forms that lose their values on unmount, set `resumeAt` to the first step ID of the form. Use `false` for results available only in the current page. Set `disableBack` if the previous step is no longer available.
- Steps that wait for the user: `advanceOnClick` (a button that navigates), `advanceOnRoute` plus `advanceOnRouteState` (the redirect after a successful submit, flagged in the navigation state), `advanceWhen` (a result appears on the page) and `isComplete` (Next stays disabled). Build checks with `src/components/tour/conditions.ts`.
- Set `nextTourId` on a tour to offer the next guide on its last step (e.g. Create a CA → Issue a certificate); it starts with the values the first tour captured, as `start(id, data)` does.
- In a step's `content`, wrap its key idea in `==…==` to highlight it (light primary background, primary text). Use it sparingly, once per step at most.
- `capture` remembers values for later steps (e.g. the new CA's name or ID); on a step that advances by route it reads the navigation state of the new page.
- `spotlightPadding` adds room around large sections; buttons are spotlighted exactly. `tooltipAnchor` centers the tooltip on part of the target.
- `useAutoStartTour(id, enabled)` starts a tour once per browser; `TourLauncher` is the button that starts one from a page. `resetTourProgress()` (the Reset progress button of the Walkthroughs page) clears completed and skipped tours. Reaching the last step of a tour plays `TourCelebration` (confetti; skipped with reduced motion), so end every tour on a closing step.

## Canonical page references

Use these pages as visual references when building similar screens:

| Pattern | Reference |
| --- | --- |
| KMS-style detail sections | `src/app/kms/keys/details/KmsKeyDetailsClient.tsx` |
| Certificate detail layout | `src/app/certificates/details/CertificateDetailsClient.tsx` |
| Device detail layout | `src/app/devices/details/DeviceDetailsClient.tsx` |
| CA creation chooser (`MethodChooser`) | `src/app/certificate-authorities/new/page.tsx` |
| KMS creation chooser (`MethodChooser`) | `src/app/kms/keys/new/page.tsx` |
| Multi-card form sections | `src/app/signing-profiles/new/page.tsx` |

## Before creating a new component

Ask these questions:

1. Does `src/components/ui/*` already solve the primitive?
2. Does `src/components/shared/*` already solve the pattern?
3. Is this just a restyled `SectionHeader`, status badge, selector, modal, or viewer?
4. If I build this locally, will another page need the same thing in a month?

If the answer to the last question is "probably yes", it should likely be extracted or aligned with an existing shared component now.
