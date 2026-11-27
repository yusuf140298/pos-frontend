import { Fragment } from "react"
import { House } from "lucide-react"
import { Link } from "react-router-dom"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { DEFAULT_AUTHENTICATED_PATH } from "@/config/app"
import { useRouteHandle } from "@/hooks/use-route-handle"
import { cn } from "@/lib/utils"

interface AppBreadcrumbProps {
  className?: string
}

/** Home › [section] › page title, built from the current route's `handle`. */
export function AppBreadcrumb({ className }: AppBreadcrumbProps) {
  const handle = useRouteHandle()

  if (!handle) {
    return null
  }

  const isHome = handle.title === "Dashboard" && !handle.section
  const trail: Array<{ label: string; href?: string }> = [
    ...(handle.section ? [{ label: handle.section }] : []),
    ...(handle.parent ? [{ label: handle.parent.title, href: handle.parent.href }] : []),
    ...(isHome ? [] : [{ label: handle.title }]),
  ]

  return (
    <Breadcrumb className={cn("min-w-0", className)}>
      <BreadcrumbList className="flex-nowrap text-[13px]">
        <BreadcrumbItem>
          {isHome ? (
            <BreadcrumbPage className="flex items-center gap-1.5 font-medium">
              <House className="size-3.5 text-brand" aria-hidden="true" />
              Dashboard
            </BreadcrumbPage>
          ) : (
            <BreadcrumbLink asChild>
              <Link to={DEFAULT_AUTHENTICATED_PATH} className="flex items-center gap-1.5">
                <House className="size-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Dashboard</span>
              </Link>
            </BreadcrumbLink>
          )}
        </BreadcrumbItem>

        {trail.map(({ label, href }, index) => (
          <Fragment key={label}>
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0">
              {index === trail.length - 1 ? (
                <BreadcrumbPage className="truncate font-medium">{label}</BreadcrumbPage>
              ) : href ? (
                <BreadcrumbLink asChild>
                  <Link to={href} className="truncate">
                    {label}
                  </Link>
                </BreadcrumbLink>
              ) : (
                <span className="truncate">{label}</span>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
