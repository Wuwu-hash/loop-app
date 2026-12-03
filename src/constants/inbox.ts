/**
 * The inbox and what is in each conversation — Figma nodes 1832:27943 and
 * 1832:26147.
 *
 * Written out rather than generated: these are conversations, and a thread made
 * of filler reads as filler the moment you open it. The design supplies the
 * handles, the previews and one full exchange (@munnaa); the rest are written to
 * follow from the preview the inbox already shows, so opening a chat says the
 * same thing the list promised.
 *
 * Streaks are not here: they live in `constants/streak.ts`, which is the one
 * place a backend would replace. A conversation is who it is with and what has
 * been said in it; how many days running that has gone on is a different fact
 * about it, and keeping the two apart is what lets the streak be swapped for a
 * real one without touching a single row of this.
 *
 * Avatars are drawn from the faces the app already ships. There are fewer of
 * those than there are handles here, so two conversations share a face — which
 * is a stand-in for artwork, not a claim that they are the same person.
 */

const FACES = {
  mauelch: require('../../assets/feed/avatars/mauelch.png'),
  sophie: require('../../assets/feed/avatars/sophiebeee.png'),
  noah: require('../../assets/feed/avatars/noah.png'),
  marie: require('../../assets/feed/avatars/marie.png'),
  jordan: require('../../assets/feed/avatars/jordan.png'),
  softgold: require('../../assets/feed/stories/avatar-softgold.png'),
  hazyhues: require('../../assets/feed/stories/avatar-hazyhues.png'),
  mara: require('../../assets/feed/stories/avatar-mara.png'),
  velvetnoon: require('../../assets/feed/stories/avatar-velvetnoon.png'),
} as const;

/** The two pictures the design's thread sends. */
const SENT_PHOTOS = [
  require('../../assets/search/cards/knit-blanket.png'),
  require('../../assets/search/cards/record-shop.png'),
];

export type ChatMessage = {
  id: string;
  /** Mine and on the right, or theirs and on the left. */
  mine: boolean;
  /** A message is words or pictures, never both. */
  body?: string;
  images?: number[];
  /** The clock beside the group this ends, as the design writes it. */
  at: string;
  /**
   * A day's name, if this message opens one. The divider is drawn before it —
   * so the first message of a thread carries no day and the rule only appears
   * where the conversation actually crosses over.
   */
  day?: string;
  /**
   * Who said it, in a conversation with more than two people in it. A key into
   * the chat's `people`. Absent in a one-to-one, where "not mine" is already
   * the whole answer.
   */
  from?: string;
};

/**
 * Which of the four filters a conversation answers to.
 *
 * "Primary" is not one of these: it is every conversation there is, which is
 * what the inbox opens on. The other three are a partition of the same list.
 */
export type ChatKind = 'direct' | 'group' | 'community';

export type Chat = {
  id: string;
  kind: ChatKind;
  handle: string;
  avatar: number;
  /** The line under the handle in the list: the last thing said. */
  preview: string;
  at: string;
  /** How many are waiting. Absent when the chat is read. */
  unread?: number;
  /** Whether it sits above the rule, in "Pinned chats". */
  pinned: boolean;
  /**
   * Everyone who speaks here, by the handle their messages carry. Only groups
   * and communities have this; a one-to-one has the other person's face on the
   * chat itself.
   */
  people?: Record<string, number>;
  messages: ChatMessage[];
};

