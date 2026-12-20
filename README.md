# Typing Buddy

An Obsidian plugin that shows one GIF while you type and another while you pause, along with a live word count.

## Features

- Floating widget in the bottom-right corner of the window
- Shows `typing.gif` while you are typing
- Switches to `idle.gif` after 2 seconds without typing
- Word count for the current note
- Counter for words written this session (only goes up, deleting does not lower it)
- Command: **Reset words written this session**

## Installation

1. Create the folder `<your-vault>/.obsidian/plugins/typing-buddy/`.
2. Copy these files into it:
   - `main.js`
   - `manifest.json`
   - `styles.css`
3. Add your own GIFs to the same folder, named exactly:
   - `typing.gif`
   - `idle.gif`
4. In Obsidian, open *Settings -> Community plugins*, turn off Restricted Mode, reload, and enable **Typing Buddy**.

No Node.js or build step is needed. The plugin is plain JavaScript.

## Customization

| What | Where |
| --- | --- |
| Idle delay (default 2000 ms) | `IDLE_AFTER_MS` at the top of `main.js` |
| GIF size and widget position | `styles.css` (`.typing-buddy` and `.typing-buddy-gif`) |
| GIF files | Replace `typing.gif` and `idle.gif` in the plugin folder |

## How it works

- The `editor-change` event fires on every edit. The plugin then shows the typing GIF and restarts an idle timer.
- When the timer runs out, the idle GIF is shown again.
- Words are counted by splitting the note on whitespace, so Markdown symbols and frontmatter are included in the count.
- The session counter adds up only the positive changes in word count within the same note, so pasting large text counts as words written.

## Files

- `main.js` - plugin code
- `manifest.json` - plugin metadata (id, name, version)
- `styles.css` - widget styling
- `typing.gif`, `idle.gif` - your own images (not included)

## Known limitations

- Only works in the Markdown editor, not in Canvas or other view types.
- The word count is simple and does not exclude frontmatter or formatting symbols.
- Settings are not available yet, so changes require editing the files.