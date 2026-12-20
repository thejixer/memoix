# Integrating another app with Memoix

This guide describes how another mobile app can hand text to Memoix as a new memory draft. It covers the current deep-link contract, a sender example based on the sibling Taskix app (`minitrello`), and the details to check when either app changes.

## Current contract

Memoix registers the `memoix://` URL scheme and handles this route:

```text
memoix://memory-editor?text=<URL-encoded text>
```

The `text` query parameter is the draft content. Memoix opens the create-memory editor, puts that text in the input, and focuses the input. It does not save the memory automatically. An empty `text` parameter opens a blank create-memory editor. The scheme requires Memoix to be installed; there is no HTTPS fallback.

Memoix currently reads one `text` parameter. If the link contains the parameter more than once, the route uses the first value. Send exactly one value.

The receiver lives in `mobile/src/app/memory-editor.tsx`. It reads the parameter with Expo Router's `useLocalSearchParams` and passes the value to the memory editor as its initial content. Senders should use the URL format below and should not add their own extra encoding layer.

## Build the URL as a query parameter

Use `URLSearchParams` to serialize the parameter. Do not concatenate the draft into the URL unescaped.

```ts
export function memoixEditorUrl(text: string): string {
  const query = new URLSearchParams();
  query.set('text', text);
  return `memoix://memory-editor?${query.toString()}`;
}
```

For example, the text `I just #shave-d #self_care` is serialized with each `#` encoded as `%23`. When Memoix parses the query, the input receives the original text, including both hashes.

An unencoded `#` starts the URL fragment. For example, in `memoix://memory-editor?text=I just #shave-d`, the query value ends at `I just `; the rest is a fragment and is not part of `text`. This is URL syntax, so the receiver cannot reliably infer whether an unescaped fragment marker was intended as text.

`URLSearchParams` safely serializes other query-sensitive content, including ampersands, plus signs, question marks, Unicode, and line breaks. Let it encode the complete value. There is a receiver edge case for text containing a literal percent sign followed by two hexadecimal characters, described below.

### Known percent-sequence edge case

In the installed Expo Router version, query parsing uses `URLSearchParams`, then `useLocalSearchParams` calls `decodeURIComponent` on the parsed value. That second decoding step can change text that looks like a percent escape. For example, a draft containing the literal text `%2F` can arrive as `/`. A plain percent sign such as `50%` does not form a valid escape and is left alone.

The existing sender-side URL round-trip check cannot catch this: it checks `URLSearchParams` without passing the result through Memoix's route parameter handling. If an integration may send literal percent-escape-looking text, add a receiver-level regression case and resolve the extra decoding before treating the handoff as lossless. Avoid adding a sender-specific extra encoding layer as an undocumented workaround; it would make the contract depend on this receiver implementation detail.

## Open the link from the sender

In a React Native sender, open the generated URL with React Native's `Linking` API and handle a rejected open:

```ts
import { Linking } from 'react-native';

try {
  await Linking.openURL(memoixEditorUrl(draftText));
} catch (error) {
  // Keep the sender's content available and show an actionable error.
}
```

The sibling Taskix app (`minitrello`) uses this pattern in `mobile/src/domain/memoix.ts` and `mobile/src/ui/TaskModal.tsx`. It saves the task before opening Memoix, then archives the task only after `openURL` resolves. If opening fails, it leaves the task available and reports the error. This is a useful handoff pattern when the sender has an item that should be archived after a successful app launch.

An `openURL` success means the operating system accepted the request; it does not confirm that the user saved a memory in Memoix. Keep the source content until the user-visible handoff behavior is clear, and avoid treating launch success as proof of memory creation.

## Privacy and platform notes

- A custom-scheme URL is not encrypted. The text is carried in the URL, where OS tooling, diagnostics, or other link-handling components may expose it. Avoid putting sensitive content in a deep link unless that exposure is acceptable.
- Memoix must be installed and have the `memoix` scheme registered in its native build. On a device without Memoix, the sender should handle the failed open and preserve the draft in its own app.
- Test on both Android and iOS builds. A simulator or development client may differ from a standalone installed build in which app handles the scheme.
- A deep link creates a draft only. It does not bypass Memoix editing, validation, or the user's save action.

## Verification checklist for a new integration

1. Build the URL with `URLSearchParams` and set exactly one `text` value.
2. Round-trip the parameter with `new URLSearchParams(query).get('text')` and compare it with the original string.
3. Include a fixture such as `I just #shave-d #self_care & @home + 50%\nnext line` so the test covers hashes, ampersand, plus, percent, and a line break.
4. Include a separate literal `%2F` fixture and check it at the Memoix route/input boundary, not only through `URLSearchParams`. It currently exposes the receiver edge case described above.
5. On a device with Memoix installed, open the link while Memoix is closed and while it is already running. Confirm the input shows the complete original text and is focused.
6. Open a link with `text=` and confirm it opens a blank create-memory editor.
7. Test with Memoix unavailable (or simulate an `openURL` rejection). Confirm the sender displays a useful error and keeps the source content available.
8. Confirm the sender does not archive, delete, or mark its source item complete based only on a failed open. If it performs follow-up work after launch, document that `openURL` cannot prove the user saved the memory.

## When changing this contract

If Memoix changes its scheme, route, parameter name, or draft behavior, update this guide and the README, then update sender helpers and their tests in sibling projects. If a sender changes URL construction, retain a regression test that verifies the original string round-trips through `URLSearchParams`; include `#` in that fixture so a raw-fragment regression is caught.

Relevant Memoix code: `mobile/app.json` registers the scheme, and `mobile/src/app/memory-editor.tsx` receives the route parameter. The README's development section contains a short URL-construction example and links here for the full integration notes.
