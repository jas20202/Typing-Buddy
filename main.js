const { Plugin, MarkdownView } = require('obsidian');

// How long (ms) after your last keystroke before the "idle" gif appears
const IDLE_AFTER_MS = 500;

function countWords(text) {
  const matches = text.match(/\S+/g);
  return matches ? matches.length : 0;
}

module.exports = class TypingBuddyPlugin extends Plugin {
  async onload() {
    this.idleTimer = null;
    this.sessionWords = 0;
    this.lastCount = null;
    this.lastPath = null;

    // The gifs live in this plugin's folder
    const dir = this.manifest.dir;
    const adapter = this.app.vault.adapter;
    this.typingSrc = adapter.getResourcePath(`${dir}/typing.gif`);
    this.idleSrc = adapter.getResourcePath(`${dir}/idle.gif`);

    // Floating widget: gif + word counts
    this.widget = document.body.createDiv({ cls: 'typing-buddy' });
    this.img = this.widget.createEl('img', { cls: 'typing-buddy-gif' });
    this.noteLabel = this.widget.createDiv({ cls: 'typing-buddy-line' });
    this.sessionLabel = this.widget.createDiv({ cls: 'typing-buddy-line' });
    this.register(() => this.widget.remove());

    this.setTyping(false);
    this.refreshFromActiveEditor();

    // Fires on every change in the editor (typing, deleting, pasting)
    this.registerEvent(
      this.app.workspace.on('editor-change', (editor, info) => {
        const path = info && info.file ? info.file.path : null;
        const count = countWords(editor.getValue());

        if (path === this.lastPath && this.lastCount !== null) {
          const delta = count - this.lastCount;
          if (delta > 0) this.sessionWords += delta;
        }
        this.lastPath = path;
        this.lastCount = count;

        this.showCounts(count);
        this.setTyping(true);

        window.clearTimeout(this.idleTimer);
        this.idleTimer = window.setTimeout(
          () => this.setTyping(false),
          IDLE_AFTER_MS
        );
      })
    );

    // Update the count when you switch notes
    this.registerEvent(
      this.app.workspace.on('active-leaf-change', () =>
        this.refreshFromActiveEditor()
      )
    );
    this.registerEvent(
      this.app.workspace.on('file-open', () => this.refreshFromActiveEditor())
    );

    // Optional: command to reset the "written this session" counter
    this.addCommand({
      id: 'reset-session-words',
      name: 'Reset words written this session',
      callback: () => {
        this.sessionWords = 0;
        this.showCounts(this.lastCount || 0);
      },
    });
  }

  onunload() {
    window.clearTimeout(this.idleTimer);
  }

  setTyping(isTyping) {
    const src = isTyping ? this.typingSrc : this.idleSrc;
    if (this.img.getAttribute('src') !== src) this.img.setAttribute('src', src);
  }

  showCounts(noteCount) {
    this.noteLabel.setText(`Note: ${noteCount} words`);
    this.sessionLabel.setText(`Written this session: ${this.sessionWords}`);
  }

  refreshFromActiveEditor() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) return;
    const count = countWords(view.editor.getValue());
    this.lastPath = view.file ? view.file.path : null;
    this.lastCount = count;
    this.showCounts(count);
  }
};
