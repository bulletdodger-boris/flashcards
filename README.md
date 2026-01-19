# Pocket Flashcards

A minimal, mobile-friendly flashcard web app that saves cards locally on your device. Create two-sided cards, edit your library, and study with randomized sessions.

## Features
- Create, edit, and delete flashcards (front/back, 150 characters per side, text wraps).
- View your full library and jump into editing from the list.
- Start a study session choosing which side shows first; cards are shuffled every run.
- Flip cards to reveal the other side and move through the randomized stack.
- Data persists in `localStorage` (no backend required).
- Responsive layout tuned for iOS Safari and desktop browsers.

## Getting Started
1. Install dependencies
   ```bash
   npm install
   ```
2. Run the dev server
   ```bash
   npm run dev
   ```
   Vite will print a local and network URL you can open on your phone (same Wi‑Fi).
3. Build for production
   ```bash
   npm run build
   ```

## Notes
- All data stays on the device in `localStorage` under the key `flashcards-v1`.
- If you upgrade Node later, re-run `npm install` to refresh the lockfile.
