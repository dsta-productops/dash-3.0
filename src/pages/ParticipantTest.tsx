// @ts-nocheck
import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { MousePointerClick } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { HttpError, hmTestApi, type PublicTest } from "@/heatmap/api";

type State =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "error" }
  | { kind: "ready"; test: PublicTest }
  | { kind: "declined" };

/**
 * What a participant sees at /t/:id: the task and what is recorded, on one screen, then the prototype opens.
 * Public: participants never sign in. Nothing is recorded until they agree.
 */
const ParticipantTest: React.FC = () => {
  const { id } = useParams();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [joining, setJoining] = useState(false);
  const [joinFailed, setJoinFailed] = useState<string | null>(null);
  // Set at once (state updates wait for the next render): a quick double click must register one participant, not two.
  const starting = useRef(false);

  useEffect(() => {
    let live = true;
    hmTestApi.info(id!)
      .then((test) => live && setState({ kind: "ready", test }))
      .catch((e) => live && setState({ kind: e instanceof HttpError && e.status === 404 ? "missing" : "error" }));
    return () => { live = false; };
  }, [id]);

  async function start() {
    if (starting.current) return;
    starting.current = true;
    setJoining(true); setJoinFailed(null);
    try {
      // Designers can pre-label a participant by adding ?p=P1 to the link.
      const label = new URLSearchParams(window.location.search).get("p") ?? undefined;
      const { url } = await hmTestApi.join(id!, label);
      window.location.assign(url);
    } catch (e) {
      setJoinFailed(e instanceof HttpError && e.status === 409 ? "This test has reached its limit of participants." : "Check your connection and try again.");
      setJoining(false);
      starting.current = false; // they may try again
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl items-center px-6 py-10">
      <Card className="w-full">
        {state.kind === "loading" && (
          <CardContent className="space-y-4 pt-6" aria-busy="true"><Skeleton className="h-7 w-2/3" /><Skeleton className="h-20" /><Skeleton className="h-24" /></CardContent>
        )}
        {state.kind === "missing" && (
          <CardContent className="space-y-2 pt-6 text-center">
            <MousePointerClick className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="font-medium">This test link isn't available</p>
            <p className="text-sm text-muted-foreground">It may have been mistyped or removed. Ask the person who sent it for a new link.</p>
          </CardContent>
        )}
        {state.kind === "error" && (
          <CardContent className="pt-6"><Alert variant="destructive"><AlertTitle>We couldn't load this test</AlertTitle><AlertDescription>Check your connection and refresh the page.</AlertDescription></Alert></CardContent>
        )}
        {state.kind === "declined" && (
          <CardContent className="space-y-2 pt-6 text-center"><p className="font-medium">No problem</p><p className="text-sm text-muted-foreground">Nothing was recorded. You can close this tab.</p></CardContent>
        )}
        {state.kind === "ready" && (
          <>
            <CardHeader>
              <p className="text-sm text-muted-foreground">Usability study</p>
              <h1 className="text-2xl font-semibold">{state.test.name}</h1>
              <p className="text-muted-foreground">Thanks for helping test this design. It takes a few minutes.</p>
            </CardHeader>
            <CardContent className="space-y-6">
              <section className="rounded-md border bg-muted p-4">
                <h2 className="text-base font-semibold">Your task</h2>
                <p className="mt-1 whitespace-pre-wrap">{state.test.task}</p>
              </section>
              <section>
                <h2 className="text-base font-semibold">What we record</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  <li>Where you click, move your mouse, and how far you scroll</li>
                  <li>Which pages of the prototype you visit</li>
                  <li>Whether you finish the task, and how long it takes</li>
                </ul>
                <p className="mt-3 text-sm">We don't record your screen, camera, microphone, or anything you type. You can stop at any time by closing the tab.</p>
                {state.test.note && <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{state.test.note}</p>}
              </section>
              {joinFailed && <Alert variant="destructive"><AlertTitle>Couldn't start the task</AlertTitle><AlertDescription>{joinFailed}</AlertDescription></Alert>}
              <div className="flex flex-wrap gap-2">
                <Button size="lg" onClick={start} disabled={joining}>{joining ? "Opening the prototype…" : "Agree and start task"}</Button>
                <Button size="lg" variant="ghost" onClick={() => setState({ kind: "declined" })} disabled={joining}>No thanks</Button>
              </div>
            </CardContent>
          </>
        )}
      </Card>
    </main>
  );
};

export default ParticipantTest;
