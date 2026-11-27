// Two-Sentence Horror — u-suroto-two-sentence-horror-acea9253
// Pure Node.js standard library only. No network, no child processes,
// no external binaries. Writes the story to /output/entry.txt
// deterministically, validates it before writing, and reads the file
// back to verify it is byte-identical to what was written.
//
// Revision 2: stricter validation — any control character other than a
// single trailing newline is rejected outright; sentences are counted by
// splitting on true sentence boundaries (a run of . ! ? followed by
// whitespace or end of text, so the periods inside "a.m." do not split
// a sentence); and the read-back check compares raw bytes as well as
// the decoded string and the byte length.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const STORY =
  "Every night at 2 a.m., the logbook in the abandoned lighthouse on Point Reyes gains a new line in my handwriting. " +
  "Tonight's line is dated tomorrow.";

const MAX_CHARS = 400;
const EXPECTED_SENTENCES = 2;

function rejectControlCharacters(text) {
  // Every control character (U+0000–U+001F, U+007F) is forbidden, with
  // one exception: a single trailing newline (U+000A) at the very end.
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const isControl = code < 0x20 || code === 0x7f;
    if (!isControl) continue;
    const isSingleTrailingNewline =
      code === 0x0a && i === text.length - 1 && !text.endsWith("\n\n");
    if (!isSingleTrailingNewline) {
      throw new Error(
        `story contains forbidden control character U+${code
          .toString(16)
          .padStart(4, "0")} at index ${i}`
      );
    }
  }
}

function splitSentences(text) {
  // Split on sentence boundaries: a run of sentence-ending punctuation
  // (. ! ?) that is followed by whitespace or the end of the text.
  // Abbreviation periods such as the ones in "a.m." are followed by a
  // comma or a letter, so they do not split a sentence.
  const parts = text.split(/(?<=[.!?])(?=\s|$)/);
  return parts.map((part) => part.trim()).filter((part) => part.length > 0);
}

function countSentences(text) {
  return splitSentences(text).length;
}

function validate(text) {
  if (typeof text !== "string" || text.length === 0) {
    throw new Error("story must be non-empty text");
  }
  if (text.trim().length === 0) {
    throw new Error("story must not be only whitespace");
  }
  if (text.length > MAX_CHARS) {
    throw new Error(
      `story is ${text.length} characters, over the ${MAX_CHARS} limit`
    );
  }
  rejectControlCharacters(text);
  const sentences = splitSentences(text);
  if (sentences.length !== EXPECTED_SENTENCES) {
    throw new Error(
      `story has ${sentences.length} sentences, expected exactly ${EXPECTED_SENTENCES}`
    );
  }
  for (const sentence of sentences) {
    if (!/[.!?]$/.test(sentence)) {
      throw new Error(
        `sentence does not end with sentence-ending punctuation: ${JSON.stringify(sentence)}`
      );
    }
  }
}

validate(STORY);

const outPath = "/output/entry.txt";
mkdirSync("/output", { recursive: true });
writeFileSync(outPath, STORY, "utf8");

// Read back as raw bytes first: the file must be byte-identical.
const writtenBytes = Buffer.from(STORY, "utf8");
const readBytes = readFileSync(outPath);
if (!readBytes.equals(writtenBytes)) {
  throw new Error("verification failed: /output/entry.txt bytes differ from the story");
}
if (readBytes.length !== writtenBytes.length) {
  throw new Error(
    `verification failed: byte length mismatch (file ${readBytes.length}, expected ${writtenBytes.length})`
  );
}
const readBack = readBytes.toString("utf8");
if (readBack !== STORY) {
  throw new Error("verification failed: /output/entry.txt text differs from the story");
}
// The file on disk must pass the same validation as the story itself.
validate(readBack);

const charCount = STORY.length;
const sentenceCount = countSentences(STORY);
console.log(
  `OK: wrote ${outPath} — ${charCount} characters, ${sentenceCount} sentences, ${writtenBytes.length} bytes, verified byte-identical`
);
