# Moon+ Reader text selection and highlights

Research note, 2026-12-13. Sources below are publisher-owned Moon+ Reader pages or the publisher's Google Play listing and reply. Quotes are short excerpts; details not stated by those sources are marked as inference or undocumented. No application code was changed.

## Findings

### Selection and context toolbar

- **Documented:** The publisher replied to a user asking how to extend a selection across pages: “Please drag the text selector to select text across pages. thanks!” ([Moon+ Reader on Google Play](https://play.google.com/store/apps/details?id=com.flyersoft.moonreader), publisher reply dated 23 April 2026, visible in the listing's reviews).
- **Not documented in the reviewed primary sources:** how selection is initially started, the toolbar/context menu's exact controls or layout, and whether selection is made by long-press, handle dragging, or another gesture. The reply confirms draggable selection handles/selectors for crossing pages, but does not describe the rest of the interaction.

### Choosing, recoloring, and removing highlights

- **Documented at feature level:** The publisher lists “Highlight, Annotation” among the app's functions ([official product page](https://www.moondownload.com/)). The Google Play listing likewise advertises highlighting and annotation ([publisher's Google Play listing](https://play.google.com/store/apps/details?id=com.flyersoft.moonreader)).
- **Not documented in the reviewed primary sources:** the available highlight colors, how a user picks a color, whether an existing highlight can be recolored, or the steps to remove one. The FAQ does not supply these instructions. No specific color palette or recoloring behavior can be established from the sources reviewed.

### Rendering and persistence

- **Documented:** The official FAQ acknowledges that “highlights on a PDF page” can become invisible because of a temporary hardware-rendering error, and recommends restarting the device or force-closing/restarting the app ([official FAQ](https://www.moondownload.com/faq.html), PDF rendering question). This describes a known display failure and workaround, not the normal highlight rendering implementation.
- **Documented:** The FAQ says a full backup through “Options - Backup” includes all books and reader settings; a per-book export is available via “Bookmarks dialog - Export - Export to file” ([official FAQ](https://www.moondownload.com/faq.html), “I have important highlights/notes, how to make backup for them?”).
- **Documented:** For Dropbox/WebDav sync, the FAQ says the reader continues syncing current-book “highlights/notes/bookmarks” in the background after syncing the reading position ([official FAQ](https://www.moondownload.com/faq.html), “How to sync my reading state between phone and tablet?”).
- **Inference, limited:** backup/export and sync documentation indicate highlights are represented as managed annotation/bookmark data that can be backed up and synced. The sources do not specify the local storage format, anchoring/reflow algorithm, rendering layer, data schema, or exact persistence timing. The product page's general description of visual options does not establish how highlight colors are rendered.

## Source-code availability

I found no publisher-provided source code or official source repository in the reviewed official site/help and Play listing. A [public GitHub repository named `moon-reader-plus/moon-reader`](https://github.com/moon-reader-plus/moon-reader) exists, but its visible contents describe a different-looking repository/documentation project and do not establish that it is the publisher's app source. I therefore do **not** treat it as Moon+ Reader implementation evidence. Conclusion: app source code was not identified as publicly available from primary publisher sources; this is a search finding, not proof that no private or unindexed source exists.

## Evidence boundary

Primary sources only support the claims labeled **Documented** above. I found no official documentation detailing the selection toolbar, highlight color selection/recolor/removal, or internal rendering/storage mechanics. No third-party guide or review is used as factual evidence in this note.
