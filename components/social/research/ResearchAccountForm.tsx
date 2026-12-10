"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormSelect } from "@/components/ui/FormSelect";
import { SelectItem } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { addResearchAccountAction } from "@/app/(authenticated)/app/social/research/actions";
import type { FacebookResearchPage } from "@studio/contracts/social-research";
import { FacebookResearchPagePicker } from "./FacebookResearchPagePicker";
import { ResearchErrorAlert } from "./ResearchErrorAlert";
import type { ResearchCategoryView } from "@studio/contracts/research-categories";

export function ResearchAccountForm({
  categories = [],
  defaultCategoryId = null,
  canManage = false,
}: {
  categories?: ResearchCategoryView[];
  defaultCategoryId?: string | null;
  canManage?: boolean;
}) {
  const router = useRouter();
  const busy = useRef(false);
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState("instagram");
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string>();
  const [name, setName] = useState("");
  const [customName, setCustomName] = useState(false);
  const [facebookPage, setFacebookPage] = useState<FacebookResearchPage | null>(
    null,
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        setFacebookPage(null);
        setError(null);
        setErrorCode(undefined);
      }}
    >
      <DialogTrigger render={<Button />}>
        <PlusIcon />
        Add research account
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Follow an account’s work</DialogTitle>
          <DialogDescription>
            Save a public Facebook Page or professional Instagram account.
            Facebook Page search checks its identity with Meta. Saving an
            account does not fetch posts or start monitoring.
          </DialogDescription>
        </DialogHeader>
        <form
          className="app-section"
          onSubmit={(event) => {
            event.preventDefault();
            if (busy.current) return;
            busy.current = true;
            setError(null);
            setErrorCode(undefined);
            const data = new FormData(event.currentTarget);
            start(async () => {
              try {
                const result = await addResearchAccountAction({
                  platform,
                  identifier: data.get("identifier"),
                  name: data.get("name"),
                  notes: data.get("notes"),
                  categoryId:
                    data.get("categoryId") === "uncategorized"
                      ? null
                      : data.get("categoryId"),
                });
                if (!result.ok) {
                  setError(result.error);
                  setErrorCode(result.errorCode);
                  return;
                }
                setOpen(false);
                setFacebookPage(null);
                setName("");
                setCustomName(false);
                router.push(`/app/social/research?account=${result.id}`);
                router.refresh();
              } catch {
                setError("The account could not be saved. Try again.");
              } finally {
                busy.current = false;
              }
            });
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="research-platform">Platform</Label>
            <FormSelect
              id="research-platform"
              name="platform"
              value={platform}
              onValueChange={(value) => {
                setPlatform(value);
                setFacebookPage(null);
                setError(null);
                setErrorCode(undefined);
              }}
              disabled={pending}
            >
              <SelectItem value="instagram">Instagram</SelectItem>
              <SelectItem value="facebook">Facebook</SelectItem>
            </FormSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="research-name">Account label</Label>
            <Input
              id="research-name"
              name="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setCustomName(true);
              }}
              required
              maxLength={160}
              disabled={pending}
              placeholder="A business or creator you learn from"
            />
          </div>
          {platform === "facebook" ? (
            <FacebookResearchPagePicker
              canManage={canManage}
              disabled={pending}
              value={facebookPage}
              onChange={(page) => {
                setFacebookPage(page);
                if (page && (!customName || !name.trim()))
                  setName(page.name.slice(0, 160));
                setError(null);
                setErrorCode(undefined);
              }}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="research-identifier">Instagram username</Label>
              <Input
                id="research-identifier"
                name="identifier"
                required
                maxLength={100}
                disabled={pending}
                placeholder="@accountname"
              />
              <p className="text-xs text-muted-foreground">
                Public Business and Creator accounts only. Consumer and private
                accounts are not supported.
              </p>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-account-category">Category</Label>
            <FormSelect
              id="new-account-category"
              name="categoryId"
              defaultValue={defaultCategoryId ?? "uncategorized"}
              disabled={pending}
            >
              <SelectItem value="uncategorized">Uncategorized</SelectItem>
              {categories.map((category) => (
                <SelectItem value={category.id} key={category.id}>
                  {category.name}
                </SelectItem>
              ))}
            </FormSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="research-notes">
              What do you want to learn?{" "}
              <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="research-notes"
              name="notes"
              disabled={pending}
              maxLength={2000}
              placeholder="Audience, topics, hooks or formats to study"
            />
          </div>
          {error ? (
            <ResearchErrorAlert message={error} errorCode={errorCode} />
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={pending || (platform === "facebook" && !facebookPage)}
            >
              {pending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <PlusIcon />
              )}
              {pending ? "Saving account…" : "Save account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
