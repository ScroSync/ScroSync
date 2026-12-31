import { useState } from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Divider, Empty, ListRow } from '@/components/ui';
import { dayOf, type videosOf } from '@/lib/media';

const PAGE = 50;

/** Videos have no page in ScroSync, so each one opens on YouTube. */
export function LibraryVideos({ videos }: { videos: ReturnType<typeof videosOf> }) {
  const [shown, setShown] = useState(PAGE);
  if (videos.length === 0) {
    return (
      <Empty icon="play" title="No videos yet" actions={<Button label="Streaming services" onPress={() => router.push('/providers')} />}>
        Connect YouTube, and the videos you watch there appear here.
      </Empty>
    );
  }
  return (
    <>
      <Card padded={false}>
        {videos.slice(0, shown).map(({ play, plays }, i) => (
          <View key={play.providerItemId}>
            {i > 0 ? <Divider inset={58} /> : null}
            <ListRow
              icon="play"
              title={play.title ?? 'YouTube video'}
              sub={[dayOf(play.watchedAt), plays > 1 ? `${plays} plays` : null, play.status === 'in_progress' && play.progressPct != null ? `${Math.round(play.progressPct)}% watched` : null].filter(Boolean).join(' · ')}
              right="chevron"
              onPress={() => void Linking.openURL(`https://www.youtube.com/watch?v=${encodeURIComponent(play.providerItemId!)}`)}
            />
          </View>
        ))}
      </Card>
      {videos.length > shown ? <Button kind="secondary" label="Show more" onPress={() => setShown(shown + PAGE)} /> : null}
    </>
  );
}
