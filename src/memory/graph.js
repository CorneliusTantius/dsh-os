// Notes and their [[wikilinks]] as graph data for the Memory page.
import { listNotes, readText } from './vault.js';

export const GRAPH_PATH = '/api/dsh-os/memory-graph';

export function buildGraph() {
  const notes = listNotes().map((note) => {
    const text = readText(note.path);
    const body = text.replace(/^---\n[\s\S]*?\n---\n+/, '').trim();
    return {
      id: `${note.folder}/${note.title}`,
      title: note.title,
      folder: note.folder,
      summary: (/^summary:[ \t]*(.*)$/m.exec(text)?.[1] ?? '').trim(),
      updated: (/^updated:[ \t]*(.*)$/m.exec(text)?.[1] ?? '').trim(),
      body: body.slice(0, 8000),
    };
  });

  const byName = new Map();
  for (const n of notes) byName.set(n.title.toLowerCase(), n.id);
  for (const n of notes) byName.set(n.id.toLowerCase(), n.id);

  const links = new Map();
  for (const n of notes) {
    for (const [, target] of n.body.matchAll(/\[\[([^\]|#]+)[^\]]*\]\]/g)) {
      const id = byName.get(target.trim().replace(/\.md$/, '').toLowerCase());
      if (!id || id === n.id) continue;
      const [source, other] = [n.id, id].sort();
      links.set(`${source}\n${other}`, { source, target: other });
    }
  }
  return { nodes: notes, links: [...links.values()] };
}
