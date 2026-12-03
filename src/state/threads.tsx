import { createContext, useCallback, useContext, useMemo, useState } from 'react';

import {
  COMMENTS,
  GENERIC_COMMENTS,
  ME_AVATAR,
  ME_HANDLE,
  type Comment,
} from '../constants/feed';

/**
 * The threads, as they stand right now.
 *
 * `COMMENTS` is the thread every post was written with; this is what has been
 * said since. A post appears here only once something has been added to it, and
 * until then it reads straight from the constant — so nothing is copied into
 * state that has not changed, and the seed data stays the single description of
 * what a post starts with.
 *
 * It lives in memory and goes when the app reloads. That is the whole of the
 * persistence story for now, deliberately: everything below is the shape a
 * backend would slot into — one place that owns the thread, one call that adds
 * to it — so wiring a real one later means changing this file and little else.
 */
type Threads = Record<string, Comment[]>;

type Store = {
  /** The thread on a post, its own or the stand-in one. */
  thread: (postId: string) => Comment[];
  /** How many comments have been added to a post since it was drawn. */
  added: (postId: string) => number;
  /** Say something. With `parentId` it is a reply to that comment. */
  say: (postId: string, body: string, parentId?: string) => void;
};

const ThreadsContext = createContext<Store | null>(null);

export function useThreads(): Store {
  const store = useContext(ThreadsContext);
  if (!store) throw new Error('useThreads outside ThreadsProvider');
  return store;
}

/** What a post starts with, before anyone here has said anything. */
function seed(postId: string): Comment[] {
  return COMMENTS[postId] ?? GENERIC_COMMENTS;
}

/** One comment from you, on whatever you were looking at. */
function mine(body: string): Comment {
  return {
    // Time is a good enough id while this is the only thing making them: two
    // comments cannot be sent in the same millisecond by one thumb.
    id: `me-${Date.now()}`,
    handle: ME_HANDLE,
    avatar: ME_AVATAR,
    ago: 'Just now',
    body,
  };
}

/**
 * Put a reply under `parentId`, wherever in the thread it is.
 *
 * Replies nest one level on screen, so a reply to a reply joins the same run
 * under the comment they are both answering rather than starting a third tier
 * the layout has no room to draw. The comment being answered has its own count
 * bumped as well, which is what keeps its bubble honest: that count is read as
 * "replies you cannot see yet", and this one you can.
 */
function reply(list: Comment[], parentId: string, said: Comment): Comment[] {
  return list.map((c) => {
    if (c.id === parentId) {
      return { ...c, comments: (c.comments ?? 0) + 1, replies: [...(c.replies ?? []), said] };
    }
    if (c.replies?.some((r) => r.id === parentId)) {
      return { ...c, comments: (c.comments ?? 0) + 1, replies: [...c.replies, said] };
    }
    return c;
  });
}

export function ThreadsProvider({ children }: { children: React.ReactNode }) {
  const [threads, setThreads] = useState<Threads>({});
  const [counts, setCounts] = useState<Record<string, number>>({});

  const thread = useCallback((postId: string) => threads[postId] ?? seed(postId), [threads]);

  const added = useCallback((postId: string) => counts[postId] ?? 0, [counts]);

  const say = useCallback((postId: string, body: string, parentId?: string) => {
    const said = mine(body);

    setThreads((prev) => {
      const now = prev[postId] ?? seed(postId);
      // Yours goes to the top when it is a comment on the post: it is the one
      // thing on the page you already know the whereabouts of, and putting it
      // where you can see it is the only acknowledgement the thread gives.
      return { ...prev, [postId]: parentId ? reply(now, parentId, said) : [said, ...now] };
    });

    setCounts((prev) => ({ ...prev, [postId]: (prev[postId] ?? 0) + 1 }));
  }, []);

  const store = useMemo(() => ({ thread, added, say }), [thread, added, say]);

  return <ThreadsContext.Provider value={store}>{children}</ThreadsContext.Provider>;
}
