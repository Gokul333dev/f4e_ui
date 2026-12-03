import { usePathname } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { StyleSheet } from 'react-native';

import { BottomNav, NavItem } from './bottom-nav';

/**
 * Routes that take over the whole screen. The floating tab bar is hidden while any
 * of these is active so focused flows (e.g. the new request wizard) own the bottom
 * edge without the bar competing with their primary button.
 */
const FULL_SCREEN_ROUTES = new Set(['/new']);

export default function AppTabs() {
  const pathname = usePathname();
  const isFullScreen = FULL_SCREEN_ROUTES.has(pathname);

  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <BottomNav style={isFullScreen ? styles.hidden : undefined}>
          <TabTrigger name="home" href="/" asChild>
            <NavItem ios="house" android="home" label="Home" />
          </TabTrigger>
          <TabTrigger name="requests" href="/requests" asChild>
            <NavItem ios="list.bullet.rectangle" android="list_alt" label="Request" />
          </TabTrigger>
          <TabTrigger name="new" href="/new" asChild>
            <NavItem ios="plus" android="add" label="New" />
          </TabTrigger>
          <TabTrigger name="rewards" href="/rewards" asChild>
            <NavItem ios="gift" android="redeem" label="Reward" />
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <NavItem ios="person" android="person" label="Profile" />
          </TabTrigger>
        </BottomNav>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  hidden: {
    display: 'none',
  },
});
