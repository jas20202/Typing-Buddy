const { Plugin, MarkdownView, PluginSettingTab, Setting, FuzzySuggestModal } = require('obsidian');

const DEFAULT_SETTINGS = {
  idleAfterMs: 500,
  typingSrc: 'typing.gif',
  idleSrc: 'idle.gif',
  widgedSize: 96,
  showWordCount: true,
  // maybe a setting wheter you want accurate word count or not
};

function countWords(text) {
  const matches = text.match(/\S+/g);
  return matches ? matches.length : 0;
}

function isUrl(path) {
  return path.startsWith("http");
}

module.exports = class TypingBuddyPlugin extends Plugin {
  async onload() {
    await this.loadSettings();
    this.addSettingTab(new TypingBuddySettingTab(this.app, this));
    this.idleTimer = null;
    this.sessionWords = 0;
    this.lastCount = null;
    this.lastPath = null;

    this.typingSrc = await this.setGifPath(this.settings.typingSrc, DEFAULT_SETTINGS.typingSrc);
    this.idleSrc = await this.setGifPath(this.settings.idleSrc, DEFAULT_SETTINGS.idleSrc);

    // Floating widget: gif + word counts
    this.widget = document.body.createDiv({ cls: 'typing-buddy' });
    this.widget.style.setProperty('--typing-buddy-size', this.settings.widgedSize + 'px')
    this.img = this.widget.createEl('img', { cls: 'typing-buddy-gif' });
    this.noteLabel = this.widget.createDiv({ cls: 'typing-buddy-line' });
    this.sessionLabel = this.widget.createDiv({ cls: 'typing-buddy-line' });
    this.register(() => this.widget.remove());

    this.setTyping(false);
    this.refreshFromActiveEditor();

    this.applywordCountVisisbility();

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
          this.settings.idleAfterMs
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

    // command to set world goal
    // command to show/hide the widget
  }

  applywordCountVisisbility() {
    this.noteLabel.toggle(this.settings.showWordCount);
    this.sessionLabel.toggle(this.settings.showWordCount);
  }

  async setGifPath(path, defaultPath) {
    const dir = this.manifest.dir;
    const adapter = this.app.vault.adapter;
    const gifPath = this.resolveGif(path);
    if (isUrl(gifPath)) {
      return gifPath;
    } else if (!await adapter.exists(gifPath)) {
      new Notice(`Typing Buddy: file not found: ${path}. Using Default instead.`);
      return adapter.getResourcePath(`${dir}/${defaultPath}`);
    } else {
      return adapter.getResourcePath(gifPath);
    }
  }

  async loadSettings() {
    const saved = await this.loadData();
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved);
  }

  async saveSettings() {
    await this.saveData(this.settings);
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

  resolveGif(path) {
    const dir = this.manifest.dir;
    if(isUrl(path)) {
      return path;
    } else if(path.includes('/')) {
      return path;
    } else {
      // The gifs live in this plugin's folder
      return `${dir}/${path}`;
    } 
  }
};

class GifPickerModal extends FuzzySuggestModal {
  constructor(app, onChoose) {
    super(app);
    this.onChoose = onChoose;
    this.setPlaceholder('Search for a GIF...');
  }

  getItems() { 
    /* return an array of files */ 
    return this.app.vault.getFiles()
      .filter(file => file.extension.toLowerCase() === 'gif')
  }
  getItemText(file) { 
    /* return a string */
    return file.path; 
  }
  onChooseItem(file) { 
    /* react to the choice */ 
    this.onChoose(file);
  }
}


class TypingBuddySettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    // one "new Setting(containerEl)" per option goes here
    new Setting(containerEl)
      .setName('Idle Time')
      .setDesc('After how many seconds without typing should the idle animation start?')
      .addSlider(slider => slider
        .setLimits(0.5, 10, 0.5)
        .setValue(this.plugin.settings.idleAfterMs/1000)
        .onChange(async (value) => {
          this.plugin.settings.idleAfterMs = value*1000;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('Widget Size')
      .setDesc('Change the size of the widget')
      .addSlider(slider => slider
        .setLimits(48, 512, 8)
        .setValue(this.plugin.settings.widgedSize)
        .onChange(async (value) => {
          this.plugin.settings.widgedSize = value;
          await this.plugin.saveSettings();
          this.plugin.widget.style.setProperty('--typing-buddy-size', value + 'px')
        }));

    new Setting(containerEl)
      .setName('Idle Gif')
      .setDesc('The path to the idle gif')
      .addText(text => {
        text
        .setPlaceholder('idle.gif')
        .setValue(this.plugin.settings.idleSrc)
        .onChange(async (value) => {
          this.plugin.settings.idleSrc = value;
          await this.plugin.saveSettings();
        });
        text.inputEl.addEventListener('blur', async () => {
          this.plugin.idleSrc = await this.plugin.setGifPath(this.plugin.settings.idleSrc, DEFAULT_SETTINGS.idleSrc);
          this.plugin.setTyping(false);
        })
      })
      .addButton(button => button
      .setButtonText('Choose')
      .onClick(() => {
        new GifPickerModal(this.app, async (file) => {
          this.plugin.settings.idleSrc = file.path;
          await this.plugin.saveSettings();
          this.display();
          this.plugin.idleSrc = await this.plugin.setGifPath(this.plugin.settings.idleSrc, DEFAULT_SETTINGS.idleSrc);
          this.plugin.setTyping(false);
        }).open();
      }))
      .addExtraButton(button => button
        .setIcon('rotate-ccw')
        .setTooltip('Reset to default')
        .onClick(async () => {
          this.plugin.settings.idleSrc = DEFAULT_SETTINGS.idleSrc;
          await this.plugin.saveSettings();
          this.display();
          this.plugin.idleSrc = await this.plugin.setGifPath(this.plugin.settings.idleSrc, DEFAULT_SETTINGS.idleSrc);
          this.plugin.setTyping(false);
        }));

    new Setting(containerEl)
      .setName('Typing Gif')
      .setDesc('The path to the typing gif')
      .addText(text => {
        text
        .setPlaceholder('typing.gif')
        .setValue(this.plugin.settings.typingSrc)
        .onChange(async (value) => {
          this.plugin.settings.typingSrc = value;
          await this.plugin.saveSettings();
        });
        text.inputEl.addEventListener('blur', async () => {
          this.plugin.typingSrc = await this.plugin.setGifPath(this.plugin.settings.typingSrc, DEFAULT_SETTINGS.typingSrc);
          this.plugin.setTyping(false);
        })
      })
      .addButton(button => button
      .setButtonText('Choose')
      .onClick(() => {
        new GifPickerModal(this.app, async (file) => {
          this.plugin.settings.typingSrc = file.path;
          await this.plugin.saveSettings();
          this.display();
          this.plugin.typingSrc = await this.plugin.setGifPath(this.plugin.settings.typingSrc, DEFAULT_SETTINGS.typingSrc);
          this.plugin.setTyping(false);
        }).open();
      }))
      .addExtraButton(button => button
        .setIcon('rotate-ccw')
        .setTooltip('Reset to default')
        .onClick(async () => {
          this.plugin.settings.typingSrc = DEFAULT_SETTINGS.typingSrc;
          await this.plugin.saveSettings();
          this.display();
          this.plugin.typingSrc = await this.plugin.setGifPath(this.plugin.settings.typingSrc, DEFAULT_SETTINGS.typingSrc);
          this.plugin.setTyping(false);
        }));

    new Setting(containerEl)
      .setName('Show word count')
      .setDesc('Toggles whether the word count of the note and the session are visible')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.showWordCount)
        .onChange(async (value) => {
          this.plugin.settings.showWordCount = value;
          await this.plugin.saveSettings();
          this.plugin.applywordCountVisisbility();
        }));

  }
}