# Talia voice script

Six short lines that Talia reads aloud in the "How it works" broadcast on the
home page. Record each line as its own audio file.

## Voice direction

Talia is a female evening-news anchor: warm, polished, confident and a little
playful. Think of a prime-time TV presenter who makes the audience smile, not
a robot reading text.

- Clear diction and a steady pace, with a natural pause at each full stop.
- A smile in the voice. Quick lines like "Tops." and "I blinked." should land
  lightly, with comic timing.
- American or British accent, whichever you prefer. Keep the same voice for
  all six lines.

## Lines

| File          | Segment        | Line                                                                                                                  |
| ------------- | -------------- | --------------------------------------------------------------------------------------------------------------------- |
| `talia-1.m4a` | Breaking       | Good evening, swipers! Fresh pools just dropped. Let's see what's hot.                                                |
| `talia-2.m4a` | Safety desk    | Our safety desk checks six things before you can even blink. I blinked. They were done.                               |
| `talia-3.m4a` | Red flag alert | Honeypot? Freeze authority? Red card. Hidden. You'll never even see it.                                               |
| `talia-4.m4a` | Field report   | Too busy for charts? I'll give you fifteen seconds. Tops. Starting... now.                                            |
| `talia-5.m4a` | Markets        | Like what you see? Swipe right. One dollar. Your wallet, your call.                                                   |
| `talia-6.m4a` | Going viral    | And that's the news! Swipe up, tap Share, and your friends get a Blink link to buy with their own wallet. Good night! |

## File format

- AAC (.m4a), ideally under 300 KB each. Any length that fits the line is fine.
- Put the six files in `public/voice/`, using exactly the file names above.
- The page detects them automatically. It plays the recordings on every
  device and keeps the browser's own voice as a backup.
- You must have the rights to use the voice publicly, for example the
  commercial-use terms of the voice service, or the speaker's permission.
