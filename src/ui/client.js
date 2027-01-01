// DSH's own controls for the Memory and Skills pages and Mermaid diagrams. build.mjs inlines this into client.js.
//
// Plugins must not load @deepseek-ai/dsh-client-ui-primitives, so markup, styles and behavior are
// copied from DSH 0.4.0-rc.2: ui-primitives (Button, Input, Menu, Modal, Pill, Switch, Tag, Toast, CodeCard, ImageLightbox, ZoomControls),
// ui-schedule (page, tabs, search, rows, detail pane) and ui-settings-subagent (model dropdown).
// MIT license, see vendor/LICENSE-dsh.

// Lives in its own style element, so installSizing enlarges it like the app's stylesheets.
const UI_CSS = `
:is(.dsos-page, .dsos-card, .dsos-viewer) :focus-visible:not(input, textarea, .dsos-select, .dsos-detail) {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px;
}
.dsos-button {
  box-sizing: border-box; display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 4px;
  height: 32px; padding: 0 12px; border: 0.5px solid transparent; border-radius: var(--dsw-radius-md);
  background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 13px; line-height: 20px; white-space: nowrap; cursor: pointer;
}
.dsos-button:disabled { cursor: not-allowed; opacity: 0.4; }
.dsos-button[data-variant='outline'] {
  box-shadow: inset 0 0 0 var(--dsh-hairline-width, 0.5px) var(--dsos-outline, var(--dsw-alias-border-l3));
}
.dsos-button[data-variant='primary'] { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }
.dsos-button[data-danger] { --dsos-outline: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.dsos-button[data-icon-only] { width: 28px; height: 28px; padding: 0; border-radius: var(--dsw-radius-sm); color: var(--dsw-alias-label-tertiary); }
.dsos-modal-footer .dsos-button { height: 36px; padding: 0 14px; font-size: 14px; line-height: 22px; }
@media (hover: hover) {
  .dsos-button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
  .dsos-button[data-variant='primary']:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
}
.dsos-button[data-variant='ghost']:active:not(:disabled) { background: var(--dsw-alias-interactive-bg-active); }

.dsos-switch {
  box-sizing: border-box; position: relative; flex: 0 0 auto; width: 36px; height: 20px; padding: 2px;
  border: 0; border-radius: 999px; corner-shape: round; background: var(--dsw-alias-border-l3); cursor: pointer;
}
.dsos-switch[aria-checked='true'] { background: var(--dsw-alias-brand-primary); }
.dsos-switch > span {
  display: block; width: 16px; height: 16px; border-radius: 50%; corner-shape: round;
  background: var(--dsw-alias-switch-thumb); transition: transform 120ms ease;
}
.dsos-switch[aria-checked='true'] > span { background: var(--dsw-alias-label-primary-foreground); transform: translateX(16px); }

.dsos-tag {
  display: inline-flex; flex: none; align-items: center; border-radius: 999px; corner-shape: round;
  padding: 1px 8px; font-size: 11px; line-height: 17px; font-weight: 500; white-space: nowrap;
}
.dsos-tag[data-tone='outline'] { border: 0.5px solid var(--dsw-alias-border-l4); color: var(--dsw-alias-label-tertiary); }
.dsos-tag[data-tone='neutral'] { background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-secondary); }
.dsos-tag[data-tone='success'] { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent); color: var(--dsw-alias-state-success-primary); }
.dsos-tag[data-tone='danger'] { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); color: var(--dsw-alias-state-error-primary); }

.dsos-pill {
  display: inline-flex; align-items: center; min-height: 24px; padding: 0 8px; border: none; border-radius: 999px; corner-shape: round;
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary);
  font: inherit; font-size: 12px; line-height: 18px; cursor: pointer;
}
@media (hover: hover) { .dsos-pill:hover { background: var(--dsw-alias-interactive-bg-hover); } }

.dsos-select-label { display: inline-flex; align-items: center; gap: 8px; min-width: 0; color: var(--dsw-alias-label-tertiary); font-size: 13px; line-height: 20px; }
.dsos-select {
  display: inline-flex; align-items: center; gap: 8px; max-width: 260px; height: 34px; padding: 0 12px;
  border: 0.5px solid var(--dsw-alias-border-l4); border-radius: var(--dsw-radius-md); background-color: var(--dsw-alias-bg-layer-3);
  color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 1.5; cursor: pointer;
}
.dsos-select > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsos-select > svg { flex: none; }
.dsos-select:focus-visible { outline: none; border-color: var(--dsw-alias-state-business-primary); }
.dsos-select:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
@media (hover: hover) { .dsos-select:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); } }

.dsos-menu {
  box-sizing: border-box; isolation: isolate; position: fixed; z-index: 1100; margin: 0; padding: 4px;
  top: max(12px, var(--dsh-frame-overlay-top, 12px), calc(anchor(bottom) + 4px)); bottom: 12px; left: 12px; right: max(12px, anchor(right));
  justify-self: end; align-self: start; position-try-fallbacks: --dsos-menu-above, --dsos-menu-window;
  width: max-content; height: fit-content; min-width: min(anchor-size(width), calc(100vw - 24px)); max-width: min(360px, calc(100vw - 24px));
  max-height: calc(100dvh - 12px - max(12px, var(--dsh-frame-overlay-top, 12px)));
  overflow-y: auto; border: 0; border-radius: var(--dsw-radius-lg);
  background: var(--dsw-menu-surface-fill); backdrop-filter: var(--dsw-menu-backdrop-filter);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1); box-shadow: var(--dsw-elevation-prominent);
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2); --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
}
@position-try --dsos-menu-above { top: max(12px, var(--dsh-frame-overlay-top, 12px)); bottom: max(12px, calc(anchor(top) + 4px)); align-self: end; }
@position-try --dsos-menu-window { top: max(12px, var(--dsh-frame-overlay-top, 12px)); bottom: 12px; align-self: safe start; }
.dsos-menu-label { padding: 6px 8px; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 15px; }
.dsos-menu-item {
  display: flex; align-items: center; gap: 6px; width: 100%; min-height: 34px; padding: 6px 8px; border: none;
  border-radius: var(--dsw-radius-md); background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 13px; line-height: 20px; text-align: left; cursor: pointer;
}
.dsos-menu-item > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsos-menu-item > svg { flex: none; }
.dsos-menu-item:focus-visible { background: var(--dsw-alias-interactive-bg-hover); outline: none; }
@media (hover: hover) { .dsos-menu-item:hover { background: var(--dsw-alias-interactive-bg-hover); } }

.dsos-modal {
  position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center;
  padding: max(24px, var(--dsh-frame-overlay-top, 24px)) 24px;
}
.dsos-modal-mask { position: absolute; inset: var(--dsh-frame-chrome-top, 0px) 0 0; backdrop-filter: var(--dsw-mask-blur); background: var(--dsw-alias-bg-mask-1); }
.dsos-modal-card {
  box-sizing: border-box; position: relative; display: flex; flex-direction: column; gap: 20px;
  width: min(380px, 100%); max-height: 100%; padding: 0 0 24px; overflow: hidden; border-radius: var(--dsw-radius-panel);
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); box-shadow: var(--dsw-elevation-prominent);
  animation: dsos-fade-in var(--ds-transition-duration) var(--ds-ease-in-out);
}
@keyframes dsos-fade-in { from { opacity: 0; } }
.dsos-modal-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 22px 24px 12px; }
.dsos-modal-header h2 { margin: 0; font-size: 16px; line-height: 24px; font-weight: 500; }
.dsos-modal-card p { margin: 0; padding: 0 24px; font-size: 14px; line-height: 22px; overflow-wrap: anywhere; }
.dsos-modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 0 24px; }

.dsos-toast {
  position: fixed; top: 40px; left: 50%; z-index: 1100; pointer-events: none; display: flex; align-items: center; gap: 10px;
  width: max-content; max-width: min(640px, calc(100vw - 48px)); padding: 12px 16px; border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-toast-bg); color: var(--dsw-alias-toast-label); font-size: 14px; line-height: 22px; overflow-wrap: anywhere;
  box-shadow: var(--dsw-shadow-lv3); transform: translateX(-50%);
  animation: dsos-toast-in 160ms ease-out, dsos-toast-out 1000ms ease var(--dsos-hold) forwards;
}
.dsos-toast > svg { flex: none; color: var(--dsw-alias-state-success-primary); }
.dsos-toast[data-error] > svg { color: var(--dsw-alias-state-warn-label); }
@keyframes dsos-toast-in { from { opacity: 0; transform: translate(-50%, -6px); } }
@keyframes dsos-toast-out { to { opacity: 0; visibility: hidden; } }

.dsos-page {
  display: flex; width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden;
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 1.6;
}
.dsos-scroll {
  flex: 1; min-width: 0; min-height: 0; overflow: auto; scrollbar-gutter: stable; container-type: inline-size;
  --dsh-scrollbar-width: 9px; --dsh-scrollbar-thumb-border: 2px;
}
.dsos-content {
  box-sizing: border-box; display: flex; flex-direction: column; min-height: 100%; margin: 0 auto;
  max-width: calc(960px + 2 * clamp(24px, 4vw, 48px)); padding: 0 clamp(24px, 4vw, 48px) 48px;
}
.dsos-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; padding-top: 28px; margin-bottom: 24px; }
.dsos-heading h1 { min-width: 0; margin: 0; font-size: 20px; line-height: 28px; font-weight: 500; }
.dsos-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsos-filters { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; margin-bottom: 14px; }
.dsos-tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.dsos-tab {
  display: inline-flex; flex: none; align-items: center; height: 28px; padding: 0 10px; border: 0; border-radius: var(--dsw-radius-sm);
  background: transparent; color: var(--dsw-alias-label-tertiary); font: inherit; font-size: 14px; line-height: 22px; white-space: nowrap; cursor: pointer;
}
.dsos-tab[aria-pressed='true'] { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
@media (hover: hover) { .dsos-tab:hover { background: var(--dsw-alias-interactive-bg-hover); } }
.dsos-search {
  box-sizing: border-box; display: flex; flex: none; align-items: center; gap: 6px; height: 36px; margin-bottom: 16px; padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-md); color: var(--dsw-alias-label-tertiary); transition: border-color 0.15s;
}
@media (hover: hover) { .dsos-search:hover { border-color: var(--dsw-alias-border-l2); } }
.dsos-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.dsos-search > svg { flex: none; }
.dsos-search input {
  flex: 1; min-width: 0; border: none; outline: none; background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 14px; line-height: 22px;
}
.dsos-search input::placeholder { color: var(--dsw-alias-label-tertiary); }
.dsos-search input::-webkit-search-cancel-button { display: none; }
.dsos-search .dsos-button { margin-right: -6px; }
.dsos-meta { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-bottom: 14px; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 20px; }
.dsos-empty { padding: 48px 20px; color: var(--dsw-alias-label-tertiary); font-size: 14px; text-align: center; }
/* Reaches past the 960px column to the pane's edges and bottom. */
.dsos-bleed { position: relative; flex: 1 0 280px; width: 100cqw; margin: 0 calc(50% - 50cqw) -48px; }

.dsos-list { display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 0; list-style: none; }
.dsos-row {
  box-sizing: border-box; display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px; border: 0; border-radius: var(--dsw-radius-lg);
  background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; text-align: left; overflow-wrap: anywhere;
}
button.dsos-row { cursor: pointer; }
button.dsos-row[aria-expanded='true'] { background: var(--dsw-alias-interactive-bg-hover); }
@media (hover: hover) { button.dsos-row:hover { background: var(--dsw-alias-interactive-bg-hover); } }
.dsos-row-text { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.dsos-row-title { display: flex; align-items: center; gap: 8px; font-weight: 500; line-height: 23px; }
.dsos-row-body { margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 21px; }
.dsos-row-meta { margin-top: 2px; color: var(--dsw-alias-label-tertiary); font-size: 13px; line-height: 21px; }

.dsos-detail {
  --dsos-gutter: 24px; display: flex; flex: 0 0 47%; flex-direction: column; min-width: 0; min-height: 0;
  border-left: 0.5px solid var(--dsw-alias-border-l4); background: var(--dsw-alias-bg-base);
}
.dsos-detail:focus-visible { outline: none; }
.dsos-detail-bar { display: flex; flex: none; align-items: flex-start; justify-content: space-between; gap: 20px; padding: 28px var(--dsos-gutter) 0; }
.dsos-detail-bar h2 { flex: 1; min-width: 0; margin: 0; padding: 2px 0; font-size: 20px; line-height: 28px; font-weight: 500; overflow-wrap: anywhere; }
.dsos-detail-bar .dsos-button { margin: 2px -8px 0 0; }
.dsos-detail-scroll {
  display: flex; flex: 1; flex-direction: column; gap: 20px; min-height: 0; overflow: auto; padding: 4px var(--dsos-gutter) 28px;
  scrollbar-gutter: stable; overflow-wrap: anywhere; --dsh-scrollbar-width: 9px; --dsh-scrollbar-thumb-border: 2px;
}
.dsos-detail-scroll > * { flex: none; margin: 0; }
.dsos-detail-meta { color: var(--dsw-alias-label-tertiary); font-size: 13px; line-height: 20px; }
.dsos-detail-error { color: var(--dsw-alias-state-error-primary); }
.dsos-prose { white-space: pre-wrap; line-height: 1.6; }
.dsos-pills { display: flex; flex-wrap: wrap; gap: 8px; }
.dsos-detail-footer {
  display: flex; flex: none; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px;
  padding: 20px var(--dsos-gutter); border-top: 0.5px solid var(--dsw-alias-border-l4);
}
.dsos-field { display: grid; gap: 8px; min-width: 0; font-size: 14px; }
.dsos-input {
  box-sizing: border-box; display: block; width: 100%; height: 32px; margin: 0; padding: 0 8px; outline: 0;
  border: 0.5px solid var(--dsw-alias-border-l4); border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; line-height: 22px;
}
textarea.dsos-input {
  height: auto; min-height: 280px; max-height: 60vh; field-sizing: content; padding: 12px; resize: none; transition: border-color 0.15s;
  border-color: var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-bg-base); line-height: 24px;
  --dsh-scrollbar-width: 9px; --dsh-scrollbar-thumb-border: 2px; --dsh-scrollbar-track-margin: 12px;
}
@media (hover: hover) { textarea.dsos-input:hover { border-color: var(--dsw-alias-border-l2); } }
.dsos-input.dsos-input:focus { outline: none; border-color: var(--dsw-alias-state-business-primary); }

.dsos-card { margin: 16px 0; border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-markdown-code-block); color: var(--dsw-alias-label-primary); }
.dsos-card-header {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 18px 8px 22px;
  color: var(--dsw-alias-label-tertiary); font: 11px/18px var(--ds-font-family-code); user-select: none;
}
.dsos-card-actions { display: flex; flex: none; align-items: center; gap: 4px; }
.dsos-card-actions .dsos-button { width: 24px; height: 24px; color: var(--dsw-alias-label-secondary); }
.dsos-card-picture { padding: 6px 22px 20px; overflow: auto; text-align: center; cursor: zoom-in; }
.dsos-card pre {
  margin: 0; padding: 6px 22px 20px; background: none; font: var(--dsw-font-markdown-code-block); white-space: pre-wrap; overflow-wrap: anywhere;
}
.dsos-note { color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 20px; }

.dsos-viewer {
  width: 94vw; height: 90vh; max-width: none; max-height: none; padding: 0; overflow: hidden; border: 0; border-radius: var(--dsw-radius-panel);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: var(--dsw-elevation-prominent);
}
.dsos-viewer::backdrop { background: var(--dsw-alias-bg-mask-1); backdrop-filter: var(--dsw-mask-blur); }
.dsos-viewer-stage { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; cursor: grab; touch-action: none; user-select: none; }
.dsos-viewer > .dsos-button {
  position: absolute; top: 20px; right: 20px; z-index: 1; width: 36px; height: 36px; border: 0.5px solid var(--dsw-alias-border-l2-darkmode-thin);
  border-radius: 999px; corner-shape: round; background: var(--dsw-specific-input-major); color: var(--dsw-alias-label-primary);
}
.dsos-zoom {
  position: absolute; bottom: 14px; left: 50%; z-index: 1; display: flex; align-items: center; gap: 2px; padding: 4px 6px; transform: translateX(-50%);
  border: 0.5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-bg-layer-1); box-shadow: var(--dsw-elevation-soft);
}
.dsos-zoom .dsos-button { height: 28px; border-radius: var(--dsw-radius-sm); color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 18px; }
.dsos-zoom .dsos-button:not([data-icon-only]) { min-width: 58px; padding: 0 6px; font-variant-numeric: tabular-nums; }
@media (max-width: 1100px) { .dsos-detail { --dsos-gutter: 20px; } }
@media (max-width: 760px) {
  .dsos-page:has(> .dsos-detail) > .dsos-scroll { display: none; }
  .dsos-detail { flex-basis: 100%; border-left: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .dsos-switch > span { transition: none; }
  .dsos-modal-card { animation: none; }
  .dsos-toast { animation: dsos-toast-out 1000ms ease var(--dsos-hold) forwards; }
}
`;

