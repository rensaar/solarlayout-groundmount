import { Container, Heading, Text } from "@rensaar/ui";
import { messages } from "@/lib/messages";

// A static page: no request-time reads, so it is prerendered whole.
export default function HomePage() {
  return (
    <Container className="grid max-w-tablet gap-6 py-8 desktop:max-w-desktop">
      <Heading level={1}>{messages.home.title}</Heading>
      <Text variant="body-lg" tone="muted" className="max-w-tablet">
        {messages.home.lead}
      </Text>
    </Container>
  );
}
