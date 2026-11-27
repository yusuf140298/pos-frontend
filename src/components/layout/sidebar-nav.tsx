import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { Link, NavLink, useLocation } from "react-router-dom"

import { AppLogoMark } from "@/components/shared/app-logo"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { isNavigationParent, navigationLinks, type NavigationGroup, type NavigationLink, type NavigationParent } from "@/config/navigation"
import { useStoreBranding } from "@/features/store-branding/hooks/use-store-branding"
import { cn } from "@/lib/utils"

interface SidebarBrandProps {
  collapsed?: boolean
}

export function SidebarBrand({ collapsed = false }: SidebarBrandProps) {
  const { name } = useStoreBranding()

  return (
    <NavLink
      to="/dashboard"
      className={cn(
        "flex h-16 shrink-0 items-center gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring",
        collapsed ? "justify-center" : "px-2",
      )}
    >
      <AppLogoMark />
      <span className={cn("min-w-0 leading-tight", collapsed && "sr-only")}>
        <span className="block truncate text-[15px] font-semibold tracking-tight text-foreground">{name}</span>
        <span className="block truncate text-[11px] font-medium text-muted-foreground">Sistem Kasir &amp; Manajemen</span>
      </span>
    </NavLink>
  )
}

interface SidebarNavProps {
  groups: NavigationGroup[]
  collapsed?: boolean
  onNavigate?: () => void
}

/** Whether `pathname` is `href` itself or one of its sub-pages ("/finance" matches "/finance/x"). */
function matches(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * The single menu item for the current page: the one with the longest matching href. A plain
 * prefix match would also light up "/finance" on "/finance/expenses"; sub-pages without their own
 * menu item (e.g. "/promotions/5/edit") still highlight their parent ("/promotions").
 */
function activeHref(pathname: string, groups: NavigationGroup[]): string | null {
  let best: string | null = null

  for (const item of navigationLinks(groups)) {
    if (matches(pathname, item.href) && (best === null || item.href.length > best.length)) {
      best = item.href
    }
  }

  return best
}

export function SidebarNav({ groups, collapsed = false, onNavigate }: SidebarNavProps) {
  const { pathname } = useLocation()
  const currentHref = activeHref(pathname, groups)

  return (
    <nav aria-label="Navigasi utama" className="flex flex-col gap-6">
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          {collapsed ? (
            <span aria-hidden="true" className="mx-auto mb-1 h-px w-6 bg-border" />
          ) : (
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
              {group.label}
            </p>
          )}
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) =>
              isNavigationParent(item) ? (
                <li key={item.title}>
                  <SidebarNavParent item={item} currentHref={currentHref} collapsed={collapsed} onNavigate={onNavigate} />
                </li>
              ) : (
                <li key={item.href}>
                  <SidebarNavLink item={item} isActive={item.href === currentHref} collapsed={collapsed} onNavigate={onNavigate} />
                </li>
              ),
            )}
          </ul>
        </div>
      ))}
    </nav>
  )
}

const OPEN_PARENTS_KEY = "sidebar.openParents"

function readOpenParents(): string[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(OPEN_PARENTS_KEY) ?? "[]")

    return Array.isArray(stored) ? stored.filter((value): value is string => typeof value === "string") : []
  } catch {
    return []
  }
}

function saveOpenParent(title: string, isOpen: boolean): void {
  try {
    const next = new Set(readOpenParents())

    if (isOpen) {
      next.add(title)
    } else {
      next.delete(title)
    }

    window.localStorage.setItem(OPEN_PARENTS_KEY, JSON.stringify([...next]))
  } catch {
    // Storage unavailable: the parent only stays open for this page.
  }
}

interface SidebarNavParentProps {
  item: NavigationParent
  currentHref: string | null
  collapsed: boolean
  onNavigate?: () => void
}

/**
 * A collapsible parent with its pages. It opens on its own when it holds the current page, and
 * remembers when the user opened it. In the collapsed sidebar it shows its pages in a flyout.
 */
