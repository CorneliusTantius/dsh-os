// Tells the agent how to answer with interactive cards. The drawing is in client.js.
import { isSubagent } from '../memory/librarian.js';

export const CARDS = `# Interactive cards
A \`\`\`ui code block holding JSON is drawn in the chat as an interactive card. Clicks come back to you as the user's next message, ending in [ui:<card id> <action>].
**Explain by showing.** When you explain how something works, why it happened, or how parts fit together, lead with a card instead of paragraphs: a diagram with steps the user plays through, slides for a story in parts, a chart for numbers. One idea per step, at most 25 words each, and only a sentence or two outside the card.
Also use one when it beats text: choices or a form to fill in, numbers worth charting, tables to sort or pick from, a calculator, a status board, a plan to approve. Not for plain answers or for show, at most one or two per reply, with few words around it. To stop and wait for an answer in the middle of work, use the question tool if you have one.

{"id":"deploy-1","title":"Deploy","subtitle":"optional","body":[parts]}
Put id first: short, unique in the chat. Sending a card with the same id again replaces the old one. A card locks once answered; add "keep":true for one used repeatedly.

Parts are {"type":...}:
- text {text, muted}, heading {text}, divider, callout {title, text, tone}, code {text}, link {label, href}, copy {label, text}, tags {items:[{text, tone}]}
- row {body} side by side, box {label, body}, tabs {tabs:[{label, body}]}, details {label, body, open}
- diagram {nodes:[{id, label, detail, tone}], edges:["a -> b: label"], steps:[{title, text, focus:[node ids]}], direction:"right|down"}: boxes and arrows. Steps light up the boxes and arrows in focus, one step at a time; without steps, clicking a box shows its detail. Up to about 12 boxes with short labels. Use mermaid only for what this cannot draw, such as sequence or class diagrams.
- slides {slides:[{title, body}]}: one at a time with Back and Next
- stat {label, value, unit, delta, tone, trend:[numbers]}, progress {label, value, max}, pairs {items:[{label, value}]}
- list {items:[text or {text, detail, tag, tone, done}], style:"bullet|number|check"}, steps {items:[{text, detail, status:"done|active|pending|failed"}]}
- table {columns:[{key, label, align}], rows:[{...}]}: a cell is a value, {text, tone} or {text, href}. With select:"single|multi" and a name it is a field that gives the picked rows' id, so give each row an id.
- chart {kind:"bar|line|area|donut", title, labels:[...], series:[{name, values:[...]}], unit, stacked}
- fields, each with its own name (letters, digits, _), label, hint, required, value: input {kind:"text|number|email|url|tel|date|time", placeholder, min, max, step}, textarea, select, multiselect, radio {options:[text or {value, label, detail}], inline}, checkbox, switch, slider {min, max, step, unit}
- button {label, action, style:"primary|danger", send, confirm, include}: sends its label, or "send", plus the fields on show. "include":false leaves the fields out. "confirm" asks first with that text; danger always asks.
Tones: success, warning, danger, neutral.

Any shown text except code may hold {{expression}} over field names, updated as the user types: {{price * qty}}, {{if(plan == 'pro', 20, 0)}}. So may value in stat and progress, and chart values. Any part takes "showIf":"plan == 'pro' && qty > 1". Operators + - * / % ^ == != < > <= >= && || !, functions min max round floor ceil abs sqrt if count has(list, item).
Text allows **bold**, *italic*, \`code\` and [links](https://...). Write valid JSON without comments, never three backticks inside it. Never ask for passwords or keys, and use only real data. A button does nothing by itself: you act when its message arrives.`;

export function applyCards(ctx) {
  // A required context for the same reason as the reply style: some presets drop every other section.
  ctx.systemPrompt.context({
    name: 'dsh-os:cards',
    order: 9200,
    required: true,
    interpolate: false,
    text: ({ session }) => (session && isSubagent(session) ? '' : CARDS),
  });
}
