// What changed in each release, in plain words for people who use the app (not developers). Pure: no React.
// Every chores/release-X.Y.Z PR adds its version at the top. Write it the way you'd tell a friend: what they can
// now do and where, no technical terms (no "sync", "cache", "database", "soft delete").
import { isNewer } from './version.ts'

export type ChangelogEntry = {
  version: string
  items: { title: string; text: string }[]
}

/** Newest first. */
export const changelog: ChangelogEntry[] = [
  {
    version: '0.2.3',
    items: [
      {
        title: 'Pick a category from a searchable list',
        text: 'When you add an expense, the category is now a list you can search, with an Expense and Income switch above it. It starts on the category you used last, so the ones you use often are one tap away. Date and Note also have their own titles now.',
      },
      {
        title: 'Categories show first in your lists',
        text: 'Each item in your lists now shows its category as the title, with your note underneath.',
      },
      {
        title: 'A tidier amount keypad',
        text: 'The keypad has wider, easier to tap keys that line up neatly, and the numbers now slide in as you type. The sum you are adding up stays above the amount without moving things around.',
      },
      {
        title: 'Your carried-over balance shows again',
        text: 'The balance carried over from earlier months was missing on some phones. It now shows up on the Home card as it should.',
      },
      {
        title: 'Smaller fixes',
        text: 'The Custom option when you set up a repeating payment now fits on small screens, and long lists have a slimmer scroll bar that matches the app colours.',
      },
    ],
  },
  {
    version: '0.2.2',
    items: [
      {
        title: 'Your balance carries over to the next month',
        text: 'The card at the top of Home now adds what was left over from the months before. If you ended November with RM 900 to spare, December starts with it, and if you overspent, December starts with that amount owed. A line under the number tells you how much came from earlier months.',
      },
    ],
  },
  {
    version: '0.2.1',
    items: [
      {
        title: 'Add up amounts as you type',
        text: 'In the amount field you can now type something like 2.80 + 8.50 and get the total. You can also subtract, multiply and divide. On your phone use the keypad, and on a computer just type on your keyboard.',
      },
      {
        title: 'Adding and editing is a full page',
        text: 'Adding or editing an expense, a repeating payment or a group expense now opens a full page with a back button. The keypad has its own panel that opens when you tap the amount.',
      },
    ],
  },
  {
    version: '0.2.0',
    items: [
      {
        title: 'See what you spend each day',
        text: 'There is a new Insights tab next to Home. It shows the month as a calendar, with each day coloured by how much you spent. Tap a day to see the exact amount.',
      },
      {
        title: 'Do weekends cost you more?',
        text: 'Insights also tells you whether weekends or weekdays cost you more, and by how many times, for each of the last six months. You can leave out repeating payments like rent to see your everyday spending.',
      },
    ],
  },
  {
    version: '0.1.5',
    items: [
      {
        title: 'A cleaner bottom bar in dark mode',
        text: 'The bar at the bottom no longer shows a bright band in dark mode. It now has a softer edge and a calmer highlight on the tab you are on.',
      },
    ],
  },
  {
    version: '0.1.4',
    items: [
      {
        title: 'Pick a look for the app',
        text: 'In Settings, choose Style to switch between Kira, Supabase, Linear, Notion and Paper. Each one has its own colours, corners, spacing and fonts, and works in light and dark.',
      },
      {
        title: 'A glassier bottom bar',
        text: 'The bar at the bottom now looks like frosted glass, with a soft shine and a glowing edge.',
      },
    ],
  },
  {
    version: '0.1.3',
    items: [
      {
        title: 'Add an amount with a keypad',
        text: 'When you add an expense on your phone, a number keypad sits right above Save, so the keyboard no longer pushes the page around.',
      },
      {
        title: 'New splits, one step at a time',
        text: 'Splitting a bill now goes Who, What, Review. Each step tells you what is still missing before you can move on.',
      },
      {
        title: 'See who still owes you',
        text: 'Your groups and splits now show what is still owed, or "Settled". On a split, tick "Paid" when someone pays you back.',
      },
      {
        title: 'Clearer foreign amounts',
        text: 'When you add an expense in another currency, the amount in RM now shows big under the amount you typed.',
      },
      {
        title: 'Smaller touches',
        text: 'Pick a category with one tap. Settings is sorted into sections. Save always says what is missing. The date is now a small "Today" chip, and recurring payments are simpler to edit.',
      },
    ],
  },
  {
    version: '0.1.2',
    items: [{ title: 'Small improvements', text: 'A few small fixes to make the app smoother to use.' }],
  },
  {
    version: '0.1.1',
    items: [
      {
        title: 'Undo a delete',
        text: 'Deleted something by mistake? Tap Undo on the message at the top of the screen, within a few seconds, and it comes back.',
      },
      {
        title: 'Swipe between pages',
        text: 'Slide your finger left or right to move to the next page. The page follows your finger, so you can peek and change your mind.',
      },
      {
        title: 'Clearer messages',
        text: 'When you copy a link or save a file, a short message at the top lets you know it worked.',
      },
      {
        title: "What's new",
        text: 'After each update, this page shows what changed. You can read it again any time in Settings.',
      },
    ],
  },
]

/** Entries up to the installed version (newer ones are written ahead of their release). */
export const releasedEntries = (current: string, entries = changelog) => entries.filter((e) => !isNewer(e.version, current))

/**
 * What to show after an update: the released entries newer than the version this device last saw.
 * Nothing on a fresh install (`lastSeen` null): there's nothing new to someone who just started.
 */
export const newEntries = (lastSeen: string | null, current: string, entries = changelog) =>
  lastSeen === null ? [] : releasedEntries(current, entries).filter((e) => isNewer(e.version, lastSeen))
