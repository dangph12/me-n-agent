import { Breadcrumbs as MantineBreadcrumbs, Text } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconChevronRight } from "@tabler/icons-react";
import { Link, useMatches } from "@tanstack/react-router";

import classes from "./DashboardShell.module.css";

export type BreadcrumbLabel = string | ((params: Record<string, string>) => string);

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    breadcrumb?: BreadcrumbLabel;
  }
}

export function Breadcrumbs() {
  const isMobile = useMediaQuery("(max-width: 48em)");
  const allCrumbs = useMatches({
    select: (matches) =>
      matches.flatMap(({ staticData, params, pathname }) => {
        const { breadcrumb } = staticData;
        if (!breadcrumb) return [];
        const label = typeof breadcrumb === "function" ? breadcrumb({ ...params }) : breadcrumb;
        return [{ label, pathname }];
      }),
  });
  const crumbs = isMobile ? allCrumbs.slice(-2) : allCrumbs;

  return (
    <nav aria-label="Vị trí trang" className={classes.breadcrumbs}>
      <MantineBreadcrumbs separator={<IconChevronRight size={14} />} separatorMargin={6}>
        {crumbs.map(({ label, pathname }, index) =>
          index === crumbs.length - 1 ? (
            <Text key={pathname} size="sm" fw={600} lh={1.5} truncate aria-current="page">
              {label}
            </Text>
          ) : (
            <Link key={pathname} to={pathname} className={classes.crumbLink}>
              {label}
            </Link>
          ),
        )}
      </MantineBreadcrumbs>
    </nav>
  );
}
