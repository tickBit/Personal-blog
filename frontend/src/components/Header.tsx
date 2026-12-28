export function Header({
  onHome,
  onNew,
  error,
  onContact,
  showNew,
  errorMessage,
  authenticated,
  onLogout,
}: {
  onHome: () => void;
  onNew: () => void;
  error: boolean;
  onContact: () => void;
  showNew: boolean;
  errorMessage: string;
  authenticated: boolean;
  onLogout: () => void;
}) {
  const SCROLL_TEXT =
    "This site is a portfolio project in web development. Feel free to look around and read and react to the blog posts.";

  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-[var(--color-header)]">
      <div className="mx-auto max-w-3xl px-4 pt-5 pb-4 sm:px-6 sm:pt-10 sm:pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3 sm:items-baseline sm:pb-5">
        <button
          onClick={onHome}
          className="group flex flex-col gap-0.5 text-left cursor-pointer"
        >
          <span
            className="font-serif text-2xl font-semibold tracking-tight text-[var(--foreground)] group-hover:text-[var(--accent)] transition-colors"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Full-stack Notes
          </span>
          <span
            className="text-[11px] tracking-[0.12em] uppercase text-[var(--muted-foreground)]"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            A Portfolio Project
          </span>
        </button>
        {error === true ? (
           <div className="flex flex bg-red-100 items-right gap-4 text-[var(--muted-foreground)] transition-colors border-[var(--border)] px-3 py-1.5">
            Status:
            <div>
              {errorMessage}
            </div>
           </div>
                    )
                  : (
           <div className="flex flex bg-green-100 items-right gap-4 text-[var(--muted-foreground)] transition-colors border border-[var(--border)] px-3 py-1.5">
            Status:
            <div>
              Ok.
            </div>
          </div> 
        )}
         
        {authenticated && (
          <div className="flex items-center gap-4">
            {showNew && (
              <button
                onClick={onNew}
                className="flex items-center gap-1.5 text-[11px] tracking-[0.1em] uppercase text-[var(--muted-foreground)] hover:text-[var(--accent)] transition-colors cursor-pointer border border-[var(--border)] hover:border-[var(--accent)] px-3 py-1.5"
                style={{ fontFamily: "var(--font-mono)" }}
              >
                <span>+</span>
                <span>New Post</span>
              </button>
            )}
            <button onClick={onLogout} className="text-[11px] uppercase tracking-[0.1em] text-[var(--muted-foreground)] hover:text-[var(--accent)] cursor-pointer">
              Sign out
            </button>
          </div>
        )}
        {!authenticated && (
        <div className="flex items-right gap-4">
          <button onClick={ onContact }
            className="flex items-center gap-1.5 text-[11px] tracking-[0.1em] uppercase text-[var(--muted-foreground)] hover:text-[var(--accent)] transition-colors cursor-pointer border border-[var(--border)] hover:border-[var(--accent)] px-3 py-1.5"
            style={{ fontFamily: "var(--font-mono)" }}
          >
          <span>
            Contact
          </span>
          </button>
        </div>
        )}
      </div>
      <div className="mt-2 w-full min-w-0 overflow-hidden text-[11px] tracking-[0.1em] uppercase text-[var(--muted-foreground)]">
        <div className="w-max whitespace-nowrap animate-marquee motion-reduce:animate-none">
          {SCROLL_TEXT}
        </div>
      </div>
      </div>
    </header>
  );
}
