import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { ViewTransition } from "react";

import { NotFoundView } from "@/components/NotFoundView";

import { ApiErrorView } from "./-ApiErrorView";

interface RouterContext {
  queryClient: QueryClient;
}

function RootLayout() {
  return (
    <ViewTransition>
      <Outlet />
    </ViewTransition>
  );
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  errorComponent: ApiErrorView,
  notFoundComponent: NotFoundView,
});
