// @ts-nocheck
import * as React from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

const BookmarkTabs = React.forwardRef<
  React.ElementRef<typeof Tabs>,
  React.ComponentPropsWithoutRef<typeof Tabs>
>(({ className, ...props }, ref) => (
  <Tabs ref={ref} className={cn("w-full", className)} {...props} />
))
BookmarkTabs.displayName = "BookmarkTabs"

const BookmarkTabsList = React.forwardRef<
  React.ElementRef<typeof TabsList>,
  React.ComponentPropsWithoutRef<typeof TabsList>
>(({ className, ...props }, ref) => (
  <TabsList
    ref={ref}
    className={cn(
      "relative h-auto w-full gap-0.5 bg-transparent p-0 before:absolute before:inset-x-0 before:bottom-0 before:h-px before:bg-border",
      className
    )}
    {...props}
  />
))
BookmarkTabsList.displayName = "BookmarkTabsList"

const BookmarkTabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsTrigger>,
  React.ComponentPropsWithoutRef<typeof TabsTrigger>
>(({ className, ...props }, ref) => (
  <TabsTrigger
    ref={ref}
    className={cn(
      "overflow-hidden rounded-b-none border-x border-t border-border bg-muted py-2 data-[state=active]:z-10 data-[state=active]:bg-background data-[state=active]:shadow-none",
      className
    )}
    {...props}
  />
))
BookmarkTabsTrigger.displayName = "BookmarkTabsTrigger"

const BookmarkTabsContent = React.forwardRef<
  React.ElementRef<typeof TabsContent>,
  React.ComponentPropsWithoutRef<typeof TabsContent>
>(({ className, ...props }, ref) => (
  <TabsContent
    ref={ref}
    className={cn(
      "mt-0 border border-t-0 border-border bg-background rounded-b-md p-0",
      className
    )}
    {...props}
  />
))
BookmarkTabsContent.displayName = "BookmarkTabsContent"

export { BookmarkTabs, BookmarkTabsList, BookmarkTabsTrigger, BookmarkTabsContent }