import { useState, useCallback, useEffect, useSyncExternalStore } from "react";
import { HttpStatusCode } from "axios";

import { Post } from "./types";
import PostList from "./components/PostList";
import PostReader from "./components/PostReader";
import PostEditor from "./components/PostEditor";
import Login from "./components/Login";
import { postService } from "./services/postService";
import { AUTH_CONNECTION_ERROR, authService } from "./services/authService";
import Contact from "./components/Contact";
import { useGuestAuth } from "./context/GuestContext";
import { Header } from "./components/Header";
import { STORAGE_KEY } from "./consts/auth";
import { PAGE_SIZE } from "./consts/post";

type View =
  | { kind: "list" }
  | { kind: "read"; id: string }
  | { kind: "edit"; id: string }
  | { kind: "create" }
  | { kind: "contact" }
  | { kind: "login" };

const initialView = (): View =>
  window.location.pathname === "/admin/login" ? { kind: "login" } : { kind: "list" };

const normalizePost = (post: Post): Post => ({
  ...post,
  id: String(post.id),
  tags: Array.isArray(post.tags) ? post.tags : [],
  emojis: Array.isArray(post.emojis) ? post.emojis : [0, 0, 0, 0, 0, 0, 0],
});

export default function App() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [view, setView] = useState<View>(initialView);
  const authenticated = useSyncExternalStore(authService.subscribe, authService.isAuthenticated);

  useEffect(() => {
    void authService.restoreSession();
  }, []);

  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [totalPosts, setTotalPosts] = useState(0);
  const [error, setError] = useState<boolean>(false);
  const [isEmojiAdded, setIsEmojiAdded] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  
  const { guestId, setGuestId, setHasAgreed, setIsAnswered } = useGuestAuth();
  
  const navigate = useCallback((v: View) => {
    setView(v);
    const path = v.kind === "login" ? "/admin/login" : "/";
    window.history.pushState({}, "", path);
    setDeleteConfirm(null);
    window.scrollTo(0, 0);
  }, []);

  function removeReactionIdentifier() {
    localStorage.removeItem(STORAGE_KEY);
    setGuestId(null);
    setHasAgreed(false);
    setIsAnswered(false);
  }
  
  useEffect(() => {
    const onPopState = () => setView(initialView());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  
  const login = async (username: string, password: string) => {
    const status = await authService.login(username, password);

    if (status >= 200 && status < 300) {
      setError(false);
      setErrorMessage("");
      navigate({ kind: "list" });
      return;
    }

    setError(true);

    if (status === HttpStatusCode.Unauthorized || status === HttpStatusCode.Forbidden) {
      setErrorMessage("Invalid username or password.");
    } else if (status === AUTH_CONNECTION_ERROR) {
      setErrorMessage("Could not connect to the server.");
    } else if (status >= 500) {
      setErrorMessage("Login service is temporarily unavailable.");
    } else {
      setErrorMessage("Login failed. Please try again.");
    }
  };

  const logout = async () => {
    navigate({ kind: "list" });
    try {
      await authService.logout();
    } catch {
      setError(true);
      setErrorMessage("Clear this site's cookies to finish signing out.");
    }
  };

  const deleteReactions = async(id: string) => {
    
      const status = await postService.deleteAllReactions(id);
      
      if (status >= 200 && status < 300) {
      currentPost!.emojis = [0, 0, 0, 0, 0, 0, 0];
      setError(false);
      setErrorMessage("");
      navigate({ kind: "read", id: id });
      return;
    }

    setError(true);

    if (status === HttpStatusCode.Unauthorized || status === HttpStatusCode.Forbidden) {
      setErrorMessage("You don't have persmission for that.");
    } else if (status === AUTH_CONNECTION_ERROR) {
      setErrorMessage("Could not connect to the server.");
    } else if (status >= 500) {
      setErrorMessage("Service is temporarily unavailable.");
    } else {
      setErrorMessage("Delete failed. Please try again.");
    }
    
  }
  
  const deletePost = async(id: string, page: number) => {
  
    const response = await postService.deletePost(id, page);
    
    if (typeof(response) === 'number' && response >= 400) {
      setError(true);
      return response;
    }
    if (response !== undefined && (typeof response !== 'number')) {
      setPosts(prev => prev.filter(post => post.id !== id));
      
      if (posts.length < 5) readPosts(page);
      
      setError(false);
      return 0;
    }
    else {
      // unknown error
      setError(true);
      setPosts([])
      return HttpStatusCode.InternalServerError;
    }
  }

  const readPosts = async (page: number) => {
    setIsLoadingPosts(true);
    try {
      const response = await postService.readPosts(page, PAGE_SIZE);

      if (typeof response === "number") {
        setError(true);
        setErrorMessage("Could not fetch the posts.");
        setPosts([]);
        return;
      }

      if (response && typeof response === "object" && "data" in response) {
        const payload = response.data as { totalElements?: number; content?: Post[] };
        const content = Array.isArray(payload.content)
          ? payload.content.map(normalizePost)
          : [];

        setError(false);
        setTotalPosts(payload.totalElements ?? 0);
        setPosts(content);
        return;
      }

      setError(true);
      setPosts([]);
    } finally {
      setIsLoadingPosts(false);
    }
  };
    
   const handleSave = useCallback(
    (data: Post | number) => {
      
      if (view.kind === "create") {
        
        if (typeof data !== "number" && data && typeof data === "object") {
          const savedPost = normalizePost(data as Post);
          setError(false);
          setPosts(prevPosts => [savedPost as Post, ...prevPosts]);
        }
        navigate({ kind: "list" });
        return;
      } else if (view.kind === "edit") {
        
        if (typeof data !== "number" && data && typeof data === "object") {
          
          // convert id to String in data
          const savedPost = normalizePost(data as Post);
          
          setPosts(prevPosts => [...prevPosts.map(post => post.id === savedPost.id ? savedPost as Post : post)]);
          setError(false);
          navigate({ kind: "read", id: savedPost.id });
          return;
        } else {
          setError(true);
          setErrorMessage("Could not create the post.");
          navigate({ kind: "list" });
          return;
        }
      }
    },
    [view, navigate]
  );

  const handleDelete = useCallback (
    async(id: string, page: number) => {
      if (deleteConfirm === id) {
        
        try {
          if (await deletePost(id, page) > 0) {
            setError(true);
            setErrorMessage("Could not delete the post.")
          } else {        
            setError(false);
            navigate({ kind: "list" });
          }
          setDeleteConfirm(null);
        } catch (err) {
          // unknown error
          setError(true);
          setErrorMessage("Could not delete the post.")
        }
        
      } else {
        setDeleteConfirm(id);
      }
    },
    [deleteConfirm, navigate]
  );
  
  const getAmountEmojis = async(id: string) => {
  
    const resp = await postService.getAmountOfEmojis(id);
    
    if (typeof resp === 'object') {
      setError(false);
      return resp;
    }
    
    setError(true);
    
    if (resp === HttpStatusCode.Unauthorized || resp === HttpStatusCode.Forbidden) {
        setErrorMessage("You don't have persmission for that.");
      } else if (resp === AUTH_CONNECTION_ERROR) {
        setErrorMessage("Could not connect to the server.");
      } else if (resp >= 500) {
        setErrorMessage("Service is temporarily unavailable.");
      } else {
        setErrorMessage("Delete failed. Please try again.");
      }
    return -1;
  };
  
  const setAmountEmoji = async(id: string, index: number, amount: number) => {
  
    const resp = await postService.postAmountOfEmoji(id, index, amount);
    if (resp >= 200 && resp < 300) {
      setError(false);
      return resp;
    }
    
    setError(true);
    
    if (resp === HttpStatusCode.Unauthorized || resp === HttpStatusCode.Forbidden) {
        setErrorMessage("You don't have persmission for that.");
      } else if (resp === AUTH_CONNECTION_ERROR) {
        setErrorMessage("Could not connect to the server.");
      } else if (resp >= 500) {
        setErrorMessage("Service is temporarily unavailable.");
      } else {
        setErrorMessage("Delete failed. Please try again.");
      }
    return -1;
  }
  
  const currentPost =
    (view.kind === "read" || view.kind === "edit")
      ? posts!.find((p) => p?.id === view.id) ?? null
      : null;
    
  useEffect(() => {
   
    readPosts(page); 
    
  }, [page, isEmojiAdded]);
  
  return (
    <>

    <Header
        error={error}
        onHome={() => navigate({ kind: "list" })}
        onContact={() => navigate({ kind: "contact"})}
        onNew={() => navigate({ kind: "create" })}
        showNew={view.kind !== "create" && view.kind !== "edit"}
        authenticated={authenticated}
        errorMessage={errorMessage}
        onLogout={logout}
      />
    <div className="min-h-screen bg-[var(--background)]">

      {/* sm:px-6 keeps small screens edge-to-edge enough while restoring a comfortable gutter on tablets and larger. */}
      <main className="mx-auto w-full max-w-3xl px-4 pt-36 pb-16 sm:px-6 sm:pt-32 sm:pb-24">
        
        
        {view.kind === "login" && <Login onLogin={login} onCancel={() => navigate({ kind: "list" })} />}
        {view.kind === "list" && (
          <PostList
            posts={posts}
            isLoading={isLoadingPosts}
            page={page}
            totalElements={totalPosts}
            onPageChange={setPage}
            onRead={(id) => navigate({ kind: "read", id: id.toString() })}
          />
        )}
        {view.kind === "read" && currentPost && (
          <PostReader
            authenticated={authenticated}
            onReaction={async (reaction: string) => {
              if (!currentPost) return -1;
              
              setIsEmojiAdded(false);
              const reactionIdentifier = localStorage.getItem(STORAGE_KEY);
              
              const status = await postService.reactToPost(
                  currentPost.id,
                  reaction,
              );

              if (status === HttpStatusCode.Ok) {
                  const storedIdentifier = localStorage.getItem(STORAGE_KEY);
                  if (reactionIdentifier && storedIdentifier &&
                      (storedIdentifier === reactionIdentifier || storedIdentifier.startsWith(`${reactionIdentifier}-`))) {
                      localStorage.setItem(STORAGE_KEY, `${storedIdentifier}-${currentPost.id}`);
                  }

                  setIsEmojiAdded(true);
                  return status;
              }

              if (status === HttpStatusCode.TooManyRequests) {
                  setErrorMessage("Too many requests. Please try again later.");
              } else {
                  setErrorMessage("Reaction could not be saved.");
              }

              setError(true);
              return status;
              
            }}
            post={currentPost}
            onEdit={authenticated ? () => navigate({ kind: "edit", id: currentPost!.id.toString() }) : undefined}
            onDelete={authenticated ? () => handleDelete(currentPost!.id, page) : undefined}
            deleteConfirm={deleteConfirm === currentPost.id}
            onCancelDelete={() => setDeleteConfirm(null)}
            onDeleteReactions={() => deleteReactions(currentPost!.id)}
            onGetEmojiAmounts={(id) => getAmountEmojis(id)}
            onSetAmountEmoji={(id, index, amount) => setAmountEmoji(id, index, amount)}
          />
        )}
        {view.kind === "create" && authenticated && (
          <PostEditor
            post={null}
            page={page}
            onSave={ handleSave }
            onCancel={() => navigate({ kind: "list" })}
          />
        )}
        {view.kind === "edit" && currentPost && authenticated && (
          <PostEditor
            post={currentPost}
            page={page}
            onSave={handleSave}
            onCancel={() => navigate({ kind: "read", id: currentPost!.id.toString() })}
          />
        )}
        {view.kind === "contact" && (
          <Contact
            onCancel={() => navigate({ kind: "list"})}
          />
        )}
        {guestId && (
          <details className="fixed bottom-4 right-4 z-20 max-w-[calc(100%-2rem)] rounded-lg border border-[var(--border)] bg-[var(--background)] text-sm shadow-md">
            <summary className="cursor-pointer px-3 py-2">
              Reaction settings / Reaktioasetukset
            </summary>
            <div className="border-t border-[var(--border)] px-3 py-2">
              <button type="button" className="cursor-pointer underline" onClick={removeReactionIdentifier}>
                Remove reaction identifier / Poista reaktiotunniste
              </button>
            </div>
          </details>
        )}
      </main>
    </div>
    </>
  );
}

