import { Markdown as TiptapMarkdown } from '@tiptap/markdown';
import { Marked } from 'marked';

/**
 * Markdown in and out of a logbook editor, with a `marked` per editor. Tiptap's own extension adds
 * its rules to the app's single `marked` for each editor, which slows reads and keeps closed pages.
 */
export const Markdown = TiptapMarkdown.extend<{ readonly marked: Marked }>({
  addOptions() {
    return { ...this.parent?.(), marked: new Marked() };
  },
});
