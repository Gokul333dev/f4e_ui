import { ScreenPlaceholder } from '@/components/screen-placeholder';

export default function RequestsScreen() {
  return (
    <ScreenPlaceholder
      title="My Requests"
      description="Repair requests you submit will show up here with their live status. Tap New to book a repair."
      ios="list.bullet.rectangle"
      android="list_alt"
    />
  );
}