function SidebarNavParent({ item, currentHref, collapsed, onNavigate }: SidebarNavParentProps) {
  const Icon = item.icon
  const hasActiveChild = item.children.some((child) => child.href === currentHref)
  const [isExpanded, setIsExpanded] = useState(() => readOpenParents().includes(item.title))
  const isOpen = isExpanded || hasActiveChild
  const contentId = `sidebar-group-${item.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`

  if (collapsed) {
    return (
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger
              aria-label={item.title}
              className={cn(
                "group/nav relative mx-auto flex size-10 items-center justify-center rounded-xl transition-colors outline-none hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-stone-100",
                hasActiveChild &&
                  "bg-brand-light hover:bg-brand-light before:absolute before:top-2 before:bottom-2 before:-left-4 before:w-1 before:rounded-r-full before:bg-brand",
              )}
            >
              <Icon aria-hidden="true" className={cn("size-[18px]", hasActiveChild ? "text-brand" : "text-stone-400 group-hover/nav:text-stone-600")} />
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={10}>
            {item.title}
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent side="right" align="start" sideOffset={12} className="w-56">
          <DropdownMenuLabel className="text-xs text-muted-foreground">{item.title}</DropdownMenuLabel>
          {item.children.map((child) => {
            const ChildIcon = child.icon
            const isActive = child.href === currentHref

            return (
              <DropdownMenuItem key={child.href} asChild className={cn("gap-2.5", isActive && "bg-brand-light text-brand-dark")}>
                <Link to={child.href} onClick={onNavigate} aria-current={isActive ? "page" : undefined}>
                  <ChildIcon aria-hidden="true" className={cn("size-4", isActive ? "text-brand" : "text-stone-400")} />
                  {child.title}
                </Link>
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => {
          // A parent holding the current page stays open.
          if (hasActiveChild) {
            return
          }

          setIsExpanded(!isOpen)
          saveOpenParent(item.title, !isOpen)
        }}
        className={cn(
          "group/nav flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors outline-none hover:bg-stone-100 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          hasActiveChild ? "text-brand-dark" : "text-stone-600",
        )}
      >
        <Icon aria-hidden="true" className={cn("size-[18px] shrink-0 transition-colors", hasActiveChild ? "text-brand" : "text-stone-400 group-hover/nav:text-stone-600")} />
        <span className="flex-1 truncate text-left">{item.title}</span>
        <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 text-stone-400 transition-transform duration-200", isOpen && "rotate-180")} />
      </button>

      {/* grid-rows 0fr -> 1fr animates the height without measuring it. */}
      <div id={contentId} className={cn("grid transition-[grid-template-rows] duration-200 ease-out", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <ul className={cn("ml-[21px] min-h-0 overflow-hidden border-l border-border pl-3", isOpen ? "visible" : "invisible")}>
          {item.children.map((child) => {
            const isActive = child.href === currentHref

            return (
              <li key={child.href} className="pt-0.5 first:pt-1">
                <Link
                  to={child.href}
                  onClick={onNavigate}
                  tabIndex={isOpen ? undefined : -1}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex h-9 items-center rounded-lg px-3 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "bg-brand-light font-medium text-brand-dark before:absolute before:top-2 before:bottom-2 before:-left-[13px] before:w-0.5 before:rounded-full before:bg-brand"
                      : "text-stone-600 hover:bg-stone-100 hover:text-foreground",
                  )}
                >
                  <span className="truncate">{child.title}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

interface SidebarNavLinkProps {
  item: NavigationLink
  isActive: boolean
  collapsed: boolean
  onNavigate?: () => void
}

function SidebarNavLink({ item, isActive, collapsed, onNavigate }: SidebarNavLinkProps) {
  const Icon = item.icon

  const link = (
    <Link
      to={item.href}
      onClick={onNavigate}
      aria-label={collapsed ? item.title : undefined}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "group/nav relative flex h-10 items-center gap-3 rounded-xl text-sm font-medium text-stone-600 transition-colors outline-none",
        "hover:bg-stone-100 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        collapsed ? "mx-auto w-10 justify-center" : "px-3",
        isActive &&
          "bg-brand-light text-brand-dark hover:bg-brand-light hover:text-brand-dark before:absolute before:top-2 before:bottom-2 before:-left-3 before:w-1 before:rounded-r-full before:bg-brand",
        isActive && collapsed && "before:-left-4",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn("size-[18px] shrink-0 transition-colors", isActive ? "text-brand" : "text-stone-400 group-hover/nav:text-stone-600")}
      />
      {!collapsed && <span className="truncate">{item.title}</span>}
    </Link>
  )

  if (!collapsed) {
    return link
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {item.title}
      </TooltipContent>
    </Tooltip>
  )
}
