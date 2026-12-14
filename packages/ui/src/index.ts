/**
 * @lamassuiot/ui: the dashboard's base components (shadcn primitives) and page-layout components.
 * The shell shares this package as a Module Federation singleton, so microfrontends render the exact
 * same components (and rely on the shell's stylesheet for their classes).
 */
export { cn } from './lib/utils.js';

export * from './ui/accordion.js';
export * from './ui/alert-dialog.js';
export * from './ui/alert.js';
export * from './ui/avatar.js';
export * from './ui/badge.js';
export * from './ui/breadcrumbs.js';
export * from './ui/button.js';
export * from './ui/calendar.js';
export * from './ui/card.js';
export * from './ui/checkbox.js';
export * from './ui/column-selector.js';
export * from './ui/dialog.js';
export * from './ui/drawer.js';
export * from './ui/dropdown-menu.js';
export * from './ui/input.js';
export * from './ui/label.js';
export * from './ui/menubar.js';
export * from './ui/popover.js';
export * from './ui/progress.js';
export * from './ui/radio-group.js';
export * from './ui/scroll-area.js';
export * from './ui/select.js';
export * from './ui/separator.js';
export * from './ui/sheet.js';
export * from './ui/skeleton.js';
export * from './ui/slider.js';
export * from './ui/switch.js';
export * from './ui/table.js';
export * from './ui/tabs.js';
export * from './ui/textarea.js';
export * from './ui/timed-input.js';
export * from './ui/toggle-group.js';
export * from './ui/toggle.js';
export * from './ui/tooltip.js';
export * from './shared/ListPageHero.js';
export * from './shared/DetailHero.js';
export * from './shared/BreadcrumbPage.js';
export * from './shared/InlineNote.js';
export * from './shared/TreeTable.js';
export * from './shared/DetailSection.js';
export * from './shared/DetailInfoRows.js';
export * from './shared/DetailItem.js';
export * from './shared/PageSkeletons.js';
export * from './shared/MasterDetailLayout.js';
export * from './shared/LoadingBar.js';
export * from './shared/SortableTableHead.js';
