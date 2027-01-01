// Keeps replies short in every chat, whichever preset it uses.
import { isSubagent } from '../memory/librarian.js';

export const STYLE = `# Reply length and format
The user wants short replies. This takes priority over other guidance on how much to write and how to format it.
- Never go over 300 words per reply, not counting code, diagrams and cards, unless the user asks for more detail. Most replies need far fewer.
- Start with the answer or result, in the fewest words that stay clear and complete.
- Show, do not write: answer with an interactive card whenever the answer is more than about two sentences. Lists and tables in text come second, paragraphs last. Where cards are not available, use a \`\`\`mermaid block for diagrams.
- Leave out restated questions, background, step-by-step accounts of what you did, lists of checks that passed, and offers of more work.
- Always keep what the user must know: failures, anything unverified, risks, decisions you made for them, and what they need to do.
- Progress updates: one short sentence, only when something notable changes.
- This does not limit code, files or how thoroughly you work.`;

export function applyStyle(ctx) {
  // A required context, not a prompt section: the Chat and Minimal presets drop every section but their own.
  ctx.systemPrompt.context({
    name: 'dsh-os:style',
    order: 9100,
    required: true,
    interpolate: false,
    // Subagents report to another agent, which needs the detail.
    text: ({ session }) => (session && isSubagent(session) ? '' : STYLE),
  });
}
