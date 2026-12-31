import { ActionIcon, Drawer, Modal } from "@mantine/core";
import { useDisclosure, useLocalStorage, useMediaQuery } from "@mantine/hooks";
import { modals } from "@mantine/modals";
import {
  IconAdjustmentsHorizontal,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconMenu2,
  IconSearch,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

import { DemoControlPanel } from "@/feature/demo";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { automationQueries, isActivityLive } from "@/lib/automationApi";

import { AppHeader } from "./AppHeader";
import { Breadcrumbs } from "./Breadcrumbs";
import { GlobalSearch } from "./GlobalSearch";
import { AccountMenu, QuickActions } from "./HeaderMenus";
import { LeftSidebar } from "./LeftSidebar";
import { NotificationMenu } from "./NotificationMenu";

import classes from "./DashboardShell.module.css";

const DRAWER_WIDTH = 264;
const DEMO_PANEL_ID = "demo-control";

export function DashboardShell({ children }: { children?: ReactNode }) {
  const isMobile = useMediaQuery("(max-width: 48em)");
  const [isCollapsed, setIsCollapsed] = useLocalStorage({
    key: "me-n-agent:sidebar-collapsed",
    defaultValue: false,
  });
  const [isMenuOpen, menu] = useDisclosure(false);
  const [isSearchOpen, search] = useDisclosure(false);
  const [isDemoOpen, demo] = useDisclosure(false);
  const demoButton = useRef<HTMLButtonElement>(null);
  const pathname = useLocation({ select: (location) => location.pathname });
  const toggleLabel = isCollapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên";

  // Every request moves the simulated agents forward, so polling here keeps them going on any page.
  const liveActivity = useQuery({ ...automationQueries.activity(), select: isActivityLive });
  useLiveRefresh(liveActivity.data ?? false);

  // Dialogs live above the router, so the back button would leave one open over another page.
  useEffect(() => {
    modals.closeAll();
  }, [pathname]);

  return (
    <div className={classes.shell}>
      {isMobile ? (
        <Drawer
          opened={isMenuOpen}
          onClose={menu.close}
          size={DRAWER_WIDTH}
          withCloseButton={false}
          padding={0}
          title={undefined}
          aria-label="Menu điều hướng"
        >
          <div className={classes.drawerBody}>
            <LeftSidebar collapsed={false} onNavigate={menu.close} />
          </div>
        </Drawer>
      ) : (
        <LeftSidebar collapsed={isCollapsed} />
      )}

      <div className={classes.workspace}>
        <AppHeader
          left={
            <>
              {isMobile ? (
                <ActionIcon
                  variant="subtle"
                  size="lg"
                  aria-label="Mở menu"
                  aria-expanded={isMenuOpen}
                  onClick={menu.open}
                >
                  <IconMenu2 size={20} />
                </ActionIcon>
              ) : (
                <ActionIcon
                  variant="subtle"
                  size="lg"
                  aria-label={toggleLabel}
                  title={toggleLabel}
                  aria-expanded={!isCollapsed}
                  onClick={() => setIsCollapsed((current) => !current)}
                >
                  {isCollapsed ? (
                    <IconLayoutSidebarLeftExpand size={20} />
                  ) : (
                    <IconLayoutSidebarLeftCollapse size={20} />
                  )}
                </ActionIcon>
              )}
              <Breadcrumbs />
            </>
          }
          center={isMobile ? undefined : <GlobalSearch />}
          right={
            <>
              {isMobile && (
                <ActionIcon variant="default" size="lg" aria-label="Tìm kiếm" onClick={search.open}>
                  <IconSearch size={18} />
                </ActionIcon>
              )}
              <ActionIcon
                ref={demoButton}
                variant="default"
                size="lg"
                aria-label="Điều khiển demo"
                title="Điều khiển demo"
                aria-expanded={isDemoOpen}
                aria-controls={isDemoOpen ? DEMO_PANEL_ID : undefined}
                onClick={demo.toggle}
              >
                <IconAdjustmentsHorizontal size={18} />
              </ActionIcon>
              <NotificationMenu />
              <QuickActions isCompact={Boolean(isMobile)} />
              {!isMobile && <AccountMenu />}
            </>
          }
        />
        <main className={classes.main}>{children}</main>
      </div>

      {isDemoOpen && (
        <DemoControlPanel
          id={DEMO_PANEL_ID}
          onClose={() => {
            demo.close();
            demoButton.current?.focus();
          }}
        />
      )}

      <Modal opened={isSearchOpen} onClose={search.close} title="Tìm kiếm">
        <GlobalSearch onSelect={search.close} />
      </Modal>
    </div>
  );
}