export const CHATS: Chat[] = [
  {
    id: 'quietstorm',
    kind: 'direct',
    handle: '@quietstorm',
    avatar: FACES.sophie,
    preview: 'Sent you the moodboard, let me know what you think',
    at: '09:44am',
    unread: 6,
    pinned: true,
    messages: [
      { id: 'q1', mine: false, body: 'are you around this week?', at: 'Tue' },
      { id: 'q2', mine: true, body: 'from wednesday, yeah', at: 'Tue' },
      { id: 'q3', mine: true, body: 'what do you need', at: 'Tue' },
      {
        id: 'q4',
        mine: false,
        body: 'a second pair of eyes on the rebrand. the client keeps saying "warmer" and i keep making things beige',
        at: 'Tue',
      },
      { id: 'q5', mine: true, body: 'ha. beige is not warm, beige is just quiet', at: 'Tue' },
      { id: 'q6', mine: false, body: 'THANK you', at: 'Tue' },
      { id: 'q7', mine: false, body: 'i will send what i have', at: 'Tue' },
      { id: 'q8', mine: false, body: 'morning! did the brief land?', at: '09:12am', day: 'Today' },
      { id: 'q9', mine: true, body: 'it did, reading it now', at: '09:20am' },
      { id: 'q10', mine: true, body: 'the third page is the one doing the work', at: '09:21am' },
      { id: 'q11', mine: false, body: 'no rush. i pulled a few directions over the weekend', at: '09:41am' },
      { id: 'q12', mine: false, images: SENT_PHOTOS, at: '09:43am' },
      { id: 'q13', mine: false, body: 'Sent you the moodboard, let me know what you think', at: '09:44am' },
    ],
  },
  {
    id: 'noah',
    kind: 'direct',
    handle: '@noah.t',
    avatar: FACES.noah,
    preview: 'This is exactly the vibe I was going for!',
    at: '09:44am',
    unread: 3,
    pinned: true,
    messages: [
      { id: 'n1', mine: false, body: 'you up? i have a colour emergency', at: 'Yesterday' },
      { id: 'n2', mine: true, body: 'there is no such thing', at: 'Yesterday' },
      { id: 'n3', mine: false, body: 'there is when the deck is at 9am', at: 'Yesterday' },
      { id: 'n4', mine: true, body: 'okay. what are you working with', at: 'Yesterday' },
      { id: 'n5', mine: false, body: 'greys. so many greys', at: 'Yesterday' },
      { id: 'n6', mine: false, body: 'it looks like a tax form', at: 'Yesterday' },
      { id: 'n7', mine: true, body: 'sent you that palette', at: '09:30am', day: 'Today' },
      { id: 'n8', mine: true, body: 'the warm one, not the grey', at: '09:30am' },
      { id: 'n9', mine: true, body: 'put the green on the headings only, it falls apart everywhere else', at: '09:31am' },
      { id: 'n10', mine: false, body: 'oh', at: '09:42am' },
      { id: 'n11', mine: false, body: 'oh that is so much better', at: '09:43am' },
      { id: 'n12', mine: false, body: 'This is exactly the vibe I was going for!', at: '09:44am' },
    ],
  },
  {
    id: 'munnaa',
    kind: 'direct',
    handle: '@munnaa',
    avatar: FACES.softgold,
    preview: "Omg yes I'm so down, count me in!",
    at: '09:44am',
    pinned: true,
    /*
      The design's own exchange, kept word for word from 'okay i did NOT come
      here to be attacked' onward. What sits above it is written to lead into it
      — a thread that opens on the middle of an argument reads as a fragment.
    */
    messages: [
      { id: 'm0a', mine: false, body: 'did you actually watch it or did you scroll past it', at: '12:14' },
      { id: 'm0b', mine: true, body: 'i watched ALL of it', at: '12:16' },
      { id: 'm0c', mine: true, body: 'twice', at: '12:16' },
      { id: 'm0d', mine: false, body: 'then why did you say "it was fine"', at: '12:18' },
      { id: 'm0e', mine: false, body: 'fine. FINE', at: '12:18' },
      { id: 'm0f', mine: true, body: 'it was fine!!', at: '12:20' },
      { id: 'm1', mine: true, body: 'okay i did NOT come here to be attacked', at: '12:21' },
      { id: 'm2', mine: true, body: 'i came here for love and support', at: '12:22' },
      { id: 'm3', mine: false, body: "you are so dry sometimes i can't", at: '12:24', day: 'Today' },
      { id: 'm4', mine: false, images: SENT_PHOTOS, at: '12:25' },
      { id: 'm5', mine: true, body: 'me?? dry?? i am literally the funniest person you know', at: '12:29' },
      { id: 'm6', mine: false, body: 'the bar is in hell babes', at: '12:30' },
      { id: 'm7', mine: false, body: "i've met funnier toasters honestly", at: '12:30' },
      { id: 'm8', mine: false, body: 'Up your game', at: '12:30' },
      { id: 'm9', mine: true, body: 'and yet here we are', at: '12:33' },
      { id: 'm10', mine: true, body: 'anyway what are you doing later', at: '12:33' },
      { id: 'm11', mine: true, body: "don't say nothing because i will actually cry", at: '12:34' },
      { id: 'm12', mine: false, body: "Omg yes I'm so down, count me in!", at: '09:44am' },
    ],
  },
  {
    id: 'ryanwalks',
    kind: 'direct',
    handle: '@ryanwalks',
    avatar: FACES.jordan,
    preview: "Haha it's just sourdough toasted till crispy, nothing fancy!",
    at: '09:44am',
    pinned: false,
    messages: [
      { id: 'r1', mine: false, body: 'morning', at: '09:02am' },
      { id: 'r2', mine: false, body: 'breakfast is unreasonably good today', at: '09:02am' },
      { id: 'r3', mine: true, body: 'post it then, do not just tell me', at: '09:15am' },
      { id: 'r4', mine: false, body: 'already did', at: '09:20am' },
      { id: 'r5', mine: true, body: 'okay what is on that toast', at: '09:38am', day: 'Today' },
      { id: 'r6', mine: true, body: 'genuinely asking', at: '09:38am' },
      { id: 'r7', mine: true, body: 'it looks like it has been through something', at: '09:39am' },
      { id: 'r8', mine: false, body: "Haha it's just sourdough toasted till crispy, nothing fancy!", at: '09:44am' },
      { id: 'r9', mine: false, body: 'the trick is butter on both sides before it goes in', at: '09:44am' },
    ],
  },
  {
    id: 'theelenaa',
    kind: 'direct',
    handle: '@theelenaa',
    avatar: FACES.marie,
    preview: "Let's plan that hike for next weekend",
    at: '09:44am',
    pinned: false,
    messages: [
      { id: 't1', mine: false, body: 'i have been indoors for four days', at: 'Yesterday' },
      { id: 't2', mine: true, body: 'that is a medical situation', at: 'Yesterday' },
      { id: 't3', mine: false, body: 'it really is', at: 'Yesterday' },
      { id: 't4', mine: false, body: 'are you free saturday?', at: '09:30am', day: 'Today' },
      { id: 't5', mine: true, body: 'i think so, why', at: '09:35am' },
      { id: 't6', mine: false, body: 'because the weather is doing that thing where it is nice for exactly one day', at: '09:36am' },
      { id: 't7', mine: true, body: 'how long a walk are we talking', at: '09:40am' },
      { id: 't8', mine: false, body: 'short. mostly flat. i am lying about one of those', at: '09:41am' },
      { id: 't9', mine: true, body: 'which one', at: '09:42am' },
      { id: 't10', mine: false, body: "Let's plan that hike for next weekend", at: '09:44am' },
    ],
  },
  {
    id: 'creativegenius',
    kind: 'direct',
    handle: '@creativegenius',
    avatar: FACES.mauelch,
    preview: 'Linked it in my bio!',
    at: '09:44am',
    unread: 6,
    pinned: false,
    messages: [
      { id: 'c1', mine: true, body: 'the grade on your last set is ridiculous', at: 'Yesterday' },
      { id: 'c2', mine: false, body: 'thank you!! it took four goes', at: 'Yesterday' },
      { id: 'c3', mine: true, body: 'where can i find the preset', at: '09:20am', day: 'Today' },
      { id: 'c4', mine: true, body: 'or is it a trade secret', at: '09:20am' },
      { id: 'c5', mine: false, body: 'no secret, it is mostly just pulling the blues down', at: '09:42am' },
      { id: 'c6', mine: false, body: 'Linked it in my bio!', at: '09:44am' },
    ],
  },
  {
    id: 'sundayclub',
    kind: 'group',
    handle: '@thesundayclub',
    avatar: FACES.marie,
    preview: 'marie: someone bring the good speaker this time',
    at: '10:02am',
    unread: 12,
    pinned: true,
    people: { marie: FACES.marie, jordan: FACES.jordan, noah: FACES.noah },
    messages: [
      { id: 's1', mine: false, from: 'jordan', body: 'sunday. are we on', at: 'Yesterday' },
      { id: 's2', mine: false, from: 'marie', body: 'always on', at: 'Yesterday' },
      { id: 's3', mine: true, body: 'i can do after two', at: 'Yesterday' },
      { id: 's4', mine: false, from: 'noah', body: 'same, i have a thing in the morning', at: 'Yesterday' },
      { id: 's5', mine: false, from: 'jordan', body: 'roof or park', at: '09:55am', day: 'Today' },
      { id: 's6', mine: true, body: 'park. roof was a mistake last time', at: '09:58am' },
      { id: 's7', mine: false, from: 'noah', body: 'the roof was fine, you were cold', at: '09:59am' },
      { id: 's8', mine: true, body: 'i was cold BECAUSE of the roof', at: '10:00am' },
      { id: 's9', mine: false, from: 'marie', body: 'park it is', at: '10:01am' },
      { id: 's10', mine: false, from: 'marie', body: 'someone bring the good speaker this time', at: '10:02am' },
    ],
  },
  {
    id: 'flatmates',
    kind: 'group',
    handle: '@theflat',
    avatar: FACES.jordan,
    preview: "jordan: bin night. i'm not doing it again",
    at: '08:41am',
    pinned: false,
    people: { jordan: FACES.jordan, velvetnoon: FACES.velvetnoon },
    messages: [
      { id: 'f1', mine: false, from: 'velvetnoon', body: 'whose turn is it', at: 'Yesterday' },
      { id: 'f2', mine: false, from: 'jordan', body: 'not mine', at: 'Yesterday' },
      { id: 'f3', mine: true, body: 'not mine either', at: 'Yesterday' },
      { id: 'f4', mine: false, from: 'velvetnoon', body: 'so it is nobody. great. love that for us', at: 'Yesterday' },
      { id: 'f5', mine: false, from: 'jordan', body: "bin night. i'm not doing it again", at: '08:41am', day: 'Today' },
      { id: 'f6', mine: true, body: 'i did it twice in a row', at: '08:44am' },
      { id: 'f7', mine: true, body: 'i have receipts', at: '08:44am' },
    ],
  },
  {
    id: 'loopbuilders',
    kind: 'community',
    handle: '@loop.builders',
    avatar: FACES.mauelch,
    preview: 'New thread: what are you shipping this week?',
    at: 'Yesterday',
    unread: 48,
    pinned: false,
    people: { mauelch: FACES.mauelch, hazyhues: FACES.hazyhues, mara: FACES.mara },
    messages: [
      { id: 'b1', mine: false, from: 'mara', body: 'weekly thread is up', at: 'Tue' },
      { id: 'b2', mine: false, from: 'hazyhues', body: 'shipped the onboarding rewrite. six screens down to three', at: 'Tue' },
      { id: 'b3', mine: true, body: 'three? what went', at: 'Tue' },
      { id: 'b4', mine: false, from: 'hazyhues', body: 'the two nobody read', at: 'Tue' },
      { id: 'b5', mine: false, from: 'mauelch', body: 'this is the correct answer to every design question', at: 'Tue' },
      {
        id: 'b6',
        mine: false,
        from: 'mauelch',
        body: 'New thread: what are you shipping this week?',
        at: 'Yesterday',
        day: 'Yesterday',
      },
    ],
  },
  {
    id: 'filmphoto',
    kind: 'community',
    handle: '@filmphoto.co',
    avatar: FACES.softgold,
    preview: 'Portra 400 vs Gold 200 — the monthly argument',
    at: 'Yesterday',
    pinned: false,
    people: { softgold: FACES.softgold, mara: FACES.mara, velvetnoon: FACES.velvetnoon },
    messages: [
      { id: 'p1', mine: false, from: 'softgold', body: 'Portra 400 vs Gold 200 — the monthly argument', at: 'Yesterday' },
      { id: 'p2', mine: true, body: 'gold, and i will not be taking questions', at: 'Yesterday' },
      { id: 'p3', mine: false, from: 'mara', body: 'gold is portra for people in a hurry', at: 'Yesterday' },
      { id: 'p4', mine: false, from: 'velvetnoon', body: 'gold is portra for people with rent', at: 'Yesterday' },
      { id: 'p5', mine: true, body: 'okay that one hurt', at: 'Yesterday' },
      { id: 'p6', mine: false, from: 'softgold', body: 'shoot both, argue later', at: 'Yesterday' },
    ],
  },
];

/** The filters above the list, in the order the design draws them. */
export const INBOX_FILTERS = ['Primary', 'Direct', 'Groups', 'Communities'] as const;

export type InboxFilter = (typeof INBOX_FILTERS)[number];

/** Which kind each filter asks for. Primary asks for all of them. */
const OF: Record<Exclude<InboxFilter, 'Primary'>, ChatKind> = {
  Direct: 'direct',
  Groups: 'group',
  Communities: 'community',
};

/**
 * The conversations a filter shows.
 *
 * Primary is the whole inbox; the other three narrow it to one kind. The two
 * sections are applied *within* the answer rather than to the list as a whole,
 * so a filter whose chats are all unpinned draws one section and not an empty
 * "Pinned chats" rule above it.
 */
export function chatsFor(filter: InboxFilter): { pinned: Chat[]; rest: Chat[] } {
  const shown = filter === 'Primary' ? CHATS : CHATS.filter((c) => c.kind === OF[filter]);
  return {
    pinned: shown.filter((c) => c.pinned),
    rest: shown.filter((c) => !c.pinned),
  };
}
