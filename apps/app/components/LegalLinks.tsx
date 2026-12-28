import { Linking } from 'react-native';
import { Row, Txt } from '@/components/ui';
import { LEGAL_URL } from '@/lib/links';

/** Apple wants both links inside the app when it sells subscriptions; Google Play wants the privacy policy. */
export function LegalLinks() {
  return (
    <Row>
      <Txt variant="sub" tone="muted">ScroSync Hosted:</Txt>
      <Txt variant="sub" tone="link" accessibilityRole="link" onPress={() => void Linking.openURL(`${LEGAL_URL}/privacy`)}>
        Privacy policy
      </Txt>
      <Txt variant="sub" tone="muted">·</Txt>
      <Txt variant="sub" tone="link" accessibilityRole="link" onPress={() => void Linking.openURL(`${LEGAL_URL}/terms`)}>
        Terms of use
      </Txt>
    </Row>
  );
}
