# Writing workflows

Each workflow follows "Writing" in SKILL.md. The field names, modules and limits come from
`describeCollection`, never from memory.

## SEO fields

Pages and apartments. Fill in or correct the meta title and meta description per language.

1. Find the document the user means, or start from content check findings.
2. Look up the SEO fields in the top-level fields of `describeCollection` and read their
   current values in all languages.
3. Propose new text if the user asks for it. Guide values: meta title at most 60 characters,
   meta description 100 to 150 characters, counted as the user sees them. Show the count in
   the preview.
4. `set` on each changed field, per language as in SKILL.md.

## Translate

Pages and apartments: texts of existing fields and modules into `de` or `es` (or `en`).
Modules are not added, removed or moved. Casa texts are translated in "Accommodation data".

1. Find the document and the part the user means, or start from content check findings.
2. Call `describeCollection` with the `module` of each affected module to see which fields are
   translated. Fields that are not translated apply to all languages: leave them alone.
3. Read the document with `locale: "all"` to have the source text and the current target text.
4. Propose the translation; keep names, prices, links and formatting of the source. The user
   may edit it before confirming.
5. `set` on each translated field, path with the row `id`s from the document, in the target
   `locale`.

## FAQ

Change, add or remove questions and answers of an FAQ module on a page or apartment.

1. Find the document and its FAQ module; `describeCollection` with that `module` shows the
   list of entries, its fields, row limits, and whether rows can be added and removed.
2. **Change an entry:** `set` on its fields in one `locale`, path to the entry's row `id`.
3. **Add an entry:** `addRow` on the list, with values for every field of the row; translated
   fields need text for `en`, `de` and `es`. Ask for, or propose, all three and show them in
   the preview. Use `after` with a row `id` to insert it at a position, otherwise it goes to
   the end. `patchDocument` still needs a `locale`; use the user's language.
4. **Remove an entry:** `removeRow` with the path to its row `id`. Show the entry's question in
   all languages in the preview and say it is removed in all languages.
5. Changes of one document in one language may go together in one call, as previewed.

## Accommodation data

Casas: price, facts, amenities, and translations of casa texts (as in "Translate", steps 2
to 5).

1. Find the casa; read its top-level fields with `describeCollection` for `casas`, and the
   fields of the facts and amenities with `describeCollection` as listed there.
2. **Price:** each casa has exactly one price field; the facts on the website show that
   value. Change only that field, never a price in fact rows or text. If
   `describeCollection` marks it as not translated, the preview says "gilt für alle
   Sprachen".
3. **Facts and amenities:** `set` on the changed fields, path to the row `id`; add or remove
   rows only where `describeCollection` allows it, with `addRow` values for `en`, `de` and
   `es` as for FAQ.
4. If several casas change, preview, confirm and write each casa on its own.

## Create an entry

Use the collection's advertised create tool only for an explicitly requested new page, apartment, casa or footer content entry. Check for an existing match first. Read the create tool's input schema and use `describeCollection` for field and module choices. Collect the required initial content, including the initial layout where required. Use the locale and value shapes accepted by the create tool. Preview the title, language, initial blocks, content and media, then require explicit confirmation for this single create call. Respect access denials.

Read back the returned ID and verify what was stored. For additional translations or later changes, use the existing-document workflow with a fresh timestamp and confirmation. If the response is ambiguous, look for the entry before considering another create. Apply the session's deploy note and closing summary to created entries too.

## Insert a layout block

On an existing page or apartment, read the current layout IDs. Each collection offers its own blocks; take them from `describeCollection`. Confirm the position, either at the end or after a specific block. Look up the block type and fields with `describeCollection`. Build the `addBlock` operation with `blockType`, nested `values`, and optional `after: {id}`. Omit `path`, generated IDs and fields left to defaults. Include translations for en, de and es for supplied translated text, nested lists as arrays, and existing media IDs for the requested views. Resolve missing content or ambiguous media with the user before previewing. Show the position, content in each language, and shared layout impact. Submit through the existing-document workflow. An editor may edit permitted fields within a block. Inserting a block requires manager access.

## Edit existing content

Use `set` for individual fields in blocks and footer content entries. For lists, follow the FAQ row workflow where the collection description enables the corresponding row operation. Identify rows by their stored IDs and preview removals in all languages. For a media assignment, look up the existing file with the media find tool, confirm the intended file and viewport, and use its ID. Include changes to dependent settings in the same preview. Refer file uploads to the CMS; alt texts follow [Alt texts](#alt-texts).

## Alt texts

Alt texts of images and videos live in the media library only, per language. They are changed
with `setAltText`, not `patchDocument`. Media files have no versions: a saved text replaces the
old one for good.

1. Start from content check findings (`checkContent` with `collections: ["media"]`, narrowed
   to `locales` if the user names a language), or from a file the user names.
2. Read the file with `findMedia`: its `id`, `locale: "all"`, `depth: 0`. Keep `filename`,
   the current alt texts and `updatedAt` for `expectedUpdatedAt`.
3. Propose text only if the user asks for it: one short sentence per language saying what the
   picture or video shows, without "image of" and without keyword lists, the same meaning in
   `en`, `de` and `es`. You may not see the file itself: base the proposal on what the user
   says, the file name and where the file is used, ask the user to describe the picture when
   unsure, and say the proposal must be checked against the picture. Give the admin link
   (`https://payload.almaiso.es/admin/collections/media/<id>`) so the user can look at it.
4. **Preview:** file name, and per language the old and the new text. Say that the old text
   cannot be restored after saving.
5. **Confirm and write:** after an explicit "yes" to exactly this preview, call `setAltText`
   with `id`, `expectedUpdatedAt` and `altText` holding every previewed language, one call per
   file. Languages left out keep their text.
6. **Report** the saved languages from the result's `changes` and keep its `updatedAt`. Several
   files are previewed, confirmed and written one by one.
