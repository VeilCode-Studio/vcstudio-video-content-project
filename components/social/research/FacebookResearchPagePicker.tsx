"use client";
import { useRef, useState, useTransition } from "react";
import { CheckIcon, Loader2Icon, SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { findFacebookResearchPagesAction } from "@/app/(authenticated)/app/social/research/actions";
import type { FacebookResearchPage } from "@studio/contracts/social-research";
import { ResearchErrorAlert } from "./ResearchErrorAlert";
export function FacebookResearchPagePicker({
  disabled,
  value,
  onChange,
  canManage = false,
}: {
  disabled: boolean;
  value: FacebookResearchPage | null;
  onChange: (page: FacebookResearchPage | null) => void;
  canManage?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [pages, setPages] = useState<FacebookResearchPage[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [failure, setFailure] = useState<{
    error: string;
    errorCode?: string;
  } | null>(null);
  const [pending, start] = useTransition();
  const busy = useRef(false);
  function findPages() {
    if (busy.current || disabled || query.trim().length < 2) return;
    busy.current = true;
    setFailure(null);
    setPages(null);
    onChange(null);
    start(async () => {
      try {
        const result = await findFacebookResearchPagesAction({ query });
        if (result.ok) {
          setPages(result.pages);
          setHasMore(result.hasMore);
        } else setFailure(result);
      } catch {
        setFailure({
          error:
            "Page search could not finish. Check your connection and try again.",
        });
      } finally {
        busy.current = false;
      }
    });
  }
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Label htmlFor="facebook-page-search">Facebook Page link or name</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="facebook-page-search"
          value={query}
          maxLength={500}
          disabled={disabled || pending}
          placeholder="facebook.com/pagename or Page name"
          aria-describedby="facebook-page-help"
          onChange={(e) => {
            setQuery(e.target.value);
            setPages(null);
            setFailure(null);
            onChange(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              findPages();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={disabled || pending || query.trim().length < 2}
          aria-busy={pending}
          onClick={findPages}
        >
          {pending ? <Loader2Icon className="animate-spin" /> : <SearchIcon />}
          {pending ? "Finding Pages..." : "Find Page"}
        </Button>
      </div>
      <p id="facebook-page-help" className="text-xs text-muted-foreground">
        Paste the public Page homepage or search by name, then confirm the
        matching Page. You do not need to find its numeric ID. Personal profiles
        are not supported.
      </p>
      <input type="hidden" name="identifier" value={value?.id ?? ""} />
      {failure ? (
        <ResearchErrorAlert
          message={failure.error}
          errorCode={failure.errorCode}
          canManage={canManage}
        />
      ) : null}
      {pages?.length === 0 ? (
        <p role="status" className="rounded-xl border p-3 text-sm">
          No matching Pages were returned by Meta. Try the Page’s displayed
          name. No account has been added; this does not prove the Page does not
          exist.
        </p>
      ) : null}
      {pages?.length ? (
        <div
          className="space-y-2"
          role="group"
          aria-label="Matching Facebook Pages"
        >
          <p role="status" className="text-sm font-medium">
            Choose the Page you mean
          </p>
          {pages.map((page) => (
            <Button
              key={page.id}
              type="button"
              variant={value?.id === page.id ? "secondary" : "outline"}
              aria-pressed={value?.id === page.id}
              className="h-auto w-full justify-start gap-3 whitespace-normal py-3 text-left"
              disabled={disabled || pending}
              onClick={() => onChange(page)}
            >
              {value?.id === page.id ? (
                <CheckIcon className="shrink-0" />
              ) : (
                <SearchIcon className="shrink-0" />
              )}
              <span className="min-w-0">
                <span className="block">{page.name}</span>
                <span className="block break-all text-xs font-normal text-muted-foreground">
                  {page.url}
                </span>
              </span>
            </Button>
          ))}
          {hasMore ? (
            <p className="text-xs text-muted-foreground">
              Showing the first ten matches. Narrow the name if your Page is
              missing.
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            A match confirms the Page identity only. Meta may still restrict
            access to its posts.
          </p>
        </div>
      ) : null}
    </div>
  );
}
