import { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { COLLECTIONS, postImage, type Collection } from '../constants/collections';

/**
 * The bookmark collections, as they stand right now.
 *
 * `COLLECTIONS` is what the reader had already collected; this is what has been
 * saved since. Like the thread store it lives in memory and goes when the app
 * reloads — and like that one, it is shaped so a backend would slot in behind
 * it: one place owns the collections, one call adds to them.
 *
 * The list is kept in **most-recently-saved-to order**, newest first. That is
 * the order the pickers read: the long-press panel only has room for three, and
 * the three worth offering are the ones the reader has been using. Saving moves
 * a collection to the front; creating one puts it there.
 */
type Store = {
  collections: Collection[];
  /** The two most recent pictures in a collection, for its preview. */
  previews: (collectionId: string) => number[];
  /** Which collection a post is in, if any. */
  savedIn: (itemId: string) => string | undefined;
  /**
   * Put a post in a collection. Saving again moves it rather than duplicating,
   * and the collection saved to comes to the front of the list.
   */
  save: (itemId: string, collectionId: string) => void;
  /** Take a post out of whichever collection holds it. */
  unsave: (itemId: string) => void;
  /** Start a named collection with a post already in it. Returns the new one. */
  create: (itemId: string, name: string) => Collection;
};

const CollectionsContext = createContext<Store | null>(null);

export function useCollections(): Store {
  const store = useContext(CollectionsContext);
  if (!store) throw new Error('useCollections outside CollectionsProvider');
  return store;
}

/** How many pictures a collection shows in the picker. */
const PREVIEW = 2;

export function CollectionsProvider({ children }: { children: React.ReactNode }) {
  const [collections, setCollections] = useState<Collection[]>(COLLECTIONS);

  const previews = useCallback(
    (collectionId: string) => {
      const found = collections.find((c) => c.id === collectionId);
      if (!found) return [];
      // Only the ones we have a picture for: a saved post with no artwork we
      // can reach should leave the slot to the next one along rather than
      // punching a hole in the stack.
      return found.items
        .map(postImage)
        .filter((img): img is number => img !== undefined)
        .slice(0, PREVIEW);
    },
    [collections],
  );

  const savedIn = useCallback(
    (itemId: string) => collections.find((c) => c.items.includes(itemId))?.id,
    [collections],
  );

  const save = useCallback((itemId: string, collectionId: string) => {
    setCollections((prev) => {
      const next = prev.map((c) => {
        // Out of wherever it was, and in at the front of where it is going: a
        // post lives in one collection, and the newest thing saved is what the
        // preview should show.
        const without = c.items.filter((id) => id !== itemId);
        return c.id === collectionId
          ? { ...c, items: [itemId, ...without] }
          : { ...c, items: without };
      });

      // And the collection itself to the front of the list, so the three the
      // long-press panel offers are the three in use.
      const to = next.find((c) => c.id === collectionId);
      return to ? [to, ...next.filter((c) => c !== to)] : next;
    });
  }, []);

  const unsave = useCallback((itemId: string) => {
    setCollections((prev) =>
      prev.map((c) => ({ ...c, items: c.items.filter((id) => id !== itemId) })),
    );
  }, []);

  const create = useCallback((itemId: string, name: string) => {
    // Built here rather than inside the updater so the caller gets the same
    // object the store took — it needs the name for the toast, and the id if it
    // wants to say anything else about where the post went.
    const made: Collection = { id: `made-${Date.now()}`, name, items: [itemId] };
    setCollections((prev) => [
      made,
      ...prev.map((c) => ({ ...c, items: c.items.filter((id) => id !== itemId) })),
    ]);
    return made;
  }, []);

  const store = useMemo(
    () => ({ collections, previews, savedIn, save, unsave, create }),
    [collections, previews, savedIn, save, unsave, create],
  );

  return <CollectionsContext.Provider value={store}>{children}</CollectionsContext.Provider>;
}