function createUi(React, createPortal) {
  const h = React.createElement;
  const { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } = React;

  // Lines, except `{ fill }` shapes.
  const ICONS = {
    plus: ['0 0 16 16', 'M8 2V14', 'M2 8H14'],
    minus: ['0 0 16 16', 'M2 8H14'],
    code: ['0 0 16 16', 'M6.27612 1.5L4.52612 14.5', 'M11.4739 1.5L9.72388 14.5', 'M2.39868 5.5H14.0681', 'M1.93188 10.5H13.6013'],
    eye: ['0 0 16 16', 'M1.5 8C3.36 4.41 5.52 2.63 8 2.63C10.48 2.63 12.64 4.41 14.5 8C12.64 11.59 10.48 13.37 8 13.37C5.52 13.37 3.36 11.59 1.5 8Z', 'M10.25 8A2.25 2.25 0 1 1 5.75 8A2.25 2.25 0 1 1 10.25 8Z'],
    copy: ['0 0 16 16', 'M3.52075 4.07373H9.91395A2 2 0 0 1 11.91395 6.07373V12.46693A2 2 0 0 1 9.91395 14.46693H3.52075A2 2 0 0 1 1.52075 12.46693V6.07373A2 2 0 0 1 3.52075 4.07373Z', { fill: 'M11.9792 1.53296C13.36 1.53296 14.4792 2.65225 14.4792 4.03296V9.42847C14.4792 10.3756 13.9521 11.1987 13.1755 11.6228V10.3298C13.3652 10.0787 13.4792 9.7674 13.4792 9.42847V4.03296C13.4792 3.20453 12.8077 2.53296 11.9792 2.53296H6.58374C6.27966 2.53301 5.99684 2.6235 5.7605 2.77905H4.42358C4.85652 2.03463 5.66056 1.53304 6.58374 1.53296H11.9792Z' }],
    fullscreen: ['0 0 16 16', { fill: 'M2.33154 9.40576V13.1685C2.3318 13.4444 2.55556 13.6685 2.83154 13.6685H6.49463V14.6685H2.83154C2.00328 14.6685 1.3318 13.9967 1.33154 13.1685V9.40576H2.33154ZM13.1685 1.33154C13.9964 1.33199 14.6683 2.00352 14.6685 2.83154V6.40576H13.6685V2.83154C13.6683 2.5558 13.4441 2.33199 13.1685 2.33154H9.49463V1.33154H13.1685Z' }, 'M9.4292 6.57077L13.914 2.08594', 'M6.57077 9.4292L2.08594 13.914'],
    search: ['0 0 16 16', 'M6.58727 11.8586C9.55061 11.8586 11.9529 9.45637 11.9529 6.49304C11.9529 3.5297 9.55061 1.12744 6.58727 1.12744C3.62394 1.12744 1.22168 3.5297 1.22168 6.49304C1.22168 9.45637 3.62394 11.8586 6.58727 11.8586Z', 'M10.2991 10.3933L14.7783 14.8725'],
    close: ['0 0 16 16', 'M2.5 2.5L13.5 13.5', 'M13.5 2.5L2.5 13.5'],
    chevron: ['1 1 14 14', 'M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6'],
    check: ['0 0 16 16', 'M2.25 8.5L5.49732 11.7473C5.90519 12.1552 6.57263 12.1344 6.95426 11.7018L13.75 4'],
    refresh: ['0 0 16 16', 'M14.5001 8C14.5 9.28552 14.1188 10.5422 13.4045 11.611C12.6903 12.6799 11.6752 13.5129 10.4875 14.0049C9.29982 14.4968 7.99295 14.6255 6.73212 14.3747C5.4713 14.124 4.31314 13.505 3.4041 12.596C2.49514 11.687 1.87614 10.5288 1.62537 9.26798C1.37459 8.00716 1.50331 6.70028 1.99525 5.51261C2.48719 4.32494 3.32025 3.30981 4.3891 2.59557C5.45795 1.88134 6.71458 1.50008 8.0001 1.5C9.9001 1.5 11.7001 2.3 13.0001 3.6L14.5001 5.1', 'M14.4999 1.5V5.1H10.8999'],
    trash: ['0 0 16 16', 'M1.28149 3.88831H14.7187', 'M5.41602 3.88833V2.47962C5.41602 2.29282 5.52492 2.11366 5.71876 1.98157C5.9126 1.84948 6.17551 1.77527 6.44964 1.77527H9.55053C9.82466 1.77527 10.0876 1.84948 10.2814 1.98157C10.4753 2.11366 10.5842 2.29282 10.5842 2.47962V3.88833', 'M2.57349 3.88831L3.19366 13.2943C3.21937 13.5502 3.33952 13.7872 3.53065 13.9593C3.72178 14.1313 3.97016 14.2259 4.22729 14.2246H11.7728C12.0299 14.2259 12.2783 14.1313 12.4694 13.9593C12.6605 13.7872 12.7807 13.5502 12.8064 13.2943L13.4266 3.88831', 'M6.44946 6.98926V11.1238', 'M9.55054 6.98926V11.1238'],
    bookmark: ['0 0 16 16', 'M3.5 1.75H12.5V14.25L8 10.75L3.5 14.25Z'],
    bookmarked: ['0 0 16 16', { fill: 'M3 1.25H13V15.25L8 11.4L3 15.25Z' }],
    show: ['0 0 16 16', 'M1.5 2.5H14.5V13.5H1.5Z', 'M5 10.5V8', 'M8 10.5V5.5', 'M11 10.5V7'],
    warning: ['0 0 16 16', 'M8 14.5C11.5899 14.5 14.5 11.5899 14.5 8C14.5 4.41015 11.5899 1.5 8 1.5C4.41015 1.5 1.5 4.41015 1.5 8C1.5 11.5899 4.41015 14.5 8 14.5Z', 'M8 4.29199V9.79199', 'M8 10.708V11.708'],
    done: ['0 0 16 16', 'M8 14.5C11.5899 14.5 14.5 11.5899 14.5 8C14.5 4.41015 11.5899 1.5 8 1.5C4.41015 1.5 1.5 4.41015 1.5 8C1.5 11.5899 4.41015 14.5 8 14.5Z', 'M4.5 8L7 10.5L11.5 6'],
  };
  function Icon({ name, size = 16 }) {
    const [viewBox, ...paths] = ICONS[name];
    return h('svg', { width: size, height: size, viewBox, fill: 'none', stroke: 'currentColor', strokeWidth: 1, 'aria-hidden': true },
      paths.map((p, i) => h('path', p.fill
        ? { key: i, d: p.fill, fill: 'currentColor', stroke: 'none' } : { key: i, d: p, vectorEffect: 'non-scaling-stroke' })));
  }

  /** `variant` is outline, primary or ghost. With `label`, only the icon shows. */
  function Button({ variant = 'outline', danger, icon, label, children, ...rest }) {
    return h('button', {
      type: 'button', className: 'dsos-button', 'data-variant': label ? 'ghost' : variant, 'data-danger': danger ? '' : undefined,
      'data-icon-only': label ? '' : undefined, 'aria-label': label, title: label, ...rest,
    }, icon && h(Icon, { name: icon, size: 14 }), children);
  }

  const Switch = ({ checked, onChange, label, disabled }) => h('button', {
    type: 'button', role: 'switch', className: 'dsos-switch', 'aria-checked': checked, 'aria-label': label, disabled, onClick: () => onChange(!checked),
  }, h('span'));

  const Tag = ({ tone = 'neutral', children }) => h('span', { className: 'dsos-tag', 'data-tone': tone }, children);
  const Pill = ({ onClick, children }) => h('button', { type: 'button', className: 'dsos-pill', onClick }, children);
  const Empty = ({ children }) => h('div', { className: 'dsos-empty', role: 'status' }, children);

  function Search({ label, value, onChange }) {
    const input = useRef(null);
    return h('div', { className: 'dsos-search' }, h(Icon, { name: 'search', size: 14 }),
      h('input', { ref: input, type: 'search', value, placeholder: label, 'aria-label': label, onChange: (e) => onChange(e.target.value) }),
      value && h(Button, { icon: 'close', label: 'Clear search', onClick: () => { onChange(''); input.current.focus(); } }));
  }

  /** Dropdown. `items` are `{ id, label }` choices and `{ heading }` group names. */
  function Select({ label, value, items, onChange, disabled }) {
    const [open, setOpen] = useState(false);
    const id = useId();
    const anchorName = `--dsos-${id.replace(/[^\w-]/g, '')}`;
    const trigger = useRef(null);
    const list = useRef(null);

    useEffect(() => {
      if (!open) return undefined;
      const rows = () => [...list.current.querySelectorAll('button')];
      rows()[0]?.focus();
      const close = () => { setOpen(false); trigger.current?.focus(); };
      const outside = (event) => {
        if (!list.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false);
      };
      const keydown = (event) => {
        if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
        const all = rows();
        const at = all.indexOf(document.activeElement);
        if (at < 0 && document.activeElement !== trigger.current) return;
        const next = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[event.key];
        if (next !== undefined) all.at(next % all.length)?.focus();
        else if (event.key === 'Escape' || (event.key === 'Tab' && (event.shiftKey || at < 0))) close();
        else if (event.key === 'Tab') all[at].click();
        else return;
        event.preventDefault();
      };
      document.addEventListener('pointerdown', outside);
      document.addEventListener('keydown', keydown, true);
      return () => {
        document.removeEventListener('pointerdown', outside);
        document.removeEventListener('keydown', keydown, true);
      };
    }, [open]);

    const choose = (next) => {
      setOpen(false);
      trigger.current?.focus();
      if (next !== value) onChange(next);
    };
    return h('span', { className: 'dsos-select-label' }, h('span', { id: `${id}-label` }, label),
      h('button', {
        ref: trigger, type: 'button', className: 'dsos-select', style: { anchorName }, disabled, 'aria-haspopup': 'menu', 'aria-expanded': open,
        'aria-labelledby': `${id}-label ${id}-value`, onClick: () => setOpen(!open),
      }, h('span', { id: `${id}-value` }, items.find((item) => item.id === value)?.label), h(Icon, { name: 'chevron', size: 12 })),
      open && createPortal(h('div', {
        ref: list, className: 'dsos-menu', role: 'menu', 'aria-labelledby': `${id}-label`, style: { positionAnchor: anchorName }, onClick: (e) => e.stopPropagation(),
      }, items.map((item) => (item.heading
        ? h('div', { key: `heading:${item.heading}`, className: 'dsos-menu-label', role: 'presentation' }, item.heading)
        : h('button', {
          key: item.id, type: 'button', role: 'menuitemradio', className: 'dsos-menu-item', 'aria-checked': item.id === value, title: item.label,
          onClick: () => choose(item.id),
        }, h('span', null, item.label), item.id === value && h(Icon, { name: 'check', size: 14 }))))), document.body));
  }

  /** Confirmation dialog, by default for an action that cannot be taken back. */
  function Confirm({ title, action, danger = true, onConfirm, onClose, children }) {
    const card = useRef(null);
    const close = useRef(onClose);
    close.current = onClose;
    useLayoutEffect(() => {
      const previous = document.activeElement;
      card.current.querySelector('[data-modal-autofocus]').focus();
      const keydown = (event) => {
        if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          close.current();
        } else if (event.key === 'Tab') {
          const all = [...card.current.querySelectorAll('button')];
          const edge = event.shiftKey ? all[0] : all.at(-1);
          if (document.activeElement !== edge && card.current.contains(document.activeElement)) return;
          event.preventDefault();
          (event.shiftKey ? all.at(-1) : all[0]).focus();
        }
      };
      document.addEventListener('keydown', keydown);
      return () => {
        document.removeEventListener('keydown', keydown);
        if (previous?.isConnected) previous.focus();
      };
    }, []);
    return createPortal(h('div', { className: 'dsos-modal', role: 'presentation' },
      h('div', { className: 'dsos-modal-mask', 'aria-hidden': true, onClick: onClose }),
      h('div', { ref: card, className: 'dsos-modal-card', role: 'dialog', 'aria-modal': true, 'aria-label': title },
        h('div', null,
          h('div', { className: 'dsos-modal-header' }, h('h2', null, title), h(Button, { icon: 'close', label: 'Close', onClick: onClose })),
          h('p', null, children)),
        h('div', { className: 'dsos-modal-footer' },
          h(Button, { 'data-modal-autofocus': '', onClick: onClose }, 'Cancel'),
          h(Button, { danger, variant: danger ? 'outline' : 'primary', onClick: () => { onClose(); onConfirm(); } }, action)))), document.body);
  }

  function Toast({ text, error, onDone }) {
    const hold = error ? 6000 : 3000;
    useEffect(() => {
      const timer = setTimeout(onDone, hold + 1000);
      return () => clearTimeout(timer);
    }, []);
    return createPortal(h('div', { className: 'dsos-toast', role: 'alert', 'data-error': error ? '' : undefined, style: { '--dsos-hold': `${hold}ms` } },
      h(Icon, { name: error ? 'warning' : 'done' }), h('span', null, text)), document.body);
  }

  /** Returns `notify(text, isError)` and the toast to render. */
  function useToast() {
    const [shown, setShown] = useState(null);
    const notify = useCallback((text, error = false) => {
      if (text) setShown((old) => ({ text, error, id: (old?.id ?? 0) + 1 }));
    }, []);
    return [notify, shown && h(Toast, { key: shown.id, text: shown.text, error: shown.error, onDone: () => setShown(null) })];
  }

  /** `picker` sits right of the tabs, `detail` is the side pane, which Escape closes through `onClose`. */
  function Page({ title, actions, tabs, tab, onTab, picker, search, meta, detail, onClose, children }) {
    const keydown = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !detail || event.target.closest('[role="dialog"], [role="menu"]')) return;
      event.preventDefault();
      onClose();
    };
    return h('section', { className: 'dsos-page', 'aria-label': title, onKeyDown: keydown },
      h('div', { className: 'dsos-scroll' }, h('div', { className: 'dsos-content' },
        h('div', { className: 'dsos-heading' }, h('h1', null, title), h('div', { className: 'dsos-actions' }, actions)),
        (tabs || picker) && h('div', { className: 'dsos-filters' },
          tabs && h('div', { className: 'dsos-tabs', role: 'group', 'aria-label': `${title} views` }, tabs.map((name) => h('button', {
            key: name, type: 'button', className: 'dsos-tab', 'aria-pressed': tab === name, onClick: () => onTab(name),
          }, name))), picker),
        search,
        h('div', { className: 'dsos-meta' }, meta),
        children)),
      detail);
  }

  /** One list entry. With `onClick` the whole row is a button that opens its detail. */
  function Row({ title, tag, body, meta, trailing, open, onClick }) {
    return h('li', null, h(onClick ? 'button' : 'div', {
      className: 'dsos-row', ...onClick ? { type: 'button', onClick, 'aria-expanded': open } : {},
    }, h('span', { className: 'dsos-row-text' },
      h('span', { className: 'dsos-row-title' }, title, tag),
      body && h('span', { className: 'dsos-row-body' }, body),
      meta && h('span', { className: 'dsos-row-meta' }, meta)), trailing));
  }
  const List = ({ children }) => h('ul', { className: 'dsos-list' }, children);

  /** Side pane. While `editing`, Escape does not discard the draft. */
  function Detail({ title, editing, footer, onClose, children }) {
    const pane = useRef(null);
    useEffect(() => {
      const previous = document.activeElement;
      // Not when another row was clicked, which already has focus.
      return () => { if (previous?.isConnected && document.activeElement === document.body) previous.focus({ preventScroll: true }); };
    }, []);
    // Also after Save and Cancel, whose buttons go away with the draft.
    useEffect(() => { pane.current.focus({ preventScroll: true }); }, [editing]);
    return h('aside', {
      ref: pane, className: 'dsos-detail', tabIndex: -1, 'aria-label': title,
      onKeyDown: (event) => { if (editing && event.key === 'Escape') event.stopPropagation(); },
    },
    h('div', { className: 'dsos-detail-bar' }, h('h2', null, title), h(Button, { icon: 'close', label: 'Close', onClick: onClose })),
    h('div', { className: 'dsos-detail-scroll' }, children),
    footer && h('footer', { className: 'dsos-detail-footer' }, footer));
  }

  /** Unsaved edits by item, kept on the page so that closing the pane does not lose them. */
  function useDrafts() {
    const [drafts, setDrafts] = useState({});
    return (key) => ({ draft: drafts[key], setDraft: (draft) => setDrafts((old) => ({ ...old, [key]: draft })) });
  }

  const Field = ({ label, value, onChange, multiline }) => h('label', { className: 'dsos-field' }, label,
    h(multiline ? 'textarea' : 'input', { className: 'dsos-input', value, onChange: (e) => onChange(e.target.value) }));

  const amount = (n) => (n < 1000 ? String(n) : n < 999500 ? `${(n / 1000).toFixed(n < 9950 ? 1 : 0)}k` : `${(n / 1e6).toFixed(1)}M`);
  const tokensText = (tokens) => tokens && `${amount(tokens.input)} tokens in, ${amount(tokens.output)} out`;
  /** What a background agent used lately, from `store.spent`. */
  const spentText = (spent) => (spent?.calls
    ? `Last ${spent.days} days: ${spent.calls} model call${spent.calls === 1 ? '' : 's'}, ${tokensText(spent)}${spent.cached ? ` (${Math.round(spent.cached / spent.input * 100)}% of input cached)` : ''}`
    : 'Token use is counted from now on.');

  /** Dropdown for the model one of our background agents uses. */
  function ModelPicker({ role, label, notify }) {
    const [data, setData] = useState(null);
    const call = useCallback(async (body) => {
      const response = await fetch('api/dsh-os/memory', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'content-type': 'application/json', 'x-dsh-os': 'memory' }, body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Request failed (HTTP ${response.status}).`);
      return result;
    }, []);
    const load = useCallback(() => call({ action: 'models' }).then(setData).catch((e) => notify(e.message, true)), [call, notify]);
    useEffect(() => { load(); }, [load]);

    const key = (m) => JSON.stringify([m.provider, m.model]);
    const picked = data?.picked[role];
    const models = data?.models ?? [];
    const items = [{ id: '', label: 'Same as the chat' }];
    if (picked && !models.some((m) => key(m) === key(picked))) items.push({ id: key(picked), label: `${picked.model} (not listed)` });
    for (const id of new Set(models.map((m) => m.provider))) {
      const group = models.filter((m) => m.provider === id);
      items.push({ heading: group[0].providerName }, ...group.map((m) => ({ id: key(m), label: m.name })));
    }
    const choose = async (next) => {
      const [provider, model] = next ? JSON.parse(next) : [];
      try {
        const { message } = await call({ action: 'set-model', role, provider, model });
        notify(message);
        await load();
      } catch (failure) {
        notify(failure.message, true);
      }
    };
    return h(Select, { label, items, value: picked ? key(picked) : '', onChange: choose, disabled: !data });
  }

  return { Button, Confirm, Detail, Empty, Field, Icon, List, ModelPicker, Page, Pill, Row, Search, Select, Switch, Tag, spentText, tokensText, useDrafts, useToast };
}
