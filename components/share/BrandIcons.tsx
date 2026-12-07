import { useId } from "react";

/*
 * Simple brand marks for the share menu, drawn on a 24 × 24 grid in each
 * brand's own colours. Used only to label "share to <app>" buttons.
 */

type P = { className?: string };

export function XLogo({ className }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="12" fill="#000" />
      <path
        transform="translate(5.6 5.6) scale(0.533)"
        fill="#fff"
        d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"
      />
    </svg>
  );
}

export function TelegramLogo({ className }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#26A5E4" />
      <path
        fill="#fff"
        d="M5.3 11.7l11.1-4.3c.5-.2 1 .1.8.9l-1.9 8.9c-.1.6-.5.8-1 .5l-2.8-2.1-1.4 1.3c-.2.2-.3.3-.6.3l.2-2.9 5.3-4.8c.2-.2 0-.3-.4-.1l-6.5 4.1-2.8-.9c-.6-.2-.6-.6.1-.9z"
      />
    </svg>
  );
}

export function WhatsAppLogo({ className }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#25D366" />
      <path
        d="M12 5.4a6.6 6.6 0 0 0-5.7 9.9L5.4 18.6l3.4-.9A6.6 6.6 0 1 0 12 5.4z"
        fill="none"
        stroke="#fff"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        fill="#fff"
        d="M10 9.1c-.1-.3-.3-.3-.4-.3h-.4c-.1 0-.4.1-.5.3-.2.2-.7.7-.7 1.6s.7 1.9.8 2c.1.1 1.4 2.2 3.5 3 1.7.7 2.1.6 2.4.5.4 0 1.2-.5 1.4-1 .2-.5.2-.9.1-1l-.4-.2-1.3-.6c-.2-.1-.3-.1-.4.1l-.6.7c-.1.1-.2.1-.4 0-.2-.1-.8-.3-1.5-1-.6-.5-1-1.1-1.1-1.3-.1-.2 0-.3.1-.4l.3-.3.2-.3v-.3l-.6-1.5z"
      />
    </svg>
  );
}

export function FacebookLogo({ className }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#0866FF" />
      <path
        fill="#fff"
        d="M13.4 24v-8.7h2.6l.4-3.1h-3V10.3c0-.9.3-1.5 1.5-1.5h1.6V6.1c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H7.8v3.1h2.6V24z"
      />
    </svg>
  );
}

export function RedditLogo({ className }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#FF4500" />
      <path d="M12 9.6l1.1-4.1 3.3.8" fill="none" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" />
      <circle cx="17.2" cy="6.5" r="1.3" fill="#fff" />
      <circle cx="6.6" cy="12" r="1.6" fill="#fff" />
      <circle cx="17.4" cy="12" r="1.6" fill="#fff" />
      <ellipse cx="12" cy="14.2" rx="6.4" ry="4.4" fill="#fff" />
      <circle cx="9.6" cy="13.6" r="1.05" fill="#FF4500" />
      <circle cx="14.4" cy="13.6" r="1.05" fill="#FF4500" />
      <path
        d="M9.7 16c1.4.9 3.2.9 4.6 0"
        fill="none"
        stroke="#FF4500"
        strokeWidth="0.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DiscordLogo({ className }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#5865F2" />
      <path
        fill="#fff"
        d="M7.3 7.8c1.4-.7 2.9-1 4.7-1s3.3.3 4.7 1c1 1.5 1.7 3.6 1.9 5.9-1.2.9-2.4 1.5-3.7 1.9l-.7-1.1c.5-.2.9-.4 1.2-.6l-.3-.2c-2 .9-4.2.9-6.2 0l-.3.2c.4.2.8.4 1.2.6l-.7 1.1c-1.3-.4-2.5-1-3.7-1.9.2-2.3.9-4.4 1.9-5.9z"
      />
      <ellipse cx="9.7" cy="12.1" rx="1.05" ry="1.2" fill="#5865F2" />
      <ellipse cx="14.3" cy="12.1" rx="1.05" ry="1.2" fill="#5865F2" />
    </svg>
  );
}

export function YouTubeLogo({ className }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#fff" />
      <rect x="4" y="7" width="16" height="10.6" rx="3" fill="#FF0000" />
      <path d="M10.4 9.6v5.4l4.6-2.7z" fill="#fff" />
    </svg>
  );
}

export function TikTokLogo({ className }: P) {
  const note =
    "M15.3 4.5c.3 1.6 1.4 2.8 3 3v2.2c-1.1 0-2.1-.3-3-.9v4.9c0 2.5-2 4.5-4.5 4.5s-4.5-2-4.5-4.5 2-4.5 4.5-4.5c.2 0 .4 0 .6.1v2.3c-.2-.1-.4-.1-.6-.1-1.2 0-2.2 1-2.2 2.2s1 2.2 2.2 2.2 2.2-1 2.2-2.2V4.5z";
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#000" />
      <path d={note} fill="#25F4EE" transform="translate(-0.6 -0.5)" />
      <path d={note} fill="#FE2C55" transform="translate(0.6 0.5)" />
      <path d={note} fill="#fff" />
    </svg>
  );
}

export function InstagramLogo({ className }: P) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <radialGradient id={`${id}-ig`} cx="30%" cy="107%" r="150%">
          <stop offset="0" stopColor="#fdf497" />
          <stop offset="0.05" stopColor="#fdf497" />
          <stop offset="0.45" stopColor="#fd5949" />
          <stop offset="0.6" stopColor="#d6249f" />
          <stop offset="0.9" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="12" fill={`url(#${id}-ig)`} />
      <rect x="6.4" y="6.4" width="11.2" height="11.2" rx="3.4" fill="none" stroke="#fff" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="2.7" fill="none" stroke="#fff" strokeWidth="1.5" />
      <circle cx="15.3" cy="8.7" r="0.85" fill="#fff" />
    </svg>
  );
}
